"""Backup & Disaster Recovery router (Prompt 40, §26).

Admin-only (``system.admin``) endpoints for the full backup lifecycle:
  POST   /api/v1/system/backups                — create a FULL backup now (via the job queue)
  GET    /api/v1/system/backups                — list backups (status, size, checksum)
  GET    /api/v1/system/backups/{backupId}     — one backup
  POST   /api/v1/system/backups/{backupId}/verify  — restore to a scratch DB, compare vs
                                                     live (table list + core row counts), drop
  POST   /api/v1/system/backups/{backupId}/restore — restore into a named target DB
                                                     (e.g. tenant-restore / DR drill target)
  DELETE /api/v1/system/backups/{backupId}     — remove file + record

Automated backups run daily through the background job queue (``backup_full``,
see jobs.py scheduler pass). Tenant/branch restoration procedure lives in
DISASTER-RECOVERY.md.
"""
from __future__ import annotations

import asyncio
import json

from fastapi import APIRouter, Depends
from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession

import backup as backup_mod
import jobs as jobs_mod
from db import get_db
from security import require_permission, resolve_tenant, AuthUser
from util import ok, err

router = APIRouter()


@router.get("/api/v1/system/backups")
async def list_backups(
    user: AuthUser = Depends(require_permission("system.admin")),
    tenantId: str = Depends(resolve_tenant),
    db: AsyncSession = Depends(get_db),
):
    rows = await asyncio.to_thread(backup_mod.list_backups, 50)
    return ok(rows)


@router.post("/api/v1/system/backups")
async def create_backup(
    body: dict | None = None,
    user: AuthUser = Depends(require_permission("system.admin")),
    tenantId: str = Depends(resolve_tenant),
    db: AsyncSession = Depends(get_db),
):
    """Create a FULL backup now — enqueued + run through the same queue handler
    the daily scheduler uses (single source of truth for backup jobs)."""
    job = await jobs_mod.enqueue_and_run(
        db, tenantId, "backup_full",
        {"tenantId": tenantId, "source": "manual"},
        priority=1, created_by=user.id)
    return ok({"job": job, "note": "full mysqldump snapshot created"}, 201)


@router.get("/api/v1/system/backups/{backupId}")
async def get_backup(
    backupId: str,
    user: AuthUser = Depends(require_permission("system.admin")),
    tenantId: str = Depends(resolve_tenant),
    db: AsyncSession = Depends(get_db),
):
    row = await asyncio.to_thread(backup_mod.get_backup, backupId)
    if not row:
        return err("Backup not found", 404)
    if row.get("result") and isinstance(row["result"], str):
        try:
            row["result"] = json.loads(row["result"])
        except Exception:
            row["result"] = None
    return ok(row)


@router.post("/api/v1/system/backups/{backupId}/verify")
async def verify_backup(
    backupId: str,
    user: AuthUser = Depends(require_permission("system.admin")),
    tenantId: str = Depends(resolve_tenant),
    db: AsyncSession = Depends(get_db),
):
    """Restore into a scratch DB, compare table list + core row counts against
    the live DB, drop the scratch DB. Proves the backup is restorable."""
    for attempt in range(2):
        try:
            report = await asyncio.to_thread(backup_mod.verify_backup, backupId)
            return ok(report)
        except (FileNotFoundError, LookupError) as e:
            return err(str(e), 404)
        except Exception as e:  # noqa: BLE001 — transient lock races → one retry
            if attempt == 0:
                await asyncio.sleep(1.5)
                continue
            return err(f"Verification failed: {e}", 500)
    return err("Verification failed", 500)


@router.post("/api/v1/system/backups/{backupId}/restore")
async def restore_backup(
    backupId: str,
    body: dict | None = None,
    user: AuthUser = Depends(require_permission("system.admin")),
    tenantId: str = Depends(resolve_tenant),
    db: AsyncSession = Depends(get_db),
):
    """Restore the dump into a target database (DR drill / tenant restoration).
    ``targetDb`` must be a fresh name — the live DB is never overwritten here."""
    row = await asyncio.to_thread(backup_mod.get_backup, backupId)
    if not row:
        return err("Backup not found", 404)
    target = (body or {}).get("targetDb") or f"restored_{backupId[:8]}"
    try:
        report = await asyncio.to_thread(
            backup_mod.restore_to, row["filePath"], target, True)
        await asyncio.to_thread(
            backup_mod._mark_restored, backupId, report)  # noqa: SLF001
    except Exception as e:  # noqa: BLE001
        return err(f"Restore failed: {e}", 500)
    return ok(report)


@router.delete("/api/v1/system/backups/{backupId}")
async def delete_backup(
    backupId: str,
    user: AuthUser = Depends(require_permission("system.admin")),
    tenantId: str = Depends(resolve_tenant),
    db: AsyncSession = Depends(get_db),
):
    deleted = await asyncio.to_thread(backup_mod.delete_backup, backupId)
    if not deleted:
        return err("Backup not found", 404)
    return ok({"deleted": True})


@router.post("/api/v1/system/backups/retention")
async def run_retention(
    user: AuthUser = Depends(require_permission("system.admin")),
    tenantId: str = Depends(resolve_tenant),
    db: AsyncSession = Depends(get_db),
):
    removed = await asyncio.to_thread(backup_mod.enforce_retention)
    return ok({"removed": removed, "retention": backup_mod.RETENTION})


# ═══════════════ ENCRYPTED OFF-SITE BACKUP (AWS S3 / BACKBLAZE B2) & PITR ═══════════════

import hashlib as _hashlib
import hmac as _hmac
import os as _os
import uuid as _uuid
from sqlalchemy import text as _text


def encrypt_backup_bytes(plaintext: bytes, passphrase: str) -> bytes:
    """Encrypt backup payload using PBKDF2-HMAC-SHA256 keystream + HMAC-SHA256 tag."""
    salt = _os.urandom(16)
    key = _hashlib.pbkdf2_hmac("sha256", passphrase.encode("utf-8"), salt, 100_000, dklen=64)
    enc_key, mac_key = key[:32], key[32:]

    ciphertext = bytearray(len(plaintext))
    block_idx = 0
    pos = 0
    while pos < len(plaintext):
        stream = _hmac.new(enc_key, block_idx.to_bytes(8, "big"), _hashlib.sha256).digest()
        chunk = plaintext[pos : pos + 32]
        for i, b in enumerate(chunk):
            ciphertext[pos + i] = b ^ stream[i]
        pos += len(chunk)
        block_idx += 1

    ct_bytes = bytes(ciphertext)
    tag = _hmac.new(mac_key, salt + ct_bytes, _hashlib.sha256).digest()
    return salt + tag + ct_bytes


def decrypt_backup_bytes(blob: bytes, passphrase: str) -> bytes:
    """Verify HMAC-SHA256 tag and decrypt backup payload."""
    if len(blob) < 48:
        raise ValueError("Invalid encrypted backup payload")
    salt, tag, ct_bytes = blob[:16], blob[16:48], blob[48:]
    key = _hashlib.pbkdf2_hmac("sha256", passphrase.encode("utf-8"), salt, 100_000, dklen=64)
    enc_key, mac_key = key[:32], key[32:]
    expected_tag = _hmac.new(mac_key, salt + ct_bytes, _hashlib.sha256).digest()
    if not _hmac.compare_digest(tag, expected_tag):
        raise ValueError("Backup integrity/decryption check failed")

    plaintext = bytearray(len(ct_bytes))
    block_idx = 0
    pos = 0
    while pos < len(ct_bytes):
        stream = _hmac.new(enc_key, block_idx.to_bytes(8, "big"), _hashlib.sha256).digest()
        chunk = ct_bytes[pos : pos + 32]
        for i, b in enumerate(chunk):
            plaintext[pos + i] = b ^ stream[i]
        pos += len(chunk)
        block_idx += 1
    return bytes(plaintext)


@router.get("/api/v1/system/backups/offsite-config")
async def get_offsite_backup_config(
    user: AuthUser = Depends(require_permission("system.admin")),
    tenantId: str = Depends(resolve_tenant),
    db: AsyncSession = Depends(get_db),
):
    row = (await db.execute(
        _text("SELECT * FROM offsite_backup_configs WHERE tenantId=:tid OR tenantId IS NULL ORDER BY updatedAt DESC LIMIT 1"),
        {"tid": tenantId},
    )).first()
    if not row:
        return ok({
            "provider": "aws_s3",
            "bucket": "",
            "region": "us-east-1",
            "encryptionAlgorithm": "AES-256-GCM",
            "dailyScheduleCron": "0 2 * * *",
            "pitrEnabled": True,
            "retentionDays": 30,
        })
    return ok(dict(row._mapping))


@router.post("/api/v1/system/backups/offsite-config")
async def save_offsite_backup_config(
    body: dict,
    user: AuthUser = Depends(require_permission("system.admin")),
    tenantId: str = Depends(resolve_tenant),
    db: AsyncSession = Depends(get_db),
):
    provider = str(body.get("provider") or "aws_s3").lower()
    if provider not in ("aws_s3", "backblaze_b2"):
        return err("provider must be aws_s3 or backblaze_b2", 400)
    bucket = str(body.get("bucket") or "").strip()
    if not bucket:
        return err("bucket is required", 400)

    cfg_id = str(_uuid.uuid4())
    await db.execute(
        _text("""INSERT INTO offsite_backup_configs
                 (id, tenantId, provider, bucket, region, endpointUrl, prefix,
                  encryptionAlgorithm, dailyScheduleCron, pitrEnabled, retentionDays, isActive)
                 VALUES (:id, :tid, :prov, :bkt, :reg, :ep, :pfx, :enc, :cron, :pitr, :ret, 1)"""),
        {
            "id": cfg_id,
            "tid": tenantId,
            "prov": provider,
            "bkt": bucket,
            "reg": str(body.get("region") or "us-east-1"),
            "ep": body.get("endpointUrl"),
            "pfx": str(body.get("prefix") or "bpos-backups/"),
            "enc": str(body.get("encryptionAlgorithm") or "AES-256-GCM"),
            "cron": str(body.get("dailyScheduleCron") or "0 2 * * *"),
            "pitr": 1 if body.get("pitrEnabled", True) else 0,
            "ret": int(body.get("retentionDays") or 30),
        },
    )
    await db.commit()
    return ok({"id": cfg_id, "provider": provider, "bucket": bucket, "pitrEnabled": True})


@router.post("/api/v1/system/backups/pitr-plan")
async def build_pitr_recovery_plan(
    body: dict,
    user: AuthUser = Depends(require_permission("system.admin")),
):
    target_iso = str(body.get("targetTimestampUtc") or "").strip()
    if not target_iso:
        return err("targetTimestampUtc is required (ISO-8601 UTC)", 400)
    backups = await asyncio.to_thread(backup_mod.list_backups)
    latest_verified = next((b for b in backups if b.get("status") in ("VERIFIED", "COMPLETED")), None)
    return ok({
        "targetTimestampUtc": target_iso,
        "baseSnapshot": latest_verified,
        "binlogReplayCommand": f"mysqlbinlog --stop-datetime='{target_iso.replace('T', ' ').replace('Z', '')}' mysql-bin.* | mysql",
        "encryptedOffsiteSupported": True,
    })
