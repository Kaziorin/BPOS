"""Add composite performance indexes for high-volume queries.

Revision ID: 0001_high_volume_indexes
Revises:
Create Date: 2026-12-01
"""
from typing import Sequence, Union
from alembic import op
from sqlalchemy import inspect, text

revision: str = "0001_high_volume_indexes"
down_revision: Union[str, Sequence[str], None] = None
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None

INDEXES = [
    ("ix_perf_products_tenant_name", "products", ["tenantId", "name"]),
    ("ix_perf_products_tenant_sku", "products", ["tenantId", "sku"]),
    ("ix_perf_products_tenant_barcode", "products", ["tenantId", "barcode"]),
    ("ix_perf_sales_tenant_created", "sales", ["tenantId", "createdAt"]),
    ("ix_perf_sales_tenant_invoice", "sales", ["tenantId", "invoiceNo"]),
    ("ix_perf_stock_tenant_wh_prod", "stock", ["tenantId", "warehouseId", "productId"]),
    ("ix_perf_movements_tenant_prod_created", "stock_movements", ["tenantId", "productId", "createdAt"]),
    ("ix_perf_ledger_tenant_acc_date", "ledger_entries", ["tenantId", "accountId", "entryDate"]),
]


def upgrade() -> None:
    bind = op.get_bind()
    insp = inspect(bind)
    tables = set(insp.get_table_names())
    for idx_name, tbl, cols in INDEXES:
        if tbl not in tables:
            continue
        existing = {ix["name"] for ix in insp.get_indexes(tbl)}
        if idx_name not in existing:
            cols_sql = ", ".join(f"`{c}`" for c in cols)
            bind.execute(text(f"CREATE INDEX `{idx_name}` ON `{tbl}` ({cols_sql})"))


def downgrade() -> None:
    bind = op.get_bind()
    insp = inspect(bind)
    tables = set(insp.get_table_names())
    for idx_name, tbl, _ in reversed(INDEXES):
        if tbl not in tables:
            continue
        existing = {ix["name"] for ix in insp.get_indexes(tbl)}
        if idx_name in existing:
            bind.execute(text(f"DROP INDEX `{idx_name}` ON `{tbl}`"))
