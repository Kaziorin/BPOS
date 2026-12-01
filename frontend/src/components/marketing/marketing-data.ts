import {
  Activity,
  BarChart3,
  Barcode,
  Bluetooth,
  Building2,
  Calculator,
  ChefHat,
  Clock,
  CreditCard,
  Croissant,
  Factory,
  FileCheck2,
  HelpCircle,
  Layers,
  LogIn,
  Monitor,
  Package,
  Pill,
  Printer,
  QrCode,
  Receipt,
  Scissors,
  ShieldCheck,
  ShoppingBag,
  ShoppingCart,
  Smartphone,
  Sparkles,
  Truck,
  UserPlus,
  Users,
  UtensilsCrossed,
  Warehouse,
  WifiOff,
  Wrench,
  type LucideIcon,
} from "lucide-react";

/**
 * Single switch to show/hide all VAT & Mushak sections and nav links on public pages.
 * Set to `true` whenever ready to make VAT & Mushak visible again.
 */
export const SHOW_VAT_MUSHAK_PUBLIC = false;

export interface NavDropdownItem {
  label: string;
  desc?: string;
  href: string;
  icon: LucideIcon;
}

export interface MegaMenuSection {
  heading: string;
  cols?: 1 | 2;
  items: NavDropdownItem[];
}

export interface HeaderMenuGroup {
  id: string;
  label: string;
  href: string;
  cols?: 1 | 2;
  items: NavDropdownItem[];
  sections: MegaMenuSection[];
  promo: {
    badge: string;
    title: string;
    description: string;
    ctaLabel: string;
    footnote: string;
  };
}

export interface IndustrySpec {
  slug: string;
  businessType: string;
  name: string;
  shortName: string;
  headline: string;
  description: string;
  webImage: string;
  mobileImage?: string;
  icon: LucideIcon;
  accentHex: string;
  highlights: string[];
  workflows: { title: string; detail: string }[];
}

export interface ErpModuleCategory {
  id: string;
  label: string;
  shortDesc: string;
  icon: LucideIcon;
  highlights: { title: string; detail: string; badge?: string }[];
}

export const INDUSTRY_SPECS: IndustrySpec[] = [
  {
    slug: "restaurant",
    businessType: "RESTAURANT",
    name: "Restaurant & Cafe POS",
    shortName: "Restaurant",
    headline: "Table maps, portion modifiers & synchronized Kitchen KOT",
    description:
      "Streamline Dine-In, Takeaway, and Delivery service with live station routing to Kitchen, Grill, Bar, and Dessert KOT boards plus customer-facing order pickup TVs.",
    webImage: "/pos-screens/web/restaurant.png",
    mobileImage: "/pos-screens/mobile/restaurant.jpg",
    icon: UtensilsCrossed,
    accentHex: "#ea580c",
    highlights: [
      "Dine-In tables, guest count, course modifiers & waiter assignment",
      "Automated Kitchen Order Ticket (KOT) status board & table transfers",
      "Split bill by guest, service charge toggles, tips & hold/recall",
      "Waiter & tableside ordering via Flutter Restaurant Mobile POS",
    ],
    workflows: [
      { title: "Instant KOT Routing", detail: "Send order lines straight to kitchen prep screens and track Queued, Preparing, Ready stages." },
      { title: "Table Merge & Split", detail: "Move active guest checks across tables or split invoices cleanly at settle time." },
      { title: "Modifiers & Combos", detail: "Customize spice levels, toppings, extra portions, and special chef notes per line." },
    ],
  },
  {
    slug: "retail",
    businessType: "RETAIL",
    name: "Retail & Apparel POS",
    shortName: "Retail",
    headline: "Fast barcode billing, apparel variants & customer displays",
    description:
      "Built for fashion stores, electronics counters, lifestyle boutiques, and multi-branch retail chains needing rapid scanning, hold carts, split payments, and real-time margin tracking.",
    webImage: "/pos-screens/web/retail.png",
    mobileImage: "/pos-screens/mobile/retail.jpg",
    icon: ShoppingBag,
    accentHex: "#0284c7",
    highlights: [
      "1D/2D barcode scanning, keyboard hotkeys & voice product search",
      "Hold orders, recalls, split tender (Cash, Card, MFS, Gift Card, Credit)",
      "Multi-branch stock alerts, self-checkout kiosk & live customer display",
      "Companion Flutter Retail Mobile POS app for floor billing",
    ],
    workflows: [
      { title: "Variant & Price Lookup", detail: "Search by SKU, barcode, size/color tier or open the dedicated price checker." },
      { title: "Customer Loyalty & Credit", detail: "Attach loyalty points, customer dues ledger, and instant coupon discounts." },
      { title: "End-of-Day Shift Closing", detail: "Reconcile opening float, cash drops, and split payment breakdowns per cashier." },
    ],
  },
  {
    slug: "pharmacy",
    businessType: "PHARMACY",
    name: "Pharmacy & Rx POS",
    shortName: "Pharmacy",
    headline: "FEFO batch expiry control, generic equivalents & Rx safety",
    description:
      "Protect patient safety and prevent expired-stock losses with automated First-Expired-First-Out (FEFO) batch selection, generic lookup, prescription attachment, and clinical safety alerts.",
    webImage: "/pos-screens/web/pharmacy.png",
    mobileImage: "/pos-screens/mobile/pharmacy.jpg",
    icon: Pill,
    accentHex: "#0891b2",
    highlights: [
      "FEFO automatic batch & expiry tracking with expiring-soon filters",
      "Generic molecule search with one-click alternative suggestions",
      "Doctor lookup, Rx prescription mode & interaction safety panel",
      "Dedicated Pharmacy Patient Display & Flutter Pharmacy Mobile app",
    ],
    workflows: [
      { title: "Batch & Strip Sales", detail: "Sell full boxes or partial strips with accurate unit-price and expiry visibility." },
      { title: "Generic Substitution", detail: "View verified bio-equivalent generics inline without leaving the billing screen." },
      { title: "Quick Refill & Returns", detail: "Pull recent patient invoices by phone for rapid repeat dispensing or audited returns." },
    ],
  },
  {
    slug: "grocery",
    businessType: "GROCERY",
    name: "Grocery & Supermarket POS",
    shortName: "Grocery",
    headline: "High-speed lane checkout, weight scale barcodes & dual-language mobile",
    description:
      "Handle high-volume supermarket lanes with embedded numeric touch keypads, weighing scale EAN barcodes, loose weight adjustments, and real-time stock quantity locks.",
    webImage: "/pos-screens/web/grocery.png",
    mobileImage: "/pos-screens/mobile/grocery.jpg",
    icon: ShoppingCart,
    accentHex: "#059669",
    highlights: [
      "Weighing scale barcode parsing & variable unit quantity entry",
      "Strict stock validation preventing negative/out-of-stock counter mistakes",
      "Keyboard-first shortcuts (F2–F12) & on-screen tender pad",
      "Bilingual EN / বাংলা Flutter Grocery Mobile POS terminal",
    ],
    workflows: [
      { title: "Multi-Unit Selling", detail: "Sell kg, litre, pack, jar, or piece seamlessly with real-time stock deduction." },
      { title: "High-Throughput Hold/Recall", detail: "Park a shopper's basket in one tap if they step back for another aisle item." },
      { title: "Promo & Loyalty", detail: "Apply category coupons and customer tier perks cleanly during fast tender." },
    ],
  },
  {
    slug: "wholesale",
    businessType: "WHOLESALE",
    name: "Wholesale & B2B POS",
    shortName: "Wholesale",
    headline: "Carton tiers, B2B dealer credit limits & warehouse dispatch",
    description:
      "Process bulk B2B orders with live customer credit limit monitoring, available balance checks, warehouse filtering, custom dealer pricing, and both Light & Dark counter modes.",
    webImage: "/pos-screens/web/wholesale.png",
    mobileImage: "/pos-screens/mobile/wholesaler.jpg",
    icon: Truck,
    accentHex: "#2563eb",
    highlights: [
      "Live header display for Credit Limit, Available Credit & Outstanding Balance",
      "Sales order conversion, stock transfers, dealer commissions & quotations",
      "Carton/case quantity workflows with warehouse-scoped stock visibility",
      "Paired Flutter Wholesaler Mobile POS for field sales reps",
    ],
    workflows: [
      { title: "Credit Limit Enforcement", detail: "See dealer balances before billing and enforce credit holds automatically." },
      { title: "B2B Delivery & Terms", detail: "Attach scheduled delivery dates, payment terms, and assign sales reps per order." },
      { title: "Night-Shift Dark Mode", detail: "Switch effortlessly between Ice Blue daylight and high-contrast dark mode counters." },
    ],
  },
  {
    slug: "bakery",
    businessType: "MANUFACTURING",
    name: "Bakery & Confectionery POS",
    shortName: "Bakery",
    headline: "Fresh batch menus, custom pastry orders & quick counter tenders",
    description:
      "Designed for artisan bakeries, cake shops, and confectioneries combining fresh daily shelf counts, BOM recipe linkage, held orders, and 80mm box/receipt printing.",
    webImage: "/pos-screens/web/bakery.png",
    icon: Croissant,
    accentHex: "#d97706",
    highlights: [
      "Fresh oven batch inventory bars & dynamic category overflow navigation",
      "Integrated Hold Bills, Quotations, Credit Sales & Warehouse shortcuts",
      "Persistent cart recovery across counter navigation & refresh",
      "Instant 80mm thermal invoice & box label print workflow",
    ],
    workflows: [
      { title: "Production-Linked Stock", detail: "Automatically replenish counter counts when kitchen production batches complete." },
      { title: "Pre-Orders & Deposits", detail: "Hold custom cake bookings with partial payment and pickup recall." },
      { title: "Zero Lost Baskets", detail: "Cart items persist locally so switching modules never clears an ongoing order." },
    ],
  },
  {
    slug: "manufacturing",
    businessType: "MANUFACTURING",
    name: "Manufacturing & Batch POS",
    shortName: "Manufacturing",
    headline: "Factory dispatch counter linked directly to BOM & raw materials",
    description:
      "Bridge factory floor production runs with wholesale/direct dispatch counters—complete with bill-of-materials recipe costing, lot tracking, and bulk warehouse billing.",
    webImage: "/pos-screens/web/manufacturing.png",
    icon: Factory,
    accentHex: "#c2410c",
    highlights: [
      "Direct sync with Recipe & Production BOM Hub (/manufacturing)",
      "Raw material consumption tracking & finished goods costing",
      "Dynamic Sort (Popular, Price, Stock) and responsive auto-grid catalog",
      "Multi-payment dispatch (Cash, Card, MFS, Credit, Partial Due)",
    ],
    workflows: [
      { title: "BOM Recipe Costing", detail: "Track exact raw material input quantities and unit cost for finished product lots." },
      { title: "Batch Issue & Sell", detail: "Sell manufactured lots directly from factory counters with instant stock deduction." },
      { title: "B2B Ledger Sync", detail: "Issue credit dispatches directly to distributor ledgers and quotations." },
    ],
  },
  {
    slug: "salon",
    businessType: "SALON",
    name: "Salon & Spa POS",
    shortName: "Salon & Spa",
    headline: "Service & retail dual catalog, stylist assignment & commission split",
    description:
      "Elevate front-desk hospitality with service duration badges, per-line stylist attribution, add-on treatments, client profile search, tips, and automatic commission accounting.",
    webImage: "/pos-screens/web/salon.png",
    icon: Scissors,
    accentHex: "#e11d48",
    highlights: [
      "Separate Services Catalog & Retail Boutique tabs in one unified checkout",
      "Inline client search, quick client creation & stylist attribution per service line",
      "Appointment scheduling integration, add-ons, tips & loyalty redemption",
      "Automated staff commission tracking & live receipt printing",
    ],
    workflows: [
      { title: "Per-Service Stylist Split", detail: "Assign different specialists to hair, facial, and nail lines inside the same basket." },
      { title: "Inline Basket Client Picker", detail: "Attach existing VIP members or register walk-in profiles straight from Basket header." },
      { title: "Retail Cross-Selling", detail: "Bundle serums and care products right beside chair treatments on one bill." },
    ],
  },
  {
    slug: "repair",
    businessType: "REPAIR",
    name: "Repair & Service Center POS",
    shortName: "Repair",
    headline: "Diagnostic job cards, serial/IMEI warranties & spare parts stock",
    description:
      "Manage repair workshops for phones, laptops, and appliances with Walk-in or registered customer tickets, IMEI capture, labor presets, parts stock enforcement, and warranty duration toggles.",
    webImage: "/pos-screens/web/repair.png",
    icon: Wrench,
    accentHex: "#7c3aed",
    highlights: [
      "Combined Spare Parts Catalog & Quick 1-Click Labor Presets",
      "IMEI / Serial No., problem diagnosis, technician & priority tagging",
      "Click-to-cycle warranty durations (0m–12m) & out-of-stock guards",
      "Walk-in default workflow or instant customer lookup & printed Job Card",
    ],
    workflows: [
      { title: "Parts + Labor Ticket", detail: "Mix stocked spare parts (with stock limit enforcement) and technician labor fees." },
      { title: "Serial & Warranty Claim Link", detail: "Verify existing store warranties on serial numbers and log claim history cleanly." },
      { title: "One-Click Job Completion", detail: "Advance ticket lifecycle to delivered, deduct spare inventory, and post sale." },
    ],
  },
  {
    slug: "franchise",
    businessType: "FRANCHISE",
    name: "Franchise & Multi-Outlet POS",
    shortName: "Franchise",
    headline: "Central HQ provisioning, franchise supply rates & royalty splitting",
    description:
      "Operate franchise networks smoothly with outlet switching, HQ supply rate visibility alongside retail MRP, automated royalty & marketing fee calculation, and requisition cart persistence.",
    webImage: "/pos-screens/web/franchise.png",
    icon: Building2,
    accentHex: "#475569",
    highlights: [
      "Outlet switcher tracking owner name, code & outstanding balance",
      "HQ Supply Rate vs Retail MRP margin calculation in real time",
      "Automatic HQ Royalty Split (%) and Marketing Fund Levy calculation",
      "Hold/Recall requisitions & invoice ledger sync across branches",
    ],
    workflows: [
      { title: "HQ Requisition Billing", detail: "Franchisees order standardized raw packs, uniforms, and supplies at contracted rates." },
      { title: "Margin & Royalty Preview", detail: "Verify expected retailer gross margin and HQ fee splits before completing invoices." },
      { title: "Multi-Outlet Oversight", detail: "Audit outstanding outlet balances and central supply invoices from one hub." },
    ],
  },
];

export const HEADER_MENUS: HeaderMenuGroup[] = [
  {
    id: "vat",
    label: "VAT & Mushak",
    href: "/vat-compliance",
    items: [
      { label: "VAT & Mushak 6.3 Invoices", desc: "Automated tax invoices & receipts", href: "/vat-compliance", icon: Receipt },
      { label: "BIN / TIN & QR Verification", desc: "Merchant BIN & scannable QR codes", href: "/vat-compliance#qr-invoices", icon: QrCode },
      { label: "Mushak 6.1 & 6.2 Registers", desc: "Input purchase VAT & output sales books", href: "/vat-compliance#ledger-sync", icon: FileCheck2 },
      { label: "Double-Entry Tax Ledger", desc: "Real-time payable tax postings", href: "/features#accounting", icon: Calculator },
    ],
    sections: [
      {
        heading: "VAT & MUSHAK ENGINE",
        cols: 1,
        items: [
          { label: "Mushak 6.3 Tax Invoices", desc: "Compliant POS & thermal VAT slips", href: "/vat-compliance", icon: Receipt },
          { label: "BIN / TIN & QR Verification", desc: "Scannable verification on every print", href: "/vat-compliance#qr-invoices", icon: QrCode },
          { label: "Mushak 6.1 & 6.2 Sync", desc: "Input VAT GRNs & output registers", href: "/vat-compliance#ledger-sync", icon: FileCheck2 },
        ],
      },
      {
        heading: "ACCOUNTING AUTOMATION",
        cols: 1,
        items: [
          { label: "Automated Tax Journals", desc: "Every sale posts balanced entries", href: "/features#accounting", icon: Calculator },
          { label: "Offline Queue Compliance", desc: "Zero-gap sequence during outages", href: "/vat-compliance#audit-trail", icon: WifiOff },
          { label: "VAT & Tax FAQ", desc: "How branches stay audit-ready", href: "/resources#faq", icon: HelpCircle },
        ],
      },
    ],
    promo: {
      badge: "MUSHAK 6.3 READY",
      title: "Automatic Mushak 6.3 VAT on every checkout",
      description: "Configure store BIN once and print verified thermal VAT receipts without manual spreadsheets.",
      ctaLabel: "Book a Free Demo",
      footnote: "10 POS Counters • Double-Entry Ledger",
    },
  },
  {
    id: "industries",
    label: "Industries",
    href: "/industries",
    cols: 2,
    items: INDUSTRY_SPECS.map((ind) => ({
      label: ind.name,
      desc: ind.headline.split(",")[0],
      href: `/industries/${ind.slug}`,
      icon: ind.icon,
    })),
    sections: [
      {
        heading: "RETAIL, FOOD & HEALTHCARE POS",
        cols: 2,
        items: INDUSTRY_SPECS.slice(0, 6).map((ind) => ({
          label: ind.name,
          desc: ind.shortName,
          href: `/industries/${ind.slug}`,
          icon: ind.icon,
        })),
      },
      {
        heading: "B2B, SERVICES & CHAINS",
        cols: 1,
        items: INDUSTRY_SPECS.slice(6).map((ind) => ({
          label: ind.name,
          desc: ind.shortName,
          href: `/industries/${ind.slug}`,
          icon: ind.icon,
        })),
      },
    ],
    promo: {
      badge: "10 VERTICALS",
      title: "Built around how your industry works",
      description: "From Restaurant Kitchen KOT and Pharmacy FEFO expiry to Repair job cards and Franchise HQ.",
      ctaLabel: "Book a Free Demo",
      footnote: "10 Dedicated UIs • Shared Cloud ERP",
    },
  },
  {
    id: "software",
    label: "Software",
    href: "/software",
    items: [
      { label: "Web Cloud POS (10 Counters)", desc: "Browser & offline POS terminals", href: "/software#web-pos", icon: Monitor },
      { label: "5 Flutter Mobile POS Apps", desc: "Bluetooth thermal print & mobile sync", href: "/software#mobile-pos", icon: Smartphone },
      { label: "KOT & Customer Displays", desc: "Live kitchen boards & QR monitors", href: "/software#counter-displays", icon: ChefHat },
      { label: "Offline Sync Architecture", desc: "IndexedDB billing during Wi-Fi drops", href: "/software#offline-engine", icon: WifiOff },
    ],
    sections: [
      {
        heading: "POS BY BUSINESS",
        cols: 2,
        items: INDUSTRY_SPECS.slice(0, 8).map((ind) => ({
          label: ind.name,
          href: `/industries/${ind.slug}`,
          icon: ind.icon,
        })),
      },
      {
        heading: "ECOSYSTEM & COUNTERS",
        cols: 1,
        items: [
          { label: "10 Web POS Counters", href: "/software#web-pos", icon: Monitor },
          { label: "5 Flutter Mobile Apps", href: "/software#mobile-pos", icon: Smartphone },
          { label: "KOT & Customer Displays", href: "/software#counter-displays", icon: ChefHat },
          { label: "Offline IndexedDB Sync", href: "/software#offline-engine", icon: WifiOff },
        ],
      },
    ],
    promo: {
      badge: "FREE DEMO",
      title: "One system for your whole business",
      description: "Web POS, Kitchen KOT, Flutter Mobile Apps, Inventory and Accounting unified cleanly.",
      ctaLabel: "Book a Free Demo",
      footnote: "10 Web Counters • 5 Native Mobile Apps",
    },
  },
  {
    id: "features",
    label: "Features",
    href: "/features",
    items: [
      { label: "Full ERP Feature Directory", desc: "Explore all 6 operational suites", href: "/features", icon: Layers },
      { label: "Inventory, Warehouses & Batches", desc: "FEFO expiry, transfers & BOM", href: "/features#inventory", icon: Warehouse },
      { label: "Purchasing, CRM & B2B Ledger", desc: "GRNs, credit limits & EMI", href: "/features#commerce", icon: CreditCard },
      { label: "Finance, HRM & BI Analytics", desc: "Journals, payroll & margins", href: "/features#analytics", icon: BarChart3 },
    ],
    sections: [
      {
        heading: "OPERATIONS & COMMERCE",
        cols: 2,
        items: [
          { label: "POS Counters & Offline", desc: "Hold, split tender & receipts", href: "/features#pos", icon: Monitor },
          { label: "Inventory & FEFO Stock", desc: "Batches, transfers & BOM", href: "/features#inventory", icon: Warehouse },
          { label: "Purchasing & GRN Intake", desc: "POs & landed cost allocation", href: "/features#purchasing", icon: Package },
          { label: "CRM, Credit & EMI Plans", desc: "Dealer limits & loyalty", href: "/features#commerce", icon: Users },
        ],
      },
      {
        heading: "FINANCE & INSIGHTS",
        cols: 1,
        items: [
          { label: "Double-Entry Accounting", href: "/features#accounting", icon: Calculator },
          { label: "HRM & Commissions", href: "/features#analytics", icon: Activity },
          { label: "BI Analytics & Reports", href: "/features#analytics", icon: BarChart3 },
        ],
      },
    ],
    promo: {
      badge: "FULL ERP SUITE",
      title: "No disconnected tools or spreadsheets",
      description: "Inventory, GRN purchasing, customer credit, payroll and journals stay synced in real time.",
      ctaLabel: "Book a Free Demo",
      footnote: "6 Integrated Modules • Role Permissions",
    },
  },
  {
    id: "pricing",
    label: "Pricing",
    href: "/pricing",
    items: [
      { label: "Plans & Quotas Catalog", desc: "Starter, Advance & Enterprise plans", href: "/pricing", icon: CreditCard },
      { label: "Monthly & Annual Savings", desc: "Compare monthly vs yearly billing", href: "/pricing#plans", icon: Sparkles },
      { label: "Add-Ons & Architecture", desc: "Modular industry extensions", href: "/pricing#addons", icon: Layers },
      { label: "SalePay vs Generic POS", desc: "Platform capability benchmark", href: "/pricing#comparison", icon: ShieldCheck },
    ],
    sections: [
      {
        heading: "PLANS & BILLING",
        cols: 1,
        items: [
          { label: "Starter, Advance & Enterprise", desc: "Scale cleanly by branches & counters", href: "/pricing#plans", icon: CreditCard },
          { label: "Monthly & Annual Savings", desc: "Save when billed annually", href: "/pricing#plans", icon: Sparkles },
          { label: "Modular Add-Ons Catalog", desc: "KDS, Ecommerce, WhatsApp & more", href: "/pricing#addons", icon: Layers },
        ],
      },
      {
        heading: "BENCHMARKS & ACTIVATION",
        cols: 1,
        items: [
          { label: "SalePay vs Generic POS", desc: "See full feature comparison", href: "/pricing#comparison", icon: ShieldCheck },
          { label: "14-Day Guided Free Trial", desc: "Test live with your SKU catalog", href: "/pricing", icon: Clock },
        ],
      },
    ],
    promo: {
      badge: "14-DAY TRIAL",
      title: "Start with a free guided trial workspace",
      description: "Activate online anytime via SSLCommerz (Card, bKash, Nagad) or guided onboarding.",
      ctaLabel: "Start Free Trial",
      footnote: "Zero Hardware Lock-in • Fast Setup",
    },
  },
  {
    id: "resources",
    label: "Resources",
    href: "/resources",
    items: [
      { label: "Setup & Onboarding Timeline", desc: "Go live in 1–3 days cleanly", href: "/resources#onboarding", icon: Clock },
      { label: "POS Hardware Compatibility", desc: "80mm/58mm printers & scales", href: "/resources#hardware", icon: Printer },
      { label: "Frequently Asked Questions", desc: "Offline billing, VAT & branches", href: "/resources#faq", icon: HelpCircle },
      { label: "Workspace Login & Register", desc: "Access or provision an outlet", href: "/login", icon: LogIn },
    ],
    sections: [
      {
        heading: "DEPLOYMENT & HARDWARE",
        cols: 1,
        items: [
          { label: "1–3 Days Go-Live Guide", desc: "CSV import & cashier training", href: "/resources#onboarding", icon: Clock },
          { label: "Supported POS Hardware", desc: "Thermal printers, scanners & scales", href: "/resources#hardware", icon: Printer },
          { label: "Platform FAQ", desc: "Answers on offline & VAT workflows", href: "/resources#faq", icon: HelpCircle },
        ],
      },
      {
        heading: "PORTAL ACCESS",
        cols: 1,
        items: [
          { label: "Workspace Login", desc: "Sign in to your store dashboard", href: "/login", icon: LogIn },
          { label: "Register New Outlet", desc: "Provision a fresh cloud tenant", href: "/register", icon: UserPlus },
        ],
      },
    ],
    promo: {
      badge: "FAST ROLLOUT",
      title: "From SKU import to live counter in 1–3 days",
      description: "Our onboarding checklist covers catalog upload, thermal print setup and BIN VAT configuration.",
      ctaLabel: "Schedule Onboarding",
      footnote: "Assisted Setup • Direct Support",
    },
  },
];

export const ERP_MODULE_SUITES: ErpModuleCategory[] = [
  {
    id: "pos-suite",
    label: "Point of Sale & Counters",
    shortDesc: "10 industry web POS counters + offline mode + dual displays",
    icon: Monitor,
    highlights: [
      { title: "10 Industry POS Terminals", detail: "Dedicated UIs for Retail, Restaurant, Pharmacy, Grocery, Wholesale, Bakery, Manufacturing, Salon, Repair & Franchise.", badge: "10 Counters" },
      { title: "IndexedDB Offline Mode", detail: "Continue scanning, holding bills, and printing receipts even when internet connectivity drops.", badge: "Zero-Drop" },
      { title: "Hold, Recall & Split Tender", detail: "Accept Cash, Card, bKash, Nagad, Gift Card & Credit in one transaction or park baskets across shifts.", badge: "Omni-Pay" },
      { title: "80mm / 58mm Thermal & Displays", detail: "Print custom thermal invoices and pair browser-based Customer Displays, Kitchen KOTs, and Self-Checkout Kiosks." },
    ],
  },
  {
    id: "inventory",
    label: "Inventory & Warehouses",
    shortDesc: "Multi-warehouse stock, batches, serials, transfers & BOM",
    icon: Warehouse,
    highlights: [
      { title: "Batch Expiry & FEFO Alerts", detail: "Automatic expiry prioritization for pharmacies and perishables with expiring-soon alerts.", badge: "FEFO" },
      { title: "Inter-Branch Stock Transfers", detail: "Move stock cleanly between central warehouses and retail outlets with audit trails." },
      { title: "Serial & IMEI Tracking", detail: "Record device serials on electronics sales, warranty claims, and repair tickets." },
      { title: "BOM & Production Orders", detail: "Link bakery and manufacturing raw materials directly to finished product batches and costing." },
    ],
  },
  {
    id: "purchasing",
    label: "Purchasing & Suppliers",
    shortDesc: "Requisitions, purchase orders, GRN receiving & landed costs",
    icon: Package,
    highlights: [
      { title: "Requisitions & Purchase Orders", detail: "Raise purchase approvals and send formatted POs straight to registered suppliers." },
      { title: "GRN & Batch Intake", detail: "Receive deliveries into specific warehouses with lot numbers, expiry dates, and cost updates." },
      { title: "Landed Cost Allocation", detail: "Distribute freight, duty, and handling fees accurately across unit SKU costs." },
      { title: "Purchase Returns & Vendor Dues", detail: "Issue debit returns to vendors and monitor supplier payment balances." },
    ],
  },
  {
    id: "commerce",
    label: "Sales, CRM & B2B Ledger",
    shortDesc: "Quotations, credit limits, installments, delivery & RMA",
    icon: CreditCard,
    highlights: [
      { title: "B2B Quotations & Sales Orders", detail: "Generate client quotes, convert orders cleanly to invoices, and apply tiered price lists." },
      { title: "Customer Credit & EMI Installments", detail: "Set customer credit caps, track due balances, and collect scheduled installment payments." },
      { title: "Loyalty, Promotions & Coupons", detail: "Run member tier points, discount campaigns, and coupon codes right at counter checkout." },
      { title: "Delivery Logistics & RMA Returns", detail: "Track rider dispatches, returns, exchanges, warranty claims, and store credit refunds." },
    ],
  },
  {
    id: "accounting",
    label: "Finance, Accounting & VAT",
    shortDesc: "Chart of accounts, balanced journals, expenses & Mushak 6.3",
    icon: Calculator,
    highlights: [
      { title: "Automated Double-Entry Journals", detail: "Every sale, COGS deduction, payment, and refund automatically posts balanced journal entries.", badge: "Real-Time" },
      { title: "VAT & Mushak 6.3 Compliance", detail: "Configure store VAT percentages, track output tax liability, and embed BIN numbers on receipts.", badge: "Compliant" },
      { title: "Cash Register Shifts & Petty Cash", detail: "Track cashier drawer variances, petty expenses, and daily bank settlement summaries." },
      { title: "Financial Statements & Audit Logs", detail: "Generate trial balances, P&L summaries, and immutable user action security trails." },
    ],
  },
  {
    id: "analytics",
    label: "HRM, Mobile & BI Analytics",
    shortDesc: "5 Flutter mobile apps, staff commissions, payroll & insights",
    icon: BarChart3,
    highlights: [
      { title: "5 Native Flutter Mobile POS Apps", detail: "Dedicated Retail, Restaurant, Pharmacy, Grocery & Wholesaler mobile apps with Bluetooth printing.", badge: "Mobile Sync" },
      { title: "HRM, Shifts & Commissions", detail: "Manage stylists, technicians, waiters, sales rep targets, commissions, and attendance." },
      { title: "BI Dashboard & Report Suite", detail: "Inspect item margin analytics, dead stock alerts, cashier velocity, and custom report exports." },
      { title: "RBAC & Multi-Branch Governance", detail: "Control screen-level permissions across cashiers, managers, accountants, and franchise admins." },
    ],
  },
];

export const HARDWARE_SUPPORT = [
  {
    icon: Printer,
    title: "80mm & 58mm Thermal Printers",
    desc: "Instant browser print & ESC/POS USB, LAN, or Bluetooth portable printing for Flutter mobile apps.",
  },
  {
    icon: Barcode,
    title: "1D / 2D Scanners & Scale Labels",
    desc: "USB HID scanners, camera barcode lookup, and grocery EAN weight-embedded scale barcodes.",
  },
  {
    icon: Monitor,
    title: "Dual Screens, KOT & TV Displays",
    desc: "Open paired customer payment displays, kitchen order ticket boards, and overhead pickup queues in any browser.",
  },
  {
    icon: Bluetooth,
    title: "Offline Counter Continuity",
    desc: "IndexedDB browser cache and offline mobile queues ensure uninterrupted billing if broadband disconnects.",
  },
];

export const LANDING_FAQS = [
  {
    q: "Does SalePay continue billing if internet connectivity drops?",
    a: "Yes. Web counters cache catalog SKUs, customer records, and pricing in browser IndexedDB, while Flutter mobile POS maintains a local offline queue. Sales receipts print immediately and sync to the cloud once online.",
  },
  {
    q: "How does VAT & Mushak 6.3 compliance work on SalePay?",
    a: "You can configure your store BIN/TIN and itemized tax rates once in Settings. Every POS invoice automatically splits subtotal and VAT, prints compliant Mushak 6.3 tax breakdowns with verification QR data, and posts tax liability into accounting journals.",
  },
  {
    q: "Which printers, barcode scanners, and weighing scales are supported?",
    a: "Web terminals work with standard 80mm/58mm USB & LAN thermal printers, USB/HID barcode scanners, dual customer-facing monitors, and price/weight scale barcodes. Mobile apps pair directly with Bluetooth thermal printers.",
  },
  {
    q: "Do we get all modules under one subscription or can we expand branches later?",
    a: "Starter, Advance, and Enterprise plans scale cleanly by branches, POS counters, staff seats, and SKU limits. You can upgrade plans or enable industry vertical add-ons anytime via SSLCommerz or invoice activation.",
  },
  {
    q: "How long does it take to import inventory and go live?",
    a: "Most stores complete product CSV/catalog import, tax configuration, thermal printer testing, and cashier training within 1 to 3 days.",
  },
];

export const COMPARISON_ROWS = [
  {
    feature: "Industry-Specific POS Workflows (10 Verticals)",
    salepay: "Included (Retail, Food, Rx, Grocery, B2B, Repair, Salon & more)",
    generic: "One rigid generic screen for every store type",
  },
  {
    feature: "Offline Billing During Wi-Fi Outage",
    salepay: "Built-in IndexedDB + Mobile offline queue sync",
    generic: "Checkout stops completely without internet",
  },
  {
    feature: "Double-Entry Accounting & COGS Journals",
    salepay: "Auto-posted per invoice, GRN, expense & return",
    generic: "Requires exporting CSV to manual Excel / 3rd-party books",
  },
  {
    feature: "KOT Kitchen Display & Customer Facing Screen",
    salepay: "Built-in browser screens + Overhead TV status view",
    generic: "Expensive separate paid hardware licenses",
  },
  {
    feature: "FEFO Pharmacy Batches & Repair Serial Warranty",
    salepay: "Native batch expiry alerts & job ticket linkage",
    generic: "Unsupported or custom workaround notes",
  },
  {
    feature: "Companion Mobile POS Apps (5 Apps + Bluetooth Print)",
    salepay: "Native Flutter apps synced to cloud ERP & EN/বাংলা UI",
    generic: "Web wrapper only, no Bluetooth printer support",
  },
];

export const QUICK_VAT_CARDS = [
  {
    code: "MUSHAK 6.3",
    badge: "TAX INVOICE",
    title: "Automated VAT Receipts",
    desc: "Itemized VAT lines, merchant BIN & thermal barcode slip printed per sale.",
    href: "/vat-compliance",
    tone: "emerald" as const,
    summaryTag: "Invoice #INV-1A10A7B3AFB",
    ledgerRows: [
      { label: "Taxable Base", account: "4000 Sales", value: "৳135.00", side: "CR" as const },
      { label: "Output VAT (15%)", account: "2100 VAT", value: "৳20.25", side: "CR" as const },
      { label: "Cash Received", account: "1010 Cash", value: "৳155.25", side: "DR" as const },
      { label: "Mushak-6.3 Slip", account: "BIN Verified", value: "Printed", side: "OK" as const },
    ],
  },
  {
    code: "MUSHAK 6.1",
    badge: "PURCHASE",
    title: "Input VAT & GRN Sync",
    desc: "Captures supplier purchase tax credits automatically on GRN intake.",
    href: "/vat-compliance#ledger-sync",
    tone: "sky" as const,
    summaryTag: "Purchase GRN Register",
    ledgerRows: [
      { label: "Inventory Stock", account: "1200 Stock", value: "৳18,500", side: "DR" as const },
      { label: "Input VAT Credit", account: "1420 VAT In", value: "৳2,775", side: "DR" as const },
      { label: "Vendor Payable", account: "2010 AP", value: "৳21,275", side: "CR" as const },
      { label: "Mushak-6.1 Log", account: "Batch Cost", value: "Synced", side: "OK" as const },
    ],
  },
  {
    code: "MUSHAK 6.2",
    badge: "SALES REG",
    title: "Real-Time Output Register",
    desc: "Chronological sales tax book spanning POS counters & B2B credit orders.",
    href: "/vat-compliance#ledger-sync",
    tone: "amber" as const,
    summaryTag: "Daily Output Book",
    ledgerRows: [
      { label: "Standard (15%)", account: "POS + B2B", value: "Tracked", side: "OK" as const },
      { label: "Reduced (5%)", account: "Food & Retail", value: "Tracked", side: "OK" as const },
      { label: "Zero-Rated (0%)", account: "Rx Medicines", value: "Exempt", side: "OK" as const },
      { label: "Invoice Sequence", account: "Zero-Gap", value: "Locked", side: "OK" as const },
    ],
  },
  {
    code: "AUTO LEDGER",
    badge: "ACCOUNTS",
    title: "Zero Manual Reconciliation",
    desc: "Balanced double-entry revenue, COGS & tax journals post in real time.",
    href: "/features#accounting",
    tone: "violet" as const,
    summaryTag: "Double-Entry Engine",
    ledgerRows: [
      { label: "COGS Deduction", account: "5000 COGS", value: "Auto-Post", side: "DR" as const },
      { label: "Stock Asset", account: "1200 Inv.", value: "Deducted", side: "CR" as const },
      { label: "VAT Liability", account: "2100 Tax", value: "Balanced", side: "CR" as const },
      { label: "Offline Queue", account: "IndexedDB", value: "0 Pending", side: "OK" as const },
    ],
  },
];

// Keep icons tree-shaken cleanly even if imported via barrel later
export {
  Activity,
  FileCheck2,
  Layers,
  Receipt,
  ShieldCheck,
  Smartphone,
  Users,
  WifiOff,
};
