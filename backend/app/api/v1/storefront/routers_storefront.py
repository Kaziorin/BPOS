"""Storefront Public API Router for E-Commerce Application.

Provides public storefront access for online customers:
- Store info & Configuration
- Product catalog, search & filtering
- Categories & Brands
- Cart checkout & Stock reservation
- Order tracking
- Customer authentication & Order history
"""
from __future__ import annotations

import json
import uuid
import time
from datetime import datetime, timezone, timedelta
from typing import Optional

from fastapi import APIRouter, Depends, Query, Header, HTTPException, Request
from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession

from db import get_db
from security import resolve_tenant, sign_token, hash_password, verify_password, JWT_SECRET, require_auth, AuthUser
from util import ok, err, rows_to_dicts, paginate_params, gen_no, ApiJSONResponse
import jwt

router = APIRouter(prefix="/api/v1/storefront", tags=["Storefront"])


def _uid() -> str:
    return str(uuid.uuid4())


_VERTICAL_SKU_PREFIXES: dict[str, tuple[str, ...]] = {
    "RETAIL": ("RET-",),
    "RESTAURANT": ("RST-", "REST-", "FD-", "FOOD-", "CAFE-"),
    "GROCERY": ("GRC-",),
    "PHARMACY": ("PHM-", "PH-", "MED-", "RX-"),
    "WHOLESALE": ("WHS-", "WH-"),
    "BAKERY": ("BAK-",),
    "SALON": ("SLN-", "SAL-", "SRV-"),
    "REPAIR": ("RPR-", "REP-"),
    "MANUFACTURING": ("MFG-",),
    "FRANCHISE": ("FR-", "FRN-"),
}

_VERTICAL_CATEGORY_TAGS: dict[str, tuple[str, ...]] = {
    "RETAIL": ("retail",),
    "RESTAURANT": ("restaurant",),
    "GROCERY": ("grocery",),
    "PHARMACY": ("pharmacy",),
    "WHOLESALE": ("wholesale",),
    "BAKERY": ("bakery",),
    "SALON": ("salon", "salon_service"),
    "REPAIR": ("repair",),
    "MANUFACTURING": ("manufacturing",),
    "FRANCHISE": ("franchise",),
}


def _normalize_vertical_key(raw: str) -> str:
    upper = (raw or "").strip().upper()
    if not upper:
        return ""
    for key in _VERTICAL_SKU_PREFIXES:
        if key in upper:
            return key
    return upper


def _build_vertical_filter(
    eff_bt: str,
    tenant_bt: str,
    params: dict,
    prod_alias: str = "p",
    cat_alias: str = "c",
) -> tuple[str, str]:
    """
    Returns (product_where_sql, category_where_sql) for a normalized business vertical.
    Strictly excludes products belonging to other POS verticals by SKU prefix so
    shared category names (e.g. Beverages, Accessories, Tools) only show items
    matching the active POS industry.
    """
    bt = _normalize_vertical_key(eff_bt)
    if bt not in _VERTICAL_SKU_PREFIXES:
        return "", ""

    own_prefixes = _VERTICAL_SKU_PREFIXES[bt]
    other_prefixes: list[str] = []
    for k, prefs in _VERTICAL_SKU_PREFIXES.items():
        if k != bt:
            other_prefixes.extend(prefs)

    cat_tags = _VERTICAL_CATEGORY_TAGS.get(bt, (bt.lower(),))
    cat_likes = []
    for idx, tag in enumerate(cat_tags):
        pkey = f"_v_ctag_{idx}"
        params[pkey] = f'%"{tag}"%'
        cat_likes.append(f"LOWER(COALESCE({cat_alias}.businessTypes, '')) LIKE :{pkey}")
    # Also match comma-separated legacy values e.g. 'RESTAURANT,BAKERY'
    pkey_plain = "_v_cplain"
    params[pkey_plain] = f"%{bt.lower()}%"
    cat_likes.append(
        f"(COALESCE({cat_alias}.businessTypes, '') NOT LIKE '[%' AND LOWER(COALESCE({cat_alias}.businessTypes, '')) LIKE :{pkey_plain})"
    )
    cat_tag_sql = "(" + " OR ".join(cat_likes) + ")"

    own_sku_parts = []
    for idx, pref in enumerate(own_prefixes):
        pkey = f"_v_opref_{idx}"
        params[pkey] = f"{pref}%"
        own_sku_parts.append(f"UPPER(COALESCE({prod_alias}.sku, '')) LIKE :{pkey}")
    own_sku_sql = "(" + " OR ".join(own_sku_parts) + ")"

    other_sku_parts = []
    for idx, pref in enumerate(other_prefixes):
        pkey = f"_v_xpref_{idx}"
        params[pkey] = f"{pref}%"
        other_sku_parts.append(f"UPPER(COALESCE({prod_alias}.sku, '')) NOT LIKE :{pkey}")
    not_other_sku_sql = " AND ".join(other_sku_parts)

    params["_v_pt"] = bt.lower()
    untagged_fallback = ""
    if _normalize_vertical_key(tenant_bt) == bt:
        untagged_fallback = (
            f" OR ({cat_alias}.id IS NULL OR COALESCE({cat_alias}.businessTypes, '') IN ('', '[]'))"
        )

    product_where = (
        f"({not_other_sku_sql}) AND ("
        f"{own_sku_sql}"
        f" OR LOWER(COALESCE({prod_alias}.productType, '')) = :_v_pt"
        f" OR {cat_tag_sql}"
        f"{untagged_fallback}"
        f")"
    )
    return product_where, cat_tag_sql


ECOMMERCE_MODULE_CODES = {"ecommerce", "website_builder", "ecommerce_sync", "website_module"}


async def _is_storefront_enabled_for_tenant(db: AsyncSession, tenant_id: str) -> bool:
    from app.api.v1.saas.entitlements import get_tenant_subscription_payload

    sub = await get_tenant_subscription_payload(db, tenant_id)
    status_upper = str(sub.get("status") or "").strip().upper()
    if sub.get("isExpired") or status_upper not in ("ACTIVE", "TRIAL", "TRIALING"):
        return False
    enabled = {str(m).strip().lower() for m in (sub.get("enabledModules") or [])}
    return bool(enabled & ECOMMERCE_MODULE_CODES)


async def require_ecommerce_admin(
    user: AuthUser = Depends(require_auth),
    tenantId: str = Depends(resolve_tenant),
    db: AsyncSession = Depends(get_db),
) -> AuthUser:
    email = (user.email or "").strip().lower()
    role_lower = (user.roleName or user.role or "").strip().lower()
    if email == "admin@gmail.com" or role_lower in ("super admin", "superadmin", "system admin", "super administrator"):
        return user
    active_tenant = user.tenantId or tenantId
    if not await _is_storefront_enabled_for_tenant(db, active_tenant):
        raise HTTPException(
            status_code=403,
            detail="E-Commerce add-on is not enabled for your active subscription.",
        )
    return user


DEFAULT_DELIVERY_METHODS = [
    {"id": "INSIDE_DHAKA", "name": "Inside Dhaka", "cost": 60, "eta": "1-2 Days"},
    {"id": "OUTSIDE_DHAKA", "name": "Outside Dhaka", "cost": 120, "eta": "2-4 Days"},
]


async def _get_ecommerce_store_settings(db: AsyncSession, tenant_id: str) -> dict:
    row = (await db.execute(
        text("SELECT value FROM tenant_settings WHERE tenantId=:t AND settingKey='ecommerce_store_settings' LIMIT 1"),
        {"t": tenant_id},
    )).first()
    data: dict = {}
    if row and row[0]:
        try:
            parsed = json.loads(row[0]) if isinstance(row[0], str) else row[0]
            if isinstance(parsed, dict):
                data = parsed
        except Exception:
            data = {}

    delivery_methods = data.get("deliveryMethods")
    if not isinstance(delivery_methods, list) or len(delivery_methods) == 0:
        delivery_methods = DEFAULT_DELIVERY_METHODS

    cancel_minutes = data.get("cancelWindowMinutes")
    try:
        cancel_minutes = max(0, int(cancel_minutes)) if cancel_minutes is not None else 15
    except Exception:
        cancel_minutes = 15

    logo_url = str(data.get("logoUrl") or "").strip()
    if not logo_url:
        theme_row = (await db.execute(
            text("SELECT value FROM tenant_settings WHERE tenantId=:t AND settingKey='ecommerce_builder_theme' LIMIT 1"),
            {"t": tenant_id},
        )).first()
        if theme_row and theme_row[0]:
            try:
                t_obj = json.loads(theme_row[0]) if isinstance(theme_row[0], str) else theme_row[0]
                if isinstance(t_obj, dict):
                    logo_url = str(t_obj.get("headerLogo") or "").strip()
            except Exception:
                pass

    return {
        "logoUrl": logo_url,
        "deliveryMethods": delivery_methods,
        "cancelWindowMinutes": cancel_minutes,
    }


# ─────────────────────────────────────────────────────────────────────────────
# 1. STORE CONFIG & META
# ─────────────────────────────────────────────────────────────────────────────

@router.get("/config")
async def get_store_config(
    tenantId: str = Depends(resolve_tenant),
    db: AsyncSession = Depends(get_db),
):
    """Returns store metadata, business type, branding, contact info."""
    tenant = (await db.execute(
        text("SELECT id, name, slug, businessType, contactPhone, contactEmail, currency FROM tenants WHERE id=:t"),
        {"t": tenantId}
    )).first()

    if not tenant:
        return err("Store not found", 404)

    t_dict = dict(tenant._mapping) if hasattr(tenant, "_mapping") else {
        "id": tenant[0], "name": tenant[1], "slug": tenant[2],
        "businessType": tenant[3] if len(tenant) > 3 else "RETAIL",
        "phone": tenant[4] if len(tenant) > 4 else "",
        "email": tenant[5] if len(tenant) > 5 else "",
        "currency": tenant[6] if len(tenant) > 6 else "BDT"
    }
    t_dict["phone"] = t_dict.get("contactPhone") or t_dict.get("phone") or ""
    t_dict["email"] = t_dict.get("contactEmail") or t_dict.get("email") or ""

    # Fetch tenant settings if any
    settings_rows = rows_to_dicts(
        (await db.execute(text("SELECT settingKey, value FROM tenant_settings WHERE tenantId=:t"), {"t": tenantId})).fetchall()
    )
    store_settings = {r["settingKey"]: r["value"] for r in settings_rows}

    # Fetch active categories count
    cat_count = (await db.execute(
        text("SELECT COUNT(*) FROM categories WHERE tenantId=:t"), {"t": tenantId}
    )).scalar() or 0

    # Fetch active products count
    prod_count = (await db.execute(
        text("SELECT COUNT(*) FROM products WHERE tenantId=:t AND status='ACTIVE'"), {"t": tenantId}
    )).scalar() or 0

    store_cfg = await _get_ecommerce_store_settings(db, tenantId)
    ecommerce_enabled = await _is_storefront_enabled_for_tenant(db, tenantId)

    return ok({
        "tenant": t_dict,
        "businessType": t_dict.get("businessType") or "RETAIL",
        "ecommerceEnabled": ecommerce_enabled,
        "settings": store_settings,
        "totalCategories": cat_count,
        "totalProducts": prod_count,
        "supportedPaymentMethods": ["COD", "BKASH", "NAGAD", "CARD", "BANK_TRANSFER"],
        "deliveryMethods": store_cfg["deliveryMethods"],
        "cancelWindowMinutes": store_cfg["cancelWindowMinutes"],
    })


# ─────────────────────────────────────────────────────────────────────────────
# 2. CATEGORIES & BRANDS
# ─────────────────────────────────────────────────────────────────────────────

@router.get("/categories")
async def list_storefront_categories(
    businessType: str = "",
    tenantId: str = Depends(resolve_tenant),
    db: AsyncSession = Depends(get_db),
):
    """Returns categories tree with product count, optionally scoped by business vertical."""
    params: dict = {"t": tenantId}
    prod_join_extra = ""
    cat_where = "c.tenantId = :t"
    having_clause = ""

    eff_bt = _normalize_vertical_key(businessType)
    if eff_bt in _VERTICAL_SKU_PREFIXES:
        t_row = (await db.execute(text("SELECT businessType FROM tenants WHERE id=:t"), {"t": tenantId})).first()
        tenant_bt = (t_row[0] if t_row and t_row[0] else "").strip().upper()
        prod_v_where, cat_v_where = _build_vertical_filter(eff_bt, tenant_bt, params, "p", "c")
        prod_join_extra = (
            f" AND LOWER(COALESCE(p.productType, '')) NOT LIKE '%raw%'"
            f" AND LOWER(COALESCE(p.productType, '')) NOT LIKE '%ingredient%'"
            f" AND LOWER(COALESCE(p.productType, '')) NOT LIKE '%material%'"
            f" AND UPPER(p.sku) NOT LIKE 'BAK-RAW-%' AND UPPER(p.sku) NOT LIKE 'BAK-DRY-%'"
            f" AND ({prod_v_where})"
        )
        cat_where += f" AND ({cat_v_where})"
        having_clause = "HAVING COUNT(p.id) > 0"

    rows = rows_to_dicts(
        (await db.execute(
            text(
                f"SELECT c.id, c.name, c.description, c.parentId, c.status, "
                f"COUNT(p.id) AS productCount "
                f"FROM categories c "
                f"LEFT JOIN products p ON p.categoryId = c.id AND p.status='ACTIVE'{prod_join_extra} "
                f"WHERE {cat_where} "
                f"GROUP BY c.id, c.name, c.description, c.parentId, c.status "
                f"{having_clause} "
                f"ORDER BY c.name ASC"
            ),
            params,
        )).fetchall()
    )

    # Build tree
    parents = [r for r in rows if not r.get("parentId")]
    child_map: dict[str, list] = {}
    for r in rows:
        pid = r.get("parentId")
        if pid:
            child_map.setdefault(pid, []).append(r)

    for p in parents:
        p["subCategories"] = child_map.get(p["id"], [])

    return ok(parents)


@router.get("/brands")
async def list_storefront_brands(
    tenantId: str = Depends(resolve_tenant),
    db: AsyncSession = Depends(get_db),
):
    rows = rows_to_dicts(
        (await db.execute(
            text(
                "SELECT b.id, b.name, b.status, COUNT(p.id) AS productCount "
                "FROM brands b "
                "LEFT JOIN products p ON p.brandId = b.id AND p.status='ACTIVE' "
                "WHERE b.tenantId = :t "
                "GROUP BY b.id, b.name, b.status "
                "ORDER BY b.name ASC"
            ),
            {"t": tenantId}
        )).fetchall()
    )
    return ok(rows)


# ─────────────────────────────────────────────────────────────────────────────
# 2.1 PROMOTIONS & DEALS (SYNCED WITH POS ADMIN)
# ─────────────────────────────────────────────────────────────────────────────

@router.get("/promotions")
async def list_storefront_promotions(
    tenantId: str = Depends(resolve_tenant),
    db: AsyncSession = Depends(get_db),
):
    """Retrieve active promotional campaigns and coupon vouchers for storefront banners."""
    promos = []
    try:
        promo_rows = rows_to_dicts(
            (await db.execute(
                text(
                    "SELECT id, name, description, type, value, min_qty, minAmount, maxDiscount, "
                    "validFrom, validTo, priority, isActive "
                    "FROM promotions "
                    "WHERE tenantId = :t AND isActive = 1 "
                    "AND (validTo IS NULL OR validTo >= CURDATE()) "
                    "ORDER BY priority DESC, createdAt DESC LIMIT 20"
                ),
                {"t": tenantId}
            )).fetchall()
        )
        promos = promo_rows
    except Exception as e:
        # Fallback or log if table structure varies
        pass

    coupons = []
    try:
        coupon_rows = rows_to_dicts(
            (await db.execute(
                text(
                    "SELECT id, code, discountType, discountValue, minOrderAmount, maxDiscountAmount, "
                    "startDate, endDate, usageLimit, usageCount, status "
                    "FROM coupons "
                    "WHERE tenantId = :t AND (status = 'ACTIVE' OR status = 1) "
                    "AND (endDate IS NULL OR endDate >= CURDATE()) "
                    "ORDER BY createdAt DESC LIMIT 20"
                ),
                {"t": tenantId}
            )).fetchall()
        )
        coupons = coupon_rows
    except Exception:
        pass

    return ok({
        "promotions": promos,
        "coupons": coupons,
    })


# ─────────────────────────────────────────────────────────────────────────────
# 3. PRODUCTS LIST & DETAILS
# ─────────────────────────────────────────────────────────────────────────────

@router.get("/products")
async def list_storefront_products(
    search: str = "",
    categoryId: str = "",
    subCategoryId: str = "",
    brandId: str = "",
    businessType: str = "",
    minPrice: float = 0,
    maxPrice: float = 0,
    inStock: bool = False,
    sort: str = "newest",  # newest, price_asc, price_desc, name_asc
    page: int = Query(1, ge=1),
    limit: int = Query(24, ge=1, le=100),
    tenantId: str = Depends(resolve_tenant),
    db: AsyncSession = Depends(get_db),
):
    """Public customer-facing product search and listing."""
    t_row = (await db.execute(text("SELECT businessType FROM tenants WHERE id=:t"), {"t": tenantId})).first()
    tenant_bt = (t_row[0] if t_row and t_row[0] else "").strip().upper()
    req_bt = _normalize_vertical_key(businessType)

    where = (
        "p.tenantId = :t AND p.status = 'ACTIVE'"
        " AND LOWER(COALESCE(p.productType, '')) NOT LIKE '%raw%'"
        " AND LOWER(COALESCE(p.productType, '')) NOT LIKE '%ingredient%'"
        " AND LOWER(COALESCE(p.productType, '')) NOT LIKE '%material%'"
        " AND UPPER(p.sku) NOT LIKE 'BAK-RAW-%' AND UPPER(p.sku) NOT LIKE 'BAK-DRY-%'"
    )
    params: dict = {"t": tenantId}

    if req_bt in _VERTICAL_SKU_PREFIXES:
        prod_v_where, _ = _build_vertical_filter(req_bt, tenant_bt, params, "p", "c")
        where += f" AND ({prod_v_where})"
    elif req_bt:
        where += " AND (p.productType = :bt OR LOWER(p.name) LIKE :bt_s)"
        params["bt"] = businessType
        params["bt_s"] = f"%{businessType.lower()}%"
    elif tenant_bt == "RETAIL":
        where += (
            " AND UPPER(p.sku) NOT LIKE 'PHM-%' AND UPPER(p.sku) NOT LIKE 'SLN-%'"
            " AND UPPER(p.sku) NOT LIKE 'SRV-SAL-%' AND UPPER(p.sku) NOT LIKE 'RPR-%'"
            " AND UPPER(p.sku) NOT LIKE 'RST-%' AND UPPER(p.sku) NOT LIKE 'MFG-%'"
            " AND UPPER(p.sku) NOT LIKE 'WHS-%' AND UPPER(p.sku) NOT LIKE 'FR-%'"
        )
    elif tenant_bt == "PHARMACY":
        where += " AND (UPPER(p.sku) LIKE 'PHM-%' OR UPPER(p.sku) LIKE 'MED-%' OR UPPER(p.sku) LIKE 'RX-%' OR UPPER(p.sku) NOT LIKE '%-%')"
    elif tenant_bt == "RESTAURANT":
        where += " AND (UPPER(p.sku) LIKE 'RST-%' OR UPPER(p.sku) LIKE 'REST-%' OR UPPER(p.sku) LIKE 'FD-%' OR UPPER(p.sku) NOT LIKE '%-%')"

    if search:
        where += " AND (p.name LIKE :s OR p.sku LIKE :s OR p.description LIKE :s OR p.attributes LIKE :s)"
        params["s"] = f"%{search}%"

    if categoryId:
        where += " AND (p.categoryId = :cat OR p.subCategoryId = :cat)"
        params["cat"] = categoryId

    if subCategoryId:
        where += " AND p.subCategoryId = :subcat"
        params["subcat"] = subCategoryId

    if brandId:
        where += " AND p.brandId = :brand"
        params["brand"] = brandId

    if minPrice > 0:
        where += " AND p.sellingPrice >= :minp"
        params["minp"] = minPrice

    if maxPrice > 0:
        where += " AND p.sellingPrice <= :maxp"
        params["maxp"] = maxPrice

    if inStock:
        where += (
            " AND COALESCE((SELECT SUM(qtyOnHand - qtyReserved) FROM stock "
            "WHERE productId = p.id AND tenantId = p.tenantId), 0) > 0"
        )

    # Sorting
    order_by = "p.createdAt DESC"
    if sort == "popular":
        order_by = (
            "((SELECT COALESCE(SUM(si.qty), 0) FROM sale_items si WHERE si.productId = p.id AND si.tenantId = p.tenantId) + "
            "(SELECT COALESCE(SUM(soi.qtyOrdered), 0) FROM sales_order_items soi WHERE soi.productId = p.id AND soi.tenantId = p.tenantId)) DESC, "
            "p.createdAt DESC"
        )
    elif sort == "price_asc":
        order_by = "p.sellingPrice ASC"
    elif sort == "price_desc":
        order_by = "p.sellingPrice DESC"
    elif sort == "name_asc":
        order_by = "p.name ASC"

    # Total count
    count_sql = (
        f"SELECT COUNT(*) FROM products p "
        f"LEFT JOIN categories c ON c.id = p.categoryId "
        f"WHERE {where}"
    )
    total_items = (await db.execute(text(count_sql), params)).scalar() or 0

    off, lim = paginate_params(page, limit)
    sql = text(
        f"SELECT p.id, p.name, p.sku, p.barcode, p.productType, p.sellingPrice, "
        f"p.wholesalePrice, p.imageUrl, p.manufacturer, p.description, p.attributes, p.warrantyDays, p.createdAt, "
        f"c.name AS categoryName, c.id AS categoryId, "
        f"subc.id AS subCategoryId, subc.name AS subCategoryName, "
        f"b.id AS brandId, b.name AS brandName, u.name AS unitName, "
        f"COALESCE((SELECT SUM(qtyOnHand - qtyReserved) FROM stock WHERE productId = p.id AND tenantId = p.tenantId), 0) AS totalStock "
        f"FROM products p "
        f"LEFT JOIN categories c ON c.id = p.categoryId "
        f"LEFT JOIN categories subc ON subc.id = p.subCategoryId "
        f"LEFT JOIN brands b ON b.id = p.brandId "
        f"LEFT JOIN units u ON u.id = p.unitId "
        f"WHERE {where} "
        f"ORDER BY {order_by} LIMIT :lim OFFSET :off"
    )

    rows = rows_to_dicts((await db.execute(sql, {**params, "lim": lim, "off": off})).fetchall())

    # Format attributes (parse JSON safely)
    for r in rows:
        if isinstance(r.get("attributes"), str):
            try:
                r["attributes"] = json.loads(r["attributes"])
            except Exception:
                pass
        stock = float(r.get("totalStock") or 0)
        r["inStock"] = stock > 0
        r["stockQuantity"] = stock

    return ok({
        "items": rows,
        "total": total_items,
        "page": page,
        "limit": limit,
        "totalPages": (total_items + limit - 1) // limit if limit else 1
    })


@router.get("/products/{productId}")
async def get_storefront_product(
    productId: str,
    tenantId: str = Depends(resolve_tenant),
    db: AsyncSession = Depends(get_db),
):
    """Get single product details with related items."""
    sql = text(
        "SELECT p.id, p.name, p.sku, p.barcode, p.productType, p.sellingPrice, "
        "p.wholesalePrice, p.imageUrl, p.manufacturer, p.description, p.attributes, p.taxRate, p.warrantyDays, p.createdAt, "
        "c.name AS categoryName, c.id AS categoryId, "
        "subc.id AS subCategoryId, subc.name AS subCategoryName, "
        "b.id AS brandId, b.name AS brandName, u.name AS unitName, "
        "COALESCE((SELECT SUM(qtyOnHand - qtyReserved) FROM stock WHERE productId = p.id AND tenantId = p.tenantId), 0) AS totalStock "
        "FROM products p "
        "LEFT JOIN categories c ON c.id = p.categoryId "
        "LEFT JOIN categories subc ON subc.id = p.subCategoryId "
        "LEFT JOIN brands b ON b.id = p.brandId "
        "LEFT JOIN units u ON u.id = p.unitId "
        "WHERE p.id = :pid AND p.tenantId = :t AND p.status = 'ACTIVE'"
    )
    row = (await db.execute(sql, {"pid": productId, "t": tenantId})).first()
    if not row:
        return err("Product not found or unavailable", 404)

    p_dict = dict(row._mapping) if hasattr(row, "_mapping") else dict(zip(
        ["id", "name", "sku", "barcode", "productType", "sellingPrice", "wholesalePrice", "imageUrl",
         "manufacturer", "description", "attributes", "taxRate", "warrantyDays", "createdAt",
         "categoryName", "categoryId", "subCategoryId", "subCategoryName", "brandId", "brandName", "unitName", "totalStock"],
        row
    ))

    if isinstance(p_dict.get("attributes"), str):
        try:
            p_dict["attributes"] = json.loads(p_dict["attributes"])
        except Exception:
            pass

    stock = float(p_dict.get("totalStock") or 0)
    p_dict["inStock"] = stock > 0
    p_dict["stockQuantity"] = stock

    # Fetch Related Products in same category
    related_rows = []
    if p_dict.get("categoryId"):
        related_rows = rows_to_dicts((await db.execute(
            text(
                "SELECT id, name, sku, sellingPrice, imageUrl, "
                "COALESCE((SELECT SUM(qtyOnHand - qtyReserved) FROM stock WHERE productId = p.id), 0) AS totalStock "
                "FROM products p WHERE categoryId = :cat AND id != :pid AND tenantId = :t AND status='ACTIVE' LIMIT 6"
            ),
            {"cat": p_dict["categoryId"], "pid": productId, "t": tenantId}
        )).fetchall())

    p_dict["relatedProducts"] = related_rows
    return ok(p_dict)


@router.get("/featured")
async def get_featured_showcase(
    tenantId: str = Depends(resolve_tenant),
    db: AsyncSession = Depends(get_db),
):
    """Returns featured collections, trending items, and banner data."""
    # 1. New Arrivals
    new_arrivals = rows_to_dicts((await db.execute(
        text(
            "SELECT p.id, p.name, p.sku, p.sellingPrice, p.imageUrl, c.name AS categoryName, b.name AS brandName, "
            "COALESCE((SELECT SUM(qtyOnHand - qtyReserved) FROM stock WHERE productId = p.id), 0) AS totalStock "
            "FROM products p "
            "LEFT JOIN categories c ON c.id = p.categoryId "
            "LEFT JOIN brands b ON b.id = p.brandId "
            "WHERE p.tenantId = :t AND p.status='ACTIVE' ORDER BY p.createdAt DESC LIMIT 8"
        ),
        {"t": tenantId}
    )).fetchall())

    # 2. Trending / Top categories
    top_categories = rows_to_dicts((await db.execute(
        text(
            "SELECT c.id, c.name, c.code, COUNT(p.id) AS productCount "
            "FROM categories c "
            "JOIN products p ON p.categoryId = c.id AND p.status='ACTIVE' "
            "WHERE c.tenantId = :t "
            "GROUP BY c.id, c.name, c.code "
            "ORDER BY productCount DESC LIMIT 6"
        ),
        {"t": tenantId}
    )).fetchall())

    return ok({
        "newArrivals": new_arrivals,
        "topCategories": top_categories,
        "promotions": [
            {
                "id": "promo-1",
                "title": "Welcome to our Online Store",
                "subtitle": "Shop authentic products with instant delivery",
                "discountBadge": "10% OFF FIRST ORDER",
                "buttonText": "Shop Now",
                "buttonLink": "/products"
            }
        ]
    })


# ─────────────────────────────────────────────────────────────────────────────
# 4. STOREFRONT CHECKOUT & ORDER CREATION
# ─────────────────────────────────────────────────────────────────────────────

@router.post("/checkout")
async def storefront_checkout(
    body: dict,
    tenantId: str = Depends(resolve_tenant),
    db: AsyncSession = Depends(get_db),
):
    """Public customer checkout endpoint.

    Flow:
    1. Resolve or create customer by phone/email.
    2. Validate items and compute totals.
    3. Create sales_order with source='WEBSITE'.
    4. Insert sales_order_items.
    5. Reserve stock in default warehouse.
    6. Return order summary with trackable orderNo.
    """
    items = body.get("items", [])
    if not items:
        return err("Cart items are required", 400)

    customer_name = (body.get("customerName") or "").strip()
    customer_phone = (body.get("customerPhone") or "").strip()
    customer_email = (body.get("customerEmail") or "").strip()
    shipping_address = (body.get("shippingAddress") or "").strip()
    payment_method = (body.get("paymentMethod") or "COD").upper()
    notes = body.get("notes") or ""

    if not customer_phone and not customer_email:
        return err("Customer phone or email is required", 400)

    # 1. Customer resolution
    customer_id = None
    if customer_phone:
        existing = (await db.execute(
            text("SELECT id FROM customers WHERE tenantId=:t AND phone=:p LIMIT 1"),
            {"t": tenantId, "p": customer_phone}
        )).first()
        if existing:
            customer_id = existing[0]

    if not customer_id and customer_name:
        customer_id = _uid()
        email_val = customer_email or f"{customer_id[:8]}@ecommerce.local"
        await db.execute(
            text(
                "INSERT IGNORE INTO customers (id, tenantId, name, phone, email, address) "
                "VALUES (:id, :t, :n, :p, :e, :addr)"
            ),
            {"id": customer_id, "t": tenantId, "n": customer_name, "p": customer_phone, "e": email_val, "addr": shipping_address}
        )

    # 2. Get default branch & warehouse
    br = (await db.execute(text("SELECT id FROM branches WHERE tenantId=:t LIMIT 1"), {"t": tenantId})).first()
    branch_id = br[0] if br else None

    wh = (await db.execute(text("SELECT id FROM warehouses WHERE tenantId=:t LIMIT 1"), {"t": tenantId})).first()
    warehouse_id = wh[0] if wh else None

    # 3. Calculate totals & build line items
    subtotal = 0.0
    order_items = []

    for item in items:
        pid = item.get("productId")
        qty = float(item.get("qty", 1))
        # Fetch current verified selling price from DB
        p_row = (await db.execute(
            text("SELECT id, name, sellingPrice, taxRate FROM products WHERE id=:pid AND tenantId=:t"),
            {"pid": pid, "t": tenantId}
        )).first()

        if not p_row:
            return err(f"Product not found: {pid}", 400)

        price = float(p_row[2] or 0)
        line_total = qty * price
        subtotal += line_total
        order_items.append({
            "productId": pid,
            "productName": p_row[1],
            "qty": qty,
            "unitPrice": price,
            "lineTotal": line_total
        })

    shipping_cost = float(body.get("shippingCost", 60.0))
    discount = float(body.get("discountTotal", 0.0))
    tax = float(body.get("taxTotal", 0.0))
    grand_total = subtotal - discount + tax + shipping_cost

    # 4. Create sales_order
    order_id = _uid()
    order_no = gen_no("ECO")

    order_notes = f"Shipping: {shipping_address} | Payment: {payment_method}"
    if notes:
        order_notes += f" | Notes: {notes}"

    await db.execute(
        text(
            "INSERT INTO sales_orders (id, tenantId, branchId, warehouseId, customerId, orderNo, "
            "source, status, subtotal, discountTotal, taxTotal, total, note, createdBy) "
            "VALUES (:id, :t, :b, :w, :c, :o, 'WEBSITE', 'PENDING', :sub, :disc, :tax, :tot, :n, 'STOREFRONT')"
        ),
        {
            "id": order_id, "t": tenantId, "b": branch_id, "w": warehouse_id,
            "c": customer_id, "o": order_no,
            "sub": subtotal, "disc": discount, "tax": tax, "tot": grand_total,
            "n": order_notes
        }
    )

    # 5. Insert Order Items & Reserve Stock
    for oi in order_items:
        await db.execute(
            text(
                "INSERT INTO sales_order_items (id, tenantId, salesOrderId, productId, qtyOrdered, unitPrice, lineTotal) "
                "VALUES (:id, :t, :o, :p, :q, :up, :lt)"
            ),
            {
                "id": _uid(), "t": tenantId, "o": order_id, "p": oi["productId"],
                "q": oi["qty"], "up": oi["unitPrice"], "lt": oi["lineTotal"]
            }
        )

        # Update reserved stock in stock table if warehouse exists
        if warehouse_id:
            await db.execute(
                text(
                    "UPDATE stock SET qtyReserved = qtyReserved + :q "
                    "WHERE productId = :p AND warehouseId = :w AND tenantId = :t"
                ),
                {"q": oi["qty"], "p": oi["productId"], "w": warehouse_id, "t": tenantId}
            )

    await db.commit()

    return ok({
        "orderId": order_id,
        "orderNo": order_no,
        "status": "PENDING",
        "subtotal": subtotal,
        "shippingCost": shipping_cost,
        "grandTotal": grand_total,
        "customerName": customer_name,
        "customerPhone": customer_phone,
        "shippingAddress": shipping_address,
        "paymentMethod": payment_method,
        "message": "Your order has been placed successfully! Our team will contact you shortly."
    }, 201)


# ─────────────────────────────────────────────────────────────────────────────
# 5. ORDER TRACKING (PUBLIC)
# ─────────────────────────────────────────────────────────────────────────────

@router.get("/orders/track/{orderNo}")
async def track_order(
    orderNo: str,
    phone: str = "",
    tenantId: str = Depends(resolve_tenant),
    db: AsyncSession = Depends(get_db),
):
    """Track an online order by Order Number."""
    sql = text(
        "SELECT o.id, o.orderNo, o.source, o.status, o.subtotal, o.discountTotal, o.taxTotal, o.total, "
        "o.note, o.createdAt, c.name AS customerName, c.phone AS customerPhone "
        "FROM sales_orders o "
        "LEFT JOIN customers c ON c.id = o.customerId "
        "WHERE o.orderNo = :ono AND o.tenantId = :t"
    )
    row = (await db.execute(sql, {"ono": orderNo.strip(), "t": tenantId})).first()
    if not row:
        return err("Order not found with this order number", 404)

    order_dict = dict(row._mapping) if hasattr(row, "_mapping") else dict(zip(
        ["id", "orderNo", "source", "status", "subtotal", "discountTotal", "taxTotal", "total", "note", "createdAt", "customerName", "customerPhone"],
        row
    ))

    # Optional phone verification
    if phone and order_dict.get("customerPhone"):
        if phone.strip()[-4:] not in str(order_dict.get("customerPhone")):
            return err("Phone number verification failed", 403)

    # Fetch items
    items_rows = rows_to_dicts((await db.execute(
        text(
            "SELECT oi.id, oi.productId, oi.qtyOrdered, oi.unitPrice, oi.lineTotal, "
            "p.name AS productName, p.imageUrl "
            "FROM sales_order_items oi "
            "LEFT JOIN products p ON p.id = oi.productId "
            "WHERE oi.salesOrderId = :oid AND oi.tenantId = :t"
        ),
        {"oid": order_dict["id"], "t": tenantId}
    )).fetchall())

    order_dict["items"] = items_rows

    # Timeline steps
    status = (order_dict.get("status") or "PENDING").upper()
    steps = [
        {"key": "CONFIRMED", "label": "Order Placed", "done": True},
        {"key": "PROCESSING", "label": "Processing & Packing", "done": status in ["PROCESSING", "PACKED", "SHIPPED", "DELIVERED", "COMPLETED"]},
        {"key": "SHIPPED", "label": "On the Way (Courier)", "done": status in ["SHIPPED", "DELIVERED", "COMPLETED"]},
        {"key": "DELIVERED", "label": "Delivered", "done": status in ["DELIVERED", "COMPLETED"]}
    ]
    order_dict["timeline"] = steps
    store_cfg = await _get_ecommerce_store_settings(db, tenantId)
    order_dict["cancelWindowMinutes"] = store_cfg["cancelWindowMinutes"]

    return ok(order_dict)


@router.post("/orders/{orderId}/cancel")
async def customer_cancel_order(
    orderId: str,
    request: Request,
    tenantId: str = Depends(resolve_tenant),
    db: AsyncSession = Depends(get_db),
):
    """Allows a customer to cancel their own order ONLY while PENDING and within the configured cancel window."""
    cust_id = _get_customer_id_from_request(request, tenantId)
    if not cust_id:
        return err("Authentication required", 401)

    row = (await db.execute(
        text("SELECT id, status, createdAt FROM sales_orders WHERE id=:oid AND customerId=:cid AND tenantId=:t LIMIT 1"),
        {"oid": orderId, "cid": cust_id, "t": tenantId},
    )).first()
    if not row:
        return err("Order not found", 404)

    current_status = str(row[1] or "PENDING").upper()
    if current_status != "PENDING":
        return err("Order cannot be cancelled after it has moved past pending", 400)

    store_cfg = await _get_ecommerce_store_settings(db, tenantId)
    cancel_minutes = store_cfg["cancelWindowMinutes"]
    created_at = row[2]
    if cancel_minutes <= 0:
        return err("Self-cancellation is disabled by the store", 400)
    if created_at:
        elapsed_seconds = (datetime.utcnow() - created_at.replace(tzinfo=None)).total_seconds()
        if elapsed_seconds > cancel_minutes * 60:
            return err(f"Cancellation window ({cancel_minutes} minutes) has expired", 400)

    await db.execute(
        text("UPDATE sales_orders SET status='CANCELLED', updatedAt=:now WHERE id=:oid AND tenantId=:t"),
        {"now": datetime.utcnow(), "oid": orderId, "t": tenantId},
    )
    await db.commit()
    return ok({"id": orderId, "status": "CANCELLED"})


# ─────────────────────────────────────────────────────────────────────────────
# 6. CUSTOMER AUTH (OPTIONAL FOR ONLINE SHOPPERS)
# ─────────────────────────────────────────────────────────────────────────────

@router.post("/auth/register")
async def customer_register(
    body: dict,
    tenantId: str = Depends(resolve_tenant),
    db: AsyncSession = Depends(get_db),
):
    name = (body.get("name") or "").strip()
    phone = (body.get("phone") or "").strip()
    email = (body.get("email") or "").strip().lower()
    password = body.get("password") or ""

    if not name or not phone or not password:
        return err("Name, phone, and password are required", 400)

    # Check existing
    existing = (await db.execute(
        text("SELECT id FROM customers WHERE tenantId=:t AND (phone=:p OR (email=:e AND email != '')) LIMIT 1"),
        {"t": tenantId, "p": phone, "e": email}
    )).first()
    if existing:
        return err("An account with this phone or email already exists", 400)

    cust_id = _uid()
    pw_hash = hash_password(password)

    await db.execute(
        text(
            "INSERT INTO customers (id, tenantId, name, phone, email, notes) "
            "VALUES (:id, :t, :n, :p, :e, :notes)"
        ),
        {"id": cust_id, "t": tenantId, "n": name, "p": phone, "e": email or f"{cust_id[:8]}@cust.local", "notes": json.dumps({"pw": pw_hash})}
    )
    await db.commit()

    token = sign_token({
        "id": cust_id,
        "tenantId": tenantId,
        "name": name,
        "phone": phone,
        "email": email,
        "role": "CUSTOMER"
    })

    return ok({
        "token": token,
        "customer": {"id": cust_id, "name": name, "phone": phone, "email": email}
    }, 201)


@router.post("/auth/login")
async def customer_login(
    body: dict,
    tenantId: str = Depends(resolve_tenant),
    db: AsyncSession = Depends(get_db),
):
    ident = (body.get("identifier") or body.get("phone") or body.get("email") or "").strip()
    password = body.get("password") or ""

    if not ident or not password:
        return err("Identifier (Phone/Email) and password required", 400)

    row = (await db.execute(
        text("SELECT id, name, phone, email, notes FROM customers WHERE tenantId=:t AND (phone=:i OR email=:i) LIMIT 1"),
        {"t": tenantId, "i": ident}
    )).first()

    if not row:
        return err("Customer account not found", 401)

    c_id, name, phone, email, notes = row[0], row[1], row[2], row[3], row[4]
    valid = False
    if notes:
        try:
            parsed = json.loads(notes)
            if isinstance(parsed, dict) and "pw" in parsed:
                valid = verify_password(password, parsed["pw"])
        except Exception:
            pass

    if not valid:
        return err("Invalid password", 401)

    token = sign_token({
        "id": c_id,
        "tenantId": tenantId,
        "name": name,
        "phone": phone,
        "email": email,
        "role": "CUSTOMER"
    })

    return ok({
        "token": token,
        "customer": {"id": c_id, "name": name, "phone": phone, "email": email}
    })


def _get_customer_id_from_request(request: Request, tenantId: str) -> Optional[str]:
    auth = request.headers.get("authorization") or ""
    if not auth.lower().startswith("bearer "):
        return None
    raw_token = auth.split(" ", 1)[1].strip()
    try:
        payload = jwt.decode(raw_token, JWT_SECRET, algorithms=["HS256"])
        if payload.get("role") != "CUSTOMER":
            return None
        if payload.get("tenantId") and payload.get("tenantId") != tenantId:
            return None
        return payload.get("id")
    except Exception:
        return None


def _parse_customer_notes(notes_raw: Optional[str]) -> dict:
    if not notes_raw:
        return {}
    try:
        parsed = json.loads(notes_raw)
        return parsed if isinstance(parsed, dict) else {}
    except Exception:
        return {}


@router.get("/account")
async def get_customer_account(
    request: Request,
    tenantId: str = Depends(resolve_tenant),
    db: AsyncSession = Depends(get_db),
):
    cust_id = _get_customer_id_from_request(request, tenantId)
    if not cust_id:
        return err("Authentication required", 401)

    row = (await db.execute(
        text("SELECT id, name, phone, email, notes FROM customers WHERE id=:cid AND tenantId=:t LIMIT 1"),
        {"cid": cust_id, "t": tenantId},
    )).first()
    if not row:
        return err("Customer not found", 404)

    notes_obj = _parse_customer_notes(row[4])
    addresses = notes_obj.get("addresses") if isinstance(notes_obj.get("addresses"), list) else []

    orders = rows_to_dicts((await db.execute(
        text(
            "SELECT id, orderNo, status, subtotal, discountTotal, taxTotal, total, note, createdAt "
            "FROM sales_orders WHERE customerId=:cid AND tenantId=:t ORDER BY createdAt DESC LIMIT 30"
        ),
        {"cid": cust_id, "t": tenantId},
    )).fetchall())

    for o in orders:
        o["items"] = rows_to_dicts((await db.execute(
            text(
                "SELECT oi.id, oi.productId, oi.qtyOrdered, oi.unitPrice, oi.lineTotal, "
                "p.name AS productName, p.imageUrl "
                "FROM sales_order_items oi "
                "LEFT JOIN products p ON p.id = oi.productId "
                "WHERE oi.salesOrderId=:oid AND oi.tenantId=:t"
            ),
            {"oid": o["id"], "t": tenantId},
        )).fetchall())

    store_cfg = await _get_ecommerce_store_settings(db, tenantId)

    return ok({
        "profile": {
            "id": row[0],
            "name": row[1],
            "phone": row[2],
            "email": row[3] or "",
        },
        "addresses": addresses,
        "orders": orders,
        "cancelWindowMinutes": store_cfg["cancelWindowMinutes"],
    })


@router.put("/account/profile")
async def update_customer_profile(
    body: dict,
    request: Request,
    tenantId: str = Depends(resolve_tenant),
    db: AsyncSession = Depends(get_db),
):
    cust_id = _get_customer_id_from_request(request, tenantId)
    if not cust_id:
        return err("Authentication required", 401)

    name = (body.get("name") or "").strip()
    phone = (body.get("phone") or "").strip()
    email = (body.get("email") or "").strip() or None
    current_password = body.get("currentPassword") or ""
    new_password = body.get("newPassword") or ""

    if not name or not phone:
        return err("Name and phone number are required", 400)

    row = (await db.execute(
        text("SELECT notes FROM customers WHERE id=:cid AND tenantId=:t LIMIT 1"),
        {"cid": cust_id, "t": tenantId},
    )).first()
    if not row:
        return err("Customer not found", 404)

    # Check if phone belongs to another customer in same tenant
    dup = (await db.execute(
        text("SELECT id FROM customers WHERE phone=:p AND tenantId=:t AND id!=:cid LIMIT 1"),
        {"p": phone, "t": tenantId, "cid": cust_id},
    )).first()
    if dup:
        return err("Phone number is already used by another account", 409)

    notes_obj = _parse_customer_notes(row[0])
    if new_password:
        if len(new_password) < 6:
            return err("New password must be at least 6 characters", 400)
        stored_pw = notes_obj.get("pw")
        if stored_pw and not verify_password(current_password, stored_pw):
            return err("Current password is incorrect", 400)
        notes_obj["pw"] = hash_password(new_password)

    await db.execute(
        text(
            "UPDATE customers SET name=:n, phone=:p, email=:e, notes=:notes, updatedAt=:now "
            "WHERE id=:cid AND tenantId=:t"
        ),
        {
            "n": name,
            "p": phone,
            "e": email,
            "notes": json.dumps(notes_obj),
            "now": datetime.utcnow(),
            "cid": cust_id,
            "t": tenantId,
        },
    )
    await db.commit()
    return ok({"id": cust_id, "name": name, "phone": phone, "email": email or ""})


@router.put("/account/addresses")
async def update_customer_addresses(
    body: dict,
    request: Request,
    tenantId: str = Depends(resolve_tenant),
    db: AsyncSession = Depends(get_db),
):
    cust_id = _get_customer_id_from_request(request, tenantId)
    if not cust_id:
        return err("Authentication required", 401)

    addresses = body.get("addresses")
    if not isinstance(addresses, list):
        return err("Addresses list is required", 400)

    row = (await db.execute(
        text("SELECT notes FROM customers WHERE id=:cid AND tenantId=:t LIMIT 1"),
        {"cid": cust_id, "t": tenantId},
    )).first()
    if not row:
        return err("Customer not found", 404)

    notes_obj = _parse_customer_notes(row[0])
    notes_obj["addresses"] = addresses
    await db.execute(
        text("UPDATE customers SET notes=:notes, updatedAt=:now WHERE id=:cid AND tenantId=:t"),
        {"notes": json.dumps(notes_obj), "now": datetime.utcnow(), "cid": cust_id, "t": tenantId},
    )
    await db.commit()
    return ok({"addresses": addresses})


# ─────────────────────────────────────────────────────────────────────────────
# 7. PAGE BUILDER & THEME CUSTOMIZER CONFIG
# ─────────────────────────────────────────────────────────────────────────────

@router.get("/builder-theme")
async def get_builder_theme(
    tenantId: str = Depends(resolve_tenant),
    db: AsyncSession = Depends(get_db),
):
    """Retrieve saved visual page builder layout and theme configuration."""
    row = (await db.execute(
        text("SELECT value FROM tenant_settings WHERE tenantId=:t AND settingKey='ecommerce_builder_theme'"),
        {"t": tenantId}
    )).first()
    if row and row[0]:
        try:
            return ok(json.loads(row[0]))
        except Exception:
            return ok({"raw": row[0]})
    return ok(None)


@router.post("/builder-theme")
async def save_builder_theme(
    body: dict,
    tenantId: str = Depends(resolve_tenant),
    db: AsyncSession = Depends(get_db),
):
    """Persist visual page builder layout and custom theme configuration."""
    theme_data = body.get("theme") or body
    theme_json = json.dumps(theme_data)
    
    exists = (await db.execute(
        text("SELECT id FROM tenant_settings WHERE tenantId=:t AND settingKey='ecommerce_builder_theme'"),
        {"t": tenantId}
    )).first()
    
    if exists:
        await db.execute(
            text("UPDATE tenant_settings SET value=:v, updatedAt=NOW() WHERE tenantId=:t AND settingKey='ecommerce_builder_theme'"),
            {"t": tenantId, "v": theme_json}
        )
    else:
        await db.execute(
            text("INSERT INTO tenant_settings (id, tenantId, settingKey, value, createdAt, updatedAt) VALUES (:id, :t, 'ecommerce_builder_theme', :v, NOW(), NOW())"),
            {"id": _uid(), "t": tenantId, "v": theme_json}
        )
    await db.commit()
    return ok({"message": "Builder theme saved successfully", "theme": theme_data})


@router.post("/upload-image")
async def upload_storefront_image(
    file: Request,
    tenantId: str = Depends(resolve_tenant),
):
    """Upload storefront image (logo, banner, block images) to server storage."""
    import os
    from pathlib import Path
    form = await file.form()
    upload_file = form.get("file")
    if not upload_file or not hasattr(upload_file, "filename"):
        return err("No file uploaded", 400)
    
    backend_root = Path(__file__).resolve().parent.parent.parent.parent.parent
    image_storage_dir = os.path.join(backend_root, "image_storage")
    os.makedirs(image_storage_dir, exist_ok=True)

    filename = upload_file.filename
    ext = os.path.splitext(filename)[1].lower() or ".png"
    if ext not in [".jpg", ".jpeg", ".png", ".webp", ".gif", ".svg", ".avif"]:
        return err("Invalid file format. Allowed: JPG, PNG, WEBP, GIF, SVG", 400)

    unique_name = f"store_{tenantId[:8]}_{int(time.time())}_{uuid.uuid4().hex[:6]}{ext}"
    file_path = os.path.join(image_storage_dir, unique_name)

    content = await upload_file.read()
    if len(content) > 10 * 1024 * 1024:
        return err("File too large. Maximum limit is 10MB.", 400)

    with open(file_path, "wb") as f:
        f.write(content)

    base_url = str(file.base_url).rstrip("/")
    image_url = f"{base_url}/image_storage/{unique_name}"

    return ok({
        "url": image_url,
        "filename": unique_name,
        "size": len(content)
    })


# ─────────────────────────────────────────────────────────────────────────────
# 6. DYNAMIC PROMOTIONAL WEBSITE CMS (GET / PUT / INQUIRY)
# ─────────────────────────────────────────────────────────────────────────────

@router.get("/website")
async def get_website_config(
    tenantId: str = Depends(resolve_tenant),
    db: AsyncSession = Depends(get_db),
):
    """Public endpoint returning dynamic promotional website settings for a tenant."""
    tenant = (await db.execute(
        text("SELECT id, name, slug, businessType, contactPhone, contactEmail FROM tenants WHERE id=:t"),
        {"t": tenantId},
    )).first()
    t_dict = dict(tenant._mapping) if tenant and hasattr(tenant, "_mapping") else {
        "id": tenantId,
        "name": "SalePay Business",
        "slug": "salepay",
        "businessType": "RETAIL",
        "contactPhone": "",
        "contactEmail": "",
    }

    row = (await db.execute(
        text("SELECT value FROM tenant_settings WHERE tenantId=:t AND settingKey='website_config' LIMIT 1"),
        {"t": tenantId},
    )).first()
    saved_config = {}
    if row and row[0]:
        try:
            saved_config = json.loads(row[0]) if isinstance(row[0], str) else (row[0] or {})
        except Exception:
            saved_config = {}

    return ok({
        "tenant": t_dict,
        "config": saved_config,
    })


@router.put("/website")
async def save_website_config(
    body: dict,
    user: AuthUser = Depends(require_ecommerce_admin),
    tenantId: str = Depends(resolve_tenant),
    db: AsyncSession = Depends(get_db),
):
    """Admin endpoint to save dynamic promotional website settings to MySQL."""
    payload_str = json.dumps(body or {}, ensure_ascii=False)
    existing = (await db.execute(
        text("SELECT id FROM tenant_settings WHERE tenantId=:t AND settingKey='website_config' LIMIT 1"),
        {"t": tenantId},
    )).first()
    if existing:
        await db.execute(
            text("UPDATE tenant_settings SET value=:v, updatedAt=NOW() WHERE id=:id"),
            {"v": payload_str, "id": existing[0]},
        )
    else:
        await db.execute(
            text("INSERT INTO tenant_settings (id, tenantId, settingKey, value, createdAt, updatedAt) VALUES (:id, :t, 'website_config', :v, NOW(), NOW())"),
            {"id": _uid(), "t": tenantId, "v": payload_str},
        )
    await db.commit()
    return ok({"saved": True, "config": body})


@router.post("/website/inquiry")
async def submit_website_inquiry(
    body: dict,
    tenantId: str = Depends(resolve_tenant),
    db: AsyncSession = Depends(get_db),
):
    """Public contact/booking inquiry submission from promotional website."""
    name = str(body.get("name") or "").strip()
    phone = str(body.get("phone") or "").strip()
    message = str(body.get("message") or "").strip()
    if not name or not phone:
        return err("Name and phone are required", 400)

    row = (await db.execute(
        text("SELECT id, value FROM tenant_settings WHERE tenantId=:t AND settingKey='website_inquiries' LIMIT 1"),
        {"t": tenantId},
    )).first()
    inquiries = []
    if row and row[1]:
        try:
            inquiries = json.loads(row[1]) if isinstance(row[1], str) else []
        except Exception:
            inquiries = []
    inquiries.insert(0, {
        "id": _uid(),
        "name": name,
        "phone": phone,
        "email": str(body.get("email") or "").strip(),
        "message": message,
        "createdAt": datetime.now(timezone.utc).isoformat(),
    })
    inquiries = inquiries[:50]
    val_str = json.dumps(inquiries, ensure_ascii=False)
    if row:
        await db.execute(
            text("UPDATE tenant_settings SET value=:v, updatedAt=NOW() WHERE id=:id"),
            {"v": val_str, "id": row[0]},
        )
    else:
        await db.execute(
            text("INSERT INTO tenant_settings (id, tenantId, settingKey, value, createdAt, updatedAt) VALUES (:id, :t, 'website_inquiries', :v, NOW(), NOW())"),
            {"id": _uid(), "t": tenantId, "v": val_str},
        )
    await db.commit()
    return ok({"submitted": True, "message": "Thank you! Your inquiry has been received."})


@router.get("/website/inquiries")
async def list_website_inquiries(
    user: AuthUser = Depends(require_ecommerce_admin),
    tenantId: str = Depends(resolve_tenant),
    db: AsyncSession = Depends(get_db),
):
    """Admin endpoint to view inquiries submitted from the promotional website."""
    row = (await db.execute(
        text("SELECT value FROM tenant_settings WHERE tenantId=:t AND settingKey='website_inquiries' LIMIT 1"),
        {"t": tenantId},
    )).first()
    inquiries = []
    if row and row[0]:
        try:
            inquiries = json.loads(row[0]) if isinstance(row[0], str) else []
        except Exception:
            inquiries = []
    return ok({"inquiries": inquiries})


# ─────────────────────────────────────────────────────────────────────────────
# 8. STOREFRONT ADMIN DASHBOARD ENDPOINTS
# ─────────────────────────────────────────────────────────────────────────────

@router.get("/admin/overview")
async def get_admin_overview(
    user: AuthUser = Depends(require_ecommerce_admin),
    tenantId: str = Depends(resolve_tenant),
    db: AsyncSession = Depends(get_db),
):
    """Returns POS-synced storefront dashboard stats, website orders, synced products, customers, and inquiries."""
    active_tenant = user.tenantId or tenantId

    t_row = (await db.execute(
        text("SELECT id, name, slug, businessType, contactPhone, contactEmail FROM tenants WHERE id=:t LIMIT 1"),
        {"t": active_tenant},
    )).first()
    tenant_info = {
        "id": t_row[0],
        "name": t_row[1],
        "slug": t_row[2],
        "businessType": t_row[3] or "RETAIL",
        "contactPhone": t_row[4] or "",
        "contactEmail": t_row[5] or "",
    } if t_row else {"id": active_tenant, "name": "Store", "slug": "demo-shop", "businessType": "RETAIL", "contactPhone": "", "contactEmail": ""}

    stats_row = (await db.execute(
        text(
            "SELECT "
            "(SELECT COUNT(*) FROM sales_orders WHERE tenantId=:t AND source='WEBSITE') AS totalOrders, "
            "(SELECT COUNT(*) FROM sales_orders WHERE tenantId=:t AND source='WEBSITE' AND status IN ('PENDING','CONFIRMED','PROCESSING')) AS activeOrders, "
            "(SELECT COALESCE(SUM(total), 0) FROM sales_orders WHERE tenantId=:t AND source='WEBSITE' AND status != 'CANCELLED') AS totalRevenue, "
            "(SELECT COUNT(*) FROM products WHERE tenantId=:t AND status='ACTIVE') AS totalProducts, "
            "(SELECT COUNT(*) FROM customers WHERE tenantId=:t) AS totalCustomers"
        ),
        {"t": active_tenant},
    )).first()

    inq_row = (await db.execute(
        text("SELECT value FROM tenant_settings WHERE tenantId=:t AND settingKey='website_inquiries' LIMIT 1"),
        {"t": active_tenant},
    )).first()
    inquiries = []
    if inq_row and inq_row[0]:
        try:
            inquiries = json.loads(inq_row[0]) if isinstance(inq_row[0], str) else []
        except Exception:
            inquiries = []

    stats = {
        "totalOrders": int(stats_row[0] or 0) if stats_row else 0,
        "activeOrders": int(stats_row[1] or 0) if stats_row else 0,
        "totalRevenue": float(stats_row[2] or 0) if stats_row else 0.0,
        "totalProducts": int(stats_row[3] or 0) if stats_row else 0,
        "totalCustomers": int(stats_row[4] or 0) if stats_row else 0,
        "totalInquiries": len(inquiries),
    }

    orders = rows_to_dicts((await db.execute(
        text(
            "SELECT o.id, o.orderNo, o.status, o.total, o.createdAt, "
            "c.name AS customerName, c.phone AS customerPhone "
            "FROM sales_orders o "
            "LEFT JOIN customers c ON c.id = o.customerId "
            "WHERE o.tenantId=:t AND o.source='WEBSITE' ORDER BY o.createdAt DESC LIMIT 6"
        ),
        {"t": active_tenant},
    )).fetchall())

    return ok({
        "tenant": tenant_info,
        "stats": stats,
        "orders": orders,
    })


@router.get("/admin/store-settings")
async def get_admin_store_settings(
    user: AuthUser = Depends(require_ecommerce_admin),
    tenantId: str = Depends(resolve_tenant),
    db: AsyncSession = Depends(get_db),
):
    """Returns tenant store info, logo, delivery methods, and cancellation timer for admin setup."""
    active_tenant = user.tenantId or tenantId
    t_row = (await db.execute(
        text("SELECT id, name, slug, contactPhone, contactEmail FROM tenants WHERE id=:t LIMIT 1"),
        {"t": active_tenant},
    )).first()
    store_cfg = await _get_ecommerce_store_settings(db, active_tenant)
    return ok({
        "name": t_row[1] if t_row else "",
        "slug": t_row[2] if t_row else "",
        "contactPhone": (t_row[3] or "") if t_row else "",
        "contactEmail": (t_row[4] or "") if t_row else "",
        "logoUrl": store_cfg["logoUrl"],
        "deliveryMethods": store_cfg["deliveryMethods"],
        "cancelWindowMinutes": store_cfg["cancelWindowMinutes"],
    })


@router.put("/admin/store-settings")
async def update_admin_store_settings(
    body: dict,
    user: AuthUser = Depends(require_ecommerce_admin),
    tenantId: str = Depends(resolve_tenant),
    db: AsyncSession = Depends(get_db),
):
    """Updates storefront business name, contact details, logo, delivery methods, and order cancel timer."""
    active_tenant = user.tenantId or tenantId
    name = str(body.get("name") or "").strip()
    contact_phone = str(body.get("contactPhone") or "").strip() or None
    contact_email = str(body.get("contactEmail") or "").strip() or None
    if not name:
        return err("Store name is required", 400)

    await db.execute(
        text("UPDATE tenants SET name=:n, contactPhone=:p, contactEmail=:e, updatedAt=:now WHERE id=:t"),
        {"n": name, "p": contact_phone, "e": contact_email, "now": datetime.utcnow(), "t": active_tenant},
    )

    logo_url = str(body.get("logoUrl") or "").strip()
    raw_methods = body.get("deliveryMethods")
    clean_methods = []
    if isinstance(raw_methods, list):
        for idx, m in enumerate(raw_methods):
            if isinstance(m, dict) and str(m.get("name") or "").strip():
                clean_methods.append({
                    "id": str(m.get("id") or f"DELIVERY_{idx + 1}").strip().upper().replace(" ", "_"),
                    "name": str(m.get("name") or "").strip(),
                    "cost": max(0, float(m.get("cost") or 0)),
                    "eta": str(m.get("eta") or "").strip(),
                })
    if not clean_methods:
        clean_methods = DEFAULT_DELIVERY_METHODS

    try:
        cancel_minutes = max(0, int(body.get("cancelWindowMinutes") if body.get("cancelWindowMinutes") is not None else 15))
    except Exception:
        cancel_minutes = 15

    settings_payload = json.dumps({
        "logoUrl": logo_url,
        "deliveryMethods": clean_methods,
        "cancelWindowMinutes": cancel_minutes,
    }, ensure_ascii=False)

    existing = (await db.execute(
        text("SELECT id FROM tenant_settings WHERE tenantId=:t AND settingKey='ecommerce_store_settings' LIMIT 1"),
        {"t": active_tenant},
    )).first()
    if existing:
        await db.execute(
            text("UPDATE tenant_settings SET value=:v, updatedAt=NOW() WHERE id=:id"),
            {"v": settings_payload, "id": existing[0]},
        )
    else:
        await db.execute(
            text("INSERT INTO tenant_settings (id, tenantId, settingKey, value, createdAt, updatedAt) VALUES (:id, :t, 'ecommerce_store_settings', :v, NOW(), NOW())"),
            {"id": _uid(), "t": active_tenant, "v": settings_payload},
        )

    # Sync headerLogo into ecommerce_builder_theme so Navbar/Footer/Login reflect it immediately
    theme_row = (await db.execute(
        text("SELECT id, value FROM tenant_settings WHERE tenantId=:t AND settingKey='ecommerce_builder_theme' LIMIT 1"),
        {"t": active_tenant},
    )).first()
    if theme_row and theme_row[1]:
        try:
            t_obj = json.loads(theme_row[1]) if isinstance(theme_row[1], str) else {}
            if isinstance(t_obj, dict):
                t_obj["headerLogo"] = logo_url
                await db.execute(
                    text("UPDATE tenant_settings SET value=:v, updatedAt=NOW() WHERE id=:id"),
                    {"v": json.dumps(t_obj, ensure_ascii=False), "id": theme_row[0]},
                )
        except Exception:
            pass

    await db.commit()
    return ok({
        "name": name,
        "contactPhone": contact_phone or "",
        "contactEmail": contact_email or "",
        "logoUrl": logo_url,
        "deliveryMethods": clean_methods,
        "cancelWindowMinutes": cancel_minutes,
    })


@router.put("/admin/orders/{orderId}/status")
async def update_admin_order_status(
    orderId: str,
    body: dict,
    user: AuthUser = Depends(require_ecommerce_admin),
    tenantId: str = Depends(resolve_tenant),
    db: AsyncSession = Depends(get_db),
):
    """Updates an order's fulfillment status from the storefront admin panel."""
    active_tenant = user.tenantId or tenantId
    next_status = str(body.get("status") or "").strip().upper()
    allowed = {"PENDING", "CONFIRMED", "PROCESSING", "SHIPPED", "DELIVERED", "CANCELLED"}
    if next_status not in allowed:
        return err(f"Invalid status. Allowed: {', '.join(sorted(allowed))}", 400)

    await db.execute(
        text("UPDATE sales_orders SET status=:s, updatedAt=:now WHERE id=:oid AND tenantId=:t"),
        {"s": next_status, "now": datetime.utcnow(), "oid": orderId, "t": active_tenant},
    )
    await db.commit()
    return ok({"id": orderId, "status": next_status})


@router.get("/admin/orders")
async def list_admin_orders(
    search: str = "",
    status: str = "",
    sort: str = "newest",
    page: int = Query(1, ge=1),
    limit: int = Query(10, ge=1, le=100),
    user: AuthUser = Depends(require_ecommerce_admin),
    tenantId: str = Depends(resolve_tenant),
    db: AsyncSession = Depends(get_db),
):
    """Server-side paginated, searchable, filterable, sortable website orders for admin."""
    active_tenant = user.tenantId or tenantId
    where_clauses = ["o.tenantId = :t", "o.source = 'WEBSITE'"]
    params: dict = {"t": active_tenant}

    if status and status.upper() != "ALL":
        where_clauses.append("UPPER(o.status) = :st")
        params["st"] = status.strip().upper()

    if search and search.strip():
        where_clauses.append(
            "(LOWER(o.orderNo) LIKE :q OR LOWER(COALESCE(c.name, '')) LIKE :q "
            "OR LOWER(COALESCE(c.phone, '')) LIKE :q OR LOWER(COALESCE(c.email, '')) LIKE :q "
            "OR LOWER(COALESCE(o.note, '')) LIKE :q "
            "OR EXISTS (SELECT 1 FROM sales_order_items oi2 LEFT JOIN products p2 ON p2.id = oi2.productId "
            "WHERE oi2.salesOrderId = o.id AND LOWER(COALESCE(p2.name, '')) LIKE :q))"
        )
        params["q"] = f"%{search.strip().lower()}%"

    where_sql = " AND ".join(where_clauses)

    sort_map = {
        "newest": "o.createdAt DESC",
        "oldest": "o.createdAt ASC",
        "total_desc": "o.total DESC",
        "total_asc": "o.total ASC",
    }
    order_by = sort_map.get(sort, "o.createdAt DESC")

    total_row = (await db.execute(
        text(f"SELECT COUNT(*) FROM sales_orders o LEFT JOIN customers c ON c.id = o.customerId WHERE {where_sql}"),
        params,
    )).first()
    total = int(total_row[0] or 0) if total_row else 0
    total_pages = max(1, (total + limit - 1) // limit)
    offset = (page - 1) * limit

    orders = rows_to_dicts((await db.execute(
        text(
            f"SELECT o.id, o.orderNo, o.status, o.subtotal, o.discountTotal, o.taxTotal, o.total, o.source, o.note, o.createdAt, "
            f"c.name AS customerName, c.phone AS customerPhone, c.email AS customerEmail "
            f"FROM sales_orders o "
            f"LEFT JOIN customers c ON c.id = o.customerId "
            f"WHERE {where_sql} ORDER BY {order_by} LIMIT :lim OFFSET :off"
        ),
        {**params, "lim": limit, "off": offset},
    )).fetchall())

    for o in orders:
        items = rows_to_dicts((await db.execute(
            text(
                "SELECT oi.id, oi.productId, oi.qtyOrdered, oi.unitPrice, oi.lineTotal, "
                "p.name AS productName, p.sku AS productSku "
                "FROM sales_order_items oi "
                "LEFT JOIN products p ON p.id = oi.productId "
                "WHERE oi.salesOrderId=:oid AND oi.tenantId=:t"
            ),
            {"oid": o["id"], "t": active_tenant},
        )).fetchall())
        o["items"] = items
        o["totalQty"] = sum(float(it.get("qtyOrdered") or 0) for it in items)

    return ok({
        "items": orders,
        "total": total,
        "page": page,
        "limit": limit,
        "totalPages": total_pages,
    })


@router.delete("/admin/orders/{orderId}")
async def delete_admin_order(
    orderId: str,
    user: AuthUser = Depends(require_ecommerce_admin),
    tenantId: str = Depends(resolve_tenant),
    db: AsyncSession = Depends(get_db),
):
    """Deletes a website order and its line items for the active tenant."""
    active_tenant = user.tenantId or tenantId
    existing = (await db.execute(
        text("SELECT id FROM sales_orders WHERE id=:oid AND tenantId=:t LIMIT 1"),
        {"oid": orderId, "t": active_tenant},
    )).first()
    if not existing:
        return err("Order not found", 404)

    await db.execute(
        text("DELETE FROM sales_order_items WHERE salesOrderId=:oid AND tenantId=:t"),
        {"oid": orderId, "t": active_tenant},
    )
    await db.execute(
        text("DELETE FROM sales_orders WHERE id=:oid AND tenantId=:t"),
        {"oid": orderId, "t": active_tenant},
    )
    await db.commit()
    return ok({"deleted": True, "id": orderId})


@router.get("/admin/products")
async def list_admin_products(
    search: str = "",
    categoryId: str = "",
    sort: str = "newest",
    page: int = Query(1, ge=1),
    limit: int = Query(10, ge=1, le=100),
    user: AuthUser = Depends(require_ecommerce_admin),
    tenantId: str = Depends(resolve_tenant),
    db: AsyncSession = Depends(get_db),
):
    """Server-side paginated, searchable, filterable, sortable products for admin."""
    active_tenant = user.tenantId or tenantId
    where_clauses = ["p.tenantId = :t", "p.status != 'DELETED'"]
    params: dict = {"t": active_tenant}

    if categoryId and categoryId != "ALL":
        where_clauses.append("p.categoryId = :cid")
        params["cid"] = categoryId

    if search and search.strip():
        where_clauses.append("(LOWER(p.name) LIKE :q OR LOWER(COALESCE(p.sku, '')) LIKE :q)")
        params["q"] = f"%{search.strip().lower()}%"

    where_sql = " AND ".join(where_clauses)
    sort_map = {
        "newest": "p.createdAt DESC",
        "name_asc": "p.name ASC",
        "price_asc": "p.sellingPrice ASC",
        "price_desc": "p.sellingPrice DESC",
    }
    order_by = sort_map.get(sort, "p.createdAt DESC")

    total_row = (await db.execute(
        text(f"SELECT COUNT(*) FROM products p WHERE {where_sql}"),
        params,
    )).first()
    total = int(total_row[0] or 0) if total_row else 0
    total_pages = max(1, (total + limit - 1) // limit)
    offset = (page - 1) * limit

    items = rows_to_dicts((await db.execute(
        text(
            f"SELECT p.id, p.name, p.sku, p.barcode, p.productType, p.costPrice, p.sellingPrice, p.wholesalePrice, "
            f"p.imageUrl, p.description, p.status, p.categoryId, p.brandId, p.unitId, p.manufacturer, p.taxRate, p.warrantyDays, p.reorderPoint, "
            f"c.name AS categoryName, b.name AS brandName, u.name AS unitName, "
            f"COALESCE((SELECT SUM(qtyOnHand - qtyReserved) FROM stock WHERE productId = p.id AND tenantId = p.tenantId), 0) AS totalStock "
            f"FROM products p "
            f"LEFT JOIN categories c ON c.id = p.categoryId "
            f"LEFT JOIN brands b ON b.id = p.brandId "
            f"LEFT JOIN units u ON u.id = p.unitId "
            f"WHERE {where_sql} ORDER BY {order_by} LIMIT :lim OFFSET :off"
        ),
        {**params, "lim": limit, "off": offset},
    )).fetchall())

    cats = rows_to_dicts((await db.execute(
        text("SELECT id, name FROM categories WHERE tenantId = :t ORDER BY name ASC"),
        {"t": active_tenant},
    )).fetchall())
    brands = rows_to_dicts((await db.execute(
        text("SELECT id, name FROM brands WHERE tenantId = :t ORDER BY name ASC"),
        {"t": active_tenant},
    )).fetchall())
    units = rows_to_dicts((await db.execute(
        text("SELECT id, name FROM units WHERE tenantId = :t ORDER BY name ASC"),
        {"t": active_tenant},
    )).fetchall())

    return ok({
        "items": items,
        "categories": cats,
        "brands": brands,
        "units": units,
        "total": total,
        "page": page,
        "limit": limit,
        "totalPages": total_pages,
    })


@router.post("/admin/products")
async def create_admin_product(
    body: dict,
    user: AuthUser = Depends(require_ecommerce_admin),
    tenantId: str = Depends(resolve_tenant),
    db: AsyncSession = Depends(get_db),
):
    """Create a product directly from the admin panel (synced with POS)."""
    active_tenant = user.tenantId or tenantId
    name = str(body.get("name") or "").strip()
    if not name:
        return err("Product name is required", 400)

    pid = _uid()
    sku = str(body.get("sku") or "").strip() or f"SKU-{pid[:6].upper()}"
    barcode = str(body.get("barcode") or "").strip() or None
    product_type = str(body.get("productType") or "RETAIL").strip().upper()
    cost_price = float(body.get("costPrice") or 0)
    selling_price = float(body.get("sellingPrice") or 0)
    wholesale_price = float(body.get("wholesalePrice")) if body.get("wholesalePrice") not in (None, "") else None
    category_id = str(body.get("categoryId") or "").strip() or None
    brand_id = str(body.get("brandId") or "").strip() or None
    unit_id = str(body.get("unitId") or "").strip() or None
    manufacturer = str(body.get("manufacturer") or "").strip() or None
    tax_rate = float(body.get("taxRate") or 0)
    warranty_days = int(body.get("warrantyDays")) if body.get("warrantyDays") not in (None, "") else None
    reorder_point = int(body.get("reorderPoint")) if body.get("reorderPoint") not in (None, "") else None
    image_url = str(body.get("imageUrl") or "").strip() or None
    description = str(body.get("description") or "").strip() or None
    status = str(body.get("status") or "ACTIVE").strip().upper()
    if status not in {"ACTIVE", "INACTIVE"}:
        status = "ACTIVE"

    now = datetime.utcnow()
    await db.execute(
        text(
            "INSERT INTO products (id, tenantId, name, sku, barcode, productType, costPrice, sellingPrice, wholesalePrice, "
            "categoryId, brandId, unitId, manufacturer, taxRate, warrantyDays, reorderPoint, imageUrl, description, status, createdAt, updatedAt) "
            "VALUES (:id, :t, :name, :sku, :barcode, :ptype, :cost, :price, :wprice, :cid, :bid, :uid, :mfg, :tax, :war, :reorder, :img, :desc, :st, :now, :now)"
        ),
        {
            "id": pid,
            "t": active_tenant,
            "name": name,
            "sku": sku,
            "barcode": barcode,
            "ptype": product_type,
            "cost": cost_price,
            "price": selling_price,
            "wprice": wholesale_price,
            "cid": category_id,
            "bid": brand_id,
            "uid": unit_id,
            "mfg": manufacturer,
            "tax": tax_rate,
            "war": warranty_days,
            "reorder": reorder_point,
            "img": image_url,
            "desc": description,
            "st": status,
            "now": now,
        },
    )

    initial_stock = float(body.get("initialStock") or 0)
    if initial_stock > 0:
        wh_row = (await db.execute(
            text("SELECT id, branchId FROM warehouses WHERE tenantId=:t LIMIT 1"),
            {"t": active_tenant},
        )).first()
        if wh_row:
            await db.execute(
                text(
                    "INSERT INTO stock (id, tenantId, warehouseId, productId, qtyOnHand, qtyReserved, createdAt, updatedAt) "
                    "VALUES (:id, :t, :wh, :pid, :qty, 0, :now, :now)"
                ),
                {"id": _uid(), "t": active_tenant, "wh": wh_row[0], "pid": pid, "qty": initial_stock, "now": now},
            )

    await db.commit()
    return ok({"id": pid, "name": name, "sku": sku}, 201)


@router.put("/admin/products/{productId}")
async def update_admin_product(
    productId: str,
    body: dict,
    user: AuthUser = Depends(require_ecommerce_admin),
    tenantId: str = Depends(resolve_tenant),
    db: AsyncSession = Depends(get_db),
):
    """Update a product from the admin panel."""
    active_tenant = user.tenantId or tenantId
    name = str(body.get("name") or "").strip()
    if not name:
        return err("Product name is required", 400)

    sku = str(body.get("sku") or "").strip() or None
    barcode = str(body.get("barcode") or "").strip() or None
    product_type = str(body.get("productType") or "RETAIL").strip().upper()
    cost_price = float(body.get("costPrice") or 0)
    selling_price = float(body.get("sellingPrice") or 0)
    wholesale_price = float(body.get("wholesalePrice")) if body.get("wholesalePrice") not in (None, "") else None
    category_id = str(body.get("categoryId") or "").strip() or None
    brand_id = str(body.get("brandId") or "").strip() or None
    unit_id = str(body.get("unitId") or "").strip() or None
    manufacturer = str(body.get("manufacturer") or "").strip() or None
    tax_rate = float(body.get("taxRate") or 0)
    warranty_days = int(body.get("warrantyDays")) if body.get("warrantyDays") not in (None, "") else None
    reorder_point = int(body.get("reorderPoint")) if body.get("reorderPoint") not in (None, "") else None
    image_url = str(body.get("imageUrl") or "").strip() or None
    description = str(body.get("description") or "").strip() or None
    status = str(body.get("status") or "ACTIVE").strip().upper()
    if status not in {"ACTIVE", "INACTIVE"}:
        status = "ACTIVE"

    await db.execute(
        text(
            "UPDATE products SET name=:name, sku=:sku, barcode=:barcode, productType=:ptype, costPrice=:cost, "
            "sellingPrice=:price, wholesalePrice=:wprice, categoryId=:cid, brandId=:bid, unitId=:uid, "
            "manufacturer=:mfg, taxRate=:tax, warrantyDays=:war, reorderPoint=:reorder, "
            "imageUrl=:img, description=:desc, status=:st, updatedAt=:now "
            "WHERE id=:pid AND tenantId=:t"
        ),
        {
            "name": name,
            "sku": sku,
            "barcode": barcode,
            "ptype": product_type,
            "cost": cost_price,
            "price": selling_price,
            "wprice": wholesale_price,
            "cid": category_id,
            "bid": brand_id,
            "uid": unit_id,
            "mfg": manufacturer,
            "tax": tax_rate,
            "war": warranty_days,
            "reorder": reorder_point,
            "img": image_url,
            "desc": description,
            "st": status,
            "now": datetime.utcnow(),
            "pid": productId,
            "t": active_tenant,
        },
    )
    await db.commit()
    return ok({"id": productId, "name": name})


@router.delete("/admin/products/{productId}")
async def delete_admin_product(
    productId: str,
    user: AuthUser = Depends(require_ecommerce_admin),
    tenantId: str = Depends(resolve_tenant),
    db: AsyncSession = Depends(get_db),
):
    """Delete or archive a product safely."""
    active_tenant = user.tenantId or tenantId
    ref_row = (await db.execute(
        text("SELECT COUNT(*) FROM sales_order_items WHERE productId=:pid AND tenantId=:t"),
        {"pid": productId, "t": active_tenant},
    )).first()
    has_orders = int(ref_row[0] or 0) > 0 if ref_row else False

    if has_orders:
        await db.execute(
            text("UPDATE products SET status='DELETED', updatedAt=:now WHERE id=:pid AND tenantId=:t"),
            {"now": datetime.utcnow(), "pid": productId, "t": active_tenant},
        )
    else:
        await db.execute(
            text("DELETE FROM stock WHERE productId=:pid AND tenantId=:t"),
            {"pid": productId, "t": active_tenant},
        )
        await db.execute(
            text("DELETE FROM products WHERE id=:pid AND tenantId=:t"),
            {"pid": productId, "t": active_tenant},
        )
    await db.commit()
    return ok({"deleted": True, "id": productId})


@router.get("/admin/customers")
async def list_admin_customers(
    search: str = "",
    filter: str = "ALL",
    sort: str = "newest",
    page: int = Query(1, ge=1),
    limit: int = Query(20, ge=1, le=100),
    user: AuthUser = Depends(require_ecommerce_admin),
    tenantId: str = Depends(resolve_tenant),
    db: AsyncSession = Depends(get_db),
):
    """Server-side paginated, searchable, filterable, sortable customers/users strictly scoped to active tenant."""
    active_tenant = user.tenantId or tenantId
    where_clauses = ["c.tenantId = :t"]
    params: dict = {"t": active_tenant}

    if search and search.strip():
        where_clauses.append(
            "(LOWER(COALESCE(c.name, '')) LIKE :q OR LOWER(COALESCE(c.phone, '')) LIKE :q "
            "OR LOWER(COALESCE(c.email, '')) LIKE :q)"
        )
        params["q"] = f"%{search.strip().lower()}%"

    flt = (filter or "ALL").upper()
    if flt == "WITH_ORDERS":
        where_clauses.append(
            "EXISTS (SELECT 1 FROM sales_orders o2 WHERE o2.customerId = c.id AND o2.tenantId = c.tenantId AND o2.source = 'WEBSITE')"
        )
    elif flt == "REGISTERED":
        where_clauses.append("COALESCE(c.notes, '') LIKE '%\"pw\"%'")

    where_sql = " AND ".join(where_clauses)
    sort_map = {
        "newest": "c.createdAt DESC",
        "oldest": "c.createdAt ASC",
        "name_asc": "c.name ASC",
        "orders_desc": "orderCount DESC, c.createdAt DESC",
    }
    order_by = sort_map.get(sort, "c.createdAt DESC")

    total_row = (await db.execute(
        text(f"SELECT COUNT(*) FROM customers c WHERE {where_sql}"),
        params,
    )).first()
    total = int(total_row[0] or 0) if total_row else 0
    total_pages = max(1, (total + limit - 1) // limit)
    offset = (page - 1) * limit

    items = rows_to_dicts((await db.execute(
        text(
            f"SELECT c.id, c.name, c.phone, c.email, c.address, c.city, COALESCE(c.status, 'ACTIVE') AS status, c.createdAt, "
            f"(SELECT COUNT(*) FROM sales_orders o WHERE o.customerId = c.id AND o.tenantId = c.tenantId AND o.source = 'WEBSITE') AS orderCount "
            f"FROM customers c WHERE {where_sql} ORDER BY {order_by} LIMIT :lim OFFSET :off"
        ),
        {**params, "lim": limit, "off": offset},
    )).fetchall())

    return ok({
        "items": items,
        "total": total,
        "page": page,
        "limit": limit,
        "totalPages": total_pages,
    })


@router.post("/admin/customers")
async def create_admin_customer(
    body: dict,
    user: AuthUser = Depends(require_ecommerce_admin),
    tenantId: str = Depends(resolve_tenant),
    db: AsyncSession = Depends(get_db),
):
    """Create a new customer/user for the active tenant."""
    active_tenant = user.tenantId or tenantId
    name = str(body.get("name") or "").strip()
    phone = str(body.get("phone") or "").strip()
    email = str(body.get("email") or "").strip() or None
    address = str(body.get("address") or "").strip() or None
    city = str(body.get("city") or "").strip() or None
    password = str(body.get("password") or "")
    status = str(body.get("status") or "ACTIVE").strip().upper()
    if status not in {"ACTIVE", "INACTIVE"}:
        status = "ACTIVE"

    if not name or not phone:
        return err("Name and phone number are required", 400)

    dup = (await db.execute(
        text("SELECT id FROM customers WHERE phone=:p AND tenantId=:t LIMIT 1"),
        {"p": phone, "t": active_tenant},
    )).first()
    if dup:
        return err("Phone number already exists for this store", 409)

    notes_obj = {}
    if password:
        notes_obj["pw"] = hash_password(password)

    cid = _uid()
    now = datetime.utcnow()
    await db.execute(
        text(
            "INSERT INTO customers (id, tenantId, name, phone, email, address, city, status, notes, createdAt, updatedAt) "
            "VALUES (:id, :t, :name, :phone, :email, :addr, :city, :st, :notes, :now, :now)"
        ),
        {
            "id": cid,
            "t": active_tenant,
            "name": name,
            "phone": phone,
            "email": email,
            "addr": address,
            "city": city,
            "st": status,
            "notes": json.dumps(notes_obj) if notes_obj else None,
            "now": now,
        },
    )
    await db.commit()
    return ok({"id": cid, "name": name, "phone": phone, "status": status}, 201)


@router.put("/admin/customers/{customerId}")
async def update_admin_customer(
    customerId: str,
    body: dict,
    user: AuthUser = Depends(require_ecommerce_admin),
    tenantId: str = Depends(resolve_tenant),
    db: AsyncSession = Depends(get_db),
):
    """Update a customer/user for the active tenant."""
    active_tenant = user.tenantId or tenantId
    name = str(body.get("name") or "").strip()
    phone = str(body.get("phone") or "").strip()
    email = str(body.get("email") or "").strip() or None
    address = str(body.get("address") or "").strip() or None
    city = str(body.get("city") or "").strip() or None
    password = str(body.get("password") or "")
    status = str(body.get("status") or "ACTIVE").strip().upper()
    if status not in {"ACTIVE", "INACTIVE"}:
        status = "ACTIVE"

    if not name or not phone:
        return err("Name and phone number are required", 400)

    row = (await db.execute(
        text("SELECT notes FROM customers WHERE id=:cid AND tenantId=:t LIMIT 1"),
        {"cid": customerId, "t": active_tenant},
    )).first()
    if not row:
        return err("User not found", 404)

    dup = (await db.execute(
        text("SELECT id FROM customers WHERE phone=:p AND tenantId=:t AND id!=:cid LIMIT 1"),
        {"p": phone, "t": active_tenant, "cid": customerId},
    )).first()
    if dup:
        return err("Phone number is already used by another user", 409)

    notes_obj = _parse_customer_notes(row[0])
    if password:
        notes_obj["pw"] = hash_password(password)

    await db.execute(
        text(
            "UPDATE customers SET name=:name, phone=:phone, email=:email, address=:addr, city=:city, "
            "status=:st, notes=:notes, updatedAt=:now WHERE id=:cid AND tenantId=:t"
        ),
        {
            "name": name,
            "phone": phone,
            "email": email,
            "addr": address,
            "city": city,
            "st": status,
            "notes": json.dumps(notes_obj) if notes_obj else None,
            "now": datetime.utcnow(),
            "cid": customerId,
            "t": active_tenant,
        },
    )
    await db.commit()
    return ok({"id": customerId, "name": name, "phone": phone, "status": status})


@router.patch("/admin/customers/{customerId}/status")
async def update_admin_customer_status(
    customerId: str,
    body: dict,
    user: AuthUser = Depends(require_ecommerce_admin),
    tenantId: str = Depends(resolve_tenant),
    db: AsyncSession = Depends(get_db),
):
    """Activate or deactivate a customer/user."""
    active_tenant = user.tenantId or tenantId
    next_status = str(body.get("status") or "").strip().upper()
    if next_status not in {"ACTIVE", "INACTIVE"}:
        return err("Status must be ACTIVE or INACTIVE", 400)

    await db.execute(
        text("UPDATE customers SET status=:st, updatedAt=:now WHERE id=:cid AND tenantId=:t"),
        {"st": next_status, "now": datetime.utcnow(), "cid": customerId, "t": active_tenant},
    )
    await db.commit()
    return ok({"id": customerId, "status": next_status})


@router.get("/admin/inquiries")
async def list_admin_inquiries(
    search: str = "",
    sort: str = "newest",
    page: int = Query(1, ge=1),
    limit: int = Query(10, ge=1, le=100),
    user: AuthUser = Depends(require_ecommerce_admin),
    tenantId: str = Depends(resolve_tenant),
    db: AsyncSession = Depends(get_db),
):
    """Server-side searchable, sortable, paginated website contact inquiries."""
    active_tenant = user.tenantId or tenantId
    row = (await db.execute(
        text("SELECT value FROM tenant_settings WHERE tenantId=:t AND settingKey='website_inquiries' LIMIT 1"),
        {"t": active_tenant},
    )).first()
    inquiries = []
    if row and row[0]:
        try:
            inquiries = json.loads(row[0]) if isinstance(row[0], str) else []
        except Exception:
            inquiries = []

    if search and search.strip():
        q = search.strip().lower()
        inquiries = [
            inq for inq in inquiries
            if q in str(inq.get("name", "")).lower()
            or q in str(inq.get("phone", "")).lower()
            or q in str(inq.get("email", "")).lower()
            or q in str(inq.get("message", "")).lower()
        ]

    if sort == "oldest":
        inquiries = sorted(inquiries, key=lambda x: str(x.get("createdAt") or ""))
    else:
        inquiries = sorted(inquiries, key=lambda x: str(x.get("createdAt") or ""), reverse=True)

    total = len(inquiries)
    total_pages = max(1, (total + limit - 1) // limit)
    offset = (page - 1) * limit
    paged = inquiries[offset: offset + limit]

    return ok({
        "items": paged,
        "total": total,
        "page": page,
        "limit": limit,
        "totalPages": total_pages,
    })


@router.delete("/admin/inquiries/{inquiryId}")
async def delete_admin_inquiry(
    inquiryId: str,
    user: AuthUser = Depends(require_ecommerce_admin),
    tenantId: str = Depends(resolve_tenant),
    db: AsyncSession = Depends(get_db),
):
    """Delete a contact inquiry by ID."""
    active_tenant = user.tenantId or tenantId
    row = (await db.execute(
        text("SELECT id, value FROM tenant_settings WHERE tenantId=:t AND settingKey='website_inquiries' LIMIT 1"),
        {"t": active_tenant},
    )).first()
    if not row or not row[1]:
        return err("Inquiry not found", 404)

    try:
        inquiries = json.loads(row[1]) if isinstance(row[1], str) else []
    except Exception:
        inquiries = []

    next_list = [inq for inq in inquiries if str(inq.get("id")) != inquiryId]
    await db.execute(
        text("UPDATE tenant_settings SET value=:v, updatedAt=NOW() WHERE id=:id"),
        {"v": json.dumps(next_list, ensure_ascii=False), "id": row[0]},
    )
    await db.commit()
    return ok({"deleted": True, "id": inquiryId})


# ─────────────────────────────────────────────────────────────────────────────
# 11. CUSTOMER REVIEWS (STOREFRONT + ADMIN MODERATION)
# ─────────────────────────────────────────────────────────────────────────────

async def _load_tenant_reviews(db: AsyncSession, tenant_id: str):
    row = (await db.execute(
        text("SELECT id, value FROM tenant_settings WHERE tenantId=:t AND settingKey='storefront_reviews' LIMIT 1"),
        {"t": tenant_id},
    )).first()
    items = []
    if row and row[1]:
        try:
            parsed = json.loads(row[1]) if isinstance(row[1], str) else row[1]
            if isinstance(parsed, list):
                items = parsed
        except Exception:
            items = []
    return row[0] if row else None, items


async def _save_tenant_reviews(db: AsyncSession, tenant_id: str, row_id, items: list):
    payload = json.dumps(items, ensure_ascii=False)
    if row_id:
        await db.execute(
            text("UPDATE tenant_settings SET value=:v, updatedAt=NOW() WHERE id=:id"),
            {"v": payload, "id": row_id},
        )
    else:
        await db.execute(
            text("INSERT INTO tenant_settings (id, tenantId, settingKey, value, createdAt, updatedAt) VALUES (:id, :t, 'storefront_reviews', :v, NOW(), NOW())"),
            {"id": _uid(), "t": tenant_id, "v": payload},
        )
    await db.commit()


@router.get("/reviews")
async def get_public_reviews(
    productId: Optional[str] = None,
    tenantId: str = Depends(resolve_tenant),
    db: AsyncSession = Depends(get_db),
):
    """Returns approved customer reviews for the storefront (optionally filtered by productId)."""
    _, reviews = await _load_tenant_reviews(db, tenantId)
    approved = [r for r in reviews if str(r.get("status") or "").upper() == "APPROVED"]
    if productId:
        approved = [r for r in approved if str(r.get("productId") or "") == productId]
    approved.sort(key=lambda x: str(x.get("createdAt") or ""), reverse=True)
    return ok(approved)


@router.post("/reviews")
async def submit_public_review(
    body: dict,
    tenantId: str = Depends(resolve_tenant),
    db: AsyncSession = Depends(get_db),
):
    """Submits a customer review (starts as PENDING until Admin approves)."""
    name = str(body.get("name") or "").strip()
    comment = str(body.get("comment") or "").strip()
    role = str(body.get("role") or "Verified Customer").strip()
    product_id = str(body.get("productId") or "").strip() or None
    product_name = str(body.get("productName") or "").strip() or None
    try:
        rating = min(5, max(1, int(body.get("rating") or 5)))
    except Exception:
        rating = 5

    if not name or not comment:
        return err("Name and review comment are required", 400)

    row_id, reviews = await _load_tenant_reviews(db, tenantId)
    new_review = {
        "id": _uid(),
        "name": name,
        "role": role,
        "rating": rating,
        "comment": comment,
        "productId": product_id,
        "productName": product_name,
        "status": "PENDING",
        "createdAt": datetime.utcnow().isoformat() + "Z",
    }
    reviews.insert(0, new_review)
    await _save_tenant_reviews(db, tenantId, row_id, reviews)
    return ok(new_review)


@router.get("/admin/reviews")
async def get_admin_reviews(
    search: Optional[str] = None,
    status: Optional[str] = None,
    sort: Optional[str] = "newest",
    page: int = 1,
    limit: int = 20,
    user: AuthUser = Depends(require_ecommerce_admin),
    tenantId: str = Depends(resolve_tenant),
    db: AsyncSession = Depends(get_db),
):
    """Paginated list of all customer reviews for Admin moderation."""
    active_tenant = user.tenantId or tenantId
    page = max(1, page)
    limit = min(max(1, limit), 100)
    _, reviews = await _load_tenant_reviews(db, active_tenant)

    if status and status.upper() != "ALL":
        target_status = status.upper()
        reviews = [r for r in reviews if str(r.get("status") or "PENDING").upper() == target_status]

    if search and search.strip():
        q = search.strip().lower()
        reviews = [
            r for r in reviews
            if q in str(r.get("name", "")).lower()
            or q in str(r.get("role", "")).lower()
            or q in str(r.get("comment", "")).lower()
        ]

    if sort == "oldest":
        reviews = sorted(reviews, key=lambda x: str(x.get("createdAt") or ""))
    elif sort == "rating_desc":
        reviews = sorted(reviews, key=lambda x: int(x.get("rating") or 5), reverse=True)
    else:
        reviews = sorted(reviews, key=lambda x: str(x.get("createdAt") or ""), reverse=True)

    total = len(reviews)
    total_pages = max(1, (total + limit - 1) // limit)
    offset = (page - 1) * limit
    paged = reviews[offset: offset + limit]

    return ok({
        "items": paged,
        "total": total,
        "page": page,
        "limit": limit,
        "totalPages": total_pages,
    })


@router.post("/admin/reviews")
async def create_admin_review(
    body: dict,
    user: AuthUser = Depends(require_ecommerce_admin),
    tenantId: str = Depends(resolve_tenant),
    db: AsyncSession = Depends(get_db),
):
    """Create a review directly from Admin (defaults to APPROVED)."""
    active_tenant = user.tenantId or tenantId
    name = str(body.get("name") or "").strip()
    comment = str(body.get("comment") or "").strip()
    role = str(body.get("role") or "Verified Customer").strip()
    status_val = str(body.get("status") or "APPROVED").strip().upper()
    if status_val not in {"PENDING", "APPROVED", "REJECTED"}:
        status_val = "APPROVED"
    try:
        rating = min(5, max(1, int(body.get("rating") or 5)))
    except Exception:
        rating = 5

    if not name or not comment:
        return err("Name and comment are required", 400)

    row_id, reviews = await _load_tenant_reviews(db, active_tenant)
    new_review = {
        "id": _uid(),
        "name": name,
        "role": role,
        "rating": rating,
        "comment": comment,
        "status": status_val,
        "createdAt": datetime.utcnow().isoformat() + "Z",
    }
    reviews.insert(0, new_review)
    await _save_tenant_reviews(db, active_tenant, row_id, reviews)
    return ok(new_review)


@router.patch("/admin/reviews/{reviewId}")
async def update_admin_review(
    reviewId: str,
    body: dict,
    user: AuthUser = Depends(require_ecommerce_admin),
    tenantId: str = Depends(resolve_tenant),
    db: AsyncSession = Depends(get_db),
):
    """Approve, reject, or edit a review."""
    active_tenant = user.tenantId or tenantId
    row_id, reviews = await _load_tenant_reviews(db, active_tenant)
    target = None
    for r in reviews:
        if str(r.get("id")) == reviewId:
            if "status" in body:
                st = str(body["status"]).strip().upper()
                if st in {"PENDING", "APPROVED", "REJECTED"}:
                    r["status"] = st
            if "name" in body and str(body["name"]).strip():
                r["name"] = str(body["name"]).strip()
            if "role" in body:
                r["role"] = str(body["role"]).strip()
            if "comment" in body and str(body["comment"]).strip():
                r["comment"] = str(body["comment"]).strip()
            if "rating" in body:
                try:
                    r["rating"] = min(5, max(1, int(body["rating"])))
                except Exception:
                    pass
            target = r
            break

    if not target:
        return err("Review not found", 404)

    await _save_tenant_reviews(db, active_tenant, row_id, reviews)
    return ok(target)


@router.delete("/admin/reviews/{reviewId}")
async def delete_admin_review(
    reviewId: str,
    user: AuthUser = Depends(require_ecommerce_admin),
    tenantId: str = Depends(resolve_tenant),
    db: AsyncSession = Depends(get_db),
):
    """Delete a review by ID."""
    active_tenant = user.tenantId or tenantId
    row_id, reviews = await _load_tenant_reviews(db, active_tenant)
    next_list = [r for r in reviews if str(r.get("id")) != reviewId]
    if len(next_list) == len(reviews):
        return err("Review not found", 404)
    await _save_tenant_reviews(db, active_tenant, row_id, next_list)
    return ok({"deleted": True, "id": reviewId})


# ─────────────────────────────────────────────────────────────────────────────
# 12. ADMIN REPORTS (SALES, ORDERS, PRODUCTS, CUSTOMERS)
# ─────────────────────────────────────────────────────────────────────────────

@router.get("/admin/reports")
async def get_admin_reports(
    fromDate: Optional[str] = None,
    toDate: Optional[str] = None,
    user: AuthUser = Depends(require_ecommerce_admin),
    tenantId: str = Depends(resolve_tenant),
    db: AsyncSession = Depends(get_db),
):
    """Comprehensive e-commerce reports scoped to the active tenant."""
    active_tenant = user.tenantId or tenantId

    where_clauses = ["so.tenantId = :t", "so.source = 'WEBSITE'"]
    params: dict = {"t": active_tenant}

    if fromDate and fromDate.strip():
        try:
            params["from_dt"] = datetime.strptime(fromDate.strip()[:10], "%Y-%m-%d")
            where_clauses.append("so.createdAt >= :from_dt")
        except Exception:
            pass
    if toDate and toDate.strip():
        try:
            params["to_dt"] = datetime.strptime(toDate.strip()[:10], "%Y-%m-%d").replace(hour=23, minute=59, second=59)
            where_clauses.append("so.createdAt <= :to_dt")
        except Exception:
            pass

    where_sql = " AND ".join(where_clauses)

    orders = rows_to_dicts((await db.execute(
        text(f"""
            SELECT so.id, so.orderNo, so.customerId, so.status, so.total, so.createdAt,
                   c.name AS customerName, c.phone AS customerPhone, c.email AS customerEmail
            FROM sales_orders so
            LEFT JOIN customers c ON c.id = so.customerId
            WHERE {where_sql}
            ORDER BY so.createdAt DESC
        """),
        params,
    )).fetchall())

    total_orders = len(orders)
    non_cancelled = [o for o in orders if str(o.get("status") or "").upper() != "CANCELLED"]
    cancelled_orders = [o for o in orders if str(o.get("status") or "").upper() == "CANCELLED"]

    total_revenue = sum(float(o.get("total") or 0) for o in non_cancelled)
    cancelled_value = sum(float(o.get("total") or 0) for o in cancelled_orders)
    avg_order_value = (total_revenue / len(non_cancelled)) if non_cancelled else 0.0

    # Daily Sales Breakdown
    daily_map: dict = {}
    status_map: dict = {}
    customer_map: dict = {}

    for o in orders:
        st = str(o.get("status") or "PENDING").upper()
        amt = float(o.get("total") or 0)
        if st not in status_map:
            status_map[st] = {"status": st, "count": 0, "total": 0.0}
        status_map[st]["count"] += 1
        status_map[st]["total"] += amt

        dt_str = str(o.get("createdAt") or "")[:10] or "Unknown"
        if dt_str not in daily_map:
            daily_map[dt_str] = {"date": dt_str, "orders": 0, "revenue": 0.0, "cancelled": 0}
        daily_map[dt_str]["orders"] += 1
        if st == "CANCELLED":
            daily_map[dt_str]["cancelled"] += 1
        else:
            daily_map[dt_str]["revenue"] += amt

        if st != "CANCELLED":
            ckey = str(o.get("customerPhone") or o.get("customerEmail") or o.get("customerName") or "Guest")
            if ckey not in customer_map:
                customer_map[ckey] = {
                    "name": o.get("customerName") or "Customer",
                    "phone": o.get("customerPhone") or "-",
                    "email": o.get("customerEmail") or "-",
                    "ordersCount": 0,
                    "totalSpent": 0.0,
                }
            customer_map[ckey]["ordersCount"] += 1
            customer_map[ckey]["totalSpent"] += amt

    daily_sales = sorted(daily_map.values(), key=lambda x: x["date"], reverse=True)
    status_breakdown = sorted(status_map.values(), key=lambda x: x["count"], reverse=True)
    top_customers = sorted(customer_map.values(), key=lambda x: x["totalSpent"], reverse=True)

    # Product Sales Breakdown
    order_ids = [o["id"] for o in non_cancelled if o.get("id")]
    product_sales = []
    if order_ids:
        item_rows = rows_to_dicts((await db.execute(
            text(f"""
                SELECT soi.productId, p.name AS productName, soi.qtyOrdered, soi.unitPrice
                FROM sales_order_items soi
                JOIN sales_orders so ON so.id = soi.salesOrderId
                LEFT JOIN products p ON p.id = soi.productId
                WHERE {where_sql}
                  AND UPPER(COALESCE(so.status, 'PENDING')) != 'CANCELLED'
            """),
            params,
        )).fetchall())
        prod_map: dict = {}
        for it in item_rows:
            pid = str(it.get("productId") or it.get("productName") or "item")
            qty = float(it.get("qtyOrdered") or 1)
            price = float(it.get("unitPrice") or 0)
            if pid not in prod_map:
                prod_map[pid] = {
                    "productId": pid,
                    "productName": it.get("productName") or "Product",
                    "unitsSold": 0,
                    "revenue": 0.0,
                }
            prod_map[pid]["unitsSold"] += int(qty)
            prod_map[pid]["revenue"] += qty * price
        product_sales = sorted(prod_map.values(), key=lambda x: x["revenue"], reverse=True)

    return ok({
        "summary": {
            "totalRevenue": round(total_revenue, 2),
            "totalOrders": total_orders,
            "activeOrders": len(non_cancelled),
            "cancelledOrders": len(cancelled_orders),
            "cancelledValue": round(cancelled_value, 2),
            "avgOrderValue": round(avg_order_value, 2),
            "uniqueCustomers": len(customer_map),
        },
        "dailySales": daily_sales,
        "statusBreakdown": status_breakdown,
        "productSales": product_sales,
        "topCustomers": top_customers,
    })






