"""Security Hardening: 2FA/MFA (TOTP RFC 6238), Role-Based POS PIN Lock & Brute-Force Protection."""
from __future__ import annotations

import base64
import hashlib
import hmac
import json
import secrets
import struct
import time
import uuid
from collections import defaultdict
from typing import Any

from fastapi import APIRouter, Depends, Request
from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession

from db import get_db
from security import AuthUser, hash_password, require_auth, resolve_tenant, sign_token, verify_password
from util import err, ok

router = APIRouter()


# ═══════════════ BRUTE-FORCE PROTECTION ═══════════════

class BruteForceGuard:
    """Sliding-window failed attempt tracker with temporary lockout."""

    def __init__(self, max_attempts: int = 5, window_seconds: int = 300, lockout_seconds: int = 900):
        self.max_attempts = max_attempts
        self.window_seconds = window_seconds
        self.lockout_seconds = lockout_seconds
        self._failures: dict[str, list[float]] = defaultdict(list)
        self._locked_until: dict[str, float] = {}

    def is_locked(self, key: str, now: float | None = None) -> tuple[bool, int]:
        ts = now if now is not None else time.time()
        until = self._locked_until.get(key, 0.0)
        if until > ts:
            return True, int(until - ts)
        if key in self._locked_until:
            del self._locked_until[key]
        return False, 0

    def record_failure(self, key: str, now: float | None = None) -> bool:
        ts = now if now is not None else time.time()
        cutoff = ts - self.window_seconds
        attempts = [t for t in self._failures[key] if t > cutoff]
        attempts.append(ts)
        self._failures[key] = attempts
        if len(attempts) >= self.max_attempts:
            self._locked_until[key] = ts + self.lockout_seconds
            return True
        return False

    def reset(self, key: str) -> None:
        self._failures.pop(key, None)
        self._locked_until.pop(key, None)


BRUTE_FORCE_GUARD = BruteForceGuard()


# ═══════════════ RFC 6238 TOTP (2FA / MFA) ═══════════════

def generate_totp_secret(length_bytes: int = 20) -> str:
    return base64.b32encode(secrets.token_bytes(length_bytes)).decode("ascii").rstrip("=")


def compute_totp(secret_b32: str, for_time: int | None = None, step: int = 30, digits: int = 6) -> str:
    padded = secret_b32.upper() + "=" * ((8 - len(secret_b32) % 8) % 8)
    key = base64.b32decode(padded, casefold=True)
    counter = int((for_time if for_time is not None else time.time()) // step)
    msg = struct.pack(">Q", counter)
    digest = hmac.new(key, msg, hashlib.sha1).digest()
    offset = digest[-1] & 0x0F
    code_int = (struct.unpack(">I", digest[offset : offset + 4])[0] & 0x7FFFFFFF) % (10 ** digits)
    return str(code_int).zfill(digits)


def verify_totp_code(secret_b32: str, code: str, window: int = 1, for_time: int | None = None) -> bool:
    clean = str(code or "").strip()
    if not clean.isdigit():
        return False
    now = int(for_time if for_time is not None else time.time())
    for delta in range(-window, window + 1):
        if hmac.compare_digest(compute_totp(secret_b32, for_time=now + delta * 30), clean):
            return True
    return False


@router.post("/api/v1/auth/mfa/setup")
async def setup_mfa(
    db: AsyncSession = Depends(get_db),
    user: AuthUser = Depends(require_auth),
):
    tid = resolve_tenant(user)
    secret = generate_totp_secret()
    backup_codes = [secrets.token_hex(4).upper() for _ in range(8)]
    hashed_codes = [hash_password(c) for c in backup_codes]

    await db.execute(
        text("""INSERT INTO user_mfa_settings (userId, tenantId, totpSecret, isEnabled, backupCodesJson)
                VALUES (:uid, :tid, :sec, 0, :bc)
                ON DUPLICATE KEY UPDATE totpSecret=:sec, isEnabled=0, backupCodesJson=:bc"""),
        {"uid": user.id, "tid": tid, "sec": secret, "bc": json.dumps(hashed_codes)},
    )
    await db.commit()
    otpauth_uri = f"otpauth://totp/SalePay:{user.email or user.id}?secret={secret}&issuer=SalePay"
    return ok({
        "secret": secret,
        "otpauthUri": otpauth_uri,
        "backupCodes": backup_codes,
        "isEnabled": False,
    })


@router.post("/api/v1/auth/mfa/enable")
async def enable_mfa(
    body: dict[str, Any],
    db: AsyncSession = Depends(get_db),
    user: AuthUser = Depends(require_auth),
):
    code = str(body.get("code") or "")
    row = (await db.execute(
        text("SELECT totpSecret FROM user_mfa_settings WHERE userId=:uid"),
        {"uid": user.id},
    )).first()
    if not row:
        return err("MFA is not initialized. Call /mfa/setup first.", 400)
    if not verify_totp_code(row[0], code):
        return err("Invalid TOTP verification code", 400)

    await db.execute(
        text("UPDATE user_mfa_settings SET isEnabled=1 WHERE userId=:uid"),
        {"uid": user.id},
    )
    await db.commit()
    return ok({"isEnabled": True, "message": "2FA/MFA enabled successfully"})


@router.post("/api/v1/auth/mfa/verify")
async def verify_mfa(
    body: dict[str, Any],
    request: Request,
    db: AsyncSession = Depends(get_db),
    user: AuthUser = Depends(require_auth),
):
    guard_key = f"mfa:{user.id}:{request.client.host if request.client else 'unknown'}"
    locked, rem = BRUTE_FORCE_GUARD.is_locked(guard_key)
    if locked:
        return err(f"Too many failed MFA attempts. Try again in {rem}s", 429)

    row = (await db.execute(
        text("SELECT totpSecret, isEnabled FROM user_mfa_settings WHERE userId=:uid"),
        {"uid": user.id},
    )).first()
    if not row or not row[1]:
        return err("MFA is not enabled for this user", 400)

    code = str(body.get("code") or "")
    if not verify_totp_code(row[0], code):
        BRUTE_FORCE_GUARD.record_failure(guard_key)
        return err("Invalid MFA code", 401)

    BRUTE_FORCE_GUARD.reset(guard_key)
    return ok({"verified": True})


@router.post("/api/v1/auth/mfa/disable")
async def disable_mfa(
    body: dict[str, Any],
    db: AsyncSession = Depends(get_db),
    user: AuthUser = Depends(require_auth),
):
    code = str(body.get("code") or "")
    row = (await db.execute(
        text("SELECT totpSecret FROM user_mfa_settings WHERE userId=:uid"),
        {"uid": user.id},
    )).first()
    if row and row[0] and not verify_totp_code(row[0], code):
        return err("Invalid TOTP code to disable MFA", 401)

    await db.execute(
        text("UPDATE user_mfa_settings SET isEnabled=0 WHERE userId=:uid"),
        {"uid": user.id},
    )
    await db.commit()
    return ok({"isEnabled": False})


# ═══════════════ ROLE-BASED POS PIN LOCK (CASHIER SWITCHING) ═══════════════

@router.post("/api/v1/auth/pin/set")
async def set_pos_pin(
    body: dict[str, Any],
    db: AsyncSession = Depends(get_db),
    user: AuthUser = Depends(require_auth),
):
    tid = resolve_tenant(user)
    pin = str(body.get("pin") or "").strip()
    if not pin.isdigit() or not (4 <= len(pin) <= 8):
        return err("PIN must be 4 to 8 digits", 400)

    target_user_id = str(body.get("userId") or user.id)
    role_code = str(body.get("roleCode") or user.role or "CASHIER").upper()
    pin_hash = hash_password(pin)

    await db.execute(
        text("""INSERT INTO user_pos_pins (userId, tenantId, pinHash, roleCode, isActive)
                VALUES (:uid, :tid, :ph, :rc, 1)
                ON DUPLICATE KEY UPDATE pinHash=:ph, roleCode=:rc, isActive=1"""),
        {"uid": target_user_id, "tid": tid, "ph": pin_hash, "rc": role_code},
    )
    await db.commit()
    return ok({"userId": target_user_id, "roleCode": role_code, "pinConfigured": True})


@router.post("/api/v1/auth/pin/switch")
async def switch_cashier_by_pin(
    body: dict[str, Any],
    request: Request,
    db: AsyncSession = Depends(get_db),
    user: AuthUser = Depends(require_auth),
):
    tid = resolve_tenant(user)
    guard_key = f"pin:{tid}:{request.client.host if request.client else 'pos'}"
    locked, rem = BRUTE_FORCE_GUARD.is_locked(guard_key)
    if locked:
        return err(f"POS PIN locked due to repeated failures. Retry in {rem}s", 429)

    pin = str(body.get("pin") or "").strip()
    if not pin:
        return err("PIN is required", 400)

    rows = (await db.execute(
        text("""SELECT p.userId, p.pinHash, p.roleCode, u.email, u.name, u.branchId
                FROM user_pos_pins p
                JOIN users u ON u.id = p.userId
                WHERE p.tenantId=:tid AND p.isActive=1"""),
        {"tid": tid},
    )).fetchall()

    matched = None
    for r in rows:
        if verify_password(pin, r[1]):
            matched = r
            break

    if not matched:
        BRUTE_FORCE_GUARD.record_failure(guard_key)
        return err("Invalid cashier PIN", 401)

    BRUTE_FORCE_GUARD.reset(guard_key)
    cashier_id, _ph, role_code, email, name, branch_id = matched
    new_token = sign_token({
        "userId": cashier_id,
        "tenantId": tid,
        "email": email,
        "role": role_code,
        "branchId": branch_id,
        "posPinSwitch": True,
    }, days=1)

    return ok({
        "token": new_token,
        "cashier": {
            "id": cashier_id,
            "name": name,
            "email": email,
            "role": role_code,
            "branchId": branch_id,
        },
    })
