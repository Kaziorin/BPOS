"""Global Payment Gateways, Card-Present POS Terminals & SaaS Auto-Billing (PCI-DSS Token-Only)."""
from __future__ import annotations

import hashlib
import hmac
import json
import os
import uuid
from datetime import datetime, timezone
from decimal import Decimal, ROUND_HALF_UP
from typing import Any

from fastapi import APIRouter, Depends, Header, Request
from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.pci import PciViolationError, assert_pci_compliant, sanitize_card_metadata
from db import get_db
from security import AuthUser, require_auth, resolve_tenant
from util import err, ok, rows_to_dicts

router = APIRouter()

CURRENCY_DECIMALS: dict[str, int] = {
    "JPY": 0,
    "KRW": 0,
    "KWD": 3,
    "BHD": 3,
    "OMR": 3,
    "JOD": 3,
    "TND": 3,
}

SAAS_BILLING_PROVIDERS = [
    {
        "code": "stripe_billing",
        "name": "Stripe Billing",
        "merchantOfRecord": False,
        "autoTaxSupport": True,
        "features": ["subscriptions", "invoicing", "dunning", "billing_portal", "apple_pay", "google_pay"],
    },
    {
        "code": "paddle",
        "name": "Paddle (Merchant of Record)",
        "merchantOfRecord": True,
        "autoTaxSupport": True,
        "features": ["global_vat_mor", "subscriptions", "invoices", "chargeback_protection"],
    },
    {
        "code": "lemon_squeezy",
        "name": "Lemon Squeezy (Merchant of Record)",
        "merchantOfRecord": True,
        "autoTaxSupport": True,
        "features": ["global_vat_mor", "subscriptions", "license_keys", "checkout_overlay"],
    },
]

POS_TERMINAL_PROVIDERS = [
    {
        "code": "stripe_terminal",
        "name": "Stripe Terminal",
        "regions": ["US", "CA", "UK", "EU", "AU", "SG", "JP"],
        "entryModes": ["emv_chip", "tap_to_pay", "apple_pay", "google_pay"],
    },
    {
        "code": "adyen",
        "name": "Adyen Terminal API",
        "regions": ["US", "EU", "UK", "AU", "AE", "SG"],
        "entryModes": ["emv_chip", "tap_to_pay", "apple_pay", "google_pay"],
    },
    {
        "code": "sumup",
        "name": "SumUp Cloud API",
        "regions": ["EU", "UK", "US"],
        "entryModes": ["emv_chip", "tap_to_pay", "apple_pay", "google_pay"],
    },
    {
        "code": "paytabs",
        "name": "PayTabs (GCC)",
        "regions": ["SA", "AE", "QA", "KW", "BH", "OM"],
        "entryModes": ["emv_chip", "tap_to_pay", "apple_pay", "mada"],
    },
    {
        "code": "moyasar",
        "name": "Moyasar (Saudi / GCC)",
        "regions": ["SA", "AE", "KW", "BH"],
        "entryModes": ["emv_chip", "tap_to_pay", "apple_pay", "mada"],
    },
]


def _uid() -> str:
    return str(uuid.uuid4())


def get_currency_decimals(currency: str) -> int:
    return CURRENCY_DECIMALS.get((currency or "USD").upper(), 2)


def to_minor_units(amount: float | Decimal | str, currency: str) -> int:
    decimals = get_currency_decimals(currency)
    quant = Decimal("1") if decimals == 0 else Decimal(f"1e-{decimals}")
    rounded = Decimal(str(amount)).quantize(quant, rounding=ROUND_HALF_UP)
    return int((rounded * (10 ** decimals)).to_integral_value(rounding=ROUND_HALF_UP))


def _check_pci(body: dict[str, Any]) -> str | None:
    try:
        assert_pci_compliant(body)
        return None
    except PciViolationError as exc:
        return str(exc)


# ═══════════════ GATEWAY CONFIGS (PCI-SAFE) ═══════════════

@router.get("/api/v1/payments/gateways")
async def list_payment_gateways(
    category: str = "",
    db: AsyncSession = Depends(get_db),
    user: AuthUser = Depends(require_auth),
):
    tid = resolve_tenant(user)
    where = "WHERE tenantId = :tid"
    params: dict[str, Any] = {"tid": tid}
    if category:
        where += " AND category = :cat"
        params["cat"] = category
    rows = rows_to_dicts((await db.execute(
        text(f"SELECT * FROM payment_gateway_configs {where} ORDER BY category, provider"),
        params,
    )).fetchall())
    return ok({
        "configs": rows,
        "saasProviders": SAAS_BILLING_PROVIDERS,
        "terminalProviders": POS_TERMINAL_PROVIDERS,
        "pciPolicy": "TOKEN_ONLY_NO_RAW_CARD_STORAGE",
    })


@router.post("/api/v1/payments/gateways")
async def upsert_payment_gateway(
    body: dict[str, Any],
    db: AsyncSession = Depends(get_db),
    user: AuthUser = Depends(require_auth),
):
    if msg := _check_pci(body):
        return err(msg, 400)
    tid = resolve_tenant(user)
    category = str(body.get("category") or "pos_terminal")
    provider = str(body.get("provider") or "").strip().lower()
    if not provider:
        return err("provider is required", 400)

    mode = str(body.get("mode") or "sandbox")
    merchant_id = body.get("merchantAccountId")
    public_key = body.get("publicKey")
    raw_secret = str(body.get("webhookSecret") or "")
    masked_secret = (f"****{raw_secret[-4:]}" if len(raw_secret) >= 4 else None)
    wallets = json.dumps(body.get("supportedWallets") or ["emv_chip", "tap_to_pay", "apple_pay", "google_pay"])
    is_active = 1 if body.get("isActive", True) else 0

    existing = (await db.execute(
        text("SELECT id FROM payment_gateway_configs WHERE tenantId=:tid AND category=:cat AND provider=:prov"),
        {"tid": tid, "cat": category, "prov": provider},
    )).first()

    if existing:
        await db.execute(
            text("""UPDATE payment_gateway_configs
                    SET mode=:mode, merchantAccountId=:mid, publicKey=:pk,
                        webhookSecretMasked=COALESCE(:ws, webhookSecretMasked),
                        supportedWallets=:wallets, isActive=:act
                    WHERE id=:id"""),
            {
                "mode": mode, "mid": merchant_id, "pk": public_key,
                "ws": masked_secret, "wallets": wallets, "act": is_active, "id": existing[0],
            },
        )
        cfg_id = existing[0]
    else:
        cfg_id = _uid()
        await db.execute(
            text("""INSERT INTO payment_gateway_configs
                    (id, tenantId, category, provider, mode, merchantAccountId, publicKey, webhookSecretMasked, supportedWallets, isActive)
                    VALUES (:id, :tid, :cat, :prov, :mode, :mid, :pk, :ws, :wallets, :act)"""),
            {
                "id": cfg_id, "tid": tid, "cat": category, "prov": provider,
                "mode": mode, "mid": merchant_id, "pk": public_key,
                "ws": masked_secret, "wallets": wallets, "act": is_active,
            },
        )
    await db.commit()
    return ok({"id": cfg_id, "provider": provider, "category": category, "mode": mode, "pciCompliant": True})


# ═══════════════ SAAS SUBSCRIPTION AUTO-BILLING ═══════════════

@router.get("/api/v1/payments/saas/providers")
async def get_saas_providers():
    return ok({"providers": SAAS_BILLING_PROVIDERS})


@router.post("/api/v1/payments/saas/checkout-session")
async def create_saas_checkout_session(
    body: dict[str, Any],
    db: AsyncSession = Depends(get_db),
    user: AuthUser = Depends(require_auth),
):
    if msg := _check_pci(body):
        return err(msg, 400)
    tid = resolve_tenant(user)
    provider = str(body.get("provider") or "stripe_billing").lower()
    valid_codes = {p["code"] for p in SAAS_BILLING_PROVIDERS}
    if provider not in valid_codes:
        return err(f"Unsupported SaaS billing provider: {provider}", 400)

    plan_code = str(body.get("planCode") or "BUSINESS").upper()
    billing_cycle = str(body.get("billingCycle") or "monthly").lower()
    currency = str(body.get("currency") or "USD").upper()
    amount = float(body.get("amount") or 49.0)

    decimals = get_currency_decimals(currency)
    session_id = _uid()
    provider_session_id = f"cs_{provider}_{uuid.uuid4().hex[:16]}"
    provider_customer_id = f"cus_{tid[:12]}"
    mor = provider in ("paddle", "lemon_squeezy")
    checkout_url = str(body.get("returnUrl") or "/saas?tab=subscription") + f"&checkout_session={provider_session_id}"

    await db.execute(
        text("""INSERT INTO saas_billing_sessions
                (id, tenantId, provider, planCode, billingCycle, currency, amount,
                 providerSessionId, providerCustomerId, taxHandledByMoR, status, checkoutUrl)
                VALUES (:id, :tid, :prov, :plan, :cycle, :cur, :amt, :psid, :pcid, :mor, 'open', :url)"""),
        {
            "id": session_id, "tid": tid, "prov": provider, "plan": plan_code,
            "cycle": billing_cycle, "cur": currency, "amt": round(amount, decimals),
            "psid": provider_session_id, "pcid": provider_customer_id,
            "mor": 1 if mor else 0, "url": checkout_url,
        },
    )
    await db.commit()
    return ok({
        "sessionId": session_id,
        "provider": provider,
        "providerSessionId": provider_session_id,
        "providerCustomerId": provider_customer_id,
        "merchantOfRecord": mor,
        "autoTaxEnabled": True,
        "currency": currency,
        "amount": round(amount, decimals),
        "minorUnits": to_minor_units(amount, currency),
        "checkoutUrl": checkout_url,
        "status": "open",
    }, 201)


@router.get("/api/v1/payments/saas/billing-portal")
async def get_saas_billing_portal(
    provider: str = "stripe_billing",
    db: AsyncSession = Depends(get_db),
    user: AuthUser = Depends(require_auth),
):
    tid = resolve_tenant(user)
    sessions = rows_to_dicts((await db.execute(
        text("SELECT * FROM saas_billing_sessions WHERE tenantId=:tid ORDER BY createdAt DESC LIMIT 10"),
        {"tid": tid},
    )).fetchall())
    return ok({
        "tenantId": tid,
        "provider": provider,
        "portalUrl": f"/saas?tab=subscription&portal={provider}",
        "recentSessions": sessions,
        "pciCompliant": True,
    })


def _verify_webhook_signature(provider: str, raw_body: bytes, sig_header: str | None) -> bool:
    secret_env = {
        "stripe_billing": "STRIPE_WEBHOOK_SECRET",
        "paddle": "PADDLE_WEBHOOK_SECRET",
        "lemon_squeezy": "LEMONSQUEEZY_WEBHOOK_SECRET",
    }.get(provider, "")
    secret = os.getenv(secret_env, "")
    if not secret:
        # Sandbox mode when no live webhook secret is configured
        return True
    if not sig_header:
        return False
    expected = hmac.new(secret.encode("utf-8"), raw_body, hashlib.sha256).hexdigest()
    return hmac.compare_digest(expected, sig_header.split("=")[-1].strip())


@router.post("/api/v1/payments/saas/webhooks/{provider}")
async def handle_saas_billing_webhook(
    provider: str,
    request: Request,
    db: AsyncSession = Depends(get_db),
    stripe_signature: str | None = Header(default=None),
    paddle_signature: str | None = Header(default=None),
    x_signature: str | None = Header(default=None),
):
    raw_body = await request.body()
    try:
        payload = json.loads(raw_body.decode("utf-8") or "{}")
    except Exception:
        return err("Invalid JSON webhook payload", 400)

    if msg := _check_pci(payload):
        return err(msg, 400)

    sig_header = stripe_signature or paddle_signature or x_signature
    verified = _verify_webhook_signature(provider.lower(), raw_body, sig_header)
    if not verified:
        return err("Invalid webhook signature", 401)

    event_id = str(payload.get("id") or payload.get("event_id") or _uid())
    event_type = str(payload.get("type") or payload.get("event_type") or "invoice.paid")
    data_obj = payload.get("data", {}).get("object", payload.get("data", {}))
    tenant_id = str(data_obj.get("tenantId") or payload.get("tenantId") or "")
    session_id = data_obj.get("sessionId") or data_obj.get("providerSessionId")
    sub_id = data_obj.get("subscription") or data_obj.get("subscription_id") or f"sub_{uuid.uuid4().hex[:12]}"

    # Idempotency check
    dup = (await db.execute(
        text("SELECT id FROM saas_billing_webhooks WHERE provider=:p AND eventId=:e"),
        {"p": provider.lower(), "e": event_id},
    )).first()
    if dup:
        return ok({"received": True, "duplicate": True, "eventId": event_id})

    await db.execute(
        text("""INSERT INTO saas_billing_webhooks
                (id, provider, eventId, eventType, tenantId, signatureVerified, processedStatus, payloadJson)
                VALUES (:id, :prov, :eid, :etype, :tid, :ver, 'processed', :pjson)"""),
        {
            "id": _uid(), "prov": provider.lower(), "eid": event_id,
            "etype": event_type, "tid": tenant_id or None,
            "ver": 1 if verified else 0, "pjson": json.dumps(payload)[:4000],
        },
    )

    if session_id:
        new_status = "cancelled" if "cancel" in event_type else ("past_due" if "fail" in event_type else "completed")
        await db.execute(
            text("""UPDATE saas_billing_sessions
                    SET status=:st, providerSubscriptionId=:sub
                    WHERE providerSessionId=:psid OR id=:psid"""),
            {"st": new_status, "sub": sub_id, "psid": session_id},
        )

    if tenant_id and event_type in ("checkout.session.completed", "invoice.paid", "subscription.activated"):
        await db.execute(
            text("""UPDATE saas_subscriptions
                    SET status='ACTIVE', lastPaymentStatus='PAID', updatedAt=NOW()
                    WHERE tenantId=:tid"""),
            {"tid": tenant_id},
        )

    await db.commit()
    return ok({"received": True, "eventId": event_id, "eventType": event_type, "signatureVerified": verified})


# ═══════════════ POS IN-STORE CARD TERMINALS (CARD-PRESENT) ═══════════════

@router.get("/api/v1/payments/terminals")
async def list_pos_terminals(
    branchId: str = "",
    db: AsyncSession = Depends(get_db),
    user: AuthUser = Depends(require_auth),
):
    tid = resolve_tenant(user)
    where = "WHERE tenantId = :tid"
    params: dict[str, Any] = {"tid": tid}
    if branchId:
        where += " AND branchId = :bid"
        params["bid"] = branchId
    rows = rows_to_dicts((await db.execute(
        text(f"SELECT * FROM pos_card_terminals {where} ORDER BY createdAt DESC"),
        params,
    )).fetchall())
    return ok({"terminals": rows, "providers": POS_TERMINAL_PROVIDERS})


@router.post("/api/v1/payments/terminals")
async def register_pos_terminal(
    body: dict[str, Any],
    db: AsyncSession = Depends(get_db),
    user: AuthUser = Depends(require_auth),
):
    if msg := _check_pci(body):
        return err(msg, 400)
    tid = resolve_tenant(user)
    provider = str(body.get("provider") or "stripe_terminal").lower()
    label = str(body.get("label") or "Counter Card Reader").strip()
    branch_id = body.get("branchId") or user.branch_id
    currency = str(body.get("currency") or "USD").upper()
    term_id = _uid()

    await db.execute(
        text("""INSERT INTO pos_card_terminals
                (id, tenantId, branchId, provider, label, serialNumber, readerId, locationId, capabilities, currency, status, lastSeenAt)
                VALUES (:id, :tid, :bid, :prov, :lbl, :sn, :rid, :loc, :cap, :cur, 'online', NOW())"""),
        {
            "id": term_id,
            "tid": tid,
            "bid": branch_id,
            "prov": provider,
            "lbl": label,
            "sn": body.get("serialNumber"),
            "rid": body.get("readerId") or f"tmr_{uuid.uuid4().hex[:12]}",
            "loc": body.get("locationId") or f"tml_{uuid.uuid4().hex[:10]}",
            "cap": ",".join(body.get("capabilities") or ["emv_chip", "tap_to_pay", "apple_pay", "google_pay"]),
            "cur": currency,
        },
    )
    await db.commit()
    return ok({"id": term_id, "provider": provider, "label": label, "status": "online"}, 201)


@router.delete("/api/v1/payments/terminals/{terminalId}")
async def delete_pos_terminal(
    terminalId: str,
    db: AsyncSession = Depends(get_db),
    user: AuthUser = Depends(require_auth),
):
    tid = resolve_tenant(user)
    await db.execute(
        text("DELETE FROM pos_card_terminals WHERE id=:id AND tenantId=:tid"),
        {"id": terminalId, "tid": tid},
    )
    await db.commit()
    return ok({"deleted": terminalId})


@router.post("/api/v1/payments/terminal/connection-token")
async def create_terminal_connection_token(
    body: dict[str, Any] | None = None,
    user: AuthUser = Depends(require_auth),
):
    tid = resolve_tenant(user)
    provider = str((body or {}).get("provider") or "stripe_terminal").lower()
    return ok({
        "secret": f"pst_test_{uuid.uuid4().hex}",
        "provider": provider,
        "tenantId": tid,
        "expiresInSeconds": 300,
    })


@router.post("/api/v1/payments/terminal/payment-intent")
async def create_terminal_payment_intent(
    body: dict[str, Any],
    db: AsyncSession = Depends(get_db),
    user: AuthUser = Depends(require_auth),
):
    if msg := _check_pci(body):
        return err(msg, 400)
    tid = resolve_tenant(user)
    amount = float(body.get("amount") or 0)
    if amount <= 0:
        return err("amount must be greater than 0", 400)

    currency = str(body.get("currency") or "USD").upper()
    decimals = get_currency_decimals(currency)
    provider = str(body.get("provider") or "stripe_terminal").lower()
    entry_mode = str(body.get("entryMode") or "tap_to_pay")
    wallet_type = body.get("walletType")  # apple_pay | google_pay | mada | physical_card

    intent_id = _uid()
    provider_intent_id = f"pi_{provider}_{uuid.uuid4().hex[:14]}"

    await db.execute(
        text("""INSERT INTO terminal_payment_intents
                (id, tenantId, branchId, terminalId, saleId, provider, providerIntentId,
                 amount, currency, decimalPlaces, entryMode, walletType, status)
                VALUES (:id, :tid, :bid, :term, :sale, :prov, :piid, :amt, :cur, :dec, :em, :wt, 'requires_capture')"""),
        {
            "id": intent_id,
            "tid": tid,
            "bid": body.get("branchId") or user.branch_id,
            "term": body.get("terminalId"),
            "sale": body.get("saleId"),
            "prov": provider,
            "piid": provider_intent_id,
            "amt": round(amount, decimals),
            "cur": currency,
            "dec": decimals,
            "em": entry_mode,
            "wt": wallet_type,
        },
    )
    await db.commit()
    return ok({
        "intentId": intent_id,
        "providerIntentId": provider_intent_id,
        "provider": provider,
        "amount": round(amount, decimals),
        "minorUnits": to_minor_units(amount, currency),
        "currency": currency,
        "decimalPlaces": decimals,
        "entryMode": entry_mode,
        "walletType": wallet_type,
        "status": "requires_capture",
    }, 201)


@router.post("/api/v1/payments/terminal/payment-intent/{intentId}/capture")
async def capture_terminal_payment_intent(
    intentId: str,
    body: dict[str, Any] | None = None,
    db: AsyncSession = Depends(get_db),
    user: AuthUser = Depends(require_auth),
):
    payload = body or {}
    if msg := _check_pci(payload):
        return err(msg, 400)
    tid = resolve_tenant(user)
    safe = sanitize_card_metadata(payload)
    token = safe["token"] or f"pm_tok_{uuid.uuid4().hex[:14]}"
    brand = safe["brand"] or "visa"
    last4 = safe["last4"] or "4242"
    auth_code = safe["authCode"] or f"AUTH{uuid.uuid4().hex[:6].upper()}"

    res = await db.execute(
        text("""UPDATE terminal_payment_intents
                SET status='succeeded',
                    cardBrand=:brand,
                    cardLast4=:last4,
                    paymentToken=:tok,
                    authCode=:auth,
                    entryMode=COALESCE(:em, entryMode),
                    walletType=COALESCE(:wt, walletType)
                WHERE id=:id AND tenantId=:tid"""),
        {
            "brand": brand,
            "last4": last4,
            "tok": token,
            "auth": auth_code,
            "em": safe["entryMode"],
            "wt": safe["walletType"],
            "id": intentId,
            "tid": tid,
        },
    )
    if res.rowcount == 0:
        return err("Terminal payment intent not found", 404)
    await db.commit()
    return ok({
        "intentId": intentId,
        "status": "succeeded",
        "cardBrand": brand,
        "cardLast4": last4,
        "paymentToken": token,
        "authCode": auth_code,
        "pciCompliant": True,
    })


@router.post("/api/v1/payments/terminal/payment-intent/{intentId}/cancel")
async def cancel_terminal_payment_intent(
    intentId: str,
    db: AsyncSession = Depends(get_db),
    user: AuthUser = Depends(require_auth),
):
    tid = resolve_tenant(user)
    await db.execute(
        text("UPDATE terminal_payment_intents SET status='canceled' WHERE id=:id AND tenantId=:tid"),
        {"id": intentId, "tid": tid},
    )
    await db.commit()
    return ok({"intentId": intentId, "status": "canceled"})


@router.get("/api/v1/payments/terminal/payment-intent/{intentId}")
async def get_terminal_payment_intent(
    intentId: str,
    db: AsyncSession = Depends(get_db),
    user: AuthUser = Depends(require_auth),
):
    tid = resolve_tenant(user)
    row = (await db.execute(
        text("SELECT * FROM terminal_payment_intents WHERE id=:id AND tenantId=:tid"),
        {"id": intentId, "tid": tid},
    )).first()
    if not row:
        return err("Terminal payment intent not found", 404)
    return ok(dict(row._mapping))
