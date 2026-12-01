"""Tests for Real-World POS Edge Cases:
- Mixed Split Payment (Cash + Card + Gift Card + Loyalty Points)
- Partial Return & Exchange with Proportional Tax Auto-Adjustment
- Blind Cash Count X/Z Report Variance (Shortage/Overage/Balanced)
- 1-Click Shopify / Square / Lightspeed / CSV Data Migration Normalization
"""
from __future__ import annotations

import pytest

from app.api.v1.pos.routers_pos_edge_cases import (
    compute_blind_cash_variance,
    compute_partial_return_exchange,
    compute_split_tender_allocation,
)
from app.api.v1.search.routers_import_export import parse_migration_csv


def test_mixed_split_payment_cash_card_gift_loyalty():
    res = compute_split_tender_allocation(
        100.00,
        [
            {"method": "CARD", "amount": 40.00},
            {"method": "GIFT_CARD", "amount": 25.00},
            {"method": "LOYALTY_POINTS", "amount": 15.00},
            {"method": "CASH", "amount": 30.00},
        ],
    )
    assert res["totalTendered"] == 110.00
    assert res["changeAmount"] == 10.00
    assert res["breakdown"]["CARD"] == 40.00
    assert res["breakdown"]["GIFT_CARD"] == 25.00
    assert res["breakdown"]["LOYALTY_POINTS"] == 15.00

    with pytest.raises(ValueError):
        compute_split_tender_allocation(100.00, [{"method": "CASH", "amount": 50.00}])


def test_partial_return_and_exchange_tax_auto_adjust():
    res = compute_partial_return_exchange(
        return_items=[
            {"unitPrice": 50.00, "qty": 1, "originalQty": 2, "originalLineTax": 15.00},
        ],
        exchange_items=[
            {"unitPrice": 80.00, "qty": 1, "taxRate": 15},
        ],
    )
    # 1 of 2 returned -> 7.50 proportional tax refund -> 57.50 return total
    assert res["returnSubtotal"] == 50.00
    assert res["returnTaxRefund"] == 7.50
    assert res["returnTotal"] == 57.50
    # Exchange item: 80 + 12 tax = 92.00 -> net due = 34.50
    assert res["exchangeTotal"] == 92.00
    assert res["netBalanceDue"] == 34.50
    assert res["netRefundDue"] == 0.0


def test_blind_cash_count_shortage_overage_balanced():
    shortage = compute_blind_cash_variance(500.00, 485.50)
    assert shortage["variance"] == -14.50
    assert shortage["varianceStatus"] == "SHORTAGE"

    overage = compute_blind_cash_variance(500.00, 510.00)
    assert overage["variance"] == 10.00
    assert overage["varianceStatus"] == "OVERAGE"

    balanced = compute_blind_cash_variance(500.00, 500.00)
    assert balanced["variance"] == 0.0
    assert balanced["varianceStatus"] == "BALANCED"


def test_one_click_migration_shopify_square_lightspeed():
    shopify_csv = "Title,Variant SKU,Variant Price,Variant Inventory Qty\nEspresso Beans,ESP-01,24.50,40"
    sp = parse_migration_csv("shopify", "PRODUCTS", shopify_csv)
    assert sp[0]["name"] == "Espresso Beans"
    assert sp[0]["sku"] == "ESP-01"
    assert sp[0]["salePrice"] == "24.50"

    square_csv = "Item Name,SKU,Price,Current Quantity\nLatte Mug,MUG-9,12.00,15"
    sq = parse_migration_csv("square", "PRODUCTS", square_csv)
    assert sq[0]["name"] == "Latte Mug"
    assert sq[0]["sku"] == "MUG-9"

    ls_csv = "Description,System SKU,Price,Qty on Hand\nCroissant,CRO-2,4.50,80"
    ls = parse_migration_csv("lightspeed", "PRODUCTS", ls_csv)
    assert ls[0]["name"] == "Croissant"
    assert ls[0]["stockQty"] == "80"
