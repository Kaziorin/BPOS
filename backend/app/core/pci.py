"""PCI-DSS Compliance Guard & Token-Only Payment Helpers.

Ensures raw cardholder data (PAN, CVV/CVC, Track 1/2, PIN blocks) is NEVER
accepted, logged, or persisted in the database. Only gateway-issued tokens
and non-sensitive masked metadata (last4, brand, expMonth, expYear) are allowed.
"""
from __future__ import annotations

import re
from typing import Any

FORBIDDEN_CARD_KEYS = frozenset({
    "pan",
    "cardnumber",
    "card_number",
    "cardno",
    "card_no",
    "cvv",
    "cvv2",
    "cvc",
    "cvc2",
    "cid",
    "securitycode",
    "security_code",
    "track1",
    "track2",
    "trackdata",
    "track_data",
    "pinblock",
    "pin_block",
    "rawcard",
    "raw_card",
})

_PAN_CANDIDATE_RE = re.compile(r"(?<!\d)(?:\d[\s-]?){13,19}(?!\d)")


class PciViolationError(ValueError):
    """Raised when raw cardholder data is detected in an API payload."""


def _luhn_check(digits: str) -> bool:
    if not digits.isdigit() or not (13 <= len(digits) <= 19):
        return False
    total = 0
    reverse = digits[::-1]
    for idx, ch in enumerate(reverse):
        n = int(ch)
        if idx % 2 == 1:
            n *= 2
            if n > 9:
                n -= 9
        total += n
    return total % 10 == 0


def contains_raw_pan(value: str) -> bool:
    """Return True if a string contains an unmasked Luhn-valid 13-19 digit PAN."""
    if not value or "*" in value or "X" in value.upper():
        return False
    for match in _PAN_CANDIDATE_RE.finditer(value):
        digits = re.sub(r"[\s-]", "", match.group(0))
        if _luhn_check(digits):
            return True
    return False


def assert_pci_compliant(payload: Any, path: str = "") -> None:
    """Recursively validate that payload contains no forbidden raw card fields or PANs."""
    if isinstance(payload, dict):
        for k, v in payload.items():
            norm_key = re.sub(r"[^a-z0-9]", "", str(k).lower())
            if norm_key in FORBIDDEN_CARD_KEYS and v not in (None, "", []):
                raise PciViolationError(
                    f"PCI-DSS violation: forbidden raw card field '{k}' must not be sent or stored; use gateway token instead."
                )
            assert_pci_compliant(v, f"{path}.{k}" if path else str(k))
    elif isinstance(payload, list):
        for idx, item in enumerate(payload):
            assert_pci_compliant(item, f"{path}[{idx}]")
    elif isinstance(payload, str):
        # Skip known safe IDs/tokens prefixed with tok_, pm_, pi_, cs_, sub_, ch_
        if payload.startswith(("tok_", "pm_", "pi_", "cs_", "sub_", "ch_", "cus_", "seti_")):
            return
        if contains_raw_pan(payload):
            raise PciViolationError(
                f"PCI-DSS violation: unmasked card number detected at '{path or 'payload'}'; store tokens only."
            )


def sanitize_card_metadata(data: dict[str, Any]) -> dict[str, Any]:
    """Extract only PCI-DSS safe tokenized card metadata."""
    assert_pci_compliant(data)
    last4_raw = str(data.get("last4") or "")
    last4 = re.sub(r"\D", "", last4_raw)[-4:] if last4_raw else None
    return {
        "token": data.get("token") or data.get("paymentMethodId") or data.get("providerReference"),
        "gateway": data.get("gateway") or data.get("provider"),
        "brand": data.get("brand") or data.get("cardBrand"),
        "last4": last4,
        "expMonth": data.get("expMonth"),
        "expYear": data.get("expYear"),
        "entryMode": data.get("entryMode"),
        "walletType": data.get("walletType"),
        "authCode": data.get("authCode"),
    }
