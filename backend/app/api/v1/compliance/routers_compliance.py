"""GDPR (EU) & CCPA (USA) Privacy, Data Export, Right to be Forgotten, Cookie Consent & Legal Docs."""
from __future__ import annotations

import json
import uuid
from datetime import datetime, timezone
from typing import Any

from fastapi import APIRouter, Depends, Request
from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession

from db import get_db
from security import AuthUser, require_auth, resolve_tenant
from util import err, ok, rows_to_dicts

router = APIRouter()


def _uid() -> str:
    return str(uuid.uuid4())


LEGAL_DOCUMENTS: dict[str, dict[str, Any]] = {
    "privacy_policy": {
        "docType": "privacy_policy",
        "title": "Privacy Policy (GDPR & CCPA Compliant)",
        "version": "2026.1",
        "effectiveDate": "2026-01-01",
        "sections": [
            {
                "heading": "1. Data Controller & Scope",
                "body": "We process customer and merchant operational data strictly under lawful bases (contract performance, tax/fiscal compliance, and explicit consent). No raw payment card PAN or CVV is ever stored (PCI-DSS Token-Only).",
            },
            {
                "heading": "2. Your Rights (GDPR Art. 15-20 & CCPA)",
                "body": "You have the right to access, export a portable copy of your personal data, rectify inaccuracies, opt out of data sharing/sale (CCPA), and request erasure ('Right to be Forgotten') subject to mandatory statutory tax retention.",
            },
            {
                "heading": "3. International Transfers & Encryption",
                "body": "All data is encrypted in transit (TLS 1.3) and at rest (AES-256), with strict multi-tenant logical isolation.",
            },
        ],
    },
    "terms_of_service": {
        "docType": "terms_of_service",
        "title": "Terms of Service",
        "version": "2026.1",
        "effectiveDate": "2026-01-01",
        "sections": [
            {
                "heading": "1. SaaS Platform License",
                "body": "Access to SalePay POS, inventory, accounting, and e-commerce modules is governed by your active subscription plan and acceptable use policies.",
            },
            {
                "heading": "2. Merchant Fiscal Responsibility",
                "body": "Merchants are responsible for configuring accurate regional tax rates and fiscal credentials (e.g., ZATCA, FTA, MTD, Avalara) applicable to their jurisdiction.",
            },
        ],
    },
    "dpa": {
        "docType": "dpa",
        "title": "Data Processing Addendum (DPA - GDPR Art. 28)",
        "version": "2026.1",
        "effectiveDate": "2026-01-01",
        "sections": [
            {
                "heading": "1. Processor Obligations",
                "body": "Blue Oceans Technologies Ltd acts as Data Processor on behalf of the Merchant (Data Controller) and processes personal data solely on documented instructions.",
            },
            {
                "heading": "2. Sub-processors & Breach Notification",
                "body": "We maintain encrypted off-site backups (AWS S3 / Backblaze B2) and commit to notifying Controllers without undue delay (within 48 hours) upon confirming any personal data breach.",
            },
        ],
    },
    "ccpa_notice": {
        "docType": "ccpa_notice",
        "title": "CCPA Notice at Collection & Right to Opt-Out",
        "version": "2026.1",
        "effectiveDate": "2026-01-01",
        "sections": [
            {
                "heading": "1. Categories Collected",
                "body": "Identifiers (name, email, phone), commercial purchase history, and loyalty balances. We do NOT sell personal information to third parties.",
            },
        ],
    },
}


@router.get("/api/v1/compliance/legal/{docType}")
async def get_legal_document(docType: str):
    doc = LEGAL_DOCUMENTS.get(docType.lower())
    if not doc:
        return err(f"Unknown legal document '{docType}'", 404)
    return ok(doc)


@router.get("/api/v1/compliance/cookie-consent")
async def get_cookie_consent(visitorId: str = "", db: AsyncSession = Depends(get_db)):
    if not visitorId:
        return ok({"visitorId": "", "necessary": True, "analytics": False, "marketing": False, "ccpaOptOut": False})
    row = (await db.execute(
        text("SELECT * FROM cookie_consents WHERE visitorId=:vid"),
        {"vid": visitorId},
    )).first()
    if not row:
        return ok({"visitorId": visitorId, "necessary": True, "analytics": False, "marketing": False, "ccpaOptOut": False})
    return ok(dict(row._mapping))


@router.post("/api/v1/compliance/cookie-consent")
async def save_cookie_consent(
    body: dict[str, Any],
    request: Request,
    db: AsyncSession = Depends(get_db),
):
    visitor_id = str(body.get("visitorId") or _uid())
    analytics = 1 if body.get("analytics") else 0
    marketing = 1 if body.get("marketing") else 0
    ccpa_opt_out = 1 if body.get("ccpaOptOut") else 0
    ip_addr = request.client.host if request.client else None

    existing = (await db.execute(
        text("SELECT id FROM cookie_consents WHERE visitorId=:vid"),
        {"vid": visitor_id},
    )).first()
    if existing:
        await db.execute(
            text("""UPDATE cookie_consents
                    SET analytics=:a, marketing=:m, ccpaOptOut=:c, ipAddress=:ip
                    WHERE visitorId=:vid"""),
            {"a": analytics, "m": marketing, "c": ccpa_opt_out, "ip": ip_addr, "vid": visitor_id},
        )
    else:
        await db.execute(
            text("""INSERT INTO cookie_consents
                    (id, tenantId, visitorId, necessary, analytics, marketing, ccpaOptOut, ipAddress)
                    VALUES (:id, :tid, :vid, 1, :a, :m, :c, :ip)"""),
            {
                "id": _uid(),
                "tid": body.get("tenantId"),
                "vid": visitor_id,
                "a": analytics,
                "m": marketing,
                "c": ccpa_opt_out,
                "ip": ip_addr,
            },
        )
    await db.commit()
    return ok({
        "visitorId": visitor_id,
        "necessary": True,
        "analytics": bool(analytics),
        "marketing": bool(marketing),
        "ccpaOptOut": bool(ccpa_opt_out),
    })


@router.get("/api/v1/compliance/gdpr/export/{customerId}")
async def gdpr_export_customer_data(
    customerId: str,
    db: AsyncSession = Depends(get_db),
    user: AuthUser = Depends(require_auth),
):
    tid = resolve_tenant(user)
    cust_row = (await db.execute(
        text("SELECT * FROM customers WHERE id=:cid AND tenantId=:tid"),
        {"cid": customerId, "tid": tid},
    )).first()
    if not cust_row:
        return err("Customer not found for this tenant", 404)

    sales = rows_to_dicts((await db.execute(
        text("SELECT id, invoiceNumber, subtotal, taxAmount, total, status, createdAt FROM sales WHERE customerId=:cid AND tenantId=:tid"),
        {"cid": customerId, "tid": tid},
    )).fetchall())

    consents = rows_to_dicts((await db.execute(
        text("SELECT channel, optedOut, updatedAt FROM customer_consents WHERE customerId=:cid AND tenantId=:tid"),
        {"cid": customerId, "tid": tid},
    )).fetchall())

    await db.execute(
        text("""INSERT INTO gdpr_requests (id, tenantId, customerId, requestType, regulation, requestedBy, status, detailsJson)
                VALUES (:id, :tid, :cid, 'EXPORT', 'GDPR_CCPA', :req, 'completed', :det)"""),
        {
            "id": _uid(),
            "tid": tid,
            "cid": customerId,
            "req": user.id,
            "det": json.dumps({"salesCount": len(sales), "consentsCount": len(consents)}),
        },
    )
    await db.commit()

    return ok({
        "exportedAt": datetime.now(timezone.utc).isoformat(),
        "regulation": "GDPR Art. 15 & 20 / CCPA",
        "customer": dict(cust_row._mapping),
        "sales": sales,
        "consents": consents,
    })


@router.post("/api/v1/compliance/gdpr/forget/{customerId}")
async def gdpr_right_to_be_forgotten(
    customerId: str,
    body: dict[str, Any] | None = None,
    db: AsyncSession = Depends(get_db),
    user: AuthUser = Depends(require_auth),
):
    """Anonymize customer PII while preserving immutable tax/accounting ledger records."""
    tid = resolve_tenant(user)
    cust_row = (await db.execute(
        text("SELECT id FROM customers WHERE id=:cid AND tenantId=:tid"),
        {"cid": customerId, "tid": tid},
    )).first()
    if not cust_row:
        return err("Customer not found for this tenant", 404)

    anon_name = f"Anonymized Customer #{customerId[:8]}"
    await db.execute(
        text("""UPDATE customers
                SET name=:name, email=NULL, phone=NULL, address=NULL, notes='GDPR_ERASED', isActive=0
                WHERE id=:cid AND tenantId=:tid"""),
        {"name": anon_name, "cid": customerId, "tid": tid},
    )
    await db.execute(
        text("""INSERT INTO gdpr_requests (id, tenantId, customerId, requestType, regulation, requestedBy, status, detailsJson)
                VALUES (:id, :tid, :cid, 'FORGET', :reg, :req, 'completed', :det)"""),
        {
            "id": _uid(),
            "tid": tid,
            "cid": customerId,
            "reg": str((body or {}).get("regulation") or "GDPR"),
            "req": user.id,
            "det": json.dumps({"anonymizedName": anon_name, "ledgerPreserved": True}),
        },
    )
    await db.commit()
    return ok({
        "customerId": customerId,
        "status": "anonymized",
        "anonymizedName": anon_name,
        "taxAndLedgerPreserved": True,
    })
