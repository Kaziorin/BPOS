"""Super-Admin Billing Enforcement (Grace Period -> Suspension),
Audited Support Impersonation, and Reseller / White-Label Partner Portal.
"""
from __future__ import annotations

import json
import uuid
from datetime import datetime, timedelta, timezone
from decimal import Decimal
from typing import Any

from fastapi import APIRouter, Depends
from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.v1.audit.routers_audit import GENESIS_HASH, compute_audit_hash
from app.api.v1.saas.entitlements import get_tenant_subscription_payload
from db import get_db
from security import AuthUser, require_auth, resolve_tenant, sign_token
from tax import round_half_up
from util import err, ok, rows_to_dicts

router = APIRouter()


def _uid() -> str:
    return str(uuid.uuid4())


def _is_super_admin(user: AuthUser) -> bool:
    return bool(user.is_super_admin or str(user.role or "").upper() in ("SUPER_ADMIN", "SUPERADMIN"))


def evaluate_billing_lifecycle(
    current_period_end: datetime,
    now: datetime | None = None,
    grace_days: int = 7,
) -> str:
    """Determine subscription billing status: ACTIVE -> GRACE_PERIOD -> SUSPENDED."""
    ref = now or datetime.now(timezone.utc)
    due = current_period_end
    if due.tzinfo is None:
        due = due.replace(tzinfo=timezone.utc)
    if ref.tzinfo is None:
        ref = ref.replace(tzinfo=timezone.utc)

    if ref <= due:
        return "ACTIVE"
    if ref <= due + timedelta(days=grace_days):
        return "GRACE_PERIOD"
    return "SUSPENDED"


def calculate_reseller_commission(subscription_amount: float, commission_rate_pct: float) -> float:
    amt = Decimal(str(subscription_amount))
    rate = Decimal(str(commission_rate_pct))
    return float(round_half_up((amt * rate) / Decimal("100")))


# ═══════════════ 1. AUTOMATED QUOTA & BILLING ENFORCEMENT ═══════════════

@router.get("/api/v1/saas/quota/summary")
async def get_quota_summary(
    db: AsyncSession = Depends(get_db),
    user: AuthUser = Depends(require_auth),
):
    tid = resolve_tenant(user)
    sub = await get_tenant_subscription_payload(db, tid)
    branches = (await db.execute(text("SELECT COUNT(*) FROM branches WHERE tenantId=:t"), {"t": tid})).scalar() or 0
    users = (await db.execute(text("SELECT COUNT(*) FROM users WHERE tenantId=:t"), {"t": tid})).scalar() or 0
    products = (await db.execute(text("SELECT COUNT(*) FROM products WHERE tenantId=:t"), {"t": tid})).scalar() or 0
    plan = sub.get("plan") or {}
    return ok({
        "tenantId": tid,
        "subscriptionStatus": sub.get("status"),
        "planCode": sub.get("planCode"),
        "quotas": {
            "branches": {"used": int(branches), "limit": plan.get("maxBranches", 1)},
            "users": {"used": int(users), "limit": plan.get("maxUsers", 5)},
            "products": {"used": int(products), "limit": plan.get("maxProducts", 500)},
        },
        "enabledModules": sub.get("enabledModules", []),
    })


@router.post("/api/v1/saas/billing/enforce")
async def enforce_overdue_billing(
    body: dict[str, Any] | None = None,
    db: AsyncSession = Depends(get_db),
    user: AuthUser = Depends(require_auth),
):
    if not _is_super_admin(user):
        return err("Super Admin permission required", 403)
    grace_days = int((body or {}).get("graceDays") or 7)
    rows = rows_to_dicts((await db.execute(
        text("SELECT id, tenantId, status, currentPeriodEnd FROM saas_subscriptions WHERE status IN ('ACTIVE', 'GRACE_PERIOD')")
    )).fetchall())

    now = datetime.now(timezone.utc)
    grace_count = 0
    suspended_count = 0

    for row in rows:
        due = row.get("currentPeriodEnd")
        if not isinstance(due, datetime):
            continue
        next_status = evaluate_billing_lifecycle(due, now=now, grace_days=grace_days)
        if next_status == "GRACE_PERIOD" and row["status"] != "GRACE_PERIOD":
            await db.execute(
                text("UPDATE saas_subscriptions SET status='GRACE_PERIOD', updatedAt=NOW() WHERE id=:id"),
                {"id": row["id"]},
            )
            grace_count += 1
        elif next_status == "SUSPENDED" and row["status"] != "SUSPENDED":
            await db.execute(
                text("UPDATE saas_subscriptions SET status='SUSPENDED', updatedAt=NOW() WHERE id=:id"),
                {"id": row["id"]},
            )
            await db.execute(
                text("UPDATE tenants SET status='SUSPENDED' WHERE id=:tid AND status != 'SUSPENDED'"),
                {"tid": row["tenantId"]},
            )
            suspended_count += 1

    await db.commit()
    return ok({
        "evaluated": len(rows),
        "movedToGracePeriod": grace_count,
        "autoSuspended": suspended_count,
        "graceDays": grace_days,
    })


# ═══════════════ 2. AUDITED SUPPORT IMPERSONATION ═══════════════

@router.post("/api/v1/saas/impersonate/start")
async def start_support_impersonation(
    body: dict[str, Any],
    db: AsyncSession = Depends(get_db),
    user: AuthUser = Depends(require_auth),
):
    if not _is_super_admin(user):
        return err("Super Admin permission required", 403)
    target_tid = str(body.get("targetTenantId") or "").strip()
    ticket_id = str(body.get("ticketId") or "").strip()
    consent_code = str(body.get("consentCode") or "").strip()
    reason = str(body.get("reason") or "").strip()
    ttl_minutes = min(max(int(body.get("ttlMinutes") or 30), 5), 120)

    if not target_tid or not ticket_id or not consent_code or not reason:
        return err("targetTenantId, ticketId, consentCode, and reason are required", 400)

    tenant_owner = (await db.execute(
        text("SELECT id, email, role FROM users WHERE tenantId=:tid ORDER BY createdAt ASC LIMIT 1"),
        {"tid": target_tid},
    )).first()
    if not tenant_owner:
        return err("Target tenant has no active user", 404)

    session_id = _uid()
    expires_at = datetime.now(timezone.utc) + timedelta(minutes=ttl_minutes)

    await db.execute(
        text("""INSERT INTO support_impersonation_sessions
                (id, superAdminId, targetTenantId, ticketId, consentCode, reason, status, expiresAt)
                VALUES (:id, :sa, :tid, :tk, :cc, :rsn, 'ACTIVE', :exp)"""),
        {
            "id": session_id, "sa": user.id, "tid": target_tid,
            "tk": ticket_id, "cc": consent_code, "rsn": reason,
            "exp": expires_at.strftime("%Y-%m-%d %H:%M:%S"),
        },
    )

    last = (await db.execute(
        text("SELECT seqNo, entryHash FROM immutable_audit_trail WHERE tenantId=:tid ORDER BY seqNo DESC LIMIT 1"),
        {"tid": target_tid},
    )).first()
    seq_no = (int(last[0]) + 1) if last else 1
    prev_hash = str(last[1]) if last else GENESIS_HASH
    after_json = json.dumps({"sessionId": session_id, "superAdminId": user.id, "ticketId": ticket_id, "ttlMinutes": ttl_minutes})
    entry_hash = compute_audit_hash(
        seq_no, target_tid, user.id, "SUPPORT_IMPERSONATION_START", "tenant", target_tid, None, after_json, prev_hash
    )
    await db.execute(
        text("""INSERT INTO immutable_audit_trail
                (id, seqNo, tenantId, actorId, actorRole, actionType, entityType, entityId, reason, afterJson, prevHash, entryHash)
                VALUES (:id, :seq, :tid, :aid, 'SUPER_ADMIN', 'SUPPORT_IMPERSONATION_START', 'tenant', :tid, :rsn, :aj, :ph, :eh)"""),
        {"id": _uid(), "seq": seq_no, "tid": target_tid, "aid": user.id, "rsn": reason, "aj": after_json, "ph": prev_hash, "eh": entry_hash},
    )
    await db.commit()

    token = sign_token({
        "userId": tenant_owner[0],
        "tenantId": target_tid,
        "email": tenant_owner[1],
        "role": tenant_owner[2],
        "impersonatedBy": user.id,
        "impersonationSessionId": session_id,
    }, days=1)

    return ok({
        "sessionId": session_id,
        "targetTenantId": target_tid,
        "ticketId": ticket_id,
        "expiresAt": expires_at.isoformat(),
        "token": token,
        "auditSeqNo": seq_no,
    }, 201)


@router.post("/api/v1/saas/impersonate/{sessionId}/end")
async def end_support_impersonation(
    sessionId: str,
    db: AsyncSession = Depends(get_db),
    user: AuthUser = Depends(require_auth),
):
    if not _is_super_admin(user):
        return err("Super Admin permission required", 403)
    await db.execute(
        text("UPDATE support_impersonation_sessions SET status='ENDED', endedAt=NOW() WHERE id=:id"),
        {"id": sessionId},
    )
    await db.commit()
    return ok({"sessionId": sessionId, "status": "ENDED"})


@router.get("/api/v1/saas/impersonate/sessions")
async def list_impersonation_sessions(
    db: AsyncSession = Depends(get_db),
    user: AuthUser = Depends(require_auth),
):
    if not _is_super_admin(user):
        return err("Super Admin permission required", 403)
    rows = rows_to_dicts((await db.execute(
        text("SELECT * FROM support_impersonation_sessions ORDER BY createdAt DESC LIMIT 50")
    )).fetchall())
    return ok(rows)


# ═══════════════ 3. RESELLER / WHITE-LABEL PARTNER PORTAL ═══════════════

@router.get("/api/v1/resellers")
async def list_resellers(
    db: AsyncSession = Depends(get_db),
    user: AuthUser = Depends(require_auth),
):
    if not _is_super_admin(user):
        return err("Super Admin permission required", 403)
    rows = rows_to_dicts((await db.execute(
        text("SELECT * FROM reseller_partners ORDER BY createdAt DESC")
    )).fetchall())
    return ok(rows)


@router.post("/api/v1/resellers")
async def create_reseller_partner(
    body: dict[str, Any],
    db: AsyncSession = Depends(get_db),
    user: AuthUser = Depends(require_auth),
):
    if not _is_super_admin(user):
        return err("Super Admin permission required", 403)
    name = str(body.get("name") or "").strip()
    email = str(body.get("email") or "").strip()
    if not name or not email:
        return err("name and email are required", 400)

    partner_id = _uid()
    partner_code = str(body.get("partnerCode") or f"PTR-{uuid.uuid4().hex[:6].upper()}")
    rate = float(body.get("commissionRatePct") or 20.0)
    custom_domain = (str(body.get("customDomain")).strip().lower() if body.get("customDomain") else None)

    await db.execute(
        text("""INSERT INTO reseller_partners
                (id, partnerCode, name, countryCode, email, commissionRatePct,
                 brandName, customDomain, logoUrl, primaryColor, supportEmail, status)
                VALUES (:id, :code, :nm, :cc, :em, :rate, :bn, :dom, :logo, :clr, :sup, 'ACTIVE')"""),
        {
            "id": partner_id, "code": partner_code, "nm": name,
            "cc": str(body.get("countryCode") or "US").upper(), "em": email, "rate": rate,
            "bn": body.get("brandName") or name, "dom": custom_domain,
            "logo": body.get("logoUrl"), "clr": body.get("primaryColor") or "#0284c7",
            "sup": body.get("supportEmail") or email,
        },
    )
    await db.commit()
    return ok({"id": partner_id, "partnerCode": partner_code, "name": name, "commissionRatePct": rate}, 201)


@router.get("/api/v1/resellers/white-label/{domain}")
async def get_reseller_white_label_branding(domain: str, db: AsyncSession = Depends(get_db)):
    row = (await db.execute(
        text("SELECT partnerCode, brandName, customDomain, logoUrl, primaryColor, supportEmail FROM reseller_partners WHERE customDomain=:dom AND status='ACTIVE'"),
        {"dom": domain.strip().lower()},
    )).first()
    if not row:
        return err("White-label partner domain not found", 404)
    return ok(dict(row._mapping))


@router.post("/api/v1/resellers/{partnerId}/assign-tenant")
async def assign_tenant_and_record_commission(
    partnerId: str,
    body: dict[str, Any],
    db: AsyncSession = Depends(get_db),
    user: AuthUser = Depends(require_auth),
):
    if not _is_super_admin(user):
        return err("Super Admin permission required", 403)
    tenant_id = str(body.get("tenantId") or "").strip()
    sub_amount = float(body.get("subscriptionAmount") or 0)
    if not tenant_id or sub_amount <= 0:
        return err("tenantId and subscriptionAmount > 0 are required", 400)

    partner = (await db.execute(
        text("SELECT commissionRatePct FROM reseller_partners WHERE id=:id"),
        {"id": partnerId},
    )).first()
    if not partner:
        return err("Reseller partner not found", 404)

    rate = float(partner[0])
    comm_amount = calculate_reseller_commission(sub_amount, rate)
    comm_id = _uid()

    await db.execute(
        text("""INSERT INTO reseller_commissions
                (id, partnerId, tenantId, subscriptionAmount, commissionRatePct, commissionAmount, currency, status)
                VALUES (:id, :pid, :tid, :sub, :rate, :comm, :cur, 'PENDING')"""),
        {
            "id": comm_id, "pid": partnerId, "tid": tenant_id,
            "sub": sub_amount, "rate": rate, "comm": comm_amount,
            "cur": str(body.get("currency") or "USD").upper(),
        },
    )
    await db.commit()
    return ok({"commissionId": comm_id, "partnerId": partnerId, "tenantId": tenant_id, "commissionAmount": comm_amount}, 201)


@router.get("/api/v1/resellers/{partnerId}/commissions")
async def list_partner_commissions(
    partnerId: str,
    db: AsyncSession = Depends(get_db),
    user: AuthUser = Depends(require_auth),
):
    if not _is_super_admin(user):
        return err("Super Admin permission required", 403)
    rows = rows_to_dicts((await db.execute(
        text("SELECT * FROM reseller_commissions WHERE partnerId=:pid ORDER BY createdAt DESC"),
        {"pid": partnerId},
    )).fetchall())
    return ok(rows)


@router.post("/api/v1/resellers/commissions/{commissionId}/payout")
async def mark_commission_paid(
    commissionId: str,
    db: AsyncSession = Depends(get_db),
    user: AuthUser = Depends(require_auth),
):
    if not _is_super_admin(user):
        return err("Super Admin permission required", 403)
    await db.execute(
        text("UPDATE reseller_commissions SET status='PAID', paidAt=NOW() WHERE id=:id"),
        {"id": commissionId},
    )
    await db.commit()
    return ok({"commissionId": commissionId, "status": "PAID"})
