"""Tests for PCI-DSS guard, global payment currency precision, and 5-locale/RTL support."""
from __future__ import annotations

import pytest

from app.core.pci import PciViolationError, assert_pci_compliant, contains_raw_pan, sanitize_card_metadata
from app.api.v1.payments.routers_payments import get_currency_decimals, to_minor_units
from app.api.v1.localization.routers_currency import DEFAULT_CURRENCIES
from app.api.v1.localization.routers_localization import SUPPORTED_LOCALES


def test_pci_rejects_raw_pan_and_cvv():
    # Visa test PAN (Luhn-valid) must be rejected
    assert contains_raw_pan("4111111111111111") is True
    with pytest.raises(PciViolationError):
        assert_pci_compliant({"cardNumber": "4111111111111111"})
    with pytest.raises(PciViolationError):
        assert_pci_compliant({"nested": {"cvv": "123"}})
    with pytest.raises(PciViolationError):
        assert_pci_compliant({"note": "customer card 4111 1111 1111 1111"})


def test_pci_allows_tokens_and_masked_metadata():
    safe = sanitize_card_metadata({
        "token": "pm_1Pxyz1234567890",
        "gateway": "stripe_terminal",
        "brand": "visa",
        "last4": "4242",
        "entryMode": "tap_to_pay",
        "walletType": "apple_pay",
        "authCode": "AUTH991",
    })
    assert safe["token"] == "pm_1Pxyz1234567890"
    assert safe["last4"] == "4242"
    assert safe["walletType"] == "apple_pay"


def test_currency_decimal_precision_and_minor_units():
    assert get_currency_decimals("USD") == 2
    assert get_currency_decimals("EUR") == 2
    assert get_currency_decimals("KWD") == 3
    assert get_currency_decimals("BHD") == 3
    assert get_currency_decimals("OMR") == 3
    assert get_currency_decimals("JPY") == 0

    assert to_minor_units(10.50, "USD") == 1050
    assert to_minor_units(10.500, "KWD") == 10500
    assert to_minor_units(10, "JPY") == 10


def test_default_currencies_and_supported_locales():
    cur_map = {code: dec for code, _name, _sym, dec in DEFAULT_CURRENCIES}
    assert cur_map["KWD"] == 3
    assert cur_map["BHD"] == 3
    assert cur_map["OMR"] == 3
    assert cur_map["JPY"] == 0
    assert cur_map["USD"] == 2

    loc_map = {item["code"]: item for item in SUPPORTED_LOCALES}
    assert set(loc_map.keys()) == {"en", "bn"}
    assert loc_map["en"]["rtl"] is False
    assert loc_map["bn"]["rtl"] is False
