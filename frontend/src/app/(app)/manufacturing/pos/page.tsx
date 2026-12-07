"use client";

import React, { useState, useEffect, useRef, useCallback, useMemo } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { assetUrl } from "@/lib/assets";
import {
  Search, ChevronDown, ChevronRight, MoreHorizontal,
  Plus, Minus, X, Pause, Printer, DollarSign, CreditCard,
  Smartphone, Receipt, Clock, LayoutGrid, List,
  UserPlus, ShoppingBag, FileText, Tag, Landmark,
  BarChart2, Truck, Star, ShoppingCart, ArrowRight, ArrowLeft,
  User, Check, Sparkles, RefreshCw, Zap, ShieldCheck,
  Maximize, Minimize, RotateCcw, Trash2, History,
} from "lucide-react";
import { CustomModal, CustomButton, CustomInput, CustomSelect } from "@/components/custom";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { PaymentCheckoutModal, type CheckoutPayMethod } from "@/components/pharmacy/PharmacyPOSModals";
import { ReceiptModal } from "../../retail-pos/ReceiptModal";
import { useBarcodeScanner, playScanErrorBeep } from "@/lib/useBarcodeScanner";
import { PosBrandLogo } from "@/components/pos/PosBrandLogo";
import { LanguageToggle } from "@/lib/i18n";

// ─── DATA TYPES & SCHEMAS ──────────────────────────────────────────────────
export interface Product {
  id: string;
  name: string;
  unit: string;
  price: number;
  cost: number;
  stock: number;
  maxStock: number;
  cat: string;
  catName?: string;
  taxRate?: number;
  badge: string;
  badgeColor: string;
  emoji: string;
  bgGradient: string;
  sku: string;
  barcode?: string;
  image?: string;
  imageUrl?: string;
}

export interface Category {
  id: string;
  label: string;
  emoji: string;
}

export interface Customer {
  id: string;
  name: string;
  phone: string;
  email?: string;
  address?: string;
}

const ACTION_BTNS = [
  { id: "customer", label: "Add Customer", Icon: UserPlus,   color: "text-amber-600" },
  { id: "sale",     label: "New Sale",     Icon: Plus,       color: "text-amber-700" },
  { id: "order",    label: "Sales Order",  Icon: FileText,   color: "text-amber-700" },
  { id: "quote",    label: "Quotation",    Icon: Tag,        color: "text-amber-700" },
  { id: "credit",   label: "Credit Sale",  Icon: CreditCard, color: "text-amber-700" },
  { id: "recall",   label: "Recall",       Icon: RotateCcw,  color: "text-amber-600" },
  { id: "wh",       label: "Warehouse",    Icon: Landmark,   color: "text-amber-700" },
  { id: "reports",  label: "Reports",      Icon: BarChart2,  color: "text-amber-700" },
];

const FOOTER_BTNS = [
  { label: "Quick Sale",  key: "F9",  Icon: ShoppingCart, id: "quick_sale" },
  { label: "Sales Order", key: "F5",  Icon: FileText,   id: "sales_order" },
  { label: "Quotation",   key: "F6",  Icon: Receipt,    id: "quotation" },
  { label: "Customer",    key: "F2",  Icon: User,       id: "customer_modal" },
  { label: "Warehouse",   key: "F3",  Icon: Landmark,   id: "warehouse" },
  { label: "Credit",      key: "F4",  Icon: CreditCard, id: "credit" },
  { label: "Commission",  key: "F8",  Icon: Star,       id: "commission" },
  { label: "Delivery",    key: "F10", Icon: Truck,      id: "delivery" },
];

const PAYMENT_METHODS = [
  { key: "cash",   label: "Cash",           Icon: DollarSign,     color: "text-amber-600" },
  { key: "card",   label: "Card / POS",     Icon: CreditCard,     color: "text-gray-600"   },
  { key: "mobile", label: "bKash/Nagad",    Icon: Smartphone,     color: "text-pink-600"    },
  { key: "credit", label: "Credit Sale",    Icon: Receipt,        color: "text-purple-600"  },
  { key: "due",    label: "Partial Due",    Icon: Clock,          color: "text-amber-600"   },
  { key: "other",  label: "Other",          Icon: MoreHorizontal, color: "text-slate-500"   },
];

type CartItem = Product & { qty: number; discount: number };
type HeldSale = { id: string; holdNo?: string; time: string; note: string; items: CartItem[]; total: number };

// ─── COMPONENT ────────────────────────────────────────────────────────────────
export default function ManufacturingPOSPage() {
  const router = useRouter();
  const { user } = useAuth();
  const [activeCat, setActiveCat]           = useState("all");
  const [search, setSearch]                 = useState("");
  const [sortBy, setSortBy]                 = useState<"popular" | "price_asc" | "price_desc" | "stock_desc" | "name_asc">("popular");
  const [cart, setCart]                     = useState<CartItem[]>([]);
  const [payMethod, setPayMethod]           = useState("cash");
  const [viewMode, setViewMode]             = useState<"grid"|"list">("grid");
  const [addedId, setAddedId]               = useState<string|null>(null);
  const [time, setTime]                     = useState(new Date());
  const [isOnline, setIsOnline]             = useState(true);
  const [showCatMoreMenu, setShowCatMoreMenu] = useState(false);
  const [showMoreMenu, setShowMoreMenu]       = useState(false);

  // Backend Dynamic Data States
  const CATALOG_PAGE_SIZE = 24;
  const [products, setProducts]             = useState<Product[]>([]);
  const [catalogPage, setCatalogPage]       = useState(1);
  const [totalCatalogCount, setTotalCatalogCount] = useState(0);
  const [totalCatalogPages, setTotalCatalogPages] = useState(1);
  const [categories, setCategories]         = useState<Category[]>([
    { id: "all", label: "All Products", emoji: "🧁" },
  ]);
  const [customers, setCustomers]           = useState<Customer[]>([
    { id: "walkin", name: "Walk-in Customer", phone: "" },
  ]);
  const [selectedCust, setSelectedCust]     = useState("walkin");
  const [heldSales, setHeldSales]           = useState<HeldSale[]>([]);

  // System Stats & Dynamic Tax Rate
  const [systemTaxRate, setSystemTaxRate]   = useState<number>(15);
  const [todaySales, setTodaySales]         = useState(0);
  const [todayOrders, setTodayOrders]       = useState(0);
  const [loading, setLoading]               = useState(true);
  const [submitting, setSubmitting]         = useState(false);
  const [lastInvoiceNo, setLastInvoiceNo]   = useState("");

  // Cart Financial Calculations (declared early to prevent TDZ ReferenceError)
  const lineTotal  = (i: CartItem) => i.price * i.qty * (1 - (i.discount || 0) / 100);
  const subtotal   = cart.reduce((s, c) => s + c.price * c.qty, 0);
  const discAmt    = cart.reduce((s, c) => s + c.price * c.qty * ((c.discount || 0) / 100), 0);
  const vatAmt     = cart.reduce((s, c) => {
    const net = Math.max(lineTotal(c), 0);
    const rate = c.taxRate !== undefined && c.taxRate !== null && !isNaN(Number(c.taxRate)) ? Number(c.taxRate) : systemTaxRate;
    return s + (net * (rate / 100));
  }, 0);
  const effectiveVatPct = (subtotal - discAmt) > 0
    ? Math.round((vatAmt / (subtotal - discAmt)) * 100 * 10) / 10
    : systemTaxRate;
  const grandTotal = subtotal - discAmt + vatAmt;

  // Modals & Triggers
  const [showHoldModal, setShowHoldModal]   = useState(false);
  const [showCustModal, setShowCustModal]   = useState(false);
  const [showCheckoutModal, setShowCheckoutModal] = useState(false);
  const [saleResult, setSaleResult]         = useState<any | null>(null);
  const [completedSnapshot, setCompletedSnapshot] = useState<CartItem[]>([]);
  const [holdNote, setHoldNote]             = useState("");

  // Customer form & tab inputs
  const [custModalTab, setCustModalTab]     = useState<"view"|"add">("view");
  const [custSearchQuery, setCustSearchQuery] = useState("");
  const [newCustName, setNewCustName]       = useState("");
  const [newCustPhone, setNewCustPhone]     = useState("");
  const [newCustEmail, setNewCustEmail]     = useState("");
  const [newCustAddress, setNewCustAddress] = useState("");

  // Toast System
  const [toast, setToast]                   = useState<{ msg: string; type?: "success"|"info" } | null>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const catMoreRef = useRef<HTMLDivElement>(null);
  const actionMoreRef = useRef<HTMLDivElement>(null);

  // Fullscreen state
  const [isFullscreen, setIsFullscreen]     = useState(false);

  useEffect(() => {
    const handleFullscreenChange = () => {
      setIsFullscreen(!!document.fullscreenElement);
    };
    handleFullscreenChange();
    document.addEventListener("fullscreenchange", handleFullscreenChange);
    return () => document.removeEventListener("fullscreenchange", handleFullscreenChange);
  }, []);

  const toggleFullscreen = useCallback(async () => {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch { /* ignore fullscreen block */ }
  }, []);

  // Online / Offline Connectivity Sync
  useEffect(() => {
    setIsOnline(typeof navigator !== "undefined" ? navigator.onLine : true);
    const goOnline = () => setIsOnline(true);
    const goOffline = () => setIsOnline(false);
    window.addEventListener("online", goOnline);
    window.addEventListener("offline", goOffline);
    return () => {
      window.removeEventListener("online", goOnline);
      window.removeEventListener("offline", goOffline);
    };
  }, []);

  // Close popovers on outside click
  useEffect(() => {
    const onDocMouseDown = (e: MouseEvent) => {
      const t = e.target as Node;
      if (showCatMoreMenu && catMoreRef.current && !catMoreRef.current.contains(t)) {
        setShowCatMoreMenu(false);
      }
      if (showMoreMenu && actionMoreRef.current && !actionMoreRef.current.contains(t)) {
        setShowMoreMenu(false);
      }
    };
    document.addEventListener("mousedown", onDocMouseDown);
    return () => document.removeEventListener("mousedown", onDocMouseDown);
  }, [showCatMoreMenu, showMoreMenu]);

  // ─── LOCAL STORAGE PERSISTENCE & HOLD QUEUE RESUME ─────────────────────────
  useEffect(() => {
    try {
      const resumeHoldId = localStorage.getItem("bpos_resume_hold_id");
      const rawResumeCart = localStorage.getItem("bpos_general_cart");
      if (resumeHoldId && rawResumeCart) {
        const parsed = JSON.parse(rawResumeCart);
        if (Array.isArray(parsed) && parsed.length > 0) {
          setCart(parsed.map((it: any, idx: number) => ({
            id: String(it.productId || it.id || `mfg-item-${idx}`),
            name: String(it.name || "Product"),
            sku: String(it.sku || ""),
            price: Number(it.unitPrice || it.price || 0),
            cost: Number(it.cost || 0),
            unit: String(it.unit || "pcs"),
            qty: Number(it.qty || 1),
            discount: Number(it.discount || it.discountAmount || 0),
            cat: String(it.cat || it.category || "general"),
            catName: String(it.catName || it.category || "Manufacturing"),
            badge: String(it.badge || ""),
            badgeColor: String(it.badgeColor || ""),
            emoji: String(it.emoji || "🧁"),
            bgGradient: String(it.bgGradient || "from-amber-100/80 via-orange-50/60 to-yellow-100/40"),
            stock: Number(it.stock || 99),
            maxStock: Number(it.maxStock || 100),
          })));
          setToast({ msg: "Held order resumed!", type: "info" });
        }
        localStorage.removeItem("bpos_resume_hold_id");
        localStorage.removeItem("bpos_general_cart");
      } else {
        const savedCart = localStorage.getItem("bpos_bakery_cart");
        if (savedCart) {
          const parsed = JSON.parse(savedCart);
          if (Array.isArray(parsed) && parsed.length > 0) {
            setCart(parsed);
          }
        }
      }
      const savedCust = localStorage.getItem("bpos_bakery_customer");
      if (savedCust) {
        setSelectedCust(savedCust);
      }
      const savedHolds = localStorage.getItem("bpos_bakery_held_sales");
      if (savedHolds) {
        const parsedHolds = JSON.parse(savedHolds);
        if (Array.isArray(parsedHolds) && parsedHolds.length > 0) {
          setHeldSales((prev) => {
            const ids = new Set(prev.map((p) => p.id));
            const fresh = parsedHolds.filter((h: any) => !ids.has(h.id));
            return [...prev, ...fresh];
          });
        }
      }
    } catch (e) {
      console.warn("Failed to restore manufacturing POS state from localStorage:", e);
    }
  }, []);

  // Sync cart to localStorage whenever it changes
  useEffect(() => {
    try {
      localStorage.setItem("bpos_bakery_cart", JSON.stringify(cart));
    } catch {}
  }, [cart]);

  // Sync held sales to localStorage whenever it changes
  useEffect(() => {
    try {
      localStorage.setItem("bpos_bakery_held_sales", JSON.stringify(heldSales));
    } catch {}
  }, [heldSales]);

  // Sync customer to localStorage whenever it changes
  useEffect(() => {
    try {
      localStorage.setItem("bpos_bakery_customer", selectedCust);
    } catch {}
  }, [selectedCust]);

  // ─── FETCH BACKEND DATA ────────────────────────────────────────────────────
  const fetchProducts = useCallback(async (pageArg = 1, searchArg = "") => {
    try {
      const qs = new URLSearchParams({
        page: String(pageArg),
        limit: String(CATALOG_PAGE_SIZE),
        vertical: "manufacturing",
        status: "ACTIVE",
      });
      if (searchArg.trim()) {
        qs.set("search", searchArg.trim());
      }
      const res: any = await api.get(`/api/v1/products?${qs.toString()}`);
      const list = res?.data?.data || res?.data || (Array.isArray(res) ? res : []);
      const pagination = res?.pagination || res?.data?.pagination;
      if (pagination) {
        setTotalCatalogCount(Number(pagination.total ?? list.length ?? 0));
        setTotalCatalogPages(Math.max(1, Number(pagination.totalPages ?? 1)));
        setCatalogPage(Number(pagination.page ?? pageArg));
      } else if (Array.isArray(list)) {
        setTotalCatalogCount(list.length);
        setTotalCatalogPages(1);
      }
      if (Array.isArray(list)) {
        const mapped: Product[] = list.map((p: any) => {
          let attr: any = {};
          if (p.attributes) {
            try {
              attr = typeof p.attributes === "string" ? JSON.parse(p.attributes) : p.attributes;
            } catch { /* ignore */ }
          }
          const stockVal = Number(p.totalStock ?? p.stockQty ?? 100);
          const rawImg =
            p.imageUrl ||
            p.image ||
            (Array.isArray(p.images) && p.images.length > 0 ? (p.images[0]?.url || p.images[0]) : "") ||
            attr.imageUrl ||
            attr.image ||
            "";
          const rawTax = p.taxRate ?? p.taxRule?.rate;
          return {
            id: String(p.id),
            name: p.name || "Product",
            unit: p.unit?.name || attr.unit || "pcs",
            price: Number(p.sellingPrice || 0),
            cost: Number(p.costPrice || 0),
            stock: stockVal,
            maxStock: Math.max(stockVal, 150),
            cat: p.category?.id ? String(p.category.id) : (p.category?.name ? p.category.name.toLowerCase() : "general"),
            catName: p.category?.name || attr.category || "Manufacturing",
            taxRate: rawTax !== undefined && rawTax !== null && !isNaN(Number(rawTax)) ? Number(rawTax) : undefined,
            badge: attr.badge || "",
            badgeColor: attr.badgeColor || "bg-amber-100 text-amber-800 border-amber-200",
            emoji: attr.emoji || "🏭",
            bgGradient: attr.bgGradient || "from-amber-100/80 via-orange-50/60 to-yellow-100/40",
            sku: p.sku || "",
            barcode: p.barcode || "",
            imageUrl: rawImg ? assetUrl(rawImg) : undefined,
            image: rawImg ? assetUrl(rawImg) : undefined,
          };
        });
        setProducts(mapped);
      }
    } catch (err) {
      console.error("Failed to fetch products:", err);
    }
  }, []);

  const fetchCategories = useCallback(async () => {
    try {
      const res: any = await api.get("/api/v1/products/categories", {
        params: { businessType: "MANUFACTURING", status: "ACTIVE" },
      });
      const list = res?.data?.data || res?.data || (Array.isArray(res) ? res : []);
      if (Array.isArray(list)) {
        const pickMfgEmoji = (icon?: string | null, name?: string) => {
          const ic = (icon || "").trim();
          if (ic && ic !== "📦" && !ic.startsWith("/") && !ic.startsWith("http")) return ic;
          const lower = (name || "").toLowerCase();
          if (lower.includes("hardware") || lower.includes("tool")) return "🔧";
          if (lower.includes("build") || lower.includes("construct") || lower.includes("cement")) return "🧱";
          if (lower.includes("metal") || lower.includes("steel")) return "⚙️";
          if (lower.includes("textile") || lower.includes("fabric")) return "🧵";
          if (lower.includes("pack")) return "📦";
          if (lower.includes("food")) return "🥫";
          if (lower.includes("plumb") || lower.includes("pipe")) return "🚿";
          if (lower.includes("logis") || lower.includes("transport")) return "🚚";
          if (lower.includes("polymer") || lower.includes("chem")) return "🧪";
          if (lower.includes("electr")) return "⚡";
          if (lower.includes("dairy") || lower.includes("milk")) return "🥛";
          if (lower.includes("paint") || lower.includes("coat")) return "🎨";
          if (lower.includes("bev") || lower.includes("bottl")) return "🥤";
          return ic || "🏭";
        };
        const mapped: Category[] = list
          .filter((c: any) => {
            const cid = String(c.id || "").trim().toLowerCase();
            const cname = String(c.name || "").trim().toLowerCase();
            return cid !== "all" && cname !== "all" && cname !== "all products";
          })
          .map((c: any) => {
            const rawIcon = String(c.icon || c.imageUrl || "").trim();
            const isImg = rawIcon.startsWith("/") || rawIcon.startsWith("http");
            return {
              id: String(c.id),
              label: c.name || "Category",
              emoji: isImg ? assetUrl(rawIcon) : pickMfgEmoji(rawIcon, c.name),
            };
          });
        setCategories([{ id: "all", label: "All Products", emoji: "🏭" }, ...mapped]);
      }
    } catch (err) {
      console.error("Failed to fetch categories:", err);
    }
  }, []);

  const fetchTaxRate = useCallback(async () => {
    try {
      const taxRes: any = await api.get("/api/v1/tax/rates");
      const taxRows = Array.isArray(taxRes?.data?.data)
        ? taxRes.data.data
        : Array.isArray(taxRes?.data)
        ? taxRes.data
        : Array.isArray(taxRes)
        ? taxRes
        : [];
      const activeRates = taxRows.filter(
        (r: any) => r && (r.status === "ACTIVE" || r.isActive === 1 || r.isActive === true || r.status == null)
      );
      const defaultRate = activeRates.find((r: any) => r.isDefault) || activeRates[0];
      if (defaultRate && defaultRate.rate !== undefined && defaultRate.rate !== null) {
        const parsed = parseFloat(defaultRate.rate);
        if (!isNaN(parsed) && parsed >= 0) {
          setSystemTaxRate(parsed);
        }
      }
    } catch {
      // Keep default tax rate when backend rate table is unavailable
    }
  }, []);

  const fetchCustomers = useCallback(async () => {
    try {
      const res: any = await api.get("/api/v1/customers?limit=200");
      const list = res?.data?.data || res?.data || (Array.isArray(res) ? res : []);
      if (Array.isArray(list)) {
        const mapped: Customer[] = list.map((c: any) => ({
          id: String(c.id),
          name: c.name || "Customer",
          phone: c.phone || "",
          email: c.email || "",
          address: c.address || "",
        }));
        setCustomers([{ id: "walkin", name: "Walk-in Customer", phone: "", email: "", address: "" }, ...mapped]);
      }
    } catch (err) {
      console.error("Failed to fetch customers:", err);
    }
  }, []);

  const fetchHeldSales = useCallback(async () => {
    try {
      const res: any = await api.get("/api/v1/pos/holds");
      const list = res?.data?.data || res?.data || (Array.isArray(res) ? res : []);
      if (Array.isArray(list)) {
        const mapped: HeldSale[] = list.map((h: any) => {
          let items: CartItem[] = [];
          if (h.cartSnapshot) {
            try {
              items = typeof h.cartSnapshot === "string" ? JSON.parse(h.cartSnapshot) : h.cartSnapshot;
            } catch { /* ignore */ }
          }
          const tot = items.reduce((s, i: any) => s + (Number(i.price ?? i.unitPrice ?? 0) * Number(i.qty || 1) * (1 - Number(i.discount || 0) / 100)), 0) || Number(h.total || 0);
          const formattedTime = h.createdAt ? new Date(h.createdAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : "Recently";
          return {
            id: String(h.id),
            holdNo: h.holdNo || `#HOLD-${h.id.slice(0, 4)}`,
            time: formattedTime,
            note: h.note || "General Order",
            items,
            total: tot,
          };
        });
        setHeldSales(mapped);
      }
    } catch (err) {
      console.error("Failed to fetch held sales:", err);
    }
  }, []);

  const fetchTodayStats = useCallback(async () => {
    try {
      const res: any = await api.get("/api/v1/pos/sales?limit=100");
      const list = res?.data?.data || res?.data || (Array.isArray(res) ? res : []);
      if (Array.isArray(list)) {
        const todayStr = new Date().toISOString().split("T")[0];
        let totRev = 0;
        let count = 0;
        list.forEach((s: any) => {
          if (s.createdAt && s.createdAt.startsWith(todayStr)) {
            totRev += Number(s.total || s.grandTotal || 0);
            count += 1;
          }
        });
        setTodaySales(totRev);
        setTodayOrders(count);
      }
    } catch (err) {
      console.error("Failed to fetch sales stats:", err);
      setTodaySales(0);
      setTodayOrders(0);
    }
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      setLoading(true);
      await Promise.allSettled([
        fetchProducts(),
        fetchCategories(),
        fetchTaxRate(),
        fetchCustomers(),
        fetchHeldSales(),
        fetchTodayStats(),
      ]);
      if (active) setLoading(false);
    })();
    return () => { active = false; };
  }, [fetchProducts, fetchCategories, fetchTaxRate, fetchCustomers, fetchHeldSales, fetchTodayStats]);

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchProducts(1, search);
    }, 250);
    return () => clearTimeout(timer);
  }, [search, fetchProducts]);

  useEffect(() => {
    const t = setInterval(() => setTime(new Date()), 1000);
    return () => clearInterval(t);
  }, []);

  // Consolidated keyboard shortcut listener
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isTyping =
        target?.tagName === "INPUT" ||
        target?.tagName === "TEXTAREA" ||
        target?.tagName === "SELECT" ||
        target?.isContentEditable;

      if (!isTyping && !e.ctrlKey && !e.metaKey && !e.altKey && (e.key === "f" || e.key === "F")) {
        e.preventDefault();
        void toggleFullscreen();
        return;
      }

      if (e.key === "Escape") {
        if (showCatMoreMenu || showMoreMenu) {
          setShowCatMoreMenu(false);
          setShowMoreMenu(false);
          return;
        }
        if (showCheckoutModal && !submitting) {
          e.preventDefault();
          setShowCheckoutModal(false);
          return;
        }
        if (document.fullscreenElement) {
          document.exitFullscreen().catch(() => {});
          return;
        }
      }

      if (e.key === "F1" && saleResult) {
        e.preventDefault();
        setSaleResult(null);
        setCompletedSnapshot([]);
        return;
      }

      if (showCheckoutModal || showHoldModal || showCustModal || saleResult) return;

      if (e.key === "F2") {
        e.preventDefault();
        setCustModalTab("view");
        setShowCustModal(true);
      } else if (e.key === "F3") {
        e.preventDefault();
        router.push("/warehouses");
      } else if (e.key === "F4") {
        e.preventDefault();
        router.push("/credit");
      } else if (e.key === "F5") {
        e.preventDefault();
        router.push("/sales/orders");
      } else if (e.key === "F6") {
        e.preventDefault();
        router.push("/sales/quotations");
      } else if (e.key === "F7") {
        e.preventDefault();
        if (cart.length > 0) void handleQuickHold();
        else setShowHoldModal(true);
      } else if (e.key === "F8") {
        e.preventDefault();
        router.push("/commission");
      } else if (e.key === "F9") {
        e.preventDefault();
        if (cart.length > 0) setShowCheckoutModal(true);
        else {
          searchInputRef.current?.focus();
          triggerToast("Cart is empty! Add products to process sale.", "info");
        }
      } else if (e.key === "F10") {
        e.preventDefault();
        router.push("/delivery");
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [
    cart,
    router,
    toggleFullscreen,
    showCatMoreMenu,
    showMoreMenu,
    showCheckoutModal,
    showHoldModal,
    showCustModal,
    saleResult,
    submitting,
  ]);

  function triggerToast(msg: string, type: "success"|"info" = "success") {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 2500);
  }

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = products.filter(p =>
      (activeCat === "all" || p.cat === activeCat || (p.catName || "").toLowerCase() === activeCat.toLowerCase()) &&
      (!q ||
        p.name.toLowerCase().includes(q) ||
        (p.catName || p.cat).toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        (p.barcode || "").toLowerCase().includes(q))
    );
    if (sortBy === "price_asc") return [...list].sort((a, b) => a.price - b.price);
    if (sortBy === "price_desc") return [...list].sort((a, b) => b.price - a.price);
    if (sortBy === "stock_desc") return [...list].sort((a, b) => b.stock - a.stock);
    if (sortBy === "name_asc") return [...list].sort((a, b) => a.name.localeCompare(b.name));
    return list;
  }, [products, activeCat, search, sortBy]);

  function addToCart(p: Product) {
    setAddedId(p.id);
    setTimeout(() => setAddedId(null), 500);
    setCart(prev => {
      const ex = prev.find(c => c.id === p.id);
      if (ex) return prev.map(c => c.id === p.id ? { ...c, qty: c.qty + 1 } : c);
      return [...prev, { ...p, qty: 1, discount: 0 }];
    });
    triggerToast(`Added ${p.name} to cart`);
  }

  useBarcodeScanner({
    onScan: async (code) => {
      const trimmed = code.trim().toLowerCase();
      const match = products.find(
        (p) =>
          (p.barcode && p.barcode.toLowerCase() === trimmed) ||
          (p.sku && p.sku.toLowerCase() === trimmed) ||
          p.id.toLowerCase() === trimmed ||
          p.name.toLowerCase() === trimmed
      );
      if (match) {
        addToCart(match);
        return;
      }

      try {
        const res: any = await api.get(`/api/v1/products?search=${encodeURIComponent(code.trim())}&limit=1&vertical=manufacturing&status=ACTIVE`);
        const item = res?.data?.data?.[0] || res?.data?.[0] || (Array.isArray(res) ? res[0] : null);
        if (item) {
          const stockVal = Number(item.totalStock ?? item.stockQty ?? 100);
          const rawImg =
            item.imageUrl ||
            item.image ||
            (Array.isArray(item.images) && item.images.length > 0 ? (item.images[0]?.url || item.images[0]) : "") ||
            "";
          const rawTax = item.taxRate ?? item.taxRule?.rate;
          const mapped: Product = {
            id: String(item.id),
            name: item.name || "Product",
            unit: item.unit?.name || "pcs",
            price: Number(item.sellingPrice || item.selling_price || item.price || 0),
            cost: Number(item.costPrice || item.cost_price || 0),
            stock: stockVal,
            maxStock: Math.max(stockVal, 150),
            cat: item.category?.id ? String(item.category.id) : (item.category?.name ? item.category.name.toLowerCase() : "general"),
            catName: item.category?.name || "Manufacturing",
            taxRate: rawTax !== undefined && rawTax !== null && !isNaN(Number(rawTax)) ? Number(rawTax) : undefined,
            badge: "",
            badgeColor: "bg-amber-100 text-amber-800 border-amber-200",
            emoji: "📦",
            bgGradient: "from-amber-100/80 via-orange-50/60 to-yellow-100/40",
            sku: item.sku || "",
            barcode: item.barcode || "",
            imageUrl: rawImg ? assetUrl(rawImg) : undefined,
            image: rawImg ? assetUrl(rawImg) : undefined,
          };
          addToCart(mapped);
          return;
        }
      } catch {}

      playScanErrorBeep();
      triggerToast(`Product not found for barcode: ${code}`);
    },
    enabled: !showHoldModal && !showCustModal && !showCheckoutModal && !saleResult,
  });

  function updQty(id: string, d: number) {
    setCart(prev => prev.map(c => c.id === id ? { ...c, qty: Math.max(1, c.qty + d) } : c));
  }

  function remItem(id: string) {
    setCart(prev => prev.filter(c => c.id !== id));
  }

  // Quick 1-click Hold function (placed on the left of Process Sale button)
  async function handleQuickHold() {
    if (cart.length === 0) {
      triggerToast("Cart is empty! Nothing to hold.", "info");
      return;
    }
    const holdNo = `#HOLD-${Math.floor(1000 + Math.random() * 9000)}`;
    const newHold: HeldSale = {
      id: `h_${Date.now()}`,
      holdNo,
      time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
      note: holdNote || `Bakery Order (${cart.reduce((s, i) => s + i.qty, 0)} items)`,
      items: [...cart],
      total: grandTotal,
    };

    // Update state & localStorage immediately
    setHeldSales(prev => [newHold, ...prev]);
    setCart([]);
    setHoldNote("");
    setShowHoldModal(false);
    triggerToast(`Order ${holdNo} held! Click Recall to restore.`, "success");

    // Sync to backend API asynchronously
    try {
      await api.post("/api/v1/pos/holds", {
        holdNo,
        items: cart,
        note: newHold.note,
        customerId: selectedCust === "walkin" ? null : selectedCust,
      });
      fetchHeldSales();
    } catch (err) {
      console.warn("API hold sync failed, persisted locally:", err);
    }
  }

  async function handleHoldSale() {
    await handleQuickHold();
  }

  async function restoreHeldSale(h: HeldSale) {
    try {
      if (!h.id.startsWith("h_")) {
        await api.del(`/api/v1/pos/holds/${h.id}`);
      }
    } catch (err) {
      console.warn("Failed to delete hold on backend:", err);
    }
    setCart(h.items);
    setHeldSales(prev => prev.filter(x => x.id !== h.id));
    setShowHoldModal(false);
    triggerToast(`Restored held order ${h.holdNo || h.id} to cart!`, "success");
  }

  async function removeHeldSale(holdId: string) {
    try {
      if (!holdId.startsWith("h_")) {
        await api.del(`/api/v1/pos/holds/${holdId}`);
      }
    } catch (err) {
      console.warn("Delete hold failed:", err);
    }
    setHeldSales(prev => prev.filter(x => x.id !== holdId));
    triggerToast("Held order removed.", "info");
  }

  async function handleAddCustomer(e: React.FormEvent) {
    e.preventDefault();
    if (!newCustName) return;
    try {
      const res: any = await api.post("/api/v1/customers", {
        name: newCustName,
        phone: newCustPhone || undefined,
        email: newCustEmail || undefined,
        address: newCustAddress || undefined,
      });
      const saved = res?.data ?? res;
      const createdCust: Customer = {
        id: String(saved.id || `c_${Date.now()}`),
        name: saved.name || newCustName,
        phone: saved.phone || newCustPhone || "",
        email: saved.email || newCustEmail || "",
        address: saved.address || newCustAddress || "",
      };
      setCustomers(prev => [...prev, createdCust]);
      setSelectedCust(createdCust.id);
      setNewCustName("");
      setNewCustPhone("");
      setNewCustEmail("");
      setNewCustAddress("");
      setShowCustModal(false);
      triggerToast(`Customer ${createdCust.name} added & selected!`);
    } catch (err: any) {
      console.error("Failed to create customer:", err);
      const fallbackCust: Customer = {
        id: `c_${Date.now()}`,
        name: newCustName,
        phone: newCustPhone || "",
        email: newCustEmail || "",
        address: newCustAddress || "",
      };
      setCustomers(prev => [...prev, fallbackCust]);
      setSelectedCust(fallbackCust.id);
      setNewCustName("");
      setNewCustPhone("");
      setNewCustEmail("");
      setNewCustAddress("");
      setShowCustModal(false);
      triggerToast(`Customer ${fallbackCust.name} added & selected!`);
    }
  }

  // Confirm & Complete Sale (invoked from PaymentCheckoutModal)
  async function handleConfirmSale(cashTendered?: number, printReceipt: boolean = true) {
    if (cart.length === 0 || submitting) return;
    setSubmitting(true);
    const snapCart = [...cart];
    const resolvedMethod =
      payMethod === "due" ? "CREDIT" : payMethod === "other" ? "BANK" : payMethod.toUpperCase();
    const tenderAmt =
      cashTendered !== undefined
        ? cashTendered
        : resolvedMethod === "CREDIT"
          ? 0
          : grandTotal;
    const changeAmt = resolvedMethod === "CASH" ? Math.max(0, tenderAmt - grandTotal) : 0;
    const customerNameSnapshot = activeCustomerObj?.name || "Walk-in Customer";

    try {
      const res: any = await api.post("/api/v1/pos/confirm", {
        customerId: selectedCust === "walkin" ? null : selectedCust,
        customerName: selectedCust === "walkin" ? undefined : activeCustomerObj?.name,
        customerPhone: activeCustomerObj?.phone || undefined,
        items: snapCart.map((i) => ({
          productId: i.id,
          variantId: null,
          name: i.name,
          qty: i.qty,
          unitPrice: i.price,
          discountAmount: i.price * i.qty * ((i.discount || 0) / 100),
          lineTotal: lineTotal(i),
        })),
        paymentMethod: resolvedMethod,
        payments: [
          {
            method: resolvedMethod,
            amount: tenderAmt,
          },
        ],
        subtotal,
        discountTotal: discAmt,
        taxTotal: vatAmt,
        grandTotal,
        total: grandTotal,
        paidTotal: tenderAmt,
        source: "MANUFACTURING",
        note: `Manufacturing POS · ${resolvedMethod}`,
      });

      const serverData = res?.data ?? res ?? {};
      const invNo = serverData.invoiceNo || `INV-${Math.floor(100000 + Math.random() * 900000)}`;
      const completedTotal = Number(serverData.total ?? grandTotal);
      const completedDue = Number(
        serverData.dueTotal ?? (resolvedMethod === "CREDIT" ? completedTotal : 0)
      );
      const completedPaid = Number(
        serverData.paidTotal ?? (resolvedMethod === "CASH" ? completedTotal : tenderAmt)
      );

      setLastInvoiceNo(invNo);

      const resultObj = {
        saleId: serverData.saleId || `mfg-${Date.now()}`,
        invoiceNo: invNo,
        invoiceId: serverData.invoiceId || serverData.saleId || `inv-${Date.now()}`,
        total: completedTotal,
        paidTotal: completedPaid,
        dueTotal: completedDue,
        discountTotal: Number(serverData.discountTotal ?? discAmt),
        taxTotal: Number(serverData.taxTotal ?? vatAmt),
        tenderedAmount: tenderAmt,
        change: Number(serverData.changeReturn ?? serverData.change ?? changeAmt),
        changeReturn: Number(serverData.changeReturn ?? serverData.change ?? changeAmt),
        returnAmount: Number(serverData.changeReturn ?? serverData.change ?? changeAmt),
        paymentIds: serverData.paymentIds || [],
        itemsCount: snapCart.reduce((s, i) => s + i.qty, 0),
        customerName: customerNameSnapshot,
      };

      setCompletedSnapshot(snapCart);
      setSaleResult(resultObj);
      setShowCheckoutModal(false);
      setCart([]);
      triggerToast(`Sale ${invNo} completed & stock updated!`, "success");

      if (printReceipt) {
        setTimeout(() => window.print(), 350);
      }

      fetchProducts(catalogPage, search);
      fetchTodayStats();
    } catch (err: any) {
      console.error("Sale confirmation API error:", err);
      const msg = err?.response?.data?.error || err?.message || "Checkout failed. Please try again.";
      triggerToast(`Checkout Error: ${msg}`, "info");
    } finally {
      setSubmitting(false);
    }
  }

  const fmt     = (n: number) => `৳ ${n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  const timeStr = time.toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit", hour12: true });
  const dateStr = time.toLocaleDateString("en-US", { day: "2-digit", month: "long", year: "numeric" });

  const activeCustomerObj = customers.find(c => c.id === selectedCust);

  return (
    <div data-theme="manufacturing" className="theme-manufacturing fixed inset-0 flex flex-col bg-[#fffbf2] select-none overflow-hidden"
         style={{ fontFamily: "'Inter', 'Segoe UI', sans-serif" }}>

      {/* ═══ GLOBAL VFX KEYFRAMES ═════════════════════════════════════════════ */}
      <style>{`
        @keyframes floatUp {
          0% { opacity: 1; transform: translateY(0) scale(1); }
          100% { opacity: 0; transform: translateY(-38px) scale(1.3); }
        }
      `}</style>

      {/* ═══ TOAST NOTIFICATION ═══════════════════════════════════════════════ */}
      {toast && (
        <div className="fixed top-4 right-6 z-50 flex items-center gap-3 px-5 py-3.5 bg-amber-950 text-white text-xs font-bold rounded-sm shadow-xl border border-amber-700">
          <Sparkles size={16} className="text-amber-400" />
          <span>{toast.msg}</span>
        </div>
      )}

      {/* ═══ HEADER ══════════════════════════════════════════════════════════ */}
      <header className="flex-none h-[60px] bg-white flex items-center gap-3 px-4 z-30 border-b border-amber-200/80 shadow-2xs relative">
        <Link
          href="/manufacturing"
          className="flex items-center justify-center w-9 h-9 rounded-sm border border-amber-200 bg-amber-50/80 text-amber-800 hover:bg-amber-100 transition shrink-0"
          title="Back to Production Hub"
        >
          <ArrowLeft size={16} />
        </Link>

        {/* Logo */}
        <PosBrandLogo
          label="Manufacturing POS"
          variant="blue"
          subTextClassName="text-amber-700"
          size="sm"
          className="mr-1"
        />

        {/* Search */}
        <div className="flex-1 relative max-w-[450px] mx-2">
          <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
          <input
            ref={searchInputRef}
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Search products by name, category... (Ctrl+K)"
            className="w-full h-[38px] rounded-sm border border-slate-200 bg-white pl-9.5 pr-20 text-[12px] font-medium outline-none focus:border-amber-600 focus:ring-1 focus:ring-amber-600 transition-all placeholder:text-slate-400 shadow-2xs"
          />
          {search ? (
            <button onClick={() => setSearch("")} className="absolute right-3 top-1/2 -translate-y-1/2 p-0.5 text-slate-400 hover:text-slate-600">
              <X size={14} />
            </button>
          ) : (
            <div className="absolute right-3 top-1/2 -translate-y-1/2 flex items-center gap-0.5 pointer-events-none">
              <kbd className="text-[9px] font-bold text-slate-400 bg-slate-100 border border-slate-200 px-1.5 py-0.5 rounded-sm shadow-2xs">Ctrl</kbd>
              <kbd className="text-[9px] font-bold text-slate-400 bg-slate-100 border border-slate-200 px-1.5 py-0.5 rounded-sm shadow-2xs">K</kbd>
            </div>
          )}
        </div>

        {/* Stats */}
        <div className="flex items-center gap-2 flex-none ml-auto">
          {/* Today's Sales */}
          <div className="flex items-center gap-2.5 bg-white border border-slate-200 rounded-sm px-3 h-[38px] shadow-2xs">
            <div className="w-6.5 h-6.5 rounded-sm bg-amber-50 border border-amber-100 flex items-center justify-center flex-none">
              <FileText size={14} className="text-amber-700" />
            </div>
            <div>
              <div className="text-[9px] text-slate-400 font-bold uppercase tracking-wider leading-none mb-0.5">Today&apos;s Sales</div>
              <div className="text-[12px] font-bold text-amber-800 leading-none">{fmt(todaySales)}</div>
            </div>
          </div>

          {/* Total Orders */}
          <div className="flex items-center gap-2.5 bg-white border border-slate-200 rounded-sm px-3 h-[38px] shadow-2xs">
            <div className="w-6.5 h-6.5 rounded-sm bg-slate-100 border border-slate-200 flex items-center justify-center flex-none">
              <ShoppingBag size={14} className="text-gray-600" />
            </div>
            <div>
              <div className="text-[9px] text-slate-400 font-bold uppercase tracking-wider leading-none mb-0.5">Total Orders</div>
              <div className="text-[12px] font-bold text-gray-600 leading-none">{todayOrders} Orders</div>
            </div>
          </div>

          {/* Live Clock */}
          <div className="flex items-center gap-2.5 bg-white border border-slate-200 rounded-sm px-3 h-[38px] shadow-2xs">
            <div className="w-6.5 h-6.5 rounded-sm bg-amber-50 border border-amber-100 flex items-center justify-center flex-none">
              <Clock size={14} className="text-amber-600" />
            </div>
            <div>
              <div className="text-[12px] font-bold text-gray-600 leading-none">{timeStr}</div>
              <div className="text-[9px] text-slate-400 font-semibold leading-none mt-0.5">{dateStr}</div>
            </div>
          </div>

          {/* Language Toggle */}
          <LanguageToggle />

          {/* Fullscreen Toggle */}
          <button
            onClick={toggleFullscreen}
            title={isFullscreen ? "Exit Fullscreen (F)" : "Toggle Fullscreen (F)"}
            className="flex items-center justify-center w-[38px] h-[38px] rounded-sm bg-white border border-slate-200 text-slate-600 hover:text-amber-700 hover:border-amber-300 hover:bg-amber-50/50 transition-all shadow-2xs"
          >
            {isFullscreen ? <Minimize size={16} /> : <Maximize size={16} />}
          </button>

          {/* Admin User */}
          <div className="flex items-center gap-2.5 bg-white border border-slate-200 rounded-sm px-3 h-[38px] cursor-pointer hover:border-amber-400 transition-all shadow-2xs">
            <div className="w-6.5 h-6.5 rounded-sm bg-amber-700 flex items-center justify-center text-white text-[11px] font-bold flex-none">
              {(user?.name || "Admin").charAt(0).toUpperCase()}
            </div>
            <div>
              <div className="text-[11.5px] font-bold text-gray-600 leading-none">{user?.name || "Admin"}</div>
              <div className="text-[9px] text-slate-400 font-semibold leading-none mt-0.5">{user?.role || "Administrator"}</div>
            </div>
            <ChevronDown size={13} className="text-slate-400" />
          </div>
        </div>
      </header>

      {/* ═══ BODY ════════════════════════════════════════════════════════════ */}
      <div className="flex-1 min-h-0 flex gap-3 px-3.5 pb-2.5 pt-1.5 overflow-hidden z-10 relative">

        {/* ── LEFT PANEL (70%) ──────────────────────────────────────────────── */}
        <div className="w-[70%] min-w-0 flex flex-col bg-white rounded-sm border border-slate-200 overflow-hidden shadow-2xs">

          {/* Category Bar */}
          {(() => {
            const VISIBLE_CAT_LIMIT = 9;
            const visibleCategories = categories.slice(0, VISIBLE_CAT_LIMIT);
            const overflowCategories = categories.slice(VISIBLE_CAT_LIMIT);
            const isOverflowActive = overflowCategories.some(c => c.id === activeCat);
            return (
              <div className="relative flex-none flex items-center gap-2 px-3.5 pt-2.5 pb-2 border-b border-slate-100">
                <div
                  className="flex-1 min-w-0 flex items-center gap-2 overflow-x-auto"
                  style={{ scrollbarWidth: "none" }}
                >
                  {visibleCategories.map(c => {
                    const active = activeCat === c.id;
                    return (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => {
                          setActiveCat(c.id);
                          setShowCatMoreMenu(false);
                        }}
                        className={`flex-1 min-w-[82px] flex flex-col items-center justify-center gap-1 rounded-sm border px-2 py-1.5 h-[62px] transition-all duration-150 active:scale-95 cursor-pointer ${
                          active
                            ? "bg-amber-700 border-amber-700 text-white shadow-2xs"
                            : "bg-white border-slate-200 text-gray-600 hover:border-amber-300 hover:bg-amber-50/60"
                        }`}
                      >
                        {c.id === "all" ? (
                          <LayoutGrid size={20} className={active ? "text-white" : "text-amber-700"} />
                        ) : c.emoji.startsWith("/") || c.emoji.startsWith("http") ? (
                          <img src={c.emoji} alt={c.label} className="w-5 h-5 object-contain rounded-xs" />
                        ) : (
                          <span className="text-xl leading-none">{c.emoji}</span>
                        )}
                        <span className={`text-[10px] font-bold text-center leading-tight whitespace-nowrap truncate max-w-full ${active ? "text-white" : "text-gray-600"}`}>
                          {c.label}
                        </span>
                      </button>
                    );
                  })}
                </div>

                {overflowCategories.length > 0 && (
                  <div ref={catMoreRef} className="relative flex-none">
                    <button
                      type="button"
                      onClick={() => setShowCatMoreMenu(prev => !prev)}
                      className={`min-w-[66px] flex flex-col items-center justify-center gap-1 rounded-sm border px-2.5 py-1.5 h-[62px] transition-all cursor-pointer ${
                        isOverflowActive || showCatMoreMenu
                          ? "bg-amber-700 border-amber-700 text-white shadow-2xs"
                          : "border-slate-200 bg-white text-amber-700 hover:bg-amber-50 hover:border-amber-300"
                      }`}
                    >
                      <MoreHorizontal size={20} className={isOverflowActive || showCatMoreMenu ? "text-white" : "text-amber-700"} />
                      <span className={`text-[9.5px] font-bold ${isOverflowActive || showCatMoreMenu ? "text-white" : "text-slate-600"}`}>
                        More ({overflowCategories.length})
                      </span>
                    </button>

                    {showCatMoreMenu && (
                      <div className="absolute right-0 top-[66px] z-40 w-56 rounded-sm border border-amber-200 bg-white shadow-xl p-1.5 space-y-0.5">
                        {overflowCategories.map(c => {
                          const catCount = products.filter(
                            p => p.cat === c.id || (p.catName || "").toLowerCase() === c.label.toLowerCase()
                          ).length;
                          const isSelected = activeCat === c.id;
                          return (
                            <button
                              key={c.id}
                              type="button"
                              onClick={() => {
                                setActiveCat(c.id);
                                setShowCatMoreMenu(false);
                              }}
                              className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-sm text-xs font-bold transition-colors cursor-pointer ${
                                isSelected
                                  ? "bg-amber-700 text-white"
                                  : "text-slate-700 hover:bg-amber-50 hover:text-amber-900"
                              }`}
                            >
                              <span className="flex items-center gap-2 min-w-0">
                                <span className="text-base leading-none">{c.emoji}</span>
                                <span className="truncate">{c.label}</span>
                              </span>
                              <span className={`text-[10px] px-1.5 py-0.5 rounded-sm font-bold tabular-nums ${
                                isSelected ? "bg-white/20 text-white" : "bg-amber-100 text-amber-800"
                              }`}>
                                {catCount}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })()}

          {/* Products Header */}
          <div className="flex-none flex items-center justify-between px-4 py-2">
            <div className="flex items-center gap-2.5">
              <h2 className="text-[17px] font-bold text-gray-600 flex items-center gap-2">
                Products
                <span className="text-[10.5px] font-bold text-amber-800 bg-amber-100/70 border border-amber-200 px-2.5 py-0.5 rounded-sm shadow-2xs">
                  {totalCatalogCount || filtered.length}
                </span>
              </h2>
              {activeCat !== "all" && (
                <button onClick={() => setActiveCat("all")}
                  className="flex items-center gap-1 bg-amber-50 hover:bg-amber-100 border border-amber-200 text-amber-800 font-bold text-[11px] px-3 py-0.5 rounded-sm transition-colors ml-1 shadow-2xs cursor-pointer">
                  View All <ArrowRight size={12} />
                </button>
              )}
            </div>

            <div className="flex items-center gap-2.5">
              <div className="flex items-center gap-1.5 bg-white border border-slate-200 rounded-sm px-2.5 py-1 text-[11.5px] font-semibold text-slate-600 hover:border-amber-400 shadow-2xs transition-all">
                <span className="text-slate-500">Sort by:</span>
                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
                  aria-label="Sort products"
                  className="bg-transparent font-bold text-gray-700 focus:outline-none cursor-pointer pr-1"
                >
                  <option value="popular">Popular</option>
                  <option value="price_asc">Price: Low to High</option>
                  <option value="price_desc">Price: High to Low</option>
                  <option value="stock_desc">Stock: High to Low</option>
                  <option value="name_asc">Name: A to Z</option>
                </select>
              </div>
              <div className="flex items-center gap-0.5 bg-slate-100 p-1 rounded-sm border border-slate-200">
                <button onClick={() => setViewMode("grid")}
                  className={`p-1 rounded-sm transition-all ${
                    viewMode === "grid" ? "bg-amber-700 text-white shadow-2xs" : "text-slate-500 hover:text-gray-600"
                  }`}>
                  <LayoutGrid size={14} />
                </button>
                <button onClick={() => setViewMode("list")}
                  className={`p-1 rounded-sm transition-all ${
                    viewMode === "list" ? "bg-amber-700 text-white shadow-2xs" : "text-slate-500 hover:text-gray-600"
                  }`}>
                  <List size={14} />
                </button>
              </div>
            </div>
          </div>

          {/* Product Grid */}
          <div className="flex-1 min-h-0 overflow-y-auto px-3.5 pb-2"
               style={{ scrollbarWidth: "thin", scrollbarColor: "#fcd34d transparent" }}>
            <div className={`${viewMode === "grid"
              ? "grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-5 2xl:grid-cols-6 gap-2.5"
              : "flex flex-col gap-2"} pb-1`}>
              {filtered.map(p => {
                const isAdding = addedId === p.id;
                const stockRatio = Math.min(100, (p.stock / (p.maxStock || 150)) * 100);
                return (
                  <div key={p.id}
                    onClick={() => addToCart(p)}
                    className={`bg-white rounded-sm border border-slate-200 overflow-hidden cursor-pointer relative group transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md hover:border-amber-400 ${
                      isAdding ? "scale-[1.02] border-amber-500 shadow-sm ring-1 ring-amber-400" : ""
                    } ${viewMode === "list" ? "flex items-center gap-3 p-2.5" : ""}`}>

                    {/* Floating +1 Particle Effect */}
                    {isAdding && (
                      <div className="absolute top-2 right-2 z-30 bg-amber-700 text-white font-bold text-[11px] px-2 py-0.5 rounded-sm shadow-md border border-amber-500 animate-[floatUp_0.6s_ease-out_forwards] pointer-events-none flex items-center gap-0.5">
                        <Sparkles size={10} /> +1
                      </div>
                    )}

                    {/* Badge */}
                    {p.badge && (
                      <div className={`absolute top-2 left-2 z-10 text-[8px] font-bold uppercase px-2 py-0.5 rounded-sm border shadow-2xs ${p.badgeColor}`}>
                        {p.badge}
                      </div>
                    )}

                    {/* Image Area */}
                    {viewMode === "grid" ? (
                      <div className="w-full h-[104px] bg-amber-50/30 flex items-center justify-center relative overflow-hidden group-hover:brightness-105 transition-all">
                        {/* Category Tag Top Right */}
                        <div className="absolute top-2 right-2 z-10 max-w-[100px] truncate text-[8px] font-bold uppercase tracking-wider text-amber-800 bg-white/95 border border-amber-200/80 px-1.5 py-0.5 rounded-sm shadow-2xs">
                          {p.catName || p.cat}
                        </div>
                        {p.imageUrl || p.image ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={assetUrl(p.imageUrl || p.image)}
                            alt={p.name}
                            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                            onError={(e) => {
                              (e.currentTarget as HTMLElement).style.display = "none";
                              const fb = (e.currentTarget as HTMLElement).nextElementSibling as HTMLElement;
                              if (fb) fb.style.display = "flex";
                            }}
                          />
                        ) : null}
                        {/* Disc Fallback */}
                        <div
                          className={`w-13 h-13 rounded-sm bg-white border border-slate-200 shadow-2xs items-center justify-center transition-all ${
                            p.imageUrl || p.image ? "hidden" : "flex"
                          }`}
                        >
                          <span className="text-[34px] leading-none drop-shadow-sm">{p.emoji}</span>
                        </div>
                      </div>
                    ) : (
                      <div className="w-12 h-12 rounded-sm bg-amber-50 flex items-center justify-center flex-none border border-amber-200 overflow-hidden text-2xl shadow-2xs">
                        {p.imageUrl || p.image ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={assetUrl(p.imageUrl || p.image)}
                            alt={p.name}
                            className="w-full h-full object-cover"
                            onError={(e) => {
                              (e.currentTarget as HTMLElement).style.display = "none";
                              const fb = (e.currentTarget as HTMLElement).nextElementSibling as HTMLElement;
                              if (fb) fb.style.display = "inline";
                            }}
                          />
                        ) : null}
                        <span className={p.imageUrl || p.image ? "hidden" : "inline"}>{p.emoji}</span>
                      </div>
                    )}

                    {/* Info */}
                    <div className={viewMode === "grid" ? "p-2.5" : "flex-1 min-w-0"}>
                      <h3 className={`font-bold text-gray-600 leading-tight truncate group-hover:text-amber-950 ${viewMode === "grid" ? "text-[12.5px]" : "text-[13.5px]"}`}>{p.name}</h3>
                      
                      <div className="flex items-center justify-between text-[9.5px] font-semibold text-slate-400 mt-1">
                        <span>{p.unit}</span>
                        <span className="text-amber-700 font-bold flex items-center gap-1">
                          <span className="w-1.5 h-1.5 rounded-full bg-amber-600 inline-block" />
                          {p.stock} in stock
                        </span>
                      </div>

                      {/* Visual Stock Level Progress Bar */}
                      {viewMode === "grid" && (
                        <div className="w-full h-1.5 bg-slate-100 rounded-sm overflow-hidden mt-1.5 flex">
                          <div className={`h-full rounded-sm transition-all duration-300 ${
                            stockRatio > 50 ? "bg-amber-600" : stockRatio > 20 ? "bg-amber-500" : "bg-rose-500"
                          }`} style={{ width: `${Math.max(12, stockRatio)}%` }} />
                        </div>
                      )}

                      {viewMode === "grid" ? (
                        <div className="flex items-center justify-between mt-2 pt-1.5 border-t border-slate-100">
                          <div className="bg-amber-50 border border-amber-200 text-amber-900 px-2 py-0.5 rounded-sm text-[13px] font-bold shadow-2xs">
                            ৳ {p.price.toFixed(2)}
                          </div>
                          <button onClick={(e) => { e.stopPropagation(); addToCart(p); }}
                            title="Add to Cart"
                            className="w-7 h-7 rounded-sm bg-amber-700 hover:bg-amber-800 active:scale-95 text-white flex items-center justify-center transition-all shadow-2xs flex-none">
                            <Plus size={14} strokeWidth={2.5} />
                          </button>
                        </div>
                      ) : (
                        <div className="flex items-center gap-3 mt-1">
                          <span className="bg-amber-50 border border-amber-200 text-amber-900 px-2 py-0.5 rounded-sm text-[13px] font-bold shadow-2xs">৳ {p.price.toFixed(2)}</span>
                          <button onClick={(e) => { e.stopPropagation(); addToCart(p); }}
                            title="Add to Cart"
                            className="ml-auto w-7 h-7 rounded-sm bg-amber-700 hover:bg-amber-800 active:scale-95 text-white flex items-center justify-center transition-all shadow-2xs flex-none">
                            <Plus size={14} strokeWidth={2.5} />
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {totalCatalogPages > 1 && (
              <div className="mt-3 pt-2.5 pb-1 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
                <span className="font-medium">
                  Showing {filtered.length} of {totalCatalogCount} products (Page {catalogPage} of {totalCatalogPages})
                </span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => fetchProducts(Math.max(1, catalogPage - 1), search)}
                    disabled={catalogPage <= 1}
                    className="px-2.5 py-1 rounded-sm border border-slate-200 bg-white font-semibold hover:bg-amber-50 hover:border-amber-300 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                  >
                    Prev
                  </button>
                  {Array.from({ length: Math.min(totalCatalogPages, 7) }, (_, i) => {
                    const pNum = totalCatalogPages <= 7 ? i + 1 : Math.max(1, Math.min(totalCatalogPages - 6, catalogPage - 3)) + i;
                    return (
                      <button
                        key={pNum}
                        type="button"
                        onClick={() => fetchProducts(pNum, search)}
                        className={`w-7 h-7 rounded-sm border text-xs font-bold cursor-pointer ${
                          pNum === catalogPage
                            ? "bg-amber-700 text-white border-amber-700"
                            : "bg-white text-slate-700 border-slate-200 hover:bg-amber-50 hover:border-amber-300"
                        }`}
                      >
                        {pNum}
                      </button>
                    );
                  })}
                  <button
                    type="button"
                    onClick={() => fetchProducts(Math.min(totalCatalogPages, catalogPage + 1), search)}
                    disabled={catalogPage >= totalCatalogPages}
                    className="px-2.5 py-1 rounded-sm border border-slate-200 bg-white font-semibold hover:bg-amber-50 hover:border-amber-300 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                  >
                    Next
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Action Buttons (Wired to real system routes & actions) */}
          <div className="relative flex-none flex items-center gap-2 px-3.5 py-2 bg-[#fffbf2] border-t border-amber-100">
            <div className="flex-1 flex items-center gap-2 overflow-x-auto" style={{ scrollbarWidth: "none" }}>
              {ACTION_BTNS.map(btn => {
                const isRecall = btn.id === "recall" || btn.id === "hold";
                const isCreditActive = btn.id === "credit" && payMethod === "credit";
                const isFilled = btn.label === "New Sale" || isRecall;
                return (
                  <button
                    key={btn.id}
                    type="button"
                    onClick={() => {
                      if (btn.id === "customer") {
                        setCustModalTab("add");
                        setShowCustModal(true);
                      } else if (btn.id === "sale") {
                        setCart([]);
                        setPayMethod("cash");
                        setSelectedCust("walkin");
                        setSearch("");
                        searchInputRef.current?.focus();
                        triggerToast("Ready for a new sale", "info");
                      } else if (btn.id === "order") {
                        router.push("/sales/orders");
                      } else if (btn.id === "quote") {
                        router.push("/sales/quotations");
                      } else if (btn.id === "credit") {
                        setPayMethod("credit");
                        if (cart.length > 0) {
                          setShowCheckoutModal(true);
                        } else {
                          triggerToast("Payment mode set to Credit Sale", "info");
                        }
                      } else if (isRecall) {
                        setShowHoldModal(true);
                      } else if (btn.id === "wh") {
                        router.push("/warehouses");
                      } else if (btn.id === "reports") {
                        router.push("/reports");
                      }
                    }}
                    className={`flex-1 min-w-[92px] h-[36px] flex items-center justify-center gap-1.5 px-2.5 active:scale-[0.98] border rounded-sm text-[11.5px] font-bold transition-all whitespace-nowrap shadow-2xs cursor-pointer ${
                      isCreditActive
                        ? "bg-amber-700 border-amber-700 text-white"
                        : isRecall && heldSales.length > 0
                          ? "bg-amber-50 hover:bg-amber-100 border-amber-300 text-amber-950"
                          : "bg-white hover:bg-amber-50 border-amber-200/80 text-amber-950"
                    }`}
                  >
                    {isFilled ? (
                      <span className={`w-5 h-5 rounded-sm flex items-center justify-center flex-none text-white ${
                        isRecall ? "bg-amber-600" : "bg-amber-700"
                      }`}>
                        <btn.Icon size={11} strokeWidth={2.5} />
                      </span>
                    ) : (
                      <btn.Icon size={14} className={isCreditActive ? "text-white flex-none" : "text-amber-700 flex-none"} />
                    )}
                    <span>{btn.label}</span>
                    {isRecall && heldSales.length > 0 && (
                      <span className="ml-0.5 bg-amber-600 text-white rounded-sm px-1.5 py-0.2 text-[9.5px] font-bold">
                        {heldSales.length}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            <div ref={actionMoreRef} className="relative flex-none">
              <button
                type="button"
                onClick={() => setShowMoreMenu(prev => !prev)}
                title="More POS & System Modules"
                className={`h-[36px] px-3 border rounded-sm transition-all flex items-center justify-center shadow-2xs cursor-pointer ${
                  showMoreMenu
                    ? "bg-amber-700 border-amber-700 text-white"
                    : "bg-white hover:bg-amber-50 border-amber-200/80 text-amber-700"
                }`}
              >
                <MoreHorizontal size={16} />
              </button>

              {showMoreMenu && (
                <div className="absolute right-0 bottom-11 z-40 w-52 rounded-sm border border-amber-200 bg-white shadow-xl p-1.5 space-y-0.5 text-xs font-semibold text-slate-700">
                  {[
                    { label: "Held Orders Queue", href: "/pos/holds" },
                    { label: "Invoices & Receipts", href: "/invoices" },
                    { label: "Product Catalog", href: "/products" },
                    { label: "Manufacturing Hub", href: "/manufacturing" },
                    { label: "Customer Display", href: "/customer-display" },
                    { label: "Printers & Hardware", href: "/hardware" },
                  ].map(item => (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={() => setShowMoreMenu(false)}
                      className="flex items-center justify-between px-3 py-2 rounded-sm hover:bg-amber-50 hover:text-amber-900 transition-colors"
                    >
                      <span>{item.label}</span>
                      <ChevronRight size={13} className="text-slate-400" />
                    </Link>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* ── LEFT PANEL FOOTER ───────────────────────────────────────────── */}
          <div className="flex-none p-2 bg-[#fffbeb] border-t border-amber-100 flex items-center gap-1.5 overflow-x-auto"
               style={{ scrollbarWidth: "none" }}>
            {FOOTER_BTNS.map(btn => (
              <button
                key={btn.id}
                type="button"
                onClick={() => {
                  if (btn.id === "quick_sale") {
                    if (cart.length > 0) setShowCheckoutModal(true);
                    else {
                      searchInputRef.current?.focus();
                      triggerToast("Add products first for Quick Sale (F9)", "info");
                    }
                  } else if (btn.id === "sales_order") {
                    router.push("/sales/orders");
                  } else if (btn.id === "quotation") {
                    router.push("/sales/quotations");
                  } else if (btn.id === "customer_modal") {
                    setCustModalTab("view");
                    setShowCustModal(true);
                  } else if (btn.id === "warehouse") {
                    router.push("/warehouses");
                  } else if (btn.id === "credit") {
                    router.push("/credit");
                  } else if (btn.id === "commission") {
                    router.push("/commission");
                  } else if (btn.id === "delivery") {
                    router.push("/delivery");
                  }
                }}
                className="flex-1 min-w-[88px] h-[36px] flex items-center gap-1.5 px-2.5 bg-[#fef3c7]/80 hover:bg-[#fde68a] active:scale-[0.98] text-amber-950 rounded-sm transition-all border border-amber-200/70 whitespace-nowrap shadow-2xs cursor-pointer"
              >
                <btn.Icon size={14} className="text-amber-700 flex-none" />
                <div className="text-left leading-none">
                  <div className="text-[10.5px] font-bold text-amber-950 mb-0.5">{btn.label}</div>
                  <div className="text-[9px] font-semibold text-amber-700/85">({btn.key})</div>
                </div>
              </button>
            ))}

            {/* Live Connectivity Status Pill */}
            <div className="flex-none h-[36px] flex items-center gap-2 px-3 bg-[#fef3c7]/80 rounded-sm border border-amber-200/70 whitespace-nowrap ml-auto shadow-2xs">
              <span
                className={`w-2 h-2 rounded-full flex-none ${
                  isOnline ? "bg-emerald-500 shadow-[0_0_6px_#10b981]" : "bg-rose-500"
                }`}
              />
              <div className="text-left leading-none">
                <div className="text-[10.5px] font-bold text-amber-950 mb-0.5">
                  {isOnline ? "Online" : "Offline"}
                </div>
                <div className="text-[9px] font-semibold text-amber-700/85">
                  {isOnline ? "Synced" : "Local"}
                </div>
              </div>
            </div>
          </div>

        </div>

        {/* ── RIGHT CART PANEL (30%) ─────────────────────────────────────────── */}
        <div className="w-[30%] min-w-[350px] flex-none flex flex-col bg-white rounded-sm border border-slate-200 shadow-2xs overflow-hidden">

          {/* Cart Header */}
          <div className="flex-none px-3.5 py-3 flex items-center justify-between border-b border-slate-200 bg-white">
            <div className="flex items-center gap-2.5">
              <div className="w-8.5 h-8.5 rounded-sm bg-amber-50 border border-amber-200 flex items-center justify-center flex-none shadow-2xs">
                <ShoppingCart size={16} className="text-amber-700" />
              </div>
              <div>
                <div className="text-[13px] font-bold text-gray-600 leading-tight flex items-center gap-1.5">
                  Current Sale
                  <span className="w-1.5 h-1.5 rounded-full bg-amber-600 inline-block" />
                </div>
                <div className="text-[10px] font-mono font-bold text-slate-400">
                  {lastInvoiceNo ? `Last: ${lastInvoiceNo}` : `Order #${String(todayOrders + 1).padStart(4, "0")}`}
                </div>
              </div>
            </div>
            <div className="flex gap-1.5">
              <button onClick={() => setShowHoldModal(true)}
                title="Recall held bills (F7)"
                className="flex items-center gap-1 px-2.5 py-1 bg-amber-50 border border-amber-200 text-amber-900 text-[11px] font-bold rounded-sm hover:bg-amber-100 transition-all shadow-2xs cursor-pointer">
                <RotateCcw size={11} className="text-amber-700" /> Recall
                {heldSales.length > 0 && (
                  <span className="ml-1 bg-amber-600 text-white rounded-sm px-1.5 py-0.2 text-[9px] font-bold">
                    {heldSales.length}
                  </span>
                )}
              </button>
              <button onClick={() => {
                  if (cart.length > 0) { setCart([]); triggerToast("Cart cleared", "info"); }
                }}
                className="flex items-center gap-1 px-2.5 py-1 bg-rose-50 border border-rose-200 text-rose-700 text-[11px] font-bold rounded-sm hover:bg-rose-100 transition-all shadow-2xs cursor-pointer">
                <X size={11} /> Clear
              </button>
            </div>
          </div>

          {/* Cart Table Head */}
          <div className="flex-none grid px-3 py-2 border-b border-slate-100 bg-slate-100/70"
               style={{ gridTemplateColumns: "1fr 72px 60px 52px 64px 20px" }}>
            {["Item","Qty","Price","Disc","Total",""].map((h, i) => (
              <div key={i} className={`text-[9.5px] font-extrabold text-slate-400 uppercase tracking-wider ${i >= 2 ? "text-right" : ""} ${i === 1 ? "text-center" : ""}`}>{h}</div>
            ))}
          </div>

          {/* Cart Items */}
          <div className="flex-1 min-h-0 overflow-y-auto"
               style={{ scrollbarWidth: "thin", scrollbarColor: "#fcd34d transparent" }}>
            {cart.map(item => {
              const total = lineTotal(item);
              return (
                <div key={item.id}
                  className="grid items-center px-3 py-2 hover:bg-amber-50/50 border-b border-slate-50 group transition-all"
                  style={{ gridTemplateColumns: "1fr 72px 60px 52px 64px 20px" }}>
                  {/* Item */}
                  <div className="flex items-center gap-2 min-w-0 pr-1">
                    <div className="w-8 h-8 rounded-sm bg-amber-50 border border-amber-100 flex items-center justify-center flex-none text-[16px] shadow-2xs overflow-hidden">
                      {item.imageUrl || item.image ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={assetUrl(item.imageUrl || item.image)}
                          alt={item.name}
                          className="w-full h-full object-cover"
                          onError={(e) => {
                            (e.currentTarget as HTMLElement).style.display = "none";
                            const fb = (e.currentTarget as HTMLElement).nextElementSibling as HTMLElement;
                            if (fb) fb.style.display = "inline";
                          }}
                        />
                      ) : null}
                      <span className={item.imageUrl || item.image ? "hidden" : "inline"}>{item.emoji}</span>
                    </div>
                    <div className="min-w-0">
                      <div className="text-[11px] font-bold text-gray-600 truncate leading-tight">{item.name}</div>
                      <div className="text-[9.5px] text-slate-400 font-medium">{item.unit}</div>
                    </div>
                  </div>
                  {/* Qty */}
                  <div className="flex items-center justify-center gap-1">
                    <button onClick={() => updQty(item.id, -1)}
                      className="w-5 h-5 rounded-sm bg-slate-100 flex items-center justify-center hover:bg-amber-200 text-gray-600 active:scale-95 transition-all">
                      <Minus size={9} />
                    </button>
                    <span className="w-4 text-center text-[11.5px] font-bold text-gray-600">{item.qty}</span>
                    <button onClick={() => updQty(item.id, 1)}
                      className="w-5 h-5 rounded-sm bg-slate-100 flex items-center justify-center hover:bg-amber-200 text-gray-600 active:scale-95 transition-all">
                      <Plus size={9} />
                    </button>
                  </div>
                  {/* Price */}
                  <div className="text-right text-[10.5px] font-semibold text-slate-600">৳ {item.price.toFixed(2)}</div>
                  {/* Discount */}
                  <div className="text-right">
                    {item.discount > 0
                      ? <span className="text-[9px] font-bold text-amber-700 bg-amber-50 border border-amber-200 px-1 py-0.5 rounded-sm shadow-2xs">{item.discount}%</span>
                      : <span className="text-[10px] text-slate-300">—</span>}
                  </div>
                  {/* Total */}
                  <div className="text-right text-[11px] font-bold text-gray-600">৳ {total.toFixed(2)}</div>
                  {/* Remove */}
                  <button onClick={() => remItem(item.id)}
                    className="w-5 h-5 flex items-center justify-center text-slate-300 hover:text-rose-600 hover:bg-rose-50 rounded-sm transition-all opacity-0 group-hover:opacity-100">
                    <X size={11} />
                  </button>
                </div>
              );
            })}

            {cart.length === 0 && (
              <div className="flex flex-col items-center justify-center py-12 px-4 text-center">
                <div className="w-12 h-12 rounded-sm bg-amber-50 flex items-center justify-center text-amber-600 mb-2 border border-amber-100">
                  <ShoppingCart size={22} strokeWidth={1.5} />
                </div>
                <h4 className="text-xs font-bold text-gray-600">Cart is Empty</h4>
                <p className="text-[10px] text-slate-400 mt-0.5 max-w-[180px]">Click any product card to start building this sale.</p>
              </div>
            )}
          </div>

          {/* Summary Box */}
          <div className="flex-none border-t border-slate-200 px-3.5 pt-2.5 pb-2 bg-white">
            <div className="space-y-1.5">
              <div className="flex justify-between text-[12px]">
                <span className="text-slate-500 font-medium">Subtotal</span>
                <span className="font-bold text-gray-600">{fmt(subtotal)}</span>
              </div>
              <div className="flex justify-between text-[12px]">
                <span className="text-slate-500 font-medium">Discount</span>
                <span className="font-bold text-rose-500">- {fmt(discAmt)}</span>
              </div>
              <div className="flex justify-between text-[12px]">
                <span className="text-slate-500 font-medium">VAT ({effectiveVatPct}%)</span>
                <span className="font-bold text-gray-600">{fmt(vatAmt)}</span>
              </div>
            </div>
            <div className="flex justify-between items-center pt-2 mt-2 border-t border-dashed border-amber-200 bg-amber-50/80 -mx-3.5 px-3.5 py-2">
              <span className="text-[14.5px] font-bold text-amber-950">Grand Total</span>
              <span className="text-[22px] font-bold text-amber-800 tracking-tight">
                ৳ {grandTotal.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </span>
            </div>
          </div>

          {/* Customer Selection Row */}
          <div className="flex-none px-3.5 py-2 flex items-center gap-2 border-t border-slate-100 bg-white">
            <select
              value={selectedCust}
              onChange={e => setSelectedCust(e.target.value)}
              className="flex-1 appearance-none bg-slate-50 border border-slate-200 rounded-sm px-3 py-1.5 text-[11.5px] font-semibold text-gray-600 outline-none cursor-pointer hover:border-amber-300 transition-colors shadow-2xs">
              {customers.map(c => (
                <option key={c.id} value={c.id}>
                  {c.name} {c.phone ? `(${c.phone})` : ""}
                </option>
              ))}
            </select>
            <button onClick={() => { setCustModalTab("add"); setShowCustModal(true); }}
              className="flex-none flex items-center gap-1 border border-amber-200 rounded-sm px-3 py-1.5 text-[11px] font-bold text-amber-700 hover:bg-amber-50 transition-colors shadow-2xs bg-white whitespace-nowrap cursor-pointer">
              <UserPlus size={12} /> Add
            </button>
          </div>

          {/* Payment Methods Grid */}
          <div className="flex-none px-3.5 pb-2.5 grid grid-cols-3 gap-1.5 bg-white">
            {PAYMENT_METHODS.map(pm => {
              const active = payMethod === pm.key;
              return (
                <button key={pm.key} onClick={() => setPayMethod(pm.key)}
                  className={`flex items-center justify-center gap-1.5 h-[34px] px-2 rounded-sm text-[10.5px] font-bold border transition-all ${
                    active
                      ? "bg-amber-700 border-amber-700 text-white shadow-2xs"
                      : "bg-slate-50 border-slate-200 hover:border-amber-300 hover:bg-amber-50/50 text-gray-600"
                  }`}>
                  <pm.Icon size={12} className={active ? "text-white" : pm.color} />
                  <span className="truncate">{pm.label}</span>
                </button>
              );
            })}
          </div>

          {/* ── RIGHT PANEL FOOTER (HOLD ON LEFT & PROCESS SALE ON RIGHT) ────── */}
          <div className="flex-none p-3 bg-slate-50 border-t border-slate-200 flex items-center gap-2.5">
            {/* Hold Button on the left */}
            <button
              type="button"
              onClick={handleQuickHold}
              disabled={cart.length === 0}
              title="Hold Current Order (F7)"
              className="flex items-center justify-center gap-1.5 px-4 py-3 rounded-sm border border-amber-300 bg-amber-50 hover:bg-amber-100 active:scale-95 text-amber-950 font-bold text-[12.5px] transition-all shadow-2xs disabled:opacity-40 disabled:cursor-not-allowed shrink-0">
              <Pause size={15} className="text-amber-700" />
              <span>Hold</span>
              <span className="text-[10px] opacity-60 font-semibold">(F7)</span>
            </button>

            {/* Process Sale Button on the right */}
            <button
              type="button"
              onClick={() => {
                if (cart.length > 0) setShowCheckoutModal(true);
                else triggerToast("Please add items to cart first!", "info");
              }}
              disabled={cart.length === 0}
              className="flex-1 flex items-center justify-between bg-amber-700 hover:bg-amber-800 text-white rounded-sm px-4 py-3 transition-all active:scale-[0.98] group relative shadow-2xs disabled:opacity-40 disabled:cursor-not-allowed">
              <div className="flex items-center gap-2.5 relative z-10">
                <div className="w-8 h-8 rounded-sm bg-white/20 flex items-center justify-center">
                  <Printer size={16} />
                </div>
                <div className="text-left">
                  <div className="text-[13.5px] font-bold leading-tight tracking-wide">Process Sale</div>
                  <div className="text-[10px] font-semibold opacity-90">Shortcut Key (F9)</div>
                </div>
              </div>
              <div className="flex items-center gap-1.5 relative z-10">
                <span className="text-[14px] font-bold tabular-nums">৳{grandTotal.toFixed(2)}</span>
                <ArrowRight size={18} className="group-hover:translate-x-1 transition-transform" />
              </div>
            </button>
          </div>

        </div>
      </div>

      {/* ═══ RECALL / HELD BILLS MODAL ═══════════════════════════════════════ */}
      <CustomModal open={showHoldModal} onClose={() => setShowHoldModal(false)} title="Recall Held Orders" size="xl">
        <div className="space-y-4">
          <div className="p-3 bg-amber-50 border border-amber-100 rounded-sm">
            <h4 className="text-xs font-bold text-amber-950 mb-1">Hold Current Order</h4>
            <p className="text-xs text-amber-700/80 mb-2">Save current cart items to resume later.</p>
            <div className="flex gap-2">
              <input
                value={holdNote}
                onChange={e => setHoldNote(e.target.value)}
                placeholder="Enter order note (e.g. Table 4, Phone Order)..."
                className="flex-1 px-3 py-2 text-xs border border-amber-200 rounded-sm outline-none focus:border-amber-500 bg-white"
              />
              <CustomButton themeColor="amber" onClick={handleHoldSale} disabled={cart.length === 0}>
                Hold Cart
              </CustomButton>
            </div>
          </div>
          <div className="flex items-center justify-between p-3.5 bg-amber-50/80 border border-amber-200 rounded-sm gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-9 h-9 rounded-sm bg-amber-100 flex items-center justify-center text-amber-800 flex-none">
                <RotateCcw size={18} />
              </div>
              <div className="min-w-0">
                <h4 className="text-xs font-bold text-amber-950 leading-tight">Held Orders Directory</h4>
                <p className="text-[11px] text-amber-700/80 mt-0.5 truncate">Click &quot;Recall&quot; to restore any held bill into the active cart.</p>
              </div>
            </div>
            <span className="text-xs font-bold bg-amber-200 text-amber-900 px-3.5 py-1 rounded-sm whitespace-nowrap shrink-0 shadow-2xs">
              {heldSales.length} on hold
            </span>
          </div>

          <div>
            {heldSales.length === 0 ? (
              <div className="py-10 text-center bg-slate-50 rounded-sm border border-dashed border-slate-200 flex flex-col items-center justify-center">
                <Pause size={32} className="text-slate-300 mb-2" />
                <p className="text-xs font-bold text-slate-600">No held orders found</p>
                <p className="text-[11px] text-slate-400 mt-0.5">Use the &quot;Hold (F7)&quot; button next to Process Sale to hold active transactions.</p>
              </div>
            ) : (
              <div className="space-y-2.5 max-h-[380px] overflow-y-auto pr-1">
                {heldSales.map(h => {
                  const displayHoldNo = h.holdNo || (h.id.startsWith("h_") ? `#HOLD-${h.id.slice(-4)}` : `#HOLD-${h.id.slice(0, 6).toUpperCase()}`);
                  return (
                    <div key={h.id} className="flex items-center justify-between p-3.5 bg-white border border-slate-200 rounded-sm hover:border-amber-400 transition-all gap-3">
                      <div className="space-y-1 min-w-0 flex-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-xs font-bold text-gray-600 font-mono tracking-tight whitespace-nowrap">{displayHoldNo}</span>
                          <span className="text-[10px] font-semibold text-amber-800 bg-amber-50 px-2 py-0.5 rounded-sm border border-amber-100 whitespace-nowrap truncate max-w-[200px]">
                            {h.note || "Held Order"}
                          </span>
                        </div>
                        <div className="text-[11px] text-slate-400 whitespace-nowrap">
                          {h.items.length} Items ({h.items.reduce((s, i) => s + i.qty, 0)} pcs) • Saved at {h.time}
                        </div>
                        <div className="text-xs font-bold text-amber-900">
                          ৳{Number(h.total || 0).toFixed(2)}
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          onClick={() => removeHeldSale(h.id)}
                          title="Delete Hold"
                          className="p-2 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-sm transition-all"
                        >
                          <Trash2 size={15} />
                        </button>
                        <button
                          onClick={() => restoreHeldSale(h)}
                          className="flex items-center gap-1.5 px-4 py-2 bg-amber-700 hover:bg-amber-800 text-white text-xs font-bold rounded-sm transition-all shadow-2xs active:scale-95 whitespace-nowrap"
                        >
                          <RotateCcw size={13} />
                          Recall Order
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </CustomModal>

      {/* ═══ CUSTOMER MANAGEMENT MODAL ═══════════════════════════════════════ */}
      <CustomModal open={showCustModal} onClose={() => setShowCustModal(false)} title="Customer Directory & Management" size="md">
        <div className="space-y-4">

          {/* Tab Navigation Buttons */}
          <div className="flex border-b border-amber-100 gap-2">
            <button
              type="button"
              onClick={() => setCustModalTab("view")}
              className={`flex items-center gap-1.5 px-4 py-2 text-xs font-bold border-b-2 transition-all ${
                custModalTab === "view"
                  ? "border-amber-700 text-amber-900 bg-amber-50/80 rounded-t-sm"
                  : "border-transparent text-slate-500 hover:text-gray-600"
              }`}>
              <User size={14} className="text-amber-700" />
              View Customers ({customers.length})
            </button>
            <button
              type="button"
              onClick={() => setCustModalTab("add")}
              className={`flex items-center gap-1.5 px-4 py-2 text-xs font-bold border-b-2 transition-all ${
                custModalTab === "add"
                  ? "border-amber-700 text-amber-900 bg-amber-50/80 rounded-t-sm"
                  : "border-transparent text-slate-500 hover:text-gray-600"
              }`}>
              <UserPlus size={14} className="text-amber-700" />
              Add Customer
            </button>
          </div>

          {/* TAB 1: VIEW & SEARCH CUSTOMERS */}
          {custModalTab === "view" && (
            <div className="space-y-3">
              {/* Search Bar */}
              <div className="relative">
                <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
                <input
                  value={custSearchQuery}
                  onChange={e => setCustSearchQuery(e.target.value)}
                  placeholder="Search customer by name or phone number..."
                  className="w-full h-9 pl-9 pr-8 text-xs font-medium border border-amber-200 rounded-sm outline-none focus:border-amber-500 focus:ring-1 focus:ring-amber-500/20 bg-white"
                />
                {custSearchQuery && (
                  <button onClick={() => setCustSearchQuery("")} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600">
                    <X size={13} />
                  </button>
                )}
              </div>

              {/* Customer Cards List */}
              <div className="space-y-2 max-h-[290px] overflow-y-auto pr-1" style={{ scrollbarWidth: "thin" }}>
                {customers
                  .filter(c =>
                    c.name.toLowerCase().includes(custSearchQuery.toLowerCase()) ||
                    (c.phone && c.phone.includes(custSearchQuery))
                  )
                  .map(c => {
                    const isSelected = selectedCust === c.id;
                    return (
                      <div key={c.id} className={`flex items-center justify-between p-3 rounded-sm border transition-all ${
                        isSelected
                          ? "bg-amber-50/90 border-amber-300 shadow-2xs ring-1 ring-amber-400/50"
                          : "bg-slate-50/70 border-slate-200 hover:bg-amber-50/40 hover:border-amber-200"
                      }`}>
                        <div className="min-w-0 pr-2">
                          <div className="flex items-center gap-1.5">
                            <span className="text-xs font-bold text-gray-600">{c.name}</span>
                            {isSelected && (
                              <span className="text-[9px] font-bold text-amber-800 bg-amber-100 border border-amber-200 px-1.5 py-0.2 rounded-sm">
                                Selected
                              </span>
                            )}
                          </div>
                          <div className="flex flex-wrap items-center gap-3 text-[10.5px] text-slate-500 mt-0.5 font-medium">
                            {c.phone && <span>📞 {c.phone}</span>}
                            {c.email && <span>✉️ {c.email}</span>}
                            {c.address && <span className="truncate max-w-[180px]">📍 {c.address}</span>}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedCust(c.id);
                            setShowCustModal(false);
                            triggerToast(`Selected ${c.name}`);
                          }}
                          className={`px-3 py-1.5 text-xs font-bold rounded-sm transition-all flex-none ${
                            isSelected
                              ? "bg-amber-700 text-white shadow-2xs"
                              : "bg-white border border-slate-300 text-gray-600 hover:bg-amber-600 hover:text-white hover:border-amber-600"
                          }`}>
                          {isSelected ? "Active" : "Select"}
                        </button>
                      </div>
                    );
                  })}

                {customers.filter(c =>
                  c.name.toLowerCase().includes(custSearchQuery.toLowerCase()) ||
                  (c.phone && c.phone.includes(custSearchQuery))
                ).length === 0 && (
                  <div className="py-8 text-center text-xs text-slate-400">
                    No customer matching &quot;{custSearchQuery}&quot; found.
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 2: ADD NEW CUSTOMER FORM */}
          {custModalTab === "add" && (
            <form onSubmit={handleAddCustomer} className="space-y-3">
              <CustomInput
                label="Customer Name *"
                placeholder="e.g. Abul Kalam"
                value={newCustName}
                onChange={e => setNewCustName(e.target.value)}
                required
              />
              <CustomInput
                label="Phone Number"
                placeholder="e.g. 01700000000"
                value={newCustPhone}
                onChange={e => setNewCustPhone(e.target.value)}
              />
              <CustomInput
                label="Email Address"
                placeholder="e.g. customer@example.com"
                type="email"
                value={newCustEmail}
                onChange={e => setNewCustEmail(e.target.value)}
              />
              <CustomInput
                label="Address"
                placeholder="e.g. House 12, Road 4, Dhanmondi, Dhaka"
                value={newCustAddress}
                onChange={e => setNewCustAddress(e.target.value)}
              />

              <div className="grid grid-cols-2 gap-2 pt-2">
                <CustomButton variant="outline" fullWidth onClick={() => setShowCustModal(false)} type="button">
                  Cancel
                </CustomButton>
                <CustomButton themeColor="amber" fullWidth type="submit">
                  Save Customer
                </CustomButton>
              </div>
            </form>
          )}

        </div>
      </CustomModal>


      {/* ═══ PAYMENT CHECKOUT MODAL ══════════════════════════════════════════ */}
      <PaymentCheckoutModal
        open={showCheckoutModal}
        onClose={() => !submitting && setShowCheckoutModal(false)}
        total={grandTotal}
        subtotal={subtotal}
        totalDiscount={discAmt}
        vatAmount={vatAmt}
        itemCount={cart.reduce((s, i) => s + i.qty, 0)}
        customerName={activeCustomerObj?.name || "Walk-in Customer"}
        cashierName={user?.name || "Admin"}
        payMethod={(payMethod === "due" ? "CREDIT" : payMethod === "other" ? "BANK" : payMethod.toUpperCase()) as CheckoutPayMethod}
        onChangePayMethod={(m) => setPayMethod(m === "BANK" ? "other" : m.toLowerCase())}
        onConfirm={(cashTendered, printReceipt) => {
          void handleConfirmSale(cashTendered, printReceipt);
        }}
        submitting={submitting}
      />

      {/* ═══ THERMAL RECEIPT & INVOICE MODAL ═════════════════════════════════ */}
      {saleResult && (
        <CustomModal
          open={!!saleResult}
          onClose={() => {
            setSaleResult(null);
            setCompletedSnapshot([]);
          }}
          title="Sale Invoice & Receipt"
          subtitle={`Invoice ${saleResult.invoiceNo}`}
          icon={<Receipt size={18} />}
          size="md"
          themeColor="amber"
        >
          <ReceiptModal
            result={saleResult}
            cart={completedSnapshot.map((i) => ({
              id: i.id,
              sku: i.sku,
              productId: i.id,
              name: i.name,
              qty: i.qty,
              unitPrice: i.price,
              lineTotal: i.price * i.qty * (1 - (i.discount || 0) / 100),
              taxRate: i.taxRate ?? systemTaxRate,
            }))}
            payments={[
              {
                method: payMethod === "due" ? "CREDIT" : payMethod === "other" ? "BANK" : payMethod.toUpperCase(),
                amount: saleResult.tenderedAmount || saleResult.paidTotal || saleResult.total,
              },
            ]}
            cashierName={user?.name || "Admin"}
            customerName={saleResult.customerName || activeCustomerObj?.name || "Walk-in Customer"}
            onNewSale={() => {
              setSaleResult(null);
              setCompletedSnapshot([]);
            }}
          />
        </CustomModal>
      )}

    </div>
  );
}
