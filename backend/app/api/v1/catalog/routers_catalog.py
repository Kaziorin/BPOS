"""Catalog routers — products, categories, brands, customers, suppliers (Prompts 6-7 parity)."""
from __future__ import annotations

from fastapi import APIRouter, Depends, Query, UploadFile, File, Request
from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession
import os
import uuid
import time
from pathlib import Path

import math
from db import get_db, txn
from security import require_auth, require_permission, resolve_tenant, AuthUser
from util import ok, err, rows_to_dicts, paginate_params, ApiJSONResponse
import cache as cache_mod  # Prompt 39: TTL cache (products/customers quick-lookup)
import workflow as wf

router = APIRouter()


# ─────────────────────────── MEDIA UPLOADER ───────────────────────────

MAX_IMAGE_BYTES = 5 * 1024 * 1024  # 5 MB
ALLOWED_IMAGE_EXTS = {".jpg", ".jpeg", ".png", ".webp", ".gif", ".svg"}

@router.post("/api/v1/media/upload")
@router.post("/api/v1/upload/image")
async def upload_image_media(
    request: Request,
    file: UploadFile = File(...),
    user: AuthUser = Depends(require_auth),
    tenantId: str = Depends(resolve_tenant),
):
    if not file or not file.filename:
        return err("No file uploaded", 400)

    # Validate file extension
    ext = os.path.splitext(file.filename)[1].lower()
    if ext not in ALLOWED_IMAGE_EXTS:
        return err("Invalid image format. Allowed: JPG, PNG, WEBP, GIF, SVG", 400)

    # Validate content type
    if file.content_type and not file.content_type.startswith("image/"):
        return err("File must be an image", 400)

    # Read file bytes
    contents = await file.read()

    # Validate file size
    if len(contents) > MAX_IMAGE_BYTES:
        return err("File too large (max 5 MB)", 400)

    # Save physically to backend/image_storage folder
    backend_dir = Path(__file__).resolve().parent.parent.parent.parent.parent
    storage_dir = os.path.join(backend_dir, "image_storage")
    os.makedirs(storage_dir, exist_ok=True)

    safe_filename = f"{uuid.uuid4().hex[:12]}{ext}"
    file_path = os.path.join(storage_dir, safe_filename)

    # Disk space headroom check (Unix-like only; skipped on Windows)
    try:
        st = os.statvfs(os.path.dirname(file_path))
        free_bytes = st.f_bavail * st.f_frsize
        if free_bytes < len(contents) + (50 * 1024 * 1024):
            return err("Server storage low", 507)
    except (AttributeError, OSError):
        pass

    with open(file_path, "wb") as f:
        f.write(contents)

    url = f"/image_storage/{safe_filename}"
    return ok({"url": url, "filename": safe_filename, "originalName": file.filename, "size": len(contents)}, 201)


# ─────────────────────────── PRODUCTS ───────────────────────────

_CATALOG_VERTICAL_SKUS: dict[str, tuple[str, ...]] = {
    "retail": ("RET-", "RETAIL-"),
    "restaurant": ("RST-", "REST-", "FD-", "FOOD-", "CAFE-", "BUR-"),
    "grocery": ("GRC-", "GRO-", "GROCERY-"),
    "pharmacy": ("PHM-", "PH-", "MED-", "RX-"),
    "wholesale": ("WHS-", "WH-", "WHL-", "WS-", "BULK-"),
    "bakery": ("BAK-",),
    "repair": ("RPR-", "REP-", "LAB-"),
    "salon": ("SLN-", "SAL-", "SRV-"),
    "manufacturing": ("MFG-",),
    "franchise": ("FR-", "FRN-"),
}

_CATALOG_VERTICAL_TYPES: dict[str, tuple[str, ...]] = {
    "retail": ("retail",),
    "restaurant": ("restaurant", "food", "menu_item", "dish", "beverage"),
    "grocery": ("grocery", "produce", "dairy", "pantry"),
    "pharmacy": ("pharmacy", "medicine", "rx", "otc"),
    "wholesale": ("wholesale", "wholesaler", "b2b", "bulk"),
    "bakery": ("bakery", "pastry", "bread", "cake"),
    "repair": ("repair", "spare_part", "spare_parts", "part", "parts"),
    "salon": ("salon", "beauty", "cosmetic"),
    "manufacturing": ("manufacturing", "finished_good"),
    "franchise": ("franchise",),
}

_CATALOG_VERTICAL_CAT_KEYWORDS: dict[str, tuple[str, ...]] = {
    "pharmacy": ("pharma", "medicine", "antibiotic", "first aid", "vitamin", "cardiac", "allergy", "diabetes", "gastric", "respiratory", "cough", "pain"),
    "restaurant": ("biryani", "burger", "pizza", "pasta", "grill", "bbq", "curry", "curries", "salad", "sandwich", "soup", "starter", "side", "dessert", "beverage", "drink", "restaurant", "food", "coffee", "tea"),
    "bakery": ("bakery", "bread", "cake", "pastry", "cookie", "biscuit", "savory", "donut", "muffin", "croissant"),
    "repair": ("repair", "spare", "display", "batter", "laptop part", "charging", "ic & board", "housing", "cooling", "storage & ram"),
}


def _normalize_catalog_vertical(raw: str) -> str:
    v = (raw or "").strip().lower()
    if v in ("wholesaler", "b2b"):
        return "wholesale"
    if v in ("salon_service", "salon_services"):
        return "salon"
    if v in ("apparel", "fashion"):
        return "retail"
    if v in ("supermarket",):
        return "grocery"
    if v in ("food", "cafe", "dining"):
        return "restaurant"
    return v


def _merge_vertical_into_attributes(raw_attr, raw_vertical: str | None) -> str | None:
    import json as _json

    v = _normalize_catalog_vertical(raw_vertical or "")
    if isinstance(raw_attr, dict):
        attr_obj = dict(raw_attr)
    elif isinstance(raw_attr, str) and raw_attr.strip():
        try:
            parsed = _json.loads(raw_attr)
            attr_obj = parsed if isinstance(parsed, dict) else {}
        except Exception:
            attr_obj = {}
    else:
        attr_obj = {}

    if v in _CATALOG_VERTICAL_SKUS:
        attr_obj["_vertical"] = v
    elif "_vertical" in attr_obj and attr_obj["_vertical"]:
        nv = _normalize_catalog_vertical(str(attr_obj["_vertical"]))
        if nv in _CATALOG_VERTICAL_SKUS:
            attr_obj["_vertical"] = nv

    return _json.dumps(attr_obj) if attr_obj else None


def _infer_product_vertical(
    sku: str,
    product_type: str,
    attributes: dict | None,
    category_bt: str | None,
    tenant_bt: str,
) -> str:
    if isinstance(attributes, dict):
        explicit = _normalize_catalog_vertical(str(attributes.get("_vertical") or attributes.get("vertical") or ""))
        if explicit in _CATALOG_VERTICAL_SKUS:
            return explicit.upper()

    sku_upper = (sku or "").strip().upper()
    for vert, prefs in _CATALOG_VERTICAL_SKUS.items():
        if any(sku_upper.startswith(p) for p in prefs):
            return vert.upper()

    pt_lower = (product_type or "").strip().lower()
    for vert, pts in _CATALOG_VERTICAL_TYPES.items():
        if pt_lower in pts:
            return vert.upper()

    if category_bt:
        cbt_lower = category_bt.lower()
        for vert in _CATALOG_VERTICAL_SKUS:
            if f'"{vert}"' in cbt_lower or (not cbt_lower.strip().startswith("[") and vert in cbt_lower):
                return vert.upper()

    t_norm = _normalize_catalog_vertical(tenant_bt)
    return t_norm.upper() if t_norm in _CATALOG_VERTICAL_SKUS else "GENERAL"


def _build_catalog_vertical_where(vertical: str, tenant_bt: str, params: dict) -> str:
    v = _normalize_catalog_vertical(vertical)
    if v not in _CATALOG_VERTICAL_SKUS:
        return " AND 1=0"

    own_prefixes = _CATALOG_VERTICAL_SKUS[v]
    other_prefixes = [
        pref
        for k, prefs in _CATALOG_VERTICAL_SKUS.items()
        if k != v
        for pref in prefs
    ]

    params["_cv_av_has"] = '%"_vertical"%'
    params["_cv_av_1"] = f'%"_vertical": "{v}"%'
    params["_cv_av_2"] = f'%"_vertical":"{v}"%'

    clauses = [
        "UPPER(COALESCE(p.sku, '')) NOT LIKE 'TEST-%'",
        "(LOWER(COALESCE(p.attributes, '')) NOT LIKE :_cv_av_has OR LOWER(COALESCE(p.attributes, '')) LIKE :_cv_av_1 OR LOWER(COALESCE(p.attributes, '')) LIKE :_cv_av_2)",
    ]
    if v != "manufacturing":
        clauses.extend([
            "LOWER(COALESCE(p.productType, '')) NOT LIKE '%raw%'",
            "LOWER(COALESCE(p.productType, '')) NOT LIKE '%ingredient%'",
            "LOWER(COALESCE(p.productType, '')) NOT LIKE '%material%'",
        ])
    if v != "bakery":
        clauses.extend([
            "UPPER(COALESCE(p.sku, '')) NOT LIKE 'BAK-RAW-%'",
            "UPPER(COALESCE(p.sku, '')) NOT LIKE 'BAK-DRY-%'",
        ])
    if v in ("retail", "wholesale"):
        clauses.append("UPPER(COALESCE(p.productType, 'STANDARD')) NOT IN ('SERVICE', 'RECIPE')")
        if v == "retail":
            clauses.append("UPPER(COALESCE(p.sku, '')) NOT IN ('F1', 'P1', 'P2', 'DEMO-1')")

    for idx, pref in enumerate(other_prefixes):
        pkey = f"_cv_xpref_{idx}"
        params[pkey] = f"{pref}%"
        clauses.append(f"UPPER(COALESCE(p.sku, '')) NOT LIKE :{pkey}")

    pos_parts: list[str] = [
        "LOWER(COALESCE(p.attributes, '')) LIKE :_cv_av_1",
        "LOWER(COALESCE(p.attributes, '')) LIKE :_cv_av_2",
    ]
    for idx, pref in enumerate(own_prefixes):
        pkey = f"_cv_opref_{idx}"
        params[pkey] = f"{pref}%"
        pos_parts.append(f"UPPER(COALESCE(p.sku, '')) LIKE :{pkey}")

    ptypes = _CATALOG_VERTICAL_TYPES.get(v, (v,))
    pt_holders = []
    for idx, pt_val in enumerate(ptypes):
        pkey = f"_cv_pt_{idx}"
        params[pkey] = pt_val
        pt_holders.append(f":{pkey}")
    pos_parts.append(f"LOWER(COALESCE(p.productType, '')) IN ({', '.join(pt_holders)})")

    if v == "pharmacy":
        params.update({
            "_cv_phm_gn": '%"genericname":%',
            "_cv_phm_e1": '%"genericname": ""%',
            "_cv_phm_e2": '%"genericname":""%',
            "_cv_phm_e3": '%"genericname": null%',
            "_cv_phm_e4": '%"genericname":null%',
        })
        pos_parts.append(
            "(LOWER(COALESCE(p.attributes, '')) LIKE :_cv_phm_gn "
            "AND LOWER(COALESCE(p.attributes, '')) NOT LIKE :_cv_phm_e1 "
            "AND LOWER(COALESCE(p.attributes, '')) NOT LIKE :_cv_phm_e2 "
            "AND LOWER(COALESCE(p.attributes, '')) NOT LIKE :_cv_phm_e3 "
            "AND LOWER(COALESCE(p.attributes, '')) NOT LIKE :_cv_phm_e4)"
        )

    cat_checks = [
        "LOWER(COALESCE(c2.businessTypes, '')) LIKE :_cv_cat_json",
        "(COALESCE(c2.businessTypes, '') NOT LIKE '[%' AND LOWER(COALESCE(c2.businessTypes, '')) LIKE :_cv_cat_plain)",
    ]
    params["_cv_cat_json"] = f'%"{v}"%'
    params["_cv_cat_plain"] = f"%{v}%"
    kw_list = _CATALOG_VERTICAL_CAT_KEYWORDS.get(v, ())
    if kw_list and _normalize_catalog_vertical(tenant_bt) in ("", v):
        kw_clauses = []
        for idx, kw in enumerate(kw_list):
            pkey = f"_cv_ckw_{idx}"
            params[pkey] = f"%{kw}%"
            kw_clauses.append(f"LOWER(c2.name) LIKE :{pkey}")
        cat_checks.append(
            f"(COALESCE(c2.businessTypes, '') IN ('', '[]') AND ({' OR '.join(kw_clauses)}))"
        )
    pos_parts.append(f"EXISTS (SELECT 1 FROM categories c2 WHERE c2.id = p.categoryId AND ({' OR '.join(cat_checks)}))")

    # Single-vertical tenants creating custom products without SKU prefixes or categories
    if _normalize_catalog_vertical(tenant_bt) == v:
        pos_parts.append(
            "(p.categoryId IS NULL OR EXISTS (SELECT 1 FROM categories c3 WHERE c3.id = p.categoryId AND COALESCE(c3.businessTypes, '') IN ('', '[]')))"
        )

    clauses.append(f"({' OR '.join(pos_parts)})")
    return " AND " + " AND ".join(clauses)


@router.get("/api/v1/products")
async def list_products(
    search: str = "", productType: str = "", status: str = "", businessType: str = "", warehouseId: str = "",
    categoryId: str = "", vertical: str = "", sortBy: str = "",
    page: int = Query(1), limit: int = Query(20),
    tenantId: str = Depends(resolve_tenant), db: AsyncSession = Depends(get_db),
):
    # Prompt 39: product catalog list is cached (30s TTL, per tenant + filters).
    cache_key = f"products:{tenantId}:list:{search}|{productType}|{status}|{businessType}|{warehouseId}|{categoryId}|{vertical}|{sortBy}|{page}|{limit}"
    hit = cache_mod.get(cache_key)
    if hit is not None:
        return ApiJSONResponse(hit)
    where = "p.tenantId = :t"
    params: dict = {"t": tenantId, "wh": warehouseId}
    if search:
        where += " AND (p.name LIKE :s OR p.sku LIKE :s OR p.barcode LIKE :s OR p.attributes LIKE :s OR p.description LIKE :s)"
        params["s"] = f"%{search}%"
    if productType:
        where += " AND p.productType = :pt"; params["pt"] = productType
    if businessType:
        where += " AND (p.productType = :bt OR LOWER(p.name) LIKE :bt_s)"
        params["bt"] = businessType
        params["bt_s"] = f"%{businessType.lower()}%"
    if status:
        where += " AND p.status = :st"; params["st"] = status
    if categoryId:
        where += " AND p.categoryId = :cid"; params["cid"] = categoryId
    tenant_bt = (
        await db.execute(
            text("SELECT businessType FROM tenants WHERE id = :t LIMIT 1"),
            {"t": tenantId},
        )
    ).scalar() or ""
    if vertical and vertical.strip():
        where += _build_catalog_vertical_where(vertical, str(tenant_bt), params)
    if warehouseId:
        where += " AND EXISTS (SELECT 1 FROM stock st WHERE st.productId = p.id AND st.tenantId = p.tenantId AND st.warehouseId = :wh)"

    order_clause = "p.createdAt DESC"
    if sortBy == "name-asc":
        order_clause = "p.name ASC"
    elif sortBy == "name-desc":
        order_clause = "p.name DESC"
    elif sortBy == "price-asc":
        order_clause = "p.sellingPrice ASC"
    elif sortBy == "price-desc":
        order_clause = "p.sellingPrice DESC"

    off, lim = paginate_params(page, limit)
    rows = rows_to_dicts(
        (
            await db.execute(
                text(
                    f"SELECT p.id, p.name, p.sku, p.barcode, p.productType, p.costPrice, p.sellingPrice, "
                    f"p.wholesalePrice, p.status, p.createdAt, p.imageUrl, p.manufacturer, p.taxRate, p.warrantyDays, p.description, p.reorderPoint, p.attributes, p.createdBy, "
                    f"c.name AS categoryName, c.id AS categoryId, c.businessTypes AS categoryBusinessTypes, "
                    f"subc.id AS subCategoryId, subc.name AS subCategoryName, "
                    f"b.id AS brandId, b.name AS brandName, u.id AS unitId, u.name AS unitName, "
                    f"sup.id AS supplierId, sup.name AS supplierName, "
                    f"COALESCE((SELECT SUM(qtyOnHand - qtyReserved) FROM stock WHERE productId = p.id AND tenantId = p.tenantId AND (:wh = '' OR warehouseId = :wh)), 0) AS totalStock "
                    f"FROM products p LEFT JOIN categories c ON c.id = p.categoryId "
                    f"LEFT JOIN categories subc ON subc.id = p.subCategoryId "
                    f"LEFT JOIN brands b ON b.id = p.brandId LEFT JOIN units u ON u.id = p.unitId "
                    f"LEFT JOIN suppliers sup ON sup.id = p.supplierId "
                    f"WHERE {where} ORDER BY {order_clause} LIMIT :lim OFFSET :off"
                ),
                {**params, "lim": lim, "off": off},
            )
        ).fetchall()
    )
    for r in rows:
        cat_id = r.pop("categoryId", None)
        cat_name = r.pop("categoryName", None)
        cat_bt = r.pop("categoryBusinessTypes", None)
        r["category"] = {"id": cat_id, "name": cat_name} if cat_id or cat_name else None

        subcat_id = r.pop("subCategoryId", None)
        subcat_name = r.pop("subCategoryName", None)
        r["subCategory"] = {"id": subcat_id, "name": subcat_name} if subcat_id or subcat_name else None

        brand_id = r.pop("brandId", None)
        brand_name = r.pop("brandName", None)
        r["brand"] = {"id": brand_id, "name": brand_name} if brand_id or brand_name else None

        unit_id = r.pop("unitId", None)
        unit_name = r.pop("unitName", None)
        r["unit"] = {"id": unit_id, "name": unit_name} if unit_id or unit_name else None

        sup_id = r.pop("supplierId", None)
        sup_name = r.pop("supplierName", None)
        r["supplier"] = {"id": sup_id, "name": sup_name} if sup_id or sup_name else None

        raw_attr = r.get("attributes")
        if raw_attr:
            try:
                import json
                r["attributes"] = json.loads(raw_attr) if isinstance(raw_attr, str) else raw_attr
            except Exception:
                r["attributes"] = {}
        else:
            r["attributes"] = {}

        r["productType"] = r.pop("productType")
        r["vertical"] = _infer_product_vertical(
            sku=r.get("sku") or "",
            product_type=r.get("productType") or "",
            attributes=r["attributes"],
            category_bt=cat_bt,
            tenant_bt=str(tenant_bt),
        )
        r["costPrice"] = r.pop("costPrice"); r["sellingPrice"] = r.pop("sellingPrice")
        r["wholesalePrice"] = r.pop("wholesalePrice")
        r["totalStock"] = float(r.get("totalStock") or 0)
        r["createdAt"] = r.pop("createdAt")
        r["imageUrl"] = r.get("imageUrl")
        r["_count"] = {"variants": 0, "stockRows": 0}
    total = (await db.execute(text(f"SELECT COUNT(*) FROM products p WHERE {where}"), params)).first()[0]
    body = {"data": rows, "pagination": {"page": page, "limit": lim, "total": total,
                                         "totalPages": (total + lim - 1) // lim}}
    cache_mod.set(cache_key, body, ttl=30)
    return ApiJSONResponse(body)


@router.post("/api/v1/products")
async def create_product(
    body: dict,
    user: AuthUser = Depends(require_permission("products.create")),
    tenantId: str = Depends(resolve_tenant), db: AsyncSession = Depends(get_db),
):
    name, sku = body.get("name"), body.get("sku")
    if not name or not sku:
        return err("Name and SKU are required", 400)
    dup = (
        await db.execute(text("SELECT id FROM products WHERE tenantId=:t AND (sku=:s OR (barcode=:b AND barcode IS NOT NULL))"),
                          {"t": tenantId, "s": sku, "b": body.get("barcode")})
    ).first()
    if dup:
        return err("Product with this SKU/barcode already exists", 409)

    # 1. Sanitize nested foreign key objects
    if "category" in body and isinstance(body["category"], dict):
        body["categoryId"] = body["category"].get("id") or None
    if "subCategory" in body and isinstance(body["subCategory"], dict):
        body["subCategoryId"] = body["subCategory"].get("id") or None
    if "brand" in body and isinstance(body["brand"], dict):
        body["brandId"] = body["brand"].get("id") or None
    if "unit" in body and isinstance(body["unit"], dict):
        body["unitId"] = body["unit"].get("id") or None
    if "supplier" in body and isinstance(body["supplier"], dict):
        body["supplierId"] = body["supplier"].get("id") or None

    fk_configs = [
        ("categoryId", "categories"),
        ("subCategoryId", "categories"),
        ("brandId", "brands"),
        ("unitId", "units"),
        ("supplierId", "suppliers"),
    ]
    for fk_key, table_name in fk_configs:
        val = body.get(fk_key)
        if isinstance(val, dict):
            val = val.get("id")
        if not val or val == "" or str(val).strip() == "":
            body[fk_key] = None
        else:
            fk_exists = (await db.execute(
                text(f"SELECT id FROM {table_name} WHERE id=:fid AND tenantId=:t"),
                {"fid": str(val).strip(), "t": tenantId}
            )).first()
            body[fk_key] = str(val).strip() if fk_exists else None

    # 2. Sanitize numeric fields
    def _safe_float(v, default=None):
        if v is None or v == "" or str(v).strip() == "":
            return default
        try:
            return float(v)
        except (ValueError, TypeError):
            return default

    def _safe_int(v, default=None):
        if v is None or v == "" or str(v).strip() == "":
            return default
        try:
            return int(float(v))
        except (ValueError, TypeError):
            return default

    cp = _safe_float(body.get("costPrice"), 0.0)
    sp = _safe_float(body.get("sellingPrice"), 0.0)
    wp = _safe_float(body.get("wholesalePrice"), None)
    minp = _safe_float(body.get("minPrice"), None)
    maxp = _safe_float(body.get("maxPrice"), None)
    tax = _safe_float(body.get("taxRate"), None)
    war = _safe_int(body.get("warrantyDays"), None)
    rp = _safe_float(body.get("reorderPoint"), None)

    import json
    try:
        await db.execute(
            text(
                "INSERT INTO products (id, tenantId, categoryId, subCategoryId, brandId, unitId, supplierId, name, sku, barcode, "
                "manufacturer, productType, costPrice, sellingPrice, wholesalePrice, minPrice, maxPrice, taxRate, "
                "warrantyDays, description, reorderPoint, imageUrl, attributes, createdBy) "
                "VALUES (UUID(), :t, :c, :subc, :b, :u, :sup, :n, :sku, :bar, :man, :pt, :cp, :sp, :wp, :minp, :maxp, :tax, :war, :d, :rp, :img, :attr, :cb)"
            ),
            {
                "t": tenantId, "c": body.get("categoryId"), "subc": body.get("subCategoryId"), "b": body.get("brandId"), "u": body.get("unitId"),
                "sup": body.get("supplierId"), "n": name, "sku": sku, "bar": body.get("barcode") or None,
                "man": body.get("manufacturer") or None, "pt": body.get("productType", "Standard") or "Standard",
                "cp": cp, "sp": sp, "wp": wp, "minp": minp, "maxp": maxp,
                "tax": tax, "war": war, "d": body.get("description") or None,
                "rp": rp,
                "img": body.get("imageUrl") or None,
                "attr": _merge_vertical_into_attributes(
                    body.get("attributes"),
                    body.get("vertical") or body.get("businessType"),
                ),
                "cb": user.id,
            },
        )
        row = (
            await db.execute(text("SELECT id, name, sku FROM products WHERE tenantId=:t AND sku=:s"), {"t": tenantId, "s": sku})
        ).first()

        await db.commit()
        cache_mod.invalidate_namespace("products", tenantId)
        return ok({"id": row.id, "name": row.name, "sku": row.sku}, 201)
    except Exception as e:
        await db.rollback()
        return err(f"Failed to create product: {str(e)}", 400)


# ─────────────────────────── CATEGORIES & UNITS ───────────────────────────

@router.get("/api/v1/products/categories")
@router.get("/api/v1/categories")
async def list_categories(
    page: int = Query(None),
    limit: int = Query(None),
    search: str = Query(None),
    status: str = Query(None),
    isMain: bool = Query(None),
    businessType: str = Query(None),
    tenantId: str = Depends(resolve_tenant),
    db: AsyncSession = Depends(get_db)
):
    try:
        await db.execute(text("ALTER TABLE categories ADD COLUMN businessTypes TEXT"))
        await db.commit()
    except Exception:
        pass
    try:
        await db.execute(text("ALTER TABLE categories ADD COLUMN icon VARCHAR(100)"))
        await db.commit()
    except Exception:
        pass

    where = "WHERE tenantId=:t"
    params = {"t": tenantId}
    if search:
        where += " AND LOWER(name) LIKE :s"
        params["s"] = f"%{search.lower()}%"
    if status and status != "ALL":
        where += " AND status = :st"
        params["st"] = status
    if isMain is True:
        where += " AND parentId IS NULL"
    elif isMain is False:
        where += " AND parentId IS NOT NULL"
    if businessType:
        where += " AND (businessTypes IS NULL OR businessTypes = '' OR LOWER(businessTypes) LIKE :bt)"
        params["bt"] = f"%{businessType.lower()}%"

    if page is not None or limit is not None:
        p = max(1, page or 1)
        l = max(1, limit or 25)
        count_res = (await db.execute(text(f"SELECT COUNT(*) FROM categories {where}"), params)).first()
        total = count_res[0] if count_res else 0
        offset = (p - 1) * l
        params["l"] = l
        params["o"] = offset
        rows = rows_to_dicts(
            (await db.execute(text(f"SELECT id, name, parentId, status, businessTypes, icon FROM categories {where} ORDER BY name LIMIT :l OFFSET :o"), params)).fetchall()
        )
        return ok({"data": rows, "total": total, "page": p, "limit": l, "totalPages": math.ceil(total / l) if l > 0 else 1})

    rows = rows_to_dicts(
        (
            await db.execute(
                text(f"SELECT id, name, parentId, status, businessTypes, icon FROM categories {where} ORDER BY name"),
                params,
            )
        ).fetchall()
    )
    return ok(rows)


@router.post("/api/v1/products/categories")
async def create_category(body: dict, user: AuthUser = Depends(require_permission("products.categories.create", "products.create", "products.edit")),
                          tenantId: str = Depends(resolve_tenant), db: AsyncSession = Depends(get_db)):
    name = body.get("name")
    if not name: return err("Name is required", 400)
    dup = (await db.execute(text("SELECT id FROM categories WHERE tenantId=:t AND name=:n"), {"t": tenantId, "n": name})).first()
    if dup: return err("Category already exists", 409)

    b_types = body.get("businessTypes")
    if isinstance(b_types, list):
        b_types_str = ",".join(b_types)
    else:
        b_types_str = str(b_types) if b_types else None

    icon = body.get("icon")

    try:
        await db.execute(text("ALTER TABLE categories ADD COLUMN businessTypes TEXT"))
        await db.commit()
    except Exception:
        pass
    try:
        await db.execute(text("ALTER TABLE categories ADD COLUMN icon VARCHAR(100)"))
        await db.commit()
    except Exception:
        pass

    await db.execute(text("INSERT INTO categories (id, tenantId, name, parentId, businessTypes, icon, createdBy) VALUES (UUID(), :t, :n, :p, :bt, :ic, :u)"),
                     {"t": tenantId, "n": name, "p": body.get("parentId"), "bt": b_types_str, "ic": icon, "u": user.id})
    await db.commit()
    row = (await db.execute(text("SELECT id, name, parentId, businessTypes, icon FROM categories WHERE tenantId=:t AND name=:n ORDER BY createdAt DESC LIMIT 1"),
                     {"t": tenantId, "n": name})).first()
    return ok({"id": row[0] if row else None, "name": name, "businessTypes": b_types_str, "icon": icon, "created": True}, 201)


@router.put("/api/v1/products/categories/{categoryId}")
async def update_category(categoryId: str, body: dict,
                          user: AuthUser = Depends(require_auth),
                          tenantId: str = Depends(resolve_tenant), db: AsyncSession = Depends(get_db)):
    exists = (await db.execute(text("SELECT id FROM categories WHERE id=:id AND tenantId=:t"), {"id": categoryId, "t": tenantId})).first()
    if not exists:
        return err("Category not found", 404)

    try:
        await db.execute(text("ALTER TABLE categories ADD COLUMN businessTypes TEXT"))
        await db.commit()
    except Exception:
        pass
    try:
        await db.execute(text("ALTER TABLE categories ADD COLUMN icon VARCHAR(100)"))
        await db.commit()
    except Exception:
        pass

    if "businessTypes" in body and isinstance(body["businessTypes"], list):
        body["businessTypes"] = ",".join(body["businessTypes"])

    allowed = {"name": "name", "parentId": "parentId", "status": "status", "description": "description", "businessTypes": "businessTypes", "icon": "icon"}
    sets, params = [], {"id": categoryId, "t": tenantId, "u": user.id}
    for jk, ck in allowed.items():
        if jk in body:
            sets.append(f"{ck} = :{ck}"); params[ck] = body[jk]
    if not sets:
        return err("Nothing to update", 400)
    sets.append("updatedBy = :u")
    res = await db.execute(text(f"UPDATE categories SET {', '.join(sets)} WHERE id=:id AND tenantId=:t"), params)
    await db.commit()
    if res.rowcount == 0:
        return err("Category not found", 404)
    return ok({"updated": True})


@router.delete("/api/v1/products/categories/{categoryId}")
async def delete_category(categoryId: str,
                          user: AuthUser = Depends(require_auth),
                          tenantId: str = Depends(resolve_tenant), db: AsyncSession = Depends(get_db)):
    used = (await db.execute(text("SELECT COUNT(*) FROM products WHERE (categoryId=:id OR subCategoryId=:id) AND tenantId=:t"),
                              {"id": categoryId, "t": tenantId})).first()
    if used[0] > 0:
        await db.execute(text("UPDATE categories SET status='INACTIVE', updatedBy=:u WHERE id=:id AND tenantId=:t"),
                         {"id": categoryId, "t": tenantId, "u": user.id})
        await db.commit()
        return ok({"deleted": False, "deactivated": True, "reason": "Category is used by products"})
    subs = (await db.execute(text("SELECT COUNT(*) FROM categories WHERE parentId=:id AND tenantId=:t"),
                              {"id": categoryId, "t": tenantId})).first()
    if subs[0] > 0:
        await db.execute(text("UPDATE categories SET status='INACTIVE', updatedBy=:u WHERE id=:id AND tenantId=:t"),
                         {"id": categoryId, "t": tenantId, "u": user.id})
        await db.commit()
        return ok({"deleted": False, "deactivated": True, "reason": "Category has sub-categories"})
    res = await db.execute(text("DELETE FROM categories WHERE id=:id AND tenantId=:t"), {"id": categoryId, "t": tenantId})
    await db.commit()
    return ok({"deleted": res.rowcount > 0})


# ─────────────────────────── PRODUCT TYPES ───────────────────────────

DEFAULT_PRODUCT_TYPES = [
    "Standard Product (Physical item)",
    "Combo / Kit (Package deal)",
    "Digital / License (Download)",
    "Service (Labor / Consulting)",
    "Weighted Product (Scale)",
    "Batch Controlled (Lot & Expiry)",
    "Serialized (Unique Serial #)",
]

@router.get("/api/v1/product-types")
async def list_product_types(
    search: str = Query(None),
    status: str = Query(None),
    businessType: str = Query(None),
    tenantId: str = Depends(resolve_tenant),
    db: AsyncSession = Depends(get_db)
):
    try:
        await db.execute(text("ALTER TABLE product_types ADD COLUMN businessTypes TEXT"))
        await db.commit()
    except Exception:
        pass

    try:
        count_res = (await db.execute(text("SELECT COUNT(*) FROM product_types WHERE tenantId=:t"), {"t": tenantId})).first()
        if not count_res or count_res[0] == 0:
            for pt_name in DEFAULT_PRODUCT_TYPES:
                await db.execute(
                    text(
                        "INSERT INTO product_types (id, tenantId, name, status) "
                        "VALUES (UUID(), :t, :n, 'ACTIVE')"
                    ),
                    {"t": tenantId, "n": pt_name}
                )
            await db.commit()
    except Exception as e:
        print("Auto-seed product types warning:", e)

    where = "WHERE tenantId=:t"
    params = {"t": tenantId}
    if search:
        where += " AND LOWER(name) LIKE :s"
        params["s"] = f"%{search.lower()}%"
    if status and status != "ALL":
        where += " AND status = :st"
        params["st"] = status
    if businessType:
        where += " AND (businessTypes IS NULL OR businessTypes = '' OR LOWER(businessTypes) LIKE :bt)"
        params["bt"] = f"%{businessType.lower()}%"

    rows = rows_to_dicts(
        (await db.execute(text(f"SELECT id, name, status, businessTypes, createdAt FROM product_types {where} ORDER BY createdAt ASC"), params)).fetchall()
    )
    return ok(rows)


@router.post("/api/v1/product-types")
async def create_product_type(
    body: dict,
    user: AuthUser = Depends(require_permission("products.create")),
    tenantId: str = Depends(resolve_tenant),
    db: AsyncSession = Depends(get_db)
):
    name = body.get("name")
    if not name:
        return err("Name is required", 400)

    dup = (await db.execute(text("SELECT id FROM product_types WHERE tenantId=:t AND name=:n"), {"t": tenantId, "n": name})).first()
    if dup:
        return err("Product Type with this name already exists", 409)

    b_types = body.get("businessTypes")
    if isinstance(b_types, list):
        b_types_str = ",".join(b_types)
    else:
        b_types_str = str(b_types) if b_types else None

    try:
        await db.execute(text("ALTER TABLE product_types ADD COLUMN businessTypes TEXT"))
        await db.commit()
    except Exception:
        pass

    await db.execute(
        text(
            "INSERT INTO product_types (id, tenantId, name, status, businessTypes, createdBy) "
            "VALUES (UUID(), :t, :n, 'ACTIVE', :bt, :u)"
        ),
        {"t": tenantId, "n": name, "bt": b_types_str, "u": user.id}
    )
    await db.commit()
    row = (await db.execute(text("SELECT id, name, status, businessTypes FROM product_types WHERE tenantId=:t AND name=:n ORDER BY createdAt DESC LIMIT 1"), {"t": tenantId, "n": name})).first()
    return ok({"id": row[0] if row else None, "name": name, "businessTypes": b_types_str, "created": True}, 201)


@router.put("/api/v1/product-types/{typeId}")
async def update_product_type(
    typeId: str,
    body: dict,
    user: AuthUser = Depends(require_auth),
    tenantId: str = Depends(resolve_tenant),
    db: AsyncSession = Depends(get_db)
):
    exists = (await db.execute(text("SELECT id FROM product_types WHERE id=:id AND tenantId=:t"), {"id": typeId, "t": tenantId})).first()
    if not exists:
        return err("Product Type not found", 404)

    try:
        await db.execute(text("ALTER TABLE product_types ADD COLUMN businessTypes TEXT"))
        await db.commit()
    except Exception:
        pass

    if "businessTypes" in body and isinstance(body["businessTypes"], list):
        body["businessTypes"] = ",".join(body["businessTypes"])

    allowed = {"name": "name", "status": "status", "businessTypes": "businessTypes"}
    sets, params = [], {"id": typeId, "t": tenantId}
    for jk, ck in allowed.items():
        if jk in body:
            sets.append(f"{ck} = :{ck}"); params[ck] = body[jk]
    if not sets:
        return err("Nothing to update", 400)

    res = await db.execute(text(f"UPDATE product_types SET {', '.join(sets)} WHERE id=:id AND tenantId=:t"), params)
    await db.commit()
    return ok({"updated": True})


@router.delete("/api/v1/product-types/{typeId}")
async def delete_product_type(
    typeId: str,
    user: AuthUser = Depends(require_auth),
    tenantId: str = Depends(resolve_tenant),
    db: AsyncSession = Depends(get_db)
):
    res = await db.execute(text("DELETE FROM product_types WHERE id=:id AND tenantId=:t"), {"id": typeId, "t": tenantId})
    await db.commit()
    return ok({"deleted": res.rowcount > 0})


@router.get("/api/v1/units")
async def list_units(
    page: int = Query(None),
    limit: int = Query(None),
    search: str = Query(None),
    status: str = Query(None),
    tenantId: str = Depends(resolve_tenant),
    db: AsyncSession = Depends(get_db)
):
    where = "WHERE (tenantId=:t OR tenantId IS NULL)"
    params = {"t": tenantId}
    if search:
        where += " AND (LOWER(name) LIKE :s OR LOWER(code) LIKE :s)"
        params["s"] = f"%{search.lower()}%"
    if status and status != "ALL":
        where += " AND status = :st"
        params["st"] = status

    if page is not None or limit is not None:
        p = max(1, page or 1)
        l = max(1, limit or 25)
        count_res = (await db.execute(text(f"SELECT COUNT(*) FROM units {where}"), params)).first()
        total = count_res[0] if count_res else 0
        offset = (p - 1) * l
        params["l"] = l
        params["o"] = offset
        rows = rows_to_dicts(
            (await db.execute(text(f"SELECT id, name, code, status FROM units {where} ORDER BY name LIMIT :l OFFSET :o"), params)).fetchall()
        )
        return ok({"data": rows, "total": total, "page": p, "limit": l, "totalPages": math.ceil(total / l) if l > 0 else 1})

    rows = rows_to_dicts(
        (
            await db.execute(
                text(f"SELECT id, name, code, status FROM units {where} ORDER BY name"),
                params,
            )
        ).fetchall()
    )
    return ok(rows)


@router.get("/api/v1/products/{productId}")
async def get_product(
    productId: str,
    tenantId: str = Depends(resolve_tenant), db: AsyncSession = Depends(get_db),
):
    # Prompt 39: product detail cached 30s per tenant — invalidated on any write.
    cache_key = f"products:{tenantId}:{productId}"
    hit = cache_mod.get(cache_key)
    if hit is not None:
        return ApiJSONResponse(hit)
    r = (
        await db.execute(
            text(
                "SELECT p.*, c.name AS cat_name, subc.name AS subcat_name, b.name AS brandName, u.name AS unitName, sup.name AS supplierName "
                "FROM products p LEFT JOIN categories c ON c.id=p.categoryId LEFT JOIN categories subc ON subc.id=p.subCategoryId "
                "LEFT JOIN brands b ON b.id=p.brandId LEFT JOIN units u ON u.id=p.unitId LEFT JOIN suppliers sup ON sup.id=p.supplierId "
                "WHERE p.id=:id AND p.tenantId=:t"
            ),
            {"id": productId, "t": tenantId},
        )
    ).first()
    if not r:
        return err("Product not found", 404)
    d = dict(r._mapping)
    for k_old, k_new in [("productType", "productType"), ("costPrice", "costPrice"), ("sellingPrice", "sellingPrice"),
                          ("wholesalePrice", "wholesalePrice"), ("minPrice", "minPrice"), ("maxPrice", "maxPrice"),
                          ("taxRate", "taxRate"), ("warrantyDays", "warrantyDays"), ("createdAt", "createdAt")]:
        d[k_new] = d.pop(k_old, None)
    cat_id = d.pop("categoryId", None)
    cat_name = d.pop("cat_name", None)
    d["category"] = {"id": cat_id, "name": cat_name} if cat_id or cat_name else None

    subcat_id = d.pop("subCategoryId", None)
    subcat_name = d.pop("subcat_name", None)
    d["subCategory"] = {"id": subcat_id, "name": subcat_name} if subcat_id or subcat_name else None

    brand_id = d.pop("brandId", None)
    brand_name = d.pop("brandName", None)
    d["brand"] = {"id": brand_id, "name": brand_name} if brand_id or brand_name else None

    unit_id = d.pop("unitId", None)
    unit_name = d.pop("unitName", None)
    d["unit"] = {"id": unit_id, "name": unit_name} if unit_id or unit_name else None

    sup_id = d.pop("supplierId", None)
    sup_name = d.pop("supplierName", None)
    d["supplier"] = {"id": sup_id, "name": sup_name} if sup_id or sup_name else None
    variants = rows_to_dicts(
        (
            await db.execute(
                text("SELECT id, name, sku, barcode, costPrice, sellingPrice, wholesalePrice, minPrice, maxPrice, status "
                     "FROM product_variants WHERE tenantId=:t AND productId=:id"),
                {"t": tenantId, "id": productId},
            )
        ).fetchall()
    )
    stock = rows_to_dicts(
        (
            await db.execute(
                text("SELECT s.*, w.name AS warehouseName, w.code AS wh_code FROM stock s JOIN warehouses w ON w.id=s.warehouseId "
                     "WHERE s.tenantId=:t AND s.productId=:id"),
                {"t": tenantId, "id": productId},
            )
        ).fetchall()
    )
    body = {"data": {**d, "variants": variants, "stockRows": stock,
                    "_count": {"variants": len(variants), "stockRows": len(stock)}}}
    cache_mod.set(cache_key, body, ttl=30)
    return ApiJSONResponse(body)


@router.put("/api/v1/products/{productId}")
async def update_product(
    productId: str,
    body: dict,
    user: AuthUser = Depends(require_permission("products.edit")),
    tenantId: str = Depends(resolve_tenant), db: AsyncSession = Depends(get_db),
):
    exists = (
        await db.execute(text("SELECT id FROM products WHERE id=:id AND tenantId=:t"), {"id": productId, "t": tenantId})
    ).first()
    if not exists:
        return err("Product not found", 404)

    # 1. Sanitize nested foreign key objects (e.g. from frontend form state)
    if "category" in body and isinstance(body["category"], dict):
        body["categoryId"] = body["category"].get("id") or None
    if "subCategory" in body and isinstance(body["subCategory"], dict):
        body["subCategoryId"] = body["subCategory"].get("id") or None
    if "brand" in body and isinstance(body["brand"], dict):
        body["brandId"] = body["brand"].get("id") or None
    if "unit" in body and isinstance(body["unit"], dict):
        body["unitId"] = body["unit"].get("id") or None
    if "supplier" in body and isinstance(body["supplier"], dict):
        body["supplierId"] = body["supplier"].get("id") or None

    # Foreign key fields: empty string or non-existent must become None
    fk_configs = [
        ("categoryId", "categories"),
        ("subCategoryId", "categories"),
        ("brandId", "brands"),
        ("unitId", "units"),
        ("supplierId", "suppliers"),
    ]
    for fk_key, table_name in fk_configs:
        if fk_key in body:
            val = body[fk_key]
            if isinstance(val, dict):
                val = val.get("id")
            if not val or val == "" or str(val).strip() == "":
                body[fk_key] = None
            else:
                # Verify existence in DB to prevent foreign key integrity errors
                fk_exists = (await db.execute(
                    text(f"SELECT id FROM {table_name} WHERE id=:fid AND tenantId=:t"),
                    {"fid": str(val).strip(), "t": tenantId}
                )).first()
                body[fk_key] = str(val).strip() if fk_exists else None

    # 2. Sanitize numeric fields (empty string or invalid string -> None or default)
    num_fields = ["costPrice", "sellingPrice", "wholesalePrice", "minPrice", "maxPrice", "taxRate", "reorderPoint"]
    for nf in num_fields:
        if nf in body:
            val = body[nf]
            if val is None or val == "" or str(val).strip() == "":
                body[nf] = 0.0 if nf in ("costPrice", "sellingPrice") else None
            else:
                try:
                    body[nf] = float(val)
                except (ValueError, TypeError):
                    body[nf] = 0.0 if nf in ("costPrice", "sellingPrice") else None

    if "warrantyDays" in body:
        val = body["warrantyDays"]
        if val is None or val == "" or str(val).strip() == "":
            body["warrantyDays"] = None
        else:
            try:
                body["warrantyDays"] = int(float(val))
            except (ValueError, TypeError):
                body["warrantyDays"] = None

    # 3. Sanitize attributes JSON (and preserve/update explicit vertical tag)
    req_vertical = body.get("vertical") or body.get("businessType")
    if "attributes" in body or req_vertical:
        base_attr = body.get("attributes")
        if base_attr is None:
            existing_attr_row = (
                await db.execute(
                    text("SELECT attributes FROM products WHERE id=:id AND tenantId=:t LIMIT 1"),
                    {"id": productId, "t": tenantId},
                )
            ).first()
            base_attr = existing_attr_row[0] if existing_attr_row else None
        merged_attr = _merge_vertical_into_attributes(base_attr, req_vertical)
        if merged_attr is not None:
            body["attributes"] = merged_attr
        elif "attributes" in body and isinstance(body["attributes"], (dict, list)):
            import json
            body["attributes"] = json.dumps(body["attributes"])

    # 4. Prompt 27 price approval: big price moves need manager sign-off (§10.26)
    price_keys = ["sellingPrice", "wholesalePrice", "costPrice"]
    proposed_prices = {}
    for k in price_keys:
        if k in body and body[k] is not None:
            try:
                proposed_prices[k] = float(body[k])
            except (ValueError, TypeError):
                pass
    if proposed_prices:
        cur = (await db.execute(text(
            "SELECT name, sku, sellingPrice, wholesalePrice, costPrice FROM products WHERE id=:id AND tenantId=:t"),
            {"id": productId, "t": tenantId})).first()
        if cur:
            delta = 0.0
            for k, pval in proposed_prices.items():
                try:
                    old = float(cur[2] if k == "sellingPrice" else cur[3] if k == "wholesalePrice" else cur[4] or 0)
                    delta = max(delta, abs(pval - old))
                except (ValueError, TypeError):
                    pass
            if delta > 0:
                try:
                    apr = await wf.create_approval(
                        db, tenantId, "PRICE_CHANGE", productId, cur[1],
                        f"Price change on {cur[0]} (৳{delta:,.0f})", delta,
                        {"productId": productId, "prices": proposed_prices, "delta": delta}, user.id)
                    if apr:
                        await db.commit()
                        cache_mod.invalidate_namespace("products", tenantId)
                        return ok({"updated": False, "needsApproval": True, "approval": apr}, 202)
                except Exception:
                    pass

    allowed = {"name": "name", "categoryId": "categoryId", "subCategoryId": "subCategoryId", "brandId": "brandId", "unitId": "unitId",
               "supplierId": "supplierId", "barcode": "barcode", "manufacturer": "manufacturer",
               "productType": "productType", "costPrice": "costPrice", "sellingPrice": "sellingPrice",
               "wholesalePrice": "wholesalePrice", "minPrice": "minPrice", "maxPrice": "maxPrice",
               "taxRate": "taxRate", "warrantyDays": "warrantyDays", "reorderPoint": "reorderPoint", "description": "description",
               "imageUrl": "imageUrl", "status": "status", "attributes": "attributes"}
    sets, params = [], {"id": productId, "t": tenantId, "u": user.id}

    for jk, ck in allowed.items():
        if jk in body:
            sets.append(f"{ck} = :{ck}")
            params[ck] = body[jk]

    if sets:
        sets.append("updatedAt = NOW()")
        sets.append("updatedBy = :u")
        try:
            await db.execute(text(f"UPDATE products SET {', '.join(sets)} WHERE id = :id AND tenantId = :t"), params)
            await db.commit()
            cache_mod.invalidate_namespace("products", tenantId)
        except Exception as e:
            await db.rollback()
            return err(f"Failed to update product: {str(e)}", 400)

    return ok({"updated": True})


@router.delete("/api/v1/products/{productId}")
async def delete_product(
    productId: str,
    user: AuthUser = Depends(require_permission("products.delete")),
    tenantId: str = Depends(resolve_tenant), db: AsyncSession = Depends(get_db),
):
    used = (
        await db.execute(text("SELECT COUNT(*) FROM sale_items WHERE productId=:id"), {"id": productId})
    ).first()
    if used[0] > 0:
        await db.execute(text("UPDATE products SET status='INACTIVE' WHERE id=:id AND tenantId=:t"), {"id": productId, "t": tenantId})
        await db.commit()
        cache_mod.invalidate_namespace("products", tenantId)
        return ok({"deleted": False, "deactivated": True, "reason": "has sales"})
    res = await db.execute(text("DELETE FROM products WHERE id=:id AND tenantId=:t"), {"id": productId, "t": tenantId})
    await db.commit()
    cache_mod.invalidate_namespace("products", tenantId)
    return ok({"deleted": res.rowcount > 0})


# ─────────────────────────── BRANDS ───────────────────────────


@router.get("/api/v1/brands")
async def list_brands(
    page: int = Query(None),
    limit: int = Query(None),
    search: str = Query(None),
    status: str = Query(None),
    tenantId: str = Depends(resolve_tenant),
    db: AsyncSession = Depends(get_db)
):
    where = "WHERE tenantId=:t"
    params = {"t": tenantId}
    if search:
        where += " AND LOWER(name) LIKE :s"
        params["s"] = f"%{search.lower()}%"
    if status and status != "ALL":
        where += " AND status = :st"
        params["st"] = status

    if page is not None or limit is not None:
        p = max(1, page or 1)
        l = max(1, limit or 25)
        count_res = (await db.execute(text(f"SELECT COUNT(*) FROM brands {where}"), params)).first()
        total = count_res[0] if count_res else 0
        offset = (p - 1) * l
        params["l"] = l
        params["o"] = offset
        rows = rows_to_dicts(
            (await db.execute(text(f"SELECT id, name, status FROM brands {where} ORDER BY name LIMIT :l OFFSET :o"), params)).fetchall()
        )
        return ok({"data": rows, "total": total, "page": p, "limit": l, "totalPages": math.ceil(total / l) if l > 0 else 1})

    rows = rows_to_dicts(
        (await db.execute(text(f"SELECT id, name, status FROM brands {where} ORDER BY name"), params)).fetchall()
    )
    return ok(rows)


@router.post("/api/v1/brands")
async def create_brand(body: dict, user: AuthUser = Depends(require_auth),
                       tenantId: str = Depends(resolve_tenant), db: AsyncSession = Depends(get_db)):
    name = body.get("name")
    if not name: return err("Brand name is required", 400)
    dup = (await db.execute(text("SELECT id FROM brands WHERE tenantId=:t AND name=:n"), {"t": tenantId, "n": name})).first()
    if dup: return err("Brand already exists", 409)
    await db.execute(text("INSERT INTO brands (id, tenantId, name, status, createdBy) VALUES (UUID(), :t, :n, 'ACTIVE', :u)"),
                     {"t": tenantId, "n": name, "u": user.id})
    await db.commit()
    row = (await db.execute(text("SELECT id, name FROM brands WHERE tenantId=:t AND name=:n"), {"t": tenantId, "n": name})).first()
    return ok({"id": row[0], "name": row[1], "created": True}, 201)


@router.put("/api/v1/brands/{brandId}")
async def update_brand(brandId: str, body: dict,
                       user: AuthUser = Depends(require_auth),
                       tenantId: str = Depends(resolve_tenant), db: AsyncSession = Depends(get_db)):
    exists = (await db.execute(text("SELECT id FROM brands WHERE id=:id AND tenantId=:t"), {"id": brandId, "t": tenantId})).first()
    if not exists:
        return err("Brand not found", 404)
    allowed = {"name": "name", "status": "status"}
    sets, params = [], {"id": brandId, "t": tenantId, "u": user.id}
    for jk, ck in allowed.items():
        if jk in body:
            sets.append(f"{ck} = :{ck}"); params[ck] = body[jk]
    if not sets:
        return err("Nothing to update", 400)
    sets.append("updatedBy = :u")
    res = await db.execute(text(f"UPDATE brands SET {', '.join(sets)} WHERE id=:id AND tenantId=:t"), params)
    await db.commit()
    if res.rowcount == 0:
        return err("Brand not found", 404)
    return ok({"updated": True})


@router.delete("/api/v1/brands/{brandId}")
async def delete_brand(brandId: str,
                       user: AuthUser = Depends(require_auth),
                       tenantId: str = Depends(resolve_tenant), db: AsyncSession = Depends(get_db)):
    used = (await db.execute(text("SELECT COUNT(*) FROM products WHERE brandId=:id AND tenantId=:t"),
                              {"id": brandId, "t": tenantId})).first()
    if used[0] > 0:
        await db.execute(text("UPDATE brands SET status='INACTIVE', updatedBy=:u WHERE id=:id AND tenantId=:t"),
                         {"id": brandId, "t": tenantId, "u": user.id})
        await db.commit()
        return ok({"deleted": False, "deactivated": True, "reason": "Brand is used by products"})
    res = await db.execute(text("DELETE FROM brands WHERE id=:id AND tenantId=:t"), {"id": brandId, "t": tenantId})
    await db.commit()
    return ok({"deleted": res.rowcount > 0})


@router.post("/api/v1/units")
async def create_unit(body: dict, user: AuthUser = Depends(require_auth),
                      tenantId: str = Depends(resolve_tenant), db: AsyncSession = Depends(get_db)):
    name, code = body.get("name"), body.get("code") or body.get("name", "").lower()[:10]
    if not name: return err("Unit name is required", 400)
    dup = (await db.execute(text("SELECT id FROM units WHERE tenantId=:t AND name=:n"), {"t": tenantId, "n": name})).first()
    if dup: return err("Unit already exists", 409)
    await db.execute(text("INSERT INTO units (id, tenantId, name, code, status, createdBy) VALUES (UUID(), :t, :n, :c, 'ACTIVE', :u)"),
                     {"t": tenantId, "n": name, "c": code, "u": user.id})
    await db.commit()
    row = (await db.execute(text("SELECT id, name, code FROM units WHERE tenantId=:t AND name=:n"), {"t": tenantId, "n": name})).first()
    return ok({"id": row[0], "name": row[1], "code": row[2], "created": True}, 201)


@router.put("/api/v1/units/{unitId}")
async def update_unit(unitId: str, body: dict,
                      user: AuthUser = Depends(require_auth),
                      tenantId: str = Depends(resolve_tenant), db: AsyncSession = Depends(get_db)):
    exists = (await db.execute(text("SELECT id FROM units WHERE id=:id AND tenantId=:t"), {"id": unitId, "t": tenantId})).first()
    if not exists:
        return err("Unit not found", 404)
    allowed = {"name": "name", "code": "code", "status": "status"}
    sets, params = [], {"id": unitId, "t": tenantId, "u": user.id}
    for jk, ck in allowed.items():
        if jk in body:
            sets.append(f"{ck} = :{ck}"); params[ck] = body[jk]
    if not sets:
        return err("Nothing to update", 400)
    sets.append("updatedBy = :u")
    res = await db.execute(text(f"UPDATE units SET {', '.join(sets)} WHERE id=:id AND tenantId=:t"), params)
    await db.commit()
    if res.rowcount == 0:
        return err("Unit not found", 404)
    return ok({"updated": True})


@router.delete("/api/v1/units/{unitId}")
async def delete_unit(unitId: str,
                      user: AuthUser = Depends(require_auth),
                      tenantId: str = Depends(resolve_tenant), db: AsyncSession = Depends(get_db)):
    used = (await db.execute(text("SELECT COUNT(*) FROM products WHERE unitId=:id AND tenantId=:t"),
                              {"id": unitId, "t": tenantId})).first()
    if used[0] > 0:
        await db.execute(text("UPDATE units SET status='INACTIVE', updatedBy=:u WHERE id=:id AND tenantId=:t"),
                         {"id": unitId, "t": tenantId, "u": user.id})
        await db.commit()
        return ok({"deleted": False, "deactivated": True, "reason": "Unit is used by products"})
    res = await db.execute(text("DELETE FROM units WHERE id=:id AND tenantId=:t"), {"id": unitId, "t": tenantId})
    await db.commit()
    return ok({"deleted": res.rowcount > 0})


# ─────────────────────────── CUSTOMERS ───────────────────────────

@router.get("/api/v1/customers/stats")
async def get_customer_stats(tenantId: str = Depends(resolve_tenant), db: AsyncSession = Depends(get_db)):
    """Summary statistics for customer management dashboard."""
    r = (
        await db.execute(
            text(
                "SELECT "
                "  COUNT(*) AS total, "
                "  SUM(CASE WHEN status = 'ACTIVE' THEN 1 ELSE 0 END) AS active, "
                "  SUM(CASE WHEN status != 'ACTIVE' THEN 1 ELSE 0 END) AS inactive, "
                "  COALESCE(SUM(currentDue), 0) AS totalDue, "
                "  SUM(CASE WHEN currentDue > 0 THEN 1 ELSE 0 END) AS customersWithDue, "
                "  COALESCE(SUM(loyaltyPoints), 0) AS totalPoints, "
                "  SUM(CASE WHEN segmentation IN ('VIP', 'HIGH_VALUE', 'CORPORATE') THEN 1 ELSE 0 END) AS vipCount, "
                "  SUM(CASE WHEN segmentation = 'WHOLESALE' THEN 1 ELSE 0 END) AS wholesaleCount "
                "FROM customers WHERE tenantId = :t"
            ),
            {"t": tenantId},
        )
    ).first()

    sales_total = (
        await db.execute(
            text("SELECT COALESCE(SUM(total), 0) FROM sales WHERE tenantId = :t AND status != 'CANCELLED'"),
            {"t": tenantId},
        )
    ).scalar() or 0.0

    d = dict(r._mapping) if r else {}
    return ok({
        "total": int(d.get("total") or 0),
        "active": int(d.get("active") or 0),
        "inactive": int(d.get("inactive") or 0),
        "totalDue": float(d.get("totalDue") or 0),
        "customersWithDue": int(d.get("customersWithDue") or 0),
        "totalPoints": int(d.get("totalPoints") or 0),
        "vipCount": int(d.get("vipCount") or 0),
        "wholesaleCount": int(d.get("wholesaleCount") or 0),
        "totalSalesValue": float(sales_total),
    })


@router.get("/api/v1/customers")
async def list_customers(
    search: str = "", segmentation: str = "", groupId: str = "", status: str = "",
    hasDue: str = "", sortBy: str = "createdAt", sortDir: str = "desc",
    page: int = Query(1), limit: int = Query(20),
    tenantId: str = Depends(resolve_tenant), db: AsyncSession = Depends(get_db),
):
    where = "c.tenantId = :t"
    params: dict = {"t": tenantId}
    if search:
        where += " AND (c.name LIKE :s OR c.phone LIKE :s OR c.email LIKE :s OR c.address LIKE :s OR c.taxRegNo LIKE :s)"
        params["s"] = f"%{search}%"
    if segmentation: where += " AND c.segmentation = :seg"; params["seg"] = segmentation
    if groupId: where += " AND c.groupId = :g"; params["g"] = groupId
    if status: where += " AND c.status = :st"; params["st"] = status
    if hasDue in ("1", "true", "True"): where += " AND c.currentDue > 0"

    sort_map = {
        "name": "c.name",
        "currentDue": "c.currentDue",
        "loyaltyPoints": "c.loyaltyPoints",
        "salesCount": "salesCount",
        "createdAt": "c.createdAt",
        "status": "c.status",
    }
    order_col = sort_map.get(sortBy, "c.createdAt")
    order_direction = "ASC" if sortDir.lower() == "asc" else "DESC"

    off, lim = paginate_params(page, limit)
    rows = rows_to_dicts(
        (
            await db.execute(
                text(
                    f"SELECT c.*, g.name AS group_name, "
                    f"(SELECT COUNT(*) FROM sales s WHERE s.customerId = c.id) salesCount, "
                    f"(SELECT COALESCE(SUM(s2.total),0) FROM sales s2 WHERE s2.customerId = c.id AND s2.status != 'CANCELLED') totalSpent "
                    f"FROM customers c LEFT JOIN customer_groups g ON g.id = c.groupId "
                    f"WHERE {where} ORDER BY {order_col} {order_direction} LIMIT :lim OFFSET :off"
                ),
                {**params, "lim": lim, "off": off},
            )
        ).fetchall()
    )
    for r in rows:
        r["group"] = {"id": r.pop("groupId"), "name": r.pop("group_name")} if r.get("group_name") else None
        r["_count"] = {"sales": r.pop("salesCount"), "invoices": 0, "complaints": 0}
        r["totalSpent"] = float(r.pop("totalSpent", 0) or 0)
    total = (await db.execute(text(f"SELECT COUNT(*) FROM customers c WHERE {where}"), params)).scalar() or 0
    body = {"data": rows, "pagination": {"page": page, "limit": lim, "total": total,
                                         "totalPages": (total + lim - 1) // lim}}
    return ApiJSONResponse(body)


@router.post("/api/v1/customers")
async def create_customer(
    body: dict, user: AuthUser = Depends(require_permission("customers.create")),
    tenantId: str = Depends(resolve_tenant), db: AsyncSession = Depends(get_db),
):
    name = body.get("name")
    if not name: return err("Name is required", 400)
    phone = body.get("phone")
    if phone:
        phone = str(phone).strip()
        if not phone or phone.upper() == "N/A":
            phone = None
    if phone:
        dup = (await db.execute(text("SELECT id FROM customers WHERE tenantId=:t AND phone=:p"), {"t": tenantId, "p": phone})).first()
        if dup: return err("Customer with this phone already exists", 409)
    import uuid
    new_id = str(uuid.uuid4())
    await db.execute(
        text(
            "INSERT INTO customers (id, tenantId, name, phone, email, address, city, dateOfBirth, gender, taxRegNo, "
            "groupId, segmentation, creditLimit, creditPeriodDays, openingDue, currentDue, notes, createdBy) "
            "VALUES (:id, :t, :n, :p, :e, :a, :c, :dob, :g, :tax, :gr, :seg, :cl, :cp, :od, :od, :notes, :u)"
        ),
        {
            "id": new_id,
            "t": tenantId,
            "n": name,
            "p": phone,
            "e": body.get("email"),
            "a": body.get("address"),
            "c": body.get("city"),
            "dob": body.get("dateOfBirth"),
            "g": body.get("gender"),
            "tax": body.get("taxRegNo"),
            "gr": body.get("groupId"),
            "seg": body.get("segmentation", "RETAIL"),
            "cl": body.get("creditLimit", 0),
            "cp": body.get("creditPeriodDays", 0),
            "od": body.get("openingDue", 0),
            "notes": body.get("notes"),
            "u": user.id
        },
    )
    await db.commit()
    cache_mod.invalidate_namespace("customers", tenantId)
    
    # Return in standard format without double-nesting
    return ok({
        "id": new_id,
        "name": name,
        "phone": phone,
        "email": body.get("email"),
        "address": body.get("address")
    }, 201)


@router.get("/api/v1/customers/{customerId}")
async def get_customer(customerId: str, tenantId: str = Depends(resolve_tenant), db: AsyncSession = Depends(get_db)):
    r = (
        await db.execute(
            text(
                "SELECT c.*, g.name AS group_name FROM customers c LEFT JOIN customer_groups g ON g.id=c.groupId "
                "WHERE c.id=:id AND c.tenantId=:t"
            ),
            {"id": customerId, "t": tenantId},
        )
    ).first()
    if not r: return err("Customer not found", 404)
    d = dict(r._mapping)
    try:
        notes = rows_to_dicts(
            (await db.execute(text("SELECT * FROM customer_notes WHERE customerId=:id ORDER BY createdAt DESC LIMIT 20"), {"id": customerId})).fetchall()
        )
    except Exception:
        notes = []
    try:
        complaints = rows_to_dicts(
            (await db.execute(text("SELECT * FROM customer_complaints WHERE customerId=:id ORDER BY createdAt DESC LIMIT 20"), {"id": customerId})).fetchall()
        )
    except Exception:
        complaints = []
    sales_agg = (
        await db.execute(
            text("SELECT COUNT(*) c, COALESCE(SUM(total),0) s FROM sales WHERE customerId=:id AND status != 'CANCELLED'"),
            {"id": customerId},
        )
    ).first()
    recent = rows_to_dicts(
        (
            await db.execute(
                text("SELECT id, invoiceNo, total, status, createdAt FROM sales WHERE tenantId=:t AND customerId=:id ORDER BY createdAt DESC LIMIT 10"),
                {"t": tenantId, "id": customerId},
            )
        ).fetchall()
    )
    return ok({**d, "customerNotes": notes, "complaints": complaints,
               "purchaseHistory": {"totalSpent": float(sales_agg.s or 0), "totalOrders": sales_agg.c},
               "recentSales": recent, "_count": {"sales": sales_agg.c, "invoices": 0, "complaints": len(complaints)}})


@router.put("/api/v1/customers/{customerId}")
async def update_customer(customerId: str, body: dict,
                          user: AuthUser = Depends(require_permission("customers.edit")),
                          tenantId: str = Depends(resolve_tenant), db: AsyncSession = Depends(get_db)):
    allowed = {"name": "name", "phone": "phone", "email": "email", "address": "address", "city": "city",
               "segmentation": "segmentation", "groupId": "groupId", "creditLimit": "creditLimit",
               "creditPeriodDays": "creditPeriodDays", "currentDue": "currentDue", "walletBalance": "walletBalance",
               "storeCredit": "storeCredit", "loyaltyPoints": "loyaltyPoints", "notes": "notes", "status": "status",
               "dateOfBirth": "dateOfBirth", "gender": "gender", "taxRegNo": "taxRegNo"}
    sets, params = [], {"id": customerId, "t": tenantId, "u": user.id}
    for jk, ck in allowed.items():
        if jk in body: sets.append(f"{ck} = :{ck}"); params[ck] = body[jk]
    if not sets: return err("Nothing to update", 400)
    sets.append("updatedBy = :u")
    res = await db.execute(text(f"UPDATE customers SET {', '.join(sets)} WHERE id=:id AND tenantId=:t"), params)
    await db.commit()
    cache_mod.invalidate_namespace("customers", tenantId)
    if res.rowcount == 0: return err("Customer not found", 404)
    return ok({"updated": True})


@router.delete("/api/v1/customers/{customerId}")
async def delete_customer(customerId: str,
                          user: AuthUser = Depends(require_permission("customers.delete")),
                          tenantId: str = Depends(resolve_tenant), db: AsyncSession = Depends(get_db)):
    # Soft delete: mark as INACTIVE
    res = await db.execute(
        text("UPDATE customers SET status='INACTIVE', updatedBy=:u WHERE id=:id AND tenantId=:t"),
        {"id": customerId, "t": tenantId, "u": user.id}
    )
    await db.commit()
    cache_mod.invalidate_namespace("customers", tenantId)
    if res.rowcount == 0: return err("Customer not found", 404)
    return ok({"deleted": True})


@router.post("/api/v1/customers/{customerId}/collect-due")
async def collect_customer_due(
    customerId: str, body: dict,
    user: AuthUser = Depends(require_permission("customers.edit")),
    tenantId: str = Depends(resolve_tenant), db: AsyncSession = Depends(get_db)
):
    """Collect payment against customer outstanding due."""
    amount = float(body.get("amount") or 0)
    if amount <= 0:
        return err("Collection amount must be greater than 0", 400)
    method = body.get("paymentMethod", "CASH").upper()
    note_text = body.get("note", "").strip()

    cust = (await db.execute(text("SELECT name, currentDue FROM customers WHERE id=:id AND tenantId=:t"), {"id": customerId, "t": tenantId})).first()
    if not cust:
        return err("Customer not found", 404)

    curr_due = float(cust.currentDue or 0)
    new_due = max(0.0, curr_due - amount)

    # Update customer due
    await db.execute(
        text("UPDATE customers SET currentDue = :nd, updatedBy = :u WHERE id = :id AND tenantId = :t"),
        {"nd": new_due, "u": user.id, "id": customerId, "t": tenantId}
    )

    # Insert note record
    due_note = f"Received ৳{amount:,.2f} via {method}. Previous Due: ৳{curr_due:,.2f}, Remaining Due: ৳{new_due:,.2f}."
    if note_text:
        due_note += f" Note: {note_text}"

    await db.execute(
        text("INSERT INTO customer_notes (id, tenantId, customerId, note, createdBy, updatedAt) VALUES (UUID(), :t, :id, :n, :u, NOW())"),
        {"t": tenantId, "id": customerId, "n": due_note, "u": user.id}
    )

    await db.commit()
    cache_mod.invalidate_namespace("customers", tenantId)
    return ok({
        "success": True,
        "collectedAmount": amount,
        "previousDue": curr_due,
        "remainingDue": new_due,
        "customerName": cust.name,
        "paymentMethod": method,
        "timestamp": time.time(),
    })


@router.post("/api/v1/customers/{customerId}/notes")
async def add_note(customerId: str, body: dict,
                   user: AuthUser = Depends(require_permission("customers.edit")),
                   tenantId: str = Depends(resolve_tenant), db: AsyncSession = Depends(get_db)):
    note = body.get("note")
    if not note: return err("Note is required", 400)
    await db.execute(
        text("INSERT INTO customer_notes (id, tenantId, customerId, note, createdBy, updatedAt) VALUES (UUID(), :t, :id, :n, :u, NOW())"),
        {"t": tenantId, "id": customerId, "n": note, "u": user.id},
    )
    await db.commit()
    return ok({"created": True}, 201)


@router.post("/api/v1/customers/{customerId}/complaints")
async def add_complaint(customerId: str, body: dict,
                        user: AuthUser = Depends(require_permission("customers.edit")),
                        tenantId: str = Depends(resolve_tenant), db: AsyncSession = Depends(get_db)):
    subject = body.get("subject")
    if not subject: return err("Subject is required", 400)
    await db.execute(
        text(
            "INSERT INTO customer_complaints (id, tenantId, customerId, subject, description, priority, createdBy) "
            "VALUES (UUID(), :t, :id, :s, :d, :p, :u)"
        ),
        {"t": tenantId, "id": customerId, "s": subject, "d": body.get("description"),
         "p": body.get("priority", "MEDIUM"), "u": user.id},
    )
    await db.commit()
    return ok({"created": True}, 201)


@router.get("/api/v1/customer-groups")
async def list_customer_groups(tenantId: str = Depends(resolve_tenant), db: AsyncSession = Depends(get_db)):
    rows = rows_to_dicts(
        (
            await db.execute(
                text("SELECT g.*, (SELECT COUNT(*) FROM customers c WHERE c.groupId = g.id) customerCount "
                     "FROM customer_groups g WHERE g.tenantId=:t ORDER BY g.name"),
                {"t": tenantId},
            )
        ).fetchall()
    )
    for r in rows:
        r["_count"] = {"customers": r.pop("customerCount")}
    return ok(rows)


@router.post("/api/v1/customer-groups")
async def create_customer_group(
    body: dict,
    user: AuthUser = Depends(require_permission("customers.create")),
    tenantId: str = Depends(resolve_tenant), db: AsyncSession = Depends(get_db)
):
    name = body.get("name")
    if not name: return err("Group name is required", 400)
    await db.execute(
        text("INSERT INTO customer_groups (id, tenantId, name, discountPercent, description, createdAt, updatedAt) "
             "VALUES (UUID(), :t, :n, :d, :desc, NOW(), NOW())"),
        {"t": tenantId, "n": name, "d": float(body.get("discountPercent") or 0), "desc": body.get("description", "")}
    )
    await db.commit()
    return ok({"created": True, "name": name}, 201)


@router.delete("/api/v1/customer-groups/{groupId}")
async def delete_customer_group(
    groupId: str,
    user: AuthUser = Depends(require_permission("customers.delete")),
    tenantId: str = Depends(resolve_tenant), db: AsyncSession = Depends(get_db)
):
    await db.execute(
        text("DELETE FROM customer_groups WHERE id = :id AND tenantId = :t"),
        {"id": groupId, "t": tenantId}
    )
    await db.commit()
    return ok({"deleted": True})


# ─────────────────────────── SUPPLIERS ───────────────────────────

@router.get("/api/v1/suppliers/stats")
async def get_supplier_stats(
    tenantId: str = Depends(resolve_tenant),
    db: AsyncSession = Depends(get_db)
):
    counts = (await db.execute(
        text("""
            SELECT 
                COUNT(*) as total,
                COALESCE(SUM(CASE WHEN status = 'ACTIVE' THEN 1 ELSE 0 END), 0) as active,
                COALESCE(SUM(CASE WHEN status = 'INACTIVE' THEN 1 ELSE 0 END), 0) as inactive,
                COALESCE(SUM(CASE WHEN currentDue > 0 THEN currentDue ELSE 0 END), 0) as totalPayableDue,
                COALESCE(SUM(CASE WHEN currentDue > 0 THEN 1 ELSE 0 END), 0) as suppliersWithDue
            FROM suppliers 
            WHERE tenantId = :t
        """),
        {"t": tenantId}
    )).first()

    po_stats = (await db.execute(
        text("""
            SELECT 
                COUNT(*) as totalPOs,
                COALESCE(SUM(total), 0) as totalPurchases
            FROM purchase_orders
            WHERE tenantId = :t AND status != 'CANCELLED'
        """),
        {"t": tenantId}
    )).first()

    return ok({
        "total": int(counts.total or 0) if counts else 0,
        "active": int(counts.active or 0) if counts else 0,
        "inactive": int(counts.inactive or 0) if counts else 0,
        "totalPayableDue": float(counts.totalPayableDue or 0) if counts else 0.0,
        "suppliersWithDue": int(counts.suppliersWithDue or 0) if counts else 0,
        "totalPOs": int(po_stats.totalPOs or 0) if po_stats else 0,
        "totalPurchaseValue": float(po_stats.totalPurchases or 0) if po_stats else 0.0,
    })


@router.get("/api/v1/suppliers")
async def list_suppliers(
    search: str = "",
    status: str = "",
    hasDue: str = "",
    city: str = "",
    sortBy: str = "createdAt",
    sortDir: str = "desc",
    page: int = Query(1),
    limit: int = Query(20),
    tenantId: str = Depends(resolve_tenant),
    db: AsyncSession = Depends(get_db),
):
    where = "s.tenantId = :t"
    params: dict = {"t": tenantId}
    if search:
        where += " AND (s.name LIKE :q OR s.company LIKE :q OR s.phone LIKE :q OR s.contactPerson LIKE :q OR s.email LIKE :q)"
        params["q"] = f"%{search}%"
    if status:
        where += " AND s.status = :st"
        params["st"] = status
    if hasDue in ("1", "true", "yes"):
        where += " AND s.currentDue > 0"
    if city:
        where += " AND s.city = :city"
        params["city"] = city

    sort_cols = {
        "name": "s.name",
        "company": "s.company",
        "currentDue": "s.currentDue",
        "creditLimit": "s.creditLimit",
        "createdAt": "s.createdAt",
        "totalPurchased": "totalPurchased"
    }
    sort_col = sort_cols.get(sortBy, "s.createdAt")
    sort_direction = "ASC" if sortDir.lower() == "asc" else "DESC"

    off, lim = paginate_params(page, limit)
    query_sql = f"""
        SELECT 
            s.*,
            (SELECT COUNT(*) FROM purchase_orders po WHERE po.supplierId = s.id AND po.tenantId = s.tenantId) as poCount,
            (SELECT COALESCE(SUM(po.total), 0) FROM purchase_orders po WHERE po.supplierId = s.id AND po.tenantId = s.tenantId AND po.status != 'CANCELLED') as totalPurchased,
            (SELECT COUNT(*) FROM products p WHERE p.supplierId = s.id AND p.tenantId = s.tenantId) as productCount
        FROM suppliers s 
        WHERE {where} 
        ORDER BY {sort_col} {sort_direction} 
        LIMIT :lim OFFSET :off
    """
    rows = rows_to_dicts(
        (await db.execute(text(query_sql), {**params, "lim": lim, "off": off})).fetchall()
    )
    for r in rows:
        r["totalPurchased"] = float(r.get("totalPurchased") or 0)
        r["currentDue"] = float(r.get("currentDue") or 0)
        r["creditLimit"] = float(r.get("creditLimit") or 0)
        r["openingDue"] = float(r.get("openingDue") or 0)
        r["rebatePercent"] = float(r.get("rebatePercent") or 0)
        r["_count"] = {
            "purchaseOrders": r.pop("poCount", 0),
            "goodsReceipts": 0,
            "products": r.pop("productCount", 0)
        }
    total = (await db.execute(text(f"SELECT COUNT(*) FROM suppliers s WHERE {where}"), params)).first()[0]
    return ok(rows, extra={"pagination": {"page": page, "limit": lim, "total": total, "totalPages": (total + lim - 1) // lim if lim else 1}})


@router.post("/api/v1/suppliers")
async def create_supplier(body: dict, user: AuthUser = Depends(require_permission("suppliers.create")),
                          tenantId: str = Depends(resolve_tenant), db: AsyncSession = Depends(get_db)):
    name = body.get("name")
    if not name: return err("Name is required", 400)
    dup = (await db.execute(text("SELECT id FROM suppliers WHERE tenantId=:t AND name=:n"), {"t": tenantId, "n": name})).first()
    if dup: return err("Supplier with this name already exists", 409)
    await db.execute(
        text(
            "INSERT INTO suppliers (id, tenantId, name, company, contactPerson, phone, email, address, city, vatRegNo, "
            "paymentTermsDays, creditLimit, openingDue, currentDue, rebatePercent, notes, createdBy) "
            "VALUES (UUID(), :t, :n, :c, :cp, :p, :e, :a, :ct, :v, :pt, :cl, :od, :od, :rb, :notes, :u)"
        ),
        {"t": tenantId, "n": name, "c": body.get("company"), "cp": body.get("contactPerson"), "p": body.get("phone"),
         "e": body.get("email"), "a": body.get("address"), "ct": body.get("city"), "v": body.get("vatRegNo"),
         "pt": body.get("paymentTermsDays"), "cl": body.get("creditLimit", 0), "od": body.get("openingDue", 0),
         "rb": body.get("rebatePercent") if body.get("rebatePercent") is not None else 0,
         "notes": body.get("notes"), "u": user.id},
    )
    await db.commit()
    return ok({"created": True, "name": name}, 201)


@router.get("/api/v1/suppliers/{supplierId}")
async def get_supplier(supplierId: str, tenantId: str = Depends(resolve_tenant), db: AsyncSession = Depends(get_db)):
    r = (await db.execute(text("SELECT * FROM suppliers WHERE id=:id AND tenantId=:t"), {"id": supplierId, "t": tenantId})).first()
    if not r: return err("Supplier not found", 404)
    d = dict(r._mapping)
    agg = (await db.execute(
        text("SELECT COUNT(*) c, COALESCE(SUM(total),0) s FROM purchase_orders WHERE supplierId=:id AND status != 'CANCELLED'"),
        {"id": supplierId})).first()
    recent = rows_to_dicts(
        (await db.execute(
            text("SELECT id, poNo, total, status, createdAt FROM purchase_orders WHERE tenantId=:t AND supplierId=:id ORDER BY createdAt DESC LIMIT 10"),
            {"t": tenantId, "id": supplierId})).fetchall()
    )
    productCount = (await db.execute(text("SELECT COUNT(*) FROM products WHERE supplierId=:id"), {"id": supplierId})).first()[0]
    return ok({**d, "purchaseHistory": {"totalPurchased": float(agg.s or 0), "totalOrders": agg.c},
               "recentPOs": recent, "_count": {"purchaseOrders": agg.c, "goodsReceipts": 0, "products": productCount}})


@router.put("/api/v1/suppliers/{supplierId}")
async def update_supplier(supplierId: str, body: dict,
                          user: AuthUser = Depends(require_permission("suppliers.edit")),
                          tenantId: str = Depends(resolve_tenant), db: AsyncSession = Depends(get_db)):
    allowed = {"name": "name", "company": "company", "contactPerson": "contactPerson", "phone": "phone",
               "email": "email", "address": "address", "city": "city", "vatRegNo": "vatRegNo",
               "paymentTermsDays": "paymentTermsDays", "creditLimit": "creditLimit", "currentDue": "currentDue",
               "rebatePercent": "rebatePercent", "deliveryPerformanceScore": "deliveryPerformanceScore",
               "qualityScore": "qualityScore", "defectRate": "defectRate", "returnRate": "returnRate",
               "notes": "notes", "status": "status"}
    sets, params = [], {"id": supplierId, "t": tenantId, "u": user.id}
    for jk, ck in allowed.items():
        if jk in body: sets.append(f"{ck} = :{ck}"); params[ck] = body[jk]
    if not sets: return err("Nothing to update", 400)
    sets.append("updatedBy = :u")
    res = await db.execute(text(f"UPDATE suppliers SET {', '.join(sets)} WHERE id=:id AND tenantId=:t"), params)
    await db.commit()
    if res.rowcount == 0: return err("Supplier not found", 404)
    return ok({"updated": True})


@router.post("/api/v1/suppliers/{supplierId}/pay-due")
async def pay_supplier_due(
    supplierId: str,
    body: dict,
    user: AuthUser = Depends(require_permission("suppliers.edit")),
    tenantId: str = Depends(resolve_tenant),
    db: AsyncSession = Depends(get_db)
):
    amount = float(body.get("amount") or 0)
    if amount <= 0:
        return err("Payment amount must be greater than 0", 400)
    
    supplier = (await db.execute(
        text("SELECT id, name, currentDue FROM suppliers WHERE id = :id AND tenantId = :t"),
        {"id": supplierId, "t": tenantId}
    )).first()
    if not supplier:
        return err("Supplier not found", 404)
    
    cur_due = float(supplier.currentDue or 0)
    new_due = max(0.0, cur_due - amount)
    
    await db.execute(
        text("UPDATE suppliers SET currentDue = :nd, updatedBy = :u WHERE id = :id AND tenantId = :t"),
        {"nd": new_due, "u": user.id, "id": supplierId, "t": tenantId}
    )
    await db.commit()
    
    return ok({
        "success": True,
        "supplierId": supplierId,
        "paidAmount": amount,
        "previousDue": cur_due,
        "remainingDue": new_due,
        "paymentMethod": body.get("paymentMethod", "CASH"),
        "referenceNo": body.get("referenceNo"),
        "note": body.get("note")
    })


@router.delete("/api/v1/suppliers/{supplierId}")
async def delete_supplier(supplierId: str,
                          user: AuthUser = Depends(require_permission("suppliers.delete")),
                          tenantId: str = Depends(resolve_tenant), db: AsyncSession = Depends(get_db)):
    used = (await db.execute(text("SELECT COUNT(*) FROM products WHERE supplierId=:id AND tenantId=:t"),
                              {"id": supplierId, "t": tenantId})).first()
    po_used = (await db.execute(text("SELECT COUNT(*) FROM purchase_orders WHERE supplierId=:id"),
                                 {"id": supplierId})).first()
    if (used[0] > 0) or (po_used[0] > 0):
        await db.execute(text("UPDATE suppliers SET status='INACTIVE', updatedBy=:u WHERE id=:id AND tenantId=:t"),
                         {"id": supplierId, "t": tenantId, "u": user.id})
        await db.commit()
        return ok({"deleted": False, "deactivated": True, "reason": "Supplier has products or purchase orders"})
    res = await db.execute(text("DELETE FROM suppliers WHERE id=:id AND tenantId=:t"), {"id": supplierId, "t": tenantId})
    await db.commit()
    return ok({"deleted": res.rowcount > 0})


# ─────────────────────────── WAREHOUSES ───────────────────────────

@router.post("/api/v1/warehouses")
async def create_warehouse(body: dict, user: AuthUser = Depends(require_auth),
                           tenantId: str = Depends(resolve_tenant), db: AsyncSession = Depends(get_db)):
    name = body.get("name")
    if not name: return err("Name is required", 400)
    code = body.get("code") or name.upper().replace(" ", "-")[:10]
    branchId = body.get("branchId")
    if not branchId: return err("Branch is required", 400)
    dup = (await db.execute(text("SELECT id FROM warehouses WHERE tenantId=:t AND code=:c"), {"t": tenantId, "c": code})).first()
    if dup: return err("Warehouse with this code already exists", 409)
    await db.execute(
        text("INSERT INTO warehouses (id, tenantId, branchId, code, name, type, status, isLocationBased, createdBy) "
             "VALUES (UUID(), :t, :b, :c, :n, :tp, 'ACTIVE', :loc, :u)"),
        {"t": tenantId, "b": branchId, "c": code, "n": name,
         "tp": body.get("type", "GENERAL"), "loc": body.get("isLocationBased", False), "u": user.id})
    await db.commit()
    row = (await db.execute(text("SELECT id, name, code FROM warehouses WHERE tenantId=:t AND code=:c"), {"t": tenantId, "c": code})).first()
    return ok({"id": row[0], "name": row[1], "code": row[2], "created": True}, 201)


@router.put("/api/v1/warehouses/{warehouseId}")
async def update_warehouse(warehouseId: str, body: dict,
                           user: AuthUser = Depends(require_auth),
                           tenantId: str = Depends(resolve_tenant), db: AsyncSession = Depends(get_db)):
    exists = (await db.execute(text("SELECT id FROM warehouses WHERE id=:id AND tenantId=:t"), {"id": warehouseId, "t": tenantId})).first()
    if not exists:
        return err("Warehouse not found", 404)
    allowed = {"name": "name", "code": "code", "branchId": "branchId", "type": "type", "status": "status", "isLocationBased": "isLocationBased"}
    sets, params = [], {"id": warehouseId, "t": tenantId, "u": user.id}
    for jk, ck in allowed.items():
        if jk in body:
            sets.append(f"{ck} = :{ck}"); params[ck] = body[jk]
    if not sets:
        return err("Nothing to update", 400)
    sets.append("updatedBy = :u")
    res = await db.execute(text(f"UPDATE warehouses SET {', '.join(sets)} WHERE id=:id AND tenantId=:t"), params)
    await db.commit()
    if res.rowcount == 0:
        return err("Warehouse not found", 404)
    return ok({"updated": True})


@router.delete("/api/v1/warehouses/{warehouseId}")
async def delete_warehouse(warehouseId: str,
                           user: AuthUser = Depends(require_auth),
                           tenantId: str = Depends(resolve_tenant), db: AsyncSession = Depends(get_db)):
    used = (await db.execute(text("SELECT COUNT(*) FROM stock WHERE warehouseId=:id AND tenantId=:t"),
                              {"id": warehouseId, "t": tenantId})).first()
    if used[0] > 0:
        await db.execute(text("UPDATE warehouses SET status='INACTIVE', updatedBy=:u WHERE id=:id AND tenantId=:t"),
                         {"id": warehouseId, "t": tenantId, "u": user.id})
        await db.commit()
        return ok({"deleted": False, "deactivated": True, "reason": "Warehouse has stock entries"})
    res = await db.execute(text("DELETE FROM warehouses WHERE id=:id AND tenantId=:t"), {"id": warehouseId, "t": tenantId})
    await db.commit()
    return ok({"deleted": res.rowcount > 0})
