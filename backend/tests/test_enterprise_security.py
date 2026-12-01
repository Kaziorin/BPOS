"""Tests for Enterprise Security, GDPR/CCPA Legal Docs, Immutable Audit Chain, TOTP 2FA, Brute-Force Guard & Encrypted Backup."""
from __future__ import annotations

import pytest

from app.api.v1.audit.routers_audit import GENESIS_HASH, compute_audit_hash
from app.api.v1.auth.routers_security import (
    BruteForceGuard,
    compute_totp,
    generate_totp_secret,
    verify_totp_code,
)
from app.api.v1.compliance.routers_compliance import LEGAL_DOCUMENTS
from app.api.v1.system.routers_backup import decrypt_backup_bytes, encrypt_backup_bytes


def test_immutable_audit_chain_and_tamper_detection():
    h1 = compute_audit_hash(
        1, "tenant_1", "user_1", "SALE_VOID", "sale", "sale_100",
        '{"status":"PAID"}', '{"status":"VOID"}', GENESIS_HASH,
    )
    h2 = compute_audit_hash(
        2, "tenant_1", "user_2", "DISCOUNT_OVERRIDE", "sale", "sale_101",
        '{"discount":0}', '{"discount":150}', h1,
    )
    assert len(h1) == 64 and len(h2) == 64
    assert h1 != h2
    # Any modification breaks hash equality
    tampered = compute_audit_hash(
        2, "tenant_1", "user_2", "DISCOUNT_OVERRIDE", "sale", "sale_101",
        '{"discount":0}', '{"discount":999}', h1,
    )
    assert tampered != h2


def test_totp_2fa_generation_and_verification():
    secret = generate_totp_secret()
    fixed_ts = 1_700_000_000
    code = compute_totp(secret, for_time=fixed_ts)
    assert len(code) == 6 and code.isdigit()
    assert verify_totp_code(secret, code, for_time=fixed_ts) is True
    assert verify_totp_code(secret, "000000" if code != "000000" else "111111", for_time=fixed_ts) is False


def test_brute_force_guard_lockout_and_reset():
    guard = BruteForceGuard(max_attempts=3, window_seconds=60, lockout_seconds=300)
    t0 = 1000.0
    assert guard.is_locked("k1", now=t0) == (False, 0)
    assert guard.record_failure("k1", now=t0 + 1) is False
    assert guard.record_failure("k1", now=t0 + 2) is False
    assert guard.record_failure("k1", now=t0 + 3) is True
    locked, rem = guard.is_locked("k1", now=t0 + 10)
    assert locked is True and rem > 0

    guard.reset("k1")
    assert guard.is_locked("k1", now=t0 + 10) == (False, 0)


def test_encrypted_backup_roundtrip_and_tamper_detection():
    payload = b"CREATE TABLE sales (id VARCHAR(36) PRIMARY KEY); INSERT INTO sales VALUES ('s1');"
    encrypted = encrypt_backup_bytes(payload, "StrongDRPassphrase!2026")
    assert encrypted != payload
    decrypted = decrypt_backup_bytes(encrypted, "StrongDRPassphrase!2026")
    assert decrypted == payload

    with pytest.raises(ValueError):
        decrypt_backup_bytes(encrypted, "WrongPassphrase")


def test_gdpr_ccpa_legal_documents_present():
    assert {"privacy_policy", "terms_of_service", "dpa", "ccpa_notice"} <= set(LEGAL_DOCUMENTS.keys())
