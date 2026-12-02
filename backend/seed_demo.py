#!/usr/bin/env python
"""Demo seed for blue_ocean_pos — ports the original TS seeders (seed-core.ts,
seed.ts, seed-modules.ts) so the API boots with a working demo tenant.

Idempotent: safe to run repeatedly.
Login: admin@blueoceanspos.com / Admin@123   tenant: demo-shop
"""
from __future__ import annotations

import uuid

from sqlalchemy import text

from db import sync_engine
from security import hash_password

TENANT_SLUG = "demo-shop"


def _uuid() -> str:
    return str(uuid.uuid4())


PERMISSION_CODES = [
    "sales.create", "sales.view", "sales.refund",
    "inventory.view", "products.create", "products.edit", "products.delete",
    "customers.create", "customers.edit", "suppliers.create", "suppliers.edit",
    "reports.view", "products.categories.create",
    "branch.view", "branch.create", "branch.edit", "branch.delete",
    "warehouse.view", "warehouse.create", "warehouse.edit", "warehouse.delete",
    "device.view", "device.create", "device.edit", "device.delete",
    "settings.view", "settings.edit",
    "onboarding.view", "onboarding.edit",
    "rbac.roles.view", "rbac.roles.create", "rbac.roles.edit", "rbac.roles.delete",
    "rbac.permissions.view", "rbac.users.view", "rbac.users.edit",
    "accounting.accounts.view", "accounting.accounts.create",
    "accounting.journals.view", "accounting.journals.create",
    "accounting.ledger.view", "accounting.trialbalance.view",
    "accounting.pnl.view", "accounting.balancesheet.view", "accounting.cashflow.view",
    "system.admin",  # Prompt 39: system performance / queue / cache dashboard
]

# (code, name, category, icon, route, sortOrder) — modules from seed-modules.ts.
# Prompt 42: `route` is the module's real landing page (never "/") so the
# sidebar's dynamic-nav singleDirect flattening yields clean direct links.
MODULES = [
    ("platform", "Platform & SaaS Management", "PLATFORM", "Settings", "/saas", 1),
    ("tenant", "Tenant / Company Management", "PLATFORM", "Building2", "/settings", 2),
    ("auth", "Authentication & Security", "PLATFORM", "Shield", "/audit-security", 3),
    ("rbac", "User / Role / Permission (RBAC)", "PLATFORM", "Users", "/rbac", 4),
    ("settings", "System / Global Settings", "PLATFORM", "Settings", "/settings", 5),
    ("onboarding", "Tenant Onboarding", "PLATFORM", "Rocket", "/onboarding", 6),
    ("integrations", "API / Webhooks / Integrations", "PLATFORM", "Plug", "/integrations", 7),
    ("system", "System Performance", "PLATFORM", "Activity", "/system/performance", 8),
    ("dashboard", "Dashboard", "CORE", "LayoutDashboard", "/dashboard", 10),
    ("products", "Product & Catalog", "CORE", "Package", "/products", 11),
    ("customers", "Customer & CRM", "CORE", "Users", "/customers", 12),
    ("suppliers", "Supplier Management", "CORE", "Truck", "/suppliers", 13),
    ("pos", "POS & Checkout Engine", "CORE", "Monitor", "/retail-pos", 14),
    ("sales", "Sales Management", "CORE", "ShoppingCart", "/sales", 15),
    ("invoices", "Invoice Engine", "CORE", "FileText", "/invoices", 16),
    ("payments", "Payment & Collection", "CORE", "CreditCard", "/payments", 17),
    ("credit", "Credit Management", "CORE", "Clock", "/credit", 18),
    ("installments", "Installment Management", "CORE", "Calendar", "/installments", 19),
    ("commission", "Commission Engine", "CORE", "Percent", "/commission", 20),
    ("inventory", "Inventory & Warehouse", "CORE", "Warehouse", "/inventory", 21),
    ("purchases", "Purchasing", "CORE", "ShoppingBag", "/purchasing", 22),
    ("accounting", "Accounting Engine", "CORE", "BookOpen", "/accounting", 23),
    ("vat", "VAT / Tax Engine", "CORE", "Calculator", "/tax", 24),
    ("returns", "Return / Refund / RMA / Warranty", "CORE", "RotateCcw", "/returns", 25),
    ("loyalty", "Loyalty / Membership / Wallet", "CORE", "Star", "/loyalty", 26),
    ("promotions", "Promotion Engine", "CORE", "Tag", "/promotions", 27),
    ("delivery", "Delivery & Logistics", "CORE", "MapPin", "/delivery", 28),
    ("hrm", "HRM", "CORE", "UserCog", "/hrm", 29),
    ("expenses", "Expense Management", "CORE", "Receipt", "/expenses", 30),
    ("cashregister", "Cash Register & Shift", "CORE", "DollarSign", "/cash-register", 31),
    ("workflow", "Approval & Workflow Engine", "ENGINE", "GitMerge", "/workflow", 32),
    ("notifications", "Notification Engine", "ENGINE", "Bell", "/notifications", 33),
    ("audit", "Audit System", "ENGINE", "Eye", "/audit-security", 34),
    ("reporting", "Reporting / BI / AI", "ENGINE", "BarChart3", "/reports", 35),
    ("sync", "Offline Sync Engine", "ENGINE", "RefreshCw", "/settings", 36),
    ("documents", "Document Management", "CORE", "FolderOpen", "/data", 37),
    ("tasks", "Task Management", "CORE", "CheckSquare", "/tasks", 38),
    ("marketing", "Marketing Automation", "CORE", "Megaphone", "/marketing", 39),
    ("targets", "Sales Target & Budget", "CORE", "Target", "/targets", 40),
    ("appointments", "Appointment / Booking & Queue", "CORE", "Calendar", "/appointments", 41),
    ("baserules", "Business Rule Engine", "ENGINE", "Settings", "/business-rules", 42),
    ("restaurant", "Restaurant", "INDUSTRY", "UtensilsCrossed", "/restaurant", 50),
    ("pharmacy", "Pharmacy", "INDUSTRY", "Package", "/pharmacy", 51),
    ("retail", "Retail", "INDUSTRY", "ShoppingBag", "/retail", 52),
    ("grocery", "Grocery / Supermarket", "INDUSTRY", "Scale", "/grocery", 53),
    ("wholesale", "Wholesale & Distribution", "INDUSTRY", "Truck", "/wholesale", 54),
    ("manufacturing", "Manufacturing / Bakery", "INDUSTRY", "Settings", "/manufacturing", 55),
    ("salon", "Salon & Spa", "INDUSTRY", "Scissors", "/salon", 56),
    ("repair", "Repair & Service Center", "INDUSTRY", "Settings", "/repair", 57),
    ("franchise", "Franchise Management", "INDUSTRY", "Settings", "/franchise", 58),
]

# Landing-page label shown for accordion modules (the accordion header already
# shows the full module name, so the first child uses a short page label).
MODULE_LANDING_LABEL = {
    "customers": "Customers",
    "pos": "POS",
    "sales": "Sales",
    "inventory": "Inventory",
    "purchases": "Purchasing",
    "accounting": "Accounting",
    "expenses": "Expenses",
    "returns": "Returns",
}

# Modules with real sub-pages → (label, route) top-level menu items appended
# after the landing item. Mirrors what the Prompt 42 nav fix verified live.
MODULE_SUB_PAGES = {
    "products": [
        ("Add New Product", "/products/create"),
        ("Product Types", "/product-types"),
        ("Categories & Subcategories", "/categories"),
        ("Brands & Manufacturers", "/brands"),
        ("Units of Measure", "/units"),
    ],
    "customers": [("New Customer", "/customers/create")],
    "pos": [
        ("Held Sales", "/retail-pos/holds"),
        ("Self Checkout", "/retail-pos/self-checkout"),
        ("Price Checker", "/retail-pos/price-checker"),
    ],
    "sales": [("Orders", "/sales/orders"), ("Quotations", "/sales/quotations")],
    "inventory": [
        ("Stock", "/inventory/stock"),
        ("Batches & Expiry", "/inventory/batches"),
        ("Transfers", "/inventory/transfers"),
        ("Counts", "/inventory/counts"),
        ("Serials", "/inventory/serials"),
        ("Movements", "/inventory/movements"),
    ],
    "purchases": [
        ("Purchase Orders", "/purchasing/orders"),
        ("GRNs", "/purchasing/grns"),
        ("Requisitions", "/purchasing/requisitions"),
        ("Purchase Returns", "/purchasing/returns"),
    ],
    "accounting": [
        ("Accounts", "/accounting/accounts"),
        ("Journals", "/accounting/journals"),
        ("Ledger", "/accounting/ledger"),
        ("Trial Balance", "/accounting/trial-balance"),
        ("Profit & Loss", "/accounting/pnl"),
        ("Balance Sheet", "/accounting/balance-sheet"),
    ],
    "expenses": [
        ("Categories", "/expenses/categories"),
        ("Recurring", "/expenses/recurring"),
        ("Petty Cash", "/expenses/petty-cash"),
        ("Report", "/expenses/report"),
    ],
    "returns": [("RMA", "/rma"), ("Warranty", "/warranty")],
    "restaurant": [
        ("Floor & Table Map POS", "/restaurant/pos"),
        ("Kitchen Management", "/restaurant/kitchen"),
        ("Customer Display Screen", "/restaurant/customer-display"),
        ("Slots & Reservation Matrix", "/restaurant/slots-matrix"),
    ],
}


def reseed_pharmacy() -> None:
    """Prompt 42: reset the demo medicines' batches + stock to baseline after
    e2e suites sold/returned real ledger rows. Idempotent, cheap, no-op safe."""
    conn = sync_engine.connect()
    try:
        t = conn.execute(text("SELECT id FROM tenants WHERE slug = :s"), {"s": TENANT_SLUG}).first()
        if not t:
            return
        tenant_id = t[0]
        wh = conn.execute(text(
            "SELECT w.id FROM warehouses w JOIN branches b ON b.id = w.branchId "
            "WHERE b.tenantId = :t LIMIT 1"), {"t": tenant_id}).first()
        if not wh:
            return
        wh_id = wh[0]
        cat = conn.execute(text("SELECT id FROM categories WHERE tenantId = :t LIMIT 1"),
                           {"t": tenant_id}).first()
        brand = conn.execute(text("SELECT id FROM brands WHERE tenantId = :t LIMIT 1"),
                             {"t": tenant_id}).first()
        unit = conn.execute(text("SELECT id FROM units WHERE tenantId = :t OR tenantId IS NULL LIMIT 1"),
                            {"t": tenant_id}).first()
        if not (cat and brand and unit):
            return
        import datetime as _dt
        meds = [
            ("Napa Extra 500mg", "MED-001", 40.0, 70.0, (120, 45, 200)),
            ("Ace Plus Paracetamol", "MED-002", 55.0, 100.0, (90, 25, 150)),
            ("Fexo 120mg Antihistamine", "MED-003", 130.0, 220.0, (300, 60, 180)),
            ("Omidon 10mg", "MED-004", 80.0, 140.0, (200, 15, 160)),
            ("Seclo 20mg", "MED-005", 90.0, 160.0, (75, 35, 140)),
        ]
        for name, sku, cost, price, days_tuple in meds:
            row = conn.execute(text("SELECT id FROM products WHERE tenantId = :t AND sku = :s"),
                               {"t": tenant_id, "s": sku}).first()
            if not row:
                continue
            prod_id = row[0]
            conn.execute(text("DELETE FROM batches WHERE tenantId = :t AND productId = :p"),
                         {"t": tenant_id, "p": prod_id})
            conn.execute(text("DELETE FROM stock_batches WHERE tenantId = :t AND productId = :p"),
                         {"t": tenant_id, "p": prod_id})
            conn.execute(text("DELETE FROM stock WHERE tenantId = :t AND productId = :p"),
                         {"t": tenant_id, "p": prod_id})
            total_qty = 0
            for bi, days in enumerate(days_tuple):
                bqty = float(days)
                total_qty += bqty
                exp = (_dt.date.today() + _dt.timedelta(days=days)).isoformat()
                bno = f"{sku.replace('-', '')}-{chr(65 + bi)}-{_dt.date.today().strftime('%y%m')}"
                for tbl in ("batches", "stock_batches"):
                    conn.execute(text(
                        f"INSERT INTO {tbl} (id, tenantId, productId, warehouseId, batchNo, qty, costPrice, expiryDate, createdAt, updatedAt) "
                        "VALUES (:id, :t, :p, :w, :b, :q, :c, :e, NOW(3), NOW(3))"
                    ), {"id": _uuid(), "t": tenant_id, "p": prod_id, "w": wh_id,
                        "b": bno, "q": bqty, "c": cost, "e": exp})
            conn.execute(text(
                "INSERT INTO stock (id, tenantId, warehouseId, productId, qtyOnHand, qtyReserved, status, createdAt, updatedAt) "
                "VALUES (:id, :t, :w, :p, :q, 0, 'ACTIVE', NOW(3), NOW(3))"
            ), {"id": _uuid(), "t": tenant_id, "w": wh_id, "p": prod_id, "q": total_qty})
        conn.commit()
    finally:
        conn.close()


def main() -> None:
    conn = sync_engine.connect()
    try:
        # ── Tenant ──
        t = conn.execute(text("SELECT id FROM tenants WHERE slug = :s"), {"s": TENANT_SLUG}).first()
        tenant_id = t[0] if t else _uuid()
        if not t:
            conn.execute(text(
                "INSERT INTO tenants (id, name, slug, businessType, status, currency, timezone, createdAt, updatedAt) "
                "VALUES (:id, 'Demo Restaurant', :s, 'RESTAURANT', 'ACTIVE', 'BDT', 'Asia/Dhaka', NOW(3), NOW(3))"
            ), {"id": tenant_id, "s": TENANT_SLUG})

        # ── Permissions ──
        perm_ids: dict[str, str] = {}
        for code in PERMISSION_CODES:
            module, action = code.split(".", 1)
            row = conn.execute(text("SELECT id FROM permissions WHERE code = :c"), {"c": code}).first()
            pid = row[0] if row else _uuid()
            if not row:
                conn.execute(text(
                    "INSERT INTO permissions (id, code, module, action, createdAt) VALUES (:id, :c, :m, :a, NOW(3))"
                ), {"id": pid, "c": code, "m": module, "a": action})
            perm_ids[code] = pid

        # ── Roles ──
        def upsert_role(name: str, system: bool) -> str:
            row = conn.execute(text(
                "SELECT id FROM roles WHERE tenantId = :t AND name = :n"), {"t": tenant_id, "n": name}).first()
            rid = row[0] if row else _uuid()
            if not row:
                conn.execute(text(
                    "INSERT INTO roles (id, tenantId, name, isSystem, status, createdAt, updatedAt) "
                    "VALUES (:id, :t, :n, :sys, 'ACTIVE', NOW(3), NOW(3))"
                ), {"id": rid, "t": tenant_id, "n": name, "sys": 1 if system else 0})
            return rid

        owner_id = upsert_role("Owner", True)
        cashier_id = upsert_role("Cashier", True)

        for code, pid in perm_ids.items():
            row = conn.execute(text(
                "SELECT id FROM role_permissions WHERE roleId = :r AND permissionId = :p"),
                {"r": owner_id, "p": pid}).first()
            if not row:
                conn.execute(text(
                    "INSERT INTO role_permissions (id, roleId, permissionId, createdAt) VALUES (:id, :r, :p, NOW(3))"
                ), {"id": _uuid(), "r": owner_id, "p": pid})
        for code in ("sales.create", "sales.view", "inventory.view", "customers.create"):
            pid = perm_ids.get(code)
            if not pid:
                continue
            row = conn.execute(text(
                "SELECT id FROM role_permissions WHERE roleId = :r AND permissionId = :p"),
                {"r": cashier_id, "p": pid}).first()
            if not row:
                conn.execute(text(
                    "INSERT INTO role_permissions (id, roleId, permissionId, createdAt) VALUES (:id, :r, :p, NOW(3))"
                ), {"id": _uuid(), "r": cashier_id, "p": pid})

        # ── Company / Branch / Warehouse ──
        company = conn.execute(text("SELECT id FROM companies WHERE id = 'seed-company'")).first()
        company_id = company[0] if company else "seed-company"
        if not company:
            conn.execute(text(
                "INSERT INTO companies (id, tenantId, name, legalName, status, createdAt, updatedAt) "
                "VALUES (:id, :t, 'Demo Restaurant Ltd.', 'Demo Restaurant Ltd.', 'ACTIVE', NOW(3), NOW(3))"
            ), {"id": company_id, "t": tenant_id})

        branch = conn.execute(text(
            "SELECT id FROM branches WHERE tenantId = :t AND code = 'DHK-01'"), {"t": tenant_id}).first()
        branch_id = branch[0] if branch else _uuid()
        if not branch:
            conn.execute(text(
                "INSERT INTO branches (id, tenantId, companyId, code, name, status, createdAt, updatedAt) "
                "VALUES (:id, :t, :c, 'DHK-01', 'Dhanmondi Branch', 'ACTIVE', NOW(3), NOW(3))"
            ), {"id": branch_id, "t": tenant_id, "c": company_id})

        warehouse = conn.execute(text(
            "SELECT id FROM warehouses WHERE tenantId = :t AND code = 'WH-DHK-01'"), {"t": tenant_id}).first()
        wh_id = warehouse[0] if warehouse else _uuid()
        if not warehouse:
            conn.execute(text(
                "INSERT INTO warehouses (id, tenantId, branchId, code, name, status, createdAt, updatedAt) "
                "VALUES (:id, :t, :b, 'WH-DHK-01', 'Dhanmondi Warehouse', 'ACTIVE', NOW(3), NOW(3))"
            ), {"id": wh_id, "t": tenant_id, "b": branch_id})

        # ── Admin user ──
        admin = conn.execute(text(
            "SELECT id FROM users WHERE tenantId = :t AND email = 'admin@blueoceanspos.com'"),
            {"t": tenant_id}).first()
        if not admin:
            conn.execute(text(
                "INSERT INTO users (id, tenantId, branchId, name, email, passwordHash, roleId, status, createdAt, updatedAt) "
                "VALUES (:id, :t, :b, 'Tenant Admin', 'admin@blueoceanspos.com', :ph, :r, 'ACTIVE', NOW(3), NOW(3))"
            ), {"id": _uuid(), "t": tenant_id, "b": branch_id, "ph": hash_password("Admin@123"), "r": owner_id})

        # ── Catalog: unit / category / brand (Metadata only — zero dummy products) ──
        unit = conn.execute(text("SELECT id FROM units WHERE tenantId = :t AND code = 'pcs'"), {"t": tenant_id}).first()
        unit_id = unit[0] if unit else _uuid()
        if not unit:
            conn.execute(text(
                "INSERT INTO units (id, tenantId, name, code, status, createdAt, updatedAt) "
                "VALUES (:id, :t, 'Piece', 'pcs', 'ACTIVE', NOW(3), NOW(3))"
            ), {"id": unit_id, "t": tenant_id})

        cat = conn.execute(text(
            "SELECT id FROM categories WHERE tenantId = :t AND parentId IS NULL AND name = 'General'"),
            {"t": tenant_id}).first()
        cat_id = cat[0] if cat else _uuid()
        if not cat:
            conn.execute(text(
                "INSERT INTO categories (id, tenantId, name, status, createdAt, updatedAt) "
                "VALUES (:id, :t, 'General', 'ACTIVE', NOW(3), NOW(3))"
            ), {"id": cat_id, "t": tenant_id})

        brand = conn.execute(text("SELECT id FROM brands WHERE tenantId = :t AND name = 'General'"), {"t": tenant_id}).first()
        brand_id = brand[0] if brand else _uuid()
        if not brand:
            conn.execute(text(
                "INSERT INTO brands (id, tenantId, name, status, createdAt, updatedAt) "
                "VALUES (:id, :t, 'General', 'ACTIVE', NOW(3), NOW(3))"
            ), {"id": brand_id, "t": tenant_id})

        # ── Customers / groups / suppliers ──
        grp = conn.execute(text("SELECT id FROM customer_groups WHERE tenantId = :t AND name = 'General'"),
                           {"t": tenant_id}).first()
        grp_id = grp[0] if grp else _uuid()
        if not grp:
            conn.execute(text(
                "INSERT INTO customer_groups (id, tenantId, name, discountPercent, status, createdAt, updatedAt) "
                "VALUES (:id, :t, 'General', 0, 'ACTIVE', NOW(3), NOW(3))"
            ), {"id": grp_id, "t": tenant_id})

        for name, phone in (("Core Walk-in", "01900000000"), ("Rahim Uddin", "01811111111"),
                            ("Karim Mia", "01822222222")):
            row = conn.execute(text("SELECT id FROM customers WHERE tenantId = :t AND phone = :p"),
                               {"t": tenant_id, "p": phone}).first()
            if not row:
                conn.execute(text(
                    "INSERT INTO customers (id, tenantId, branchId, groupId, name, phone, status, createdAt, updatedAt) "
                    "VALUES (:id, :t, :b, :g, :n, :p, 'ACTIVE', NOW(3), NOW(3))"
                ), {"id": _uuid(), "t": tenant_id, "b": branch_id, "g": grp_id, "n": name, "p": phone})

        supp = conn.execute(text("SELECT id FROM suppliers WHERE tenantId = :t AND name = 'Default Supplier'"),
                            {"t": tenant_id}).first()
        if not supp:
            conn.execute(text(
                "INSERT INTO suppliers (id, tenantId, name, company, phone, status, createdAt, updatedAt) "
                "VALUES (:id, :t, 'Default Supplier', 'Default Supplier', '01800000000', 'ACTIVE', NOW(3), NOW(3))"
            ), {"id": _uuid(), "t": tenant_id})

        # ── Restaurant Staff / HRM Employees Seeder ──
        dept_row = conn.execute(text("SELECT id FROM hrm_departments WHERE tenantId = :t AND name = 'Service & Dining'"), {"t": tenant_id}).first()
        dept_id = dept_row[0] if dept_row else _uuid()
        if not dept_row:
            conn.execute(text("INSERT INTO hrm_departments (id, tenantId, name, status, createdAt, updatedAt) VALUES (:id, :t, 'Service & Dining', 'ACTIVE', NOW(3), NOW(3))"), {"id": dept_id, "t": tenant_id})

        staff_roles = [
            ("Captain / Lead Waiter", "Kabir", "Hossain", "01711122201", "EMP-W01"),
            ("Table Server / Waiter", "Sumon", "Mia", "01711122202", "EMP-W02"),
            ("Head Waiter", "Anisur", "Rahman", "01711122203", "EMP-W03"),
            ("Server / Runner", "Tanvir", "Ahmed", "01711122204", "EMP-W04"),
            ("Cashier / Front Desk", "Farhana", "Akter", "01711122205", "EMP-W05"),
            ("Beverage Barista", "Shafiqul", "Islam", "01711122206", "EMP-W07"),
            ("Floor Manager", "Mahmud", "Hasan", "01711122207", "EMP-W08"),
        ]

        for desig_name, first, last, phone, emp_code in staff_roles:
            desig_row = conn.execute(text("SELECT id FROM hrm_designations WHERE tenantId = :t AND name = :name"), {"t": tenant_id, "name": desig_name}).first()
            desig_id = desig_row[0] if desig_row else _uuid()
            if not desig_row:
                conn.execute(text("INSERT INTO hrm_designations (id, tenantId, name, departmentId, status, createdAt, updatedAt) VALUES (:id, :t, :name, :dept, 'ACTIVE', NOW(3), NOW(3))"), {"id": desig_id, "t": tenant_id, "name": desig_name, "dept": dept_id})

            emp_row = conn.execute(text("SELECT id FROM hrm_employees WHERE tenantId = :t AND (phone = :phone OR employeeNo = :code)"), {"t": tenant_id, "phone": phone, "code": emp_code}).first()
            if not emp_row:
                conn.execute(text(
                    "INSERT INTO hrm_employees (id, tenantId, employeeNo, firstName, lastName, phone, departmentId, designationId, status, createdAt, updatedAt) "
                    "VALUES (:id, :t, :code, :first, :last, :phone, :dept, :desig, 'ACTIVE', NOW(3), NOW(3))"
                ), {"id": _uuid(), "t": tenant_id, "code": emp_code, "first": first, "last": last, "phone": phone, "dept": dept_id, "desig": desig_id})


        # ── Modules + menu items + tenant_modules ──
        # Prompt 42: the seed is the single source of truth for the sidebar nav.
        # Each module carries a real route (its landing page); modules with real
        # sub-pages expose them as top-level menu items so the sidebar renders
        # one clean accordion level (see dynamic-nav.ts singleDirect flattening).
        for code, name, cat_, icon, route, sort in MODULES:
            m = conn.execute(text("SELECT id FROM modules WHERE code = :c"), {"c": code}).first()
            mid = m[0] if m else _uuid()
            if not m:
                conn.execute(text(
                    "INSERT INTO modules (id, code, name, description, category, icon, route, sortOrder, isActive, isCore, createdAt, updatedAt) "
                    "VALUES (:id, :c, :n, :n, :cat, :ic, :r, :so, 1, 1, NOW(3), NOW(3))"
                ), {"id": mid, "c": code, "n": name, "cat": cat_, "ic": icon, "r": route, "so": sort})
            else:
                # keep module route/name in lock-step with the seed (Prompt 42 nav fix)
                conn.execute(text(
                    "UPDATE modules SET route = :r, name = :n WHERE id = :mid AND (route IS NULL OR route = '/' OR route <> :r)"),
                    {"r": route, "n": name, "mid": mid})
            # top-level menu items: [landing page] + any real sub-pages
            landing_label = MODULE_LANDING_LABEL.get(code, name)
            pages = [(landing_label, route)] + MODULE_SUB_PAGES.get(code, [])
            for idx, (label, page_route) in enumerate(pages, start=1):
                mi = conn.execute(text(
                    "SELECT id, route FROM menu_items WHERE moduleId = :m AND parentId IS NULL AND route = :r"),
                    {"m": mid, "r": page_route}).first()
                if not mi:
                    conn.execute(text(
                        "INSERT INTO menu_items (id, moduleId, label, route, sortOrder, isVisible, createdAt, updatedAt) "
                        "VALUES (:id, :m, :l, :r, :so, 1, NOW(3), NOW(3))"
                    ), {"id": _uuid(), "m": mid, "l": label, "r": page_route, "so": idx})
                else:
                    # align label/sort; never clobber a real route a tenant customized
                    if mi[1] in ("/", "") or mi[1] is None:
                        conn.execute(text(
                            "UPDATE menu_items SET route = :r, label = :l, sortOrder = :so "
                            "WHERE id = :mid AND (route IN ('/', '') OR route IS NULL)"),
                            {"r": page_route, "l": label, "so": idx, "mid": mi[0]})
            # enable for demo tenant
            tm = conn.execute(text(
                "SELECT id FROM tenant_modules WHERE tenantId = :t AND moduleId = :m"),
                {"t": tenant_id, "m": mid}).first()
            if not tm:
                conn.execute(text(
                    "INSERT INTO tenant_modules (id, tenantId, moduleId, isEnabled, createdAt, updatedAt) "
                    "VALUES (:id, :t, :m, 1, NOW(3), NOW(3))"
                ), {"id": _uuid(), "t": tenant_id, "m": mid})

        conn.commit()
        print(f"Seed OK — tenant '{TENANT_SLUG}' ready.")
        print("Login: admin@blueoceanspos.com / Admin@123")
    finally:
        conn.close()

    try:
        from seed_grocery import seed_grocery
        seed_grocery()
    except Exception as e:
        print(f"Grocery seeding notice: {e}")

    seed_product_images()
    seed_retail_products()


def seed_retail_products() -> int:
    """Ensure 20 additional authentic Retail products (RET-021..RET-040) exist with images and stock."""
    retail_items = [
        ("RET-021", "Wireless Noise-Cancelling Earbuds", "Electronics", 2200, 1450, "https://images.unsplash.com/photo-1590658268037-6bf12165a8df?w=600&h=400&fit=crop&auto=format&q=80"),
        ("RET-022", "USB-C Multiport 7-in-1 Hub", "Accessories", 1350, 850, "https://images.unsplash.com/photo-1597872200969-2b65d56bd16b?w=600&h=400&fit=crop&auto=format&q=80"),
        ("RET-023", "Smart LED Desk Lamp", "Home & Living", 1150, 700, "https://images.unsplash.com/photo-1507473885765-e6ed057f782c?w=600&h=400&fit=crop&auto=format&q=80"),
        ("RET-024", "27-Inch Full HD IPS Monitor", "Electronics", 18500, 14200, "https://images.unsplash.com/photo-1527443224154-c4a3942d3acf?w=600&h=400&fit=crop&auto=format&q=80"),
        ("RET-025", "Ergonomic Laptop Stand (Aluminum)", "Accessories", 1250, 750, "https://images.unsplash.com/photo-1597872200969-2b65d56bd16b?w=600&h=400&fit=crop&auto=format&q=80"),
        ("RET-026", "Men's Oxford Button-Down Shirt", "Fashion", 1190, 680, "https://images.unsplash.com/photo-1596755094514-f87e34085b2c?w=600&h=400&fit=crop&auto=format&q=80"),
        ("RET-027", "Canvas Everyday Tote Bag", "Fashion", 650, 360, "https://images.unsplash.com/photo-1544816155-12df9643f363?w=600&h=400&fit=crop&auto=format&q=80"),
        ("RET-028", "Insulated Sports Water Bottle 750ml", "Home & Living", 550, 300, "https://images.unsplash.com/photo-1602143407151-7111542de6e8?w=600&h=400&fit=crop&auto=format&q=80"),
        ("RET-029", "65W GaN Fast Wall Charger", "Electronics", 1490, 920, "https://images.unsplash.com/photo-1609091839311-d5365f9ff1c5?w=600&h=400&fit=crop&auto=format&q=80"),
        ("RET-030", "Wireless Charging Pad 15W", "Accessories", 980, 580, "https://images.unsplash.com/photo-1609091839311-d5365f9ff1c5?w=600&h=400&fit=crop&auto=format&q=80"),
        ("RET-031", "Polo Classic Pique Shirt", "Fashion", 890, 490, "https://images.unsplash.com/photo-1596755094514-f87e34085b2c?w=600&h=400&fit=crop&auto=format&q=80"),
        ("RET-032", "Travel Hard-Shell Carry-On 20\"", "Fashion", 4500, 2900, "https://images.unsplash.com/photo-1565026057447-bc90a3dceb87?w=600&h=400&fit=crop&auto=format&q=80"),
        ("RET-033", "Bluetooth Selfie Stick Tripod", "Accessories", 690, 380, "https://images.unsplash.com/photo-1526170375885-4d8ecf77b99f?w=600&h=400&fit=crop&auto=format&q=80"),
        ("RET-034", "Digital Kitchen & Parcel Scale", "Home & Living", 790, 440, "https://images.unsplash.com/photo-1507473885765-e6ed057f782c?w=600&h=400&fit=crop&auto=format&q=80"),
        ("RET-035", "Anti-Theft Slim Passport Sleeve", "Accessories", 480, 240, "https://images.unsplash.com/photo-1627123424574-724758594e93?w=600&h=400&fit=crop&auto=format&q=80"),
        ("RET-036", "4K Action Camera Waterproof", "Electronics", 5400, 3600, "https://images.unsplash.com/photo-1526170375885-4d8ecf77b99f?w=600&h=400&fit=crop&auto=format&q=80"),
        ("RET-037", "Cotton Crew Socks (3-Pack)", "Fashion", 390, 190, "https://images.unsplash.com/photo-1521572163474-6864f9cf17ab?w=600&h=400&fit=crop&auto=format&q=80"),
        ("RET-038", "Aroma Essential Oil Diffuser", "Home & Living", 1450, 880, "https://images.unsplash.com/photo-1507473885765-e6ed057f782c?w=600&h=400&fit=crop&auto=format&q=80"),
        ("RET-039", "Gaming Mousepad XL Extended", "Accessories", 590, 310, "https://images.unsplash.com/photo-1527864550417-7fd91fc51a46?w=600&h=400&fit=crop&auto=format&q=80"),
        ("RET-040", "Portable Mini Thermal Label Maker", "Electronics", 2850, 1850, "https://images.unsplash.com/photo-1597872200969-2b65d56bd16b?w=600&h=400&fit=crop&auto=format&q=80"),
    ]
    created = 0
    with sync_engine.connect() as conn:
        tenant_row = conn.execute(text("SELECT id FROM tenants ORDER BY createdAt ASC LIMIT 1")).first()
        if not tenant_row:
            return 0
        tid = tenant_row[0]
        wh_row = conn.execute(text("SELECT id FROM warehouses WHERE tenantId=:t LIMIT 1"), {"t": tid}).first()
        wh_id = wh_row[0] if wh_row else None

        for idx, (sku, name, cat_name, sell_price, cost_price, img) in enumerate(retail_items):
            exists = conn.execute(text("SELECT id FROM products WHERE tenantId=:t AND sku=:s"), {"t": tid, "s": sku}).first()
            if exists:
                continue
            cat = conn.execute(text("SELECT id FROM categories WHERE tenantId=:t AND name=:n LIMIT 1"), {"t": tid, "n": cat_name}).first()
            if cat:
                cat_id = cat[0]
            else:
                cat_id = _uuid()
                conn.execute(
                    text("INSERT INTO categories (id, tenantId, name, createdAt, updatedAt) VALUES (:id, :t, :n, NOW(3), NOW(3))"),
                    {"id": cat_id, "t": tid, "n": cat_name},
                )
            pid = _uuid()
            conn.execute(
                text("""INSERT INTO products (id, tenantId, categoryId, name, sku, productType, costPrice, sellingPrice, imageUrl, status, createdAt, updatedAt)
                        VALUES (:id, :t, :cid, :nm, :sku, 'STANDARD', :cp, :sp, :img, 'ACTIVE', NOW(3), NOW(3))"""),
                {"id": pid, "t": tid, "cid": cat_id, "nm": name, "sku": sku, "cp": cost_price, "sp": sell_price, "img": img},
            )
            if wh_id:
                conn.execute(
                    text("""INSERT INTO stock (id, tenantId, warehouseId, productId, qtyOnHand, createdAt, updatedAt)
                            VALUES (:id, :t, :wh, :p, :q, NOW(3), NOW(3))"""),
                    {"id": _uuid(), "t": tid, "wh": wh_id, "p": pid, "q": 25 + (idx * 3) % 45},
                )
            created += 1
        conn.commit()
    print(f"Seeded {created} new retail products.")
    return created


def seed_product_images() -> int:
    """Populate verified Unsplash 3rd-party images for Retail items and local /pos-items/*.png for other verticals."""
    from pathlib import Path

    pub_dir = Path(__file__).resolve().parent.parent / "frontend" / "public"
    retail_unsplash = [
        (("mouse", "mousepad"), "https://images.unsplash.com/photo-1527864550417-7fd91fc51a46?w=600&h=400&fit=crop&auto=format&q=80"),
        (("keyboard",), "https://images.unsplash.com/photo-1587829741301-dc798b83add3?w=600&h=400&fit=crop&auto=format&q=80"),
        (("usb", "hub", "stand", "label maker"), "https://images.unsplash.com/photo-1597872200969-2b65d56bd16b?w=600&h=400&fit=crop&auto=format&q=80"),
        (("speaker",), "https://images.unsplash.com/photo-1608043152269-423dbba4e7e1?w=600&h=400&fit=crop&auto=format&q=80"),
        (("power bank", "charger", "charging"), "https://images.unsplash.com/photo-1609091839311-d5365f9ff1c5?w=600&h=400&fit=crop&auto=format&q=80"),
        (("headphone",), "https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=600&h=400&fit=crop&auto=format&q=80"),
        (("earbud",), "https://images.unsplash.com/photo-1590658268037-6bf12165a8df?w=600&h=400&fit=crop&auto=format&q=80"),
        (("smartwatch", "watch"), "https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=600&h=400&fit=crop&auto=format&q=80"),
        (("cable",), "https://images.unsplash.com/photo-1583863788434-e58a36330cf0?w=600&h=400&fit=crop&auto=format&q=80"),
        (("t-shirt", "shirt", "socks"), "https://images.unsplash.com/photo-1521572163474-6864f9cf17ab?w=600&h=400&fit=crop&auto=format&q=80"),
        (("jeans",), "https://images.unsplash.com/photo-1542272604-787c3835535d?w=600&h=400&fit=crop&auto=format&q=80"),
        (("sneaker", "shoe"), "https://images.unsplash.com/photo-1542291026-7eec264c27ff?w=600&h=400&fit=crop&auto=format&q=80"),
        (("wallet", "passport"), "https://images.unsplash.com/photo-1627123424574-724758594e93?w=600&h=400&fit=crop&auto=format&q=80"),
        (("sunglass",), "https://images.unsplash.com/photo-1572635196237-14b3f281503f?w=600&h=400&fit=crop&auto=format&q=80"),
        (("backpack", "tote", "carry-on"), "https://images.unsplash.com/photo-1553062407-98eeb64c6a62?w=600&h=400&fit=crop&auto=format&q=80"),
        (("bottle", "flask", "mug", "water"), "https://images.unsplash.com/photo-1602143407151-7111542de6e8?w=600&h=400&fit=crop&auto=format&q=80"),
        (("monitor", "macbook"), "https://images.unsplash.com/photo-1527443224154-c4a3942d3acf?w=600&h=400&fit=crop&auto=format&q=80"),
        (("lamp", "diffuser", "scale"), "https://images.unsplash.com/photo-1507473885765-e6ed057f782c?w=600&h=400&fit=crop&auto=format&q=80"),
        (("camera", "tripod"), "https://images.unsplash.com/photo-1526170375885-4d8ecf77b99f?w=600&h=400&fit=crop&auto=format&q=80"),
    ]
    prefix_map = [
        (("bakery", "cake", "bread", "croissant", "biscuit", "bun", "butter", "yeast"), "bakery"),
        (("pharma", "syrup", "tablet", "capsule", "medicine", "dettol", "paracetamol"), "pharma"),
        (("salon", "spa", "facial", "parfum", "hair", "bridal", "massage", "makeup"), "salon"),
        (("burger", "coffee", "espresso", "pizza", "biryani", "pasta", "patty", "noodles", "rest"), "rest"),
        (("wholesale", "bulk", "sack", "carton", "case of"), "wholesale"),
        (("franchise", "fryer", "cups"), "fran"),
        (("pallet", "sugar", "oil", "raw", "mfg"), "mfg"),
        (("repair", "screen", "battery", "lab-"), "repair"),
    ]

    updated = 0
    with sync_engine.connect() as conn:
        rows = conn.execute(text("SELECT id, name, sku, imageUrl FROM products")).fetchall()
        for idx, (pid, name, sku, url) in enumerate(rows):
            sku_str = str(sku or "").upper()
            nm_str = str(name or "").lower()
            if sku_str.startswith("RET-") or sku_str in ("JEANS", "HNS", "LAY", "COKE", "WTR", "MILK", "FRT"):
                img = "https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=600&h=400&fit=crop&auto=format&q=80"
                for kws, u in retail_unsplash:
                    if any(k in nm_str for k in kws):
                        img = u
                        break
                if url != img:
                    conn.execute(text("UPDATE products SET imageUrl = :img WHERE id = :id"), {"img": img, "id": pid})
                    updated += 1
                continue

            needs_fix = not url or (
                str(url).startswith("/pos-items/") and not (pub_dir / str(url).lstrip("/")).exists()
            )
            if not needs_fix:
                continue

            haystack = f"{nm_str} {sku_str.lower()} {str(url or '').lower()}"
            group = "retail"
            for keywords, grp in prefix_map:
                if any(kw in haystack for kw in keywords):
                    group = grp
                    break

            slot = (idx % 6) + 1
            candidate = f"/pos-items/{group}-{slot}.png"
            if not (pub_dir / candidate.lstrip("/")).exists():
                candidate = f"/pos-items/retail-{(idx % 6) + 1}.png"

            conn.execute(
                text("UPDATE products SET imageUrl = :img WHERE id = :id"),
                {"img": candidate, "id": pid},
            )
            updated += 1
        conn.commit()
    print(f"Seeded/updated product images for {updated} products.")
    return updated


if __name__ == "__main__":
    main()