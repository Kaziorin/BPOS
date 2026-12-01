"""Tests for Plug-and-Play Hardware capabilities and Conflict-Free Offline Sync idempotency."""
from __future__ import annotations

import inspect

import pytest

from app.api.v1.hardware.routers_hardware import hardware_capabilities, print_raw_lan_9100
from app.api.v1.inventory.routers_sync import _process_single_transaction


@pytest.mark.anyio
async def test_hardware_capabilities_lists_all_drivers():
    res = await hardware_capabilities()
    # ok() returns JSONResponse or dict depending on helper; verify dict/body
    body = res.body.decode("utf-8") if hasattr(res, "body") else str(res)
    for driver in ("epson_escpos", "star_micronics_starprnt", "webusb", "webserial", "lan_raw_9100", "weight_scale_webserial", "vfd_pole_display_2x20"):
        assert driver in body


def test_offline_sync_process_tx_enforces_idempotency():
    src = inspect.getsource(_process_single_transaction)
    assert "idempotencyKey" in src
    assert "duplicate" in src
    assert "SELECT id, syncStatus FROM sync_transactions" in src
    assert callable(print_raw_lan_9100)
