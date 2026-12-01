"""Tests for Super-Admin Billing Enforcement, Audited Support Impersonation & Reseller Commission Portal."""
from __future__ import annotations

from datetime import datetime, timedelta, timezone

from app.api.v1.saas.routers_enterprise_saas import (
    calculate_reseller_commission,
    evaluate_billing_lifecycle,
    start_support_impersonation,
)


def test_billing_lifecycle_active_grace_suspended():
    due = datetime(2026, 12, 1, 12, 0, tzinfo=timezone.utc)
    assert evaluate_billing_lifecycle(due, now=due - timedelta(days=1)) == "ACTIVE"
    assert evaluate_billing_lifecycle(due, now=due + timedelta(days=3), grace_days=7) == "GRACE_PERIOD"
    assert evaluate_billing_lifecycle(due, now=due + timedelta(days=8), grace_days=7) == "SUSPENDED"


def test_reseller_commission_precision():
    assert calculate_reseller_commission(99.00, 20.0) == 19.80
    assert calculate_reseller_commission(149.00, 15.5) == 23.10
    assert callable(start_support_impersonation)
