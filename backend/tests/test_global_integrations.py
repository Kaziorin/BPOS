"""Tests for International Third-Party Integrations:
QuickBooks/Xero/Zoho, Delivery Aggregators, DHL/Aramex/FedEx/Shippo, AWS SES/Postmark SPF+DKIM+DMARC.
"""
from __future__ import annotations

from app.api.v1.integrations.routers_global_integrations import (
    DELIVERY_AGGREGATORS,
    build_accounting_payload,
    calculate_shipping_quotes,
    generate_email_dns_records,
)
from app.api.v1.integrations.routers_integrations import DEFAULT_INTEGRATIONS


def test_accounting_payload_builders():
    qb = build_accounting_payload("quickbooks", "2026-12-01", 12, 1150.0, 150.0, 1150.0)
    assert qb["TxnDate"] == "2026-12-01"
    assert len(qb["Line"]) == 3

    xero = build_accounting_payload("xero", "2026-12-01", 12, 1150.0, 150.0, 1150.0)
    assert xero["Date"] == "2026-12-01"
    assert len(xero["JournalLines"]) == 3

    zoho = build_accounting_payload("zoho_books", "2026-12-01", 12, 1150.0, 150.0, 1150.0)
    assert zoho["reference_number"] == "POS-2026-12-01"


def test_delivery_aggregators_and_shipping_quotes():
    assert {"ubereats", "doordash", "deliveroo", "talabat", "jahez"} <= DELIVERY_AGGREGATORS

    quotes = calculate_shipping_quotes(2.0, "US", "AE", "USD")
    carriers = {q["carrier"] for q in quotes}
    assert carriers == {"dhl", "aramex", "fedex", "shippo"}
    assert all(q["amount"] > 0 for q in quotes)


def test_email_spf_dkim_dmarc_and_catalog():
    ses = generate_email_dns_records("pos.example.com", "aws_ses")
    assert "include:amazonses.com" in ses["spfRecord"]
    assert ses["dkimRecordName"].endswith("._domainkey.pos.example.com")
    assert ses["dmarcRecord"].startswith("v=DMARC1;")

    pm = generate_email_dns_records("pos.example.com", "postmark")
    assert "include:spf.mtasv.net" in pm["spfRecord"]

    codes = {i["code"] for i in DEFAULT_INTEGRATIONS}
    assert {"QUICKBOOKS", "XERO", "ZOHO_BOOKS", "UBEREATS", "DOORDASH", "DELIVEROO", "TALABAT", "JAHEZ", "DHL", "ARAMEX", "FEDEX", "SHIPPO", "AWS_SES", "POSTMARK", "META_WHATSAPP"} <= codes
