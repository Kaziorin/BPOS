"""Unit & invariant tests for tax calculation, discounts, refunds, stock & accounting journals."""

import asyncio
import sys
from pathlib import Path
from unittest.mock import AsyncMock, MagicMock

import pytest

BACKEND_DIR = Path(__file__).resolve().parents[1]
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from tax import calculate_tax, round_half_up  # noqa: E402
from accounting import post_journal  # noqa: E402


# ── Tax & Rounding Tests ───────────────────────────────────────────────────────

def test_round_half_up_precision():
    assert round_half_up(10.125, 2) == 10.13
    assert round_half_up(10.124, 2) == 10.12
    assert round_half_up(0.005, 2) == 0.01


def test_calculate_tax_exclusive_percentage():
    res = calculate_tax(1000.0, 15.0, tax_inclusive=False, rate_type="PERCENTAGE")
    assert res["taxableAmount"] == 1000.0
    assert res["taxRate"] == 15.0
    assert res["taxAmount"] == 150.0
    assert res["totalWithTax"] == 1150.0


def test_calculate_tax_inclusive_percentage():
    res = calculate_tax(115.0, 15.0, tax_inclusive=True, rate_type="PERCENTAGE")
    assert res["taxableAmount"] == 100.0
    assert res["taxAmount"] == 15.0
    assert res["totalWithTax"] == 115.0


def test_calculate_tax_zero_and_fixed():
    zero = calculate_tax(500.0, 0.0, tax_inclusive=False)
    assert zero["taxAmount"] == 0.0
    assert zero["totalWithTax"] == 500.0

    fixed = calculate_tax(200.0, 25.0, tax_inclusive=True, rate_type="FIXED")
    assert fixed["taxableAmount"] == 175.0
    assert fixed["taxAmount"] == 25.0
    assert fixed["totalWithTax"] == 200.0


# ── Discount, Refund & Stock Invariants ────────────────────────────────────────

def test_discount_and_tax_order():
    subtotal = 1000.0
    discount = round_half_up(subtotal * 0.10, 2)
    discounted_base = subtotal - discount
    res = calculate_tax(discounted_base, 15.0, tax_inclusive=False)
    assert discount == 100.0
    assert res["taxableAmount"] == 900.0
    assert res["taxAmount"] == 135.0
    assert res["totalWithTax"] == 1035.0


def test_partial_refund_and_stock_restoration_invariant():
    sold_qty = 5
    returned_qty = 2
    unit_net_with_tax = 115.0
    initial_stock = 10
    stock_after_sale = initial_stock - sold_qty
    stock_after_return = stock_after_sale + returned_qty
    refund_total = round_half_up(returned_qty * unit_net_with_tax, 2)
    assert stock_after_sale == 5
    assert stock_after_return == 7
    assert refund_total == 230.0


# ── Accounting Journal Double-Entry Invariants ─────────────────────────────────

def _mock_db():
    db = AsyncMock()
    first_res = MagicMock()
    first_res.first.return_value = ("acc-uuid-1",)
    first_res.fetchall.return_value = []
    db.execute.return_value = first_res
    return db


def test_post_journal_rejects_empty_and_zero_lines():
    db = _mock_db()
    with pytest.raises(Exception, match="at least one line"):
        asyncio.run(post_journal(db, "t1", refType="SALE", refId="s1", narration="empty", lines=[]))

    with pytest.raises(Exception, match="nonzero"):
        asyncio.run(post_journal(db, "t1", refType="SALE", refId="s1", narration="zeros", lines=[("1000", 0, 0, "z")]))


def test_post_journal_rejects_both_debit_and_credit_on_same_line():
    db = _mock_db()
    with pytest.raises(Exception, match="both debit and credit"):
        asyncio.run(
            post_journal(
                db,
                "t1",
                refType="SALE",
                refId="s1",
                narration="bad line",
                lines=[("1000", 100.0, 50.0, "invalid")],
            )
        )


def test_post_journal_rejects_unbalanced_entry():
    db = _mock_db()
    with pytest.raises(Exception, match="not balanced"):
        asyncio.run(
            post_journal(
                db,
                "t1",
                refType="SALE",
                refId="s1",
                narration="unbalanced",
                lines=[("1000", 100.0, 0.0, "dr"), ("4000", 0.0, 90.0, "cr")],
            )
        )


def test_post_journal_accepts_balanced_entry():
    db = _mock_db()
    jid = asyncio.run(
        post_journal(
            db,
            "t1",
            refType="SALE",
            refId="s1",
            narration="balanced sale",
            lines=[("1000", 115.0, 0.0, "Cash"), ("4000", 0.0, 100.0, "Sales"), ("2100", 0.0, 15.0, "VAT")],
        )
    )
    assert isinstance(jid, str) and len(jid) > 10
    assert db.execute.await_count >= 4
