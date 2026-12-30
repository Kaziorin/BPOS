"use client";

import React, { useState, useEffect, useRef, useCallback, useMemo } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { assetUrl, resolveCategoryEmoji } from "@/lib/assets";
import {
  Search, ChevronDown, ChevronRight, MoreHorizontal,
  Plus, Minus, X, Pause, Printer, DollarSign, CreditCard,
  Smartphone, Receipt, Clock, LayoutGrid, List,
  UserPlus, ShoppingBag, FileText, Tag, Landmark,
  BarChart2, Truck, Star, ShoppingCart, ArrowRight, ArrowLeft,
  User, Check, Sparkles, RefreshCw, Zap, ShieldCheck, Maximize, Minimize,
  Banknote, CheckCircle2, Building2, TrendingUp, ClipboardList, Bell,
  PauseCircle, RotateCcw, BookOpen, Users, Brain, Store, Calculator,
  ChevronLeft, Gift,
} from "lucide-react";
import { CustomModal, CustomButton, CustomInput, CustomSelect, CustomSwitch } from "@/components/custom";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { LanguageToggle } from "@/lib/i18n";
import { useBarcodeScanner, playScanErrorBeep } from "@/lib/useBarcodeScanner";
import { PosBrandLogo } from "@/components/pos/PosBrandLogo";
import { ReceiptModal } from "../../retail-pos/ReceiptModal";
import type { SaleResult, PaymentLine } from "../../retail-pos/pos-types";
import { getActiveIntlLocale, getCurrencySymbol } from "@/lib/format";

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
  badge: string;
  badgeColor: string;
  emoji: string;
  bgGradient: string;
  sku: string;
  barcode?: string;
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
  { id: "hold",     label: "Hold Bill",    Icon: Pause,      color: "text-amber-700" },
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
  { key: "card",   label: "Card / POS",     Icon: CreditCard,     color: "text-slate-700"   },
  { key: "mobile", label: "bKash/Nagad",    Icon: Smartphone,     color: "text-pink-600"    },
  { key: "credit", label: "Credit Sale",    Icon: Receipt,        color: "text-amber-700"   },
  { key: "due",    label: "Partial Due",    Icon: Clock,          color: "text-amber-600"   },
  { key: "other",  label: "Other",          Icon: MoreHorizontal, color: "text-slate-500"   },
];

type CartItem = Product & { qty: number; discount: number };
type HeldSale = { id: string; holdNo?: string; time: string; note: string; items: CartItem[]; total: number };
type BakeryCheckoutMethod = "CASH" | "CARD" | "MFS" | "BANK" | "CREDIT" | "DUE";

const BAKERY_CHECKOUT_METHODS: { id: BakeryCheckoutMethod; label: string; Icon: React.ElementType }[] = [
  { id: "CASH", label: "Cash", Icon: Banknote },
  { id: "CARD", label: "Card / POS", Icon: CreditCard },
  { id: "MFS", label: "Mobile Banking", Icon: Smartphone },
  { id: "CREDIT", label: "Credit Sale", Icon: Receipt },
  { id: "DUE", label: "Partial Due", Icon: Clock },
  { id: "BANK", label: "Bank / Other", Icon: Building2 },
];

const mapPanelMethodToModal = (m: string): BakeryCheckoutMethod => {
  if (m === "card") return "CARD";
  if (m === "mobile") return "MFS";
  if (m === "credit") return "CREDIT";
  if (m === "due") return "DUE";
  if (m === "other") return "BANK";
  return "CASH";
};

const mapModalMethodToPanel = (m: BakeryCheckoutMethod): string => {
  if (m === "CARD") return "card";
  if (m === "MFS") return "mobile";
  if (m === "CREDIT") return "credit";
  if (m === "DUE") return "due";
  if (m === "BANK") return "other";
  return "cash";
};

// ─── COMPONENT ────────────────────────────────────────────────────────────────
export default function BakeryTerminalPage() {
  const router = useRouter();
  const { user } = useAuth();
  const [activeCat, setActiveCat]           = useState("all");
  const [search, setSearch]                 = useState("");
  const [sortBy, setSortBy]                 = useState<"popular"|"price_asc"|"price_desc"|"stock_desc"|"name_asc">("popular");
  const [cart, setCart]                     = useState<CartItem[]>([]);
  const [payMethod, setPayMethod]           = useState("cash");
  const [viewMode, setViewMode]             = useState<"grid"|"list">("grid");
  const [lowStockOnly, setLowStockOnly]     = useState(false);
  const [addedId, setAddedId]               = useState<string|null>(null);
  const [time, setTime]                     = useState(new Date());
  const [isOnline, setIsOnline]             = useState(true);
  const [isFullscreen, setIsFullscreen]     = useState(false);
  const [showCatMoreMenu, setShowCatMoreMenu] = useState(false);
  const [showMoreMenu, setShowMoreMenu]     = useState(false);

  // Backend Dynamic Data States
  const [products, setProducts]             = useState<Product[]>([]);
  const [page, setPage]                     = useState(1);
  const [totalProducts, setTotalProducts]   = useState(0);
  const [totalPages, setTotalPages]         = useState(1);
  const PAGE_SIZE = 24;
  const [categories, setCategories]         = useState<Category[]>([
    { id: "all", label: "All Products", emoji: "🧁" },
  ]);
  const [customers, setCustomers]           = useState<Customer[]>([
    { id: "walkin", name: "Walk-in Customer", phone: "" },
  ]);
  const [selectedCust, setSelectedCust]     = useState("walkin");
  const [heldSales, setHeldSales]           = useState<HeldSale[]>([]);

  // System Stats
  const [todaySales, setTodaySales]         = useState(0);
  const [todayOrders, setTodayOrders]       = useState(0);
  const [loading, setLoading]               = useState(true);
  const [submitting, setSubmitting]         = useState(false);
  const [lastInvoiceNo, setLastInvoiceNo]   = useState("#BKR-000101");

  // Modals & Triggers
  const [showHoldModal, setShowHoldModal]         = useState(false);
  const [showCustModal, setShowCustModal]         = useState(false);
  const [showCheckoutModal, setShowCheckoutModal] = useState(false);
  const [checkoutPayMethod, setCheckoutPayMethod] = useState<BakeryCheckoutMethod>("CASH");
  const [cashTenderedInput, setCashTenderedInput] = useState("0");
  const [partialPaidInput, setPartialPaidInput]   = useState("0");
  const [cardReference, setCardReference]         = useState("");
  const [mfsProvider, setMfsProvider]             = useState<"bKash" | "Nagad" | "Rocket" | "Upay">("bKash");
  const [mfsTrxId, setMfsTrxId]                   = useState("");
  const [bankReference, setBankReference]         = useState("");
  const [autoPrintReceipt, setAutoPrintReceipt]   = useState(false);
  const [saleResult, setSaleResult]               = useState<SaleResult | null>(null);
  const [saleSnapshot, setSaleSnapshot]           = useState<{
    cart: {
      id: string;
      sku?: string;
      productId: string;
      name: string;
      qty: number;
      unitPrice: number;
      discountAmount: number;
      lineTotal: number;
      taxRate: number;
    }[];
    payments: PaymentLine[];
    customerName: string;
  } | null>(null);
  const [holdNote, setHoldNote]                   = useState("");

  // Customer form & tab inputs
  const [custModalTab, setCustModalTab]     = useState<"view"|"add">("view");
  const [custSearchQuery, setCustSearchQuery] = useState("");
  const [newCustName, setNewCustName]       = useState("");
  const [newCustPhone, setNewCustPhone]     = useState("");
  const [newCustEmail, setNewCustEmail]     = useState("");
  const [newCustAddress, setNewCustAddress] = useState("");

  // Toast System
  const [toast, setToast]                   = useState<{ msg: string; type?: "success"|"info" } | null>(null);
  const [cartHydrated, setCartHydrated]     = useState(false);
  const cartInitRef                         = useRef(false);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const catMoreRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (cartInitRef.current) {
      setCartHydrated(true);
      return;
    }
    cartInitRef.current = true;
    try {
      const resumeHoldId = localStorage.getItem("bpos_resume_hold_id");
      const rawCart = localStorage.getItem("bpos_general_cart");
      if (resumeHoldId && rawCart) {
        const parsed = JSON.parse(rawCart);
        if (Array.isArray(parsed) && parsed.length > 0) {
          setCart(parsed.map((it: any, idx: number) => ({
            id: String(it.productId || it.id || `bakery-item-${idx}`),
            name: String(it.name || "Bakery Item"),
            sku: String(it.sku || ""),
            price: Number(it.unitPrice || it.price || 0),
            cost: Number(it.cost || 0),
            unit: String(it.unit || "pcs"),
            qty: Number(it.qty || 1),
            discount: Number(it.discount || it.discountAmount || 0),
            cat: String(it.cat || it.category || "Bakery"),
            badge: String(it.badge || ""),
            badgeColor: String(it.badgeColor || ""),
            emoji: String(it.emoji || "🥐"),
            bgGradient: String(it.bgGradient || "from-amber-50 to-amber-50"),
            stock: Number(it.stock || 99),
            maxStock: Number(it.maxStock || 100),
          })));
          setToast({ msg: "Held order resumed!", type: "info" });
        }
        localStorage.removeItem("bpos_resume_hold_id");
        localStorage.removeItem("bpos_general_cart");
      } else {
        const savedCart = localStorage.getItem("bpos_bakery_pos_cart");
        if (savedCart) {
          const parsed = JSON.parse(savedCart);
          if (Array.isArray(parsed)) {
            setCart(parsed);
          }
        }
      }
      const savedCust = localStorage.getItem("bpos_bakery_pos_customer");
      if (savedCust) setSelectedCust(savedCust);
      const savedPay = localStorage.getItem("bpos_bakery_pos_pay_method");
      if (savedPay) setPayMethod(savedPay);
    } catch {}
    setCartHydrated(true);
  }, []);

  useEffect(() => {
    if (!cartHydrated) return;
    try {
      localStorage.setItem("bpos_bakery_pos_cart", JSON.stringify(cart));
    } catch {}
  }, [cart, cartHydrated]);

  useEffect(() => {
    if (!cartHydrated) return;
    try {
      localStorage.setItem("bpos_bakery_pos_customer", selectedCust);
    } catch {}
  }, [selectedCust, cartHydrated]);

  useEffect(() => {
    if (!cartHydrated) return;
    try {
      localStorage.setItem("bpos_bakery_pos_pay_method", payMethod);
    } catch {}
  }, [payMethod, cartHydrated]);

  // ─── FETCH BACKEND DATA ────────────────────────────────────────────────────
  const fetchProducts = useCallback(async (pageArg = page, catArg = activeCat, searchArg = search, sortArg = sortBy) => {
    try {
      const qs = new URLSearchParams({
        page: String(pageArg),
        limit: String(PAGE_SIZE),
        vertical: "bakery",
        status: "ACTIVE",
      });
      if (catArg && catArg !== "all") qs.set("categoryId", catArg);
      if (searchArg && searchArg.trim()) qs.set("search", searchArg.trim());
      if (sortArg === "name_asc") qs.set("sortBy", "name-asc");
      else if (sortArg === "price_asc") qs.set("sortBy", "price-asc");
      else if (sortArg === "price_desc") qs.set("sortBy", "price-desc");
      const res: any = await api.get(`/api/v1/products?${qs.toString()}`);
      const list = res?.data?.data || res?.data || (Array.isArray(res) ? res : []);
      const pag = res?.data?.pagination || res?.pagination || res?.meta;
      if (pag) {
        setTotalProducts(Number(pag.total ?? list.length ?? 0));
        setTotalPages(Math.max(1, Number(pag.totalPages ?? Math.ceil((pag.total ?? list.length ?? 1) / PAGE_SIZE))));
      } else if (Array.isArray(list)) {
        setTotalProducts(list.length);
        setTotalPages(1);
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
          return {
            id: String(p.id),
            name: p.name || "Product",
            unit: p.unit?.name || attr.unit || "pcs",
            price: Number(p.sellingPrice || 0),
            cost: Number(p.costPrice || 0),
            stock: stockVal,
            maxStock: Math.max(stockVal, 150),
            cat: p.category?.id ? String(p.category.id) : (p.category?.name ? String(p.category.name).toLowerCase() : "uncategorized"),
            catName: p.category?.name || attr.category || "Bakery",
            badge: attr.badge || "",
            badgeColor: attr.badgeColor || "bg-amber-100 text-amber-800 border-amber-200",
            emoji: resolveCategoryEmoji(attr.emoji, p.category?.name || p.name, "🧁"),
            bgGradient: attr.bgGradient || "from-amber-100/80 via-amber-50/60 to-yellow-100/40",
            sku: p.sku || "",
            barcode: p.barcode || "",
            imageUrl: p.imageUrl || p.image || "",
          };
        });
        setProducts(mapped);
      }
    } catch (err) {
      console.error("Failed to fetch products:", err);
    }
  }, [page, activeCat, search, sortBy]);

  const fetchCategories = useCallback(async () => {
    try {
      const res: any = await api.get("/api/v1/products/categories");
      const list = res?.data?.data || res?.data || (Array.isArray(res) ? res : []);
      if (Array.isArray(list)) {
        const BAKERY_CAT_KEYWORDS = [
          "bakery", "bread", "cake", "pastry", "cookie", "biscuit",
          "savory", "beverage", "donut", "muffin", "croissant", "snack",
        ];
        const mapped: Category[] = list
          .filter((c: any) => {
            const cid = String(c.id || "").trim().toLowerCase();
            const cname = String(c.name || "").trim().toLowerCase();
            if (cid === "all" || cname === "all" || cname === "all products") return false;
            if (cname.includes("raw material") || cname.includes("ingredient") || cname.includes("processing")) return false;
            return BAKERY_CAT_KEYWORDS.some((kw) => cname.includes(kw));
          })
          .map((c: any) => ({
            id: String(c.id),
            label: c.name || "Category",
            emoji: resolveCategoryEmoji(c.icon, c.name, "🧁"),
          }));
        setCategories([{ id: "all", label: "All Products", emoji: "🧁" }, ...mapped]);
      }
    } catch (err) {
      console.error("Failed to fetch categories:", err);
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
          const tot = items.reduce((s, i) => s + (i.price * i.qty * (1 - (i.discount || 0) / 100)), 0);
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
    setPage(1);
  }, [activeCat, search, sortBy]);

  useEffect(() => {
    const tId = setTimeout(() => {
      fetchProducts(page, activeCat, search, sortBy);
    }, 150);
    return () => clearTimeout(tId);
  }, [page, activeCat, search, sortBy, fetchProducts]);

  useEffect(() => {
    let active = true;
    (async () => {
      setLoading(true);
      await Promise.allSettled([
        fetchProducts(1, "all", ""),
        fetchCategories(),
        fetchCustomers(),
        fetchHeldSales(),
        fetchTodayStats(),
      ]);
      if (active) setLoading(false);
    })();
    return () => { active = false; };
  }, [fetchProducts, fetchCategories, fetchCustomers, fetchHeldSales, fetchTodayStats]);

  useEffect(() => {
    const t = setInterval(() => setTime(new Date()), 1000);
    return () => clearInterval(t);
  }, []);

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

  const toggleFullscreen = useCallback(async () => {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch { /* ignore fullscreen block */ }
  }, []);

  useEffect(() => {
    const onFsChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    onFsChange();
    document.addEventListener("fullscreenchange", onFsChange);
    return () => document.removeEventListener("fullscreenchange", onFsChange);
  }, []);

  useEffect(() => {
    if (!showCatMoreMenu) return;
    const onDocClick = (e: MouseEvent) => {
      if (catMoreRef.current && !catMoreRef.current.contains(e.target as Node)) {
        setShowCatMoreMenu(false);
      }
    };
    document.addEventListener("mousedown", onDocClick);
    return () => document.removeEventListener("mousedown", onDocClick);
  }, [showCatMoreMenu]);

  // Keyboard shortcut listener (matches Header & Footer hotkeys)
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
        toggleFullscreen();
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
        setSaleSnapshot(null);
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
        setShowHoldModal(true);
      } else if (e.key === "F8") {
        e.preventDefault();
        router.push("/commission");
      } else if (e.key === "F9") {
        e.preventDefault();
        openCheckoutModal();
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
  }, [cart, router, toggleFullscreen, showCatMoreMenu, showMoreMenu, showCheckoutModal, showHoldModal, showCustModal, saleResult, submitting, payMethod]);

  function triggerToast(msg: string, type: "success"|"info" = "success") {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 2500);
  }

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = products.filter(p =>
      (activeCat === "all" || p.cat === activeCat || (p.catName || "").toLowerCase() === activeCat.toLowerCase()) &&
      (!q || p.name.toLowerCase().includes(q) || (p.catName || p.cat).toLowerCase().includes(q) || p.sku.toLowerCase().includes(q) || (p.barcode || "").toLowerCase().includes(q))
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
    enabled: !showHoldModal && !showCustModal && !showCheckoutModal && !saleResult,
    onScan: async (code) => {
      const norm = code.trim().toLowerCase();
      const match = products.find(
        (p) =>
          p.barcode?.toLowerCase() === norm ||
          p.sku?.toLowerCase() === norm ||
          p.name.toLowerCase() === norm ||
          p.id.toLowerCase() === norm
      );
      if (match) {
        addToCart(match);
      } else {
        try {
          const res: any = await api.get("/products", { params: { search: code, limit: 1, vertical: "bakery", status: "ACTIVE" } });
          const raw = res?.data || res;
          const found = Array.isArray(raw) ? raw[0] : null;
          if (found) {
            addToCart({
              id: String(found.id),
              name: found.name || "Product",
              unit: found.unit?.name || "pcs",
              price: Number(found.sellingPrice || 0),
              cost: Number(found.costPrice || 0),
              stock: Number(found.totalStock ?? found.stockQty ?? 100),
              maxStock: 150,
              cat: found.category?.id || "bread",
              badge: "",
              badgeColor: "",
              emoji: "🧁",
              bgGradient: "from-amber-100/80 via-amber-50/60 to-yellow-100/40",
              sku: found.sku || "",
              barcode: found.barcode || "",
            });
          } else {
            playScanErrorBeep();
            triggerToast(`Barcode "${code}" not found`);
          }
        } catch {
          playScanErrorBeep();
          triggerToast(`Barcode "${code}" not found`);
        }
      }
    },
  });

  function updQty(id: string, d: number) {
    setCart(prev => prev.map(c => c.id === id ? { ...c, qty: Math.max(1, c.qty + d) } : c));
  }

  function remItem(id: string) {
    setCart(prev => prev.filter(c => c.id !== id));
  }

  async function handleHoldSale() {
    if (cart.length === 0) return;
    try {
      const res: any = await api.post("/api/v1/pos/holds", {
        items: cart,
        note: holdNote || "General Customer Order",
        customerId: selectedCust === "walkin" ? null : selectedCust,
      });
      const holdNo = res?.data?.holdNo || res?.holdNo || `#HOLD-${Math.floor(1000 + Math.random() * 9000)}`;
      await fetchHeldSales();
      setCart([]);
      setHoldNote("");
      setShowHoldModal(false);
      triggerToast(`Order ${holdNo} held successfully!`);
    } catch (err: any) {
      console.error("Failed to hold sale via API:", err);
      const newHold: HeldSale = {
        id: `h_${Date.now()}`,
        holdNo: `#HOLD-${Math.floor(1000 + Math.random() * 9000)}`,
        time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
        note: holdNote || "General Order",
        items: [...cart],
        total: grandTotal,
      };
      setHeldSales(prev => [newHold, ...prev]);
      setCart([]);
      setHoldNote("");
      setShowHoldModal(false);
      triggerToast(`Order ${newHold.holdNo} held!`);
    }
  }

  async function restoreHeldSale(h: HeldSale) {
    try {
      if (!h.id.startsWith("h_")) {
        await api.del(`/api/v1/pos/holds/${h.id}`);
      }
    } catch (err) {
      console.error("Failed to delete hold:", err);
    }
    setCart(h.items);
    setHeldSales(prev => prev.filter(x => x.id !== h.id));
    setShowHoldModal(false);
    triggerToast(`Restored held order ${h.holdNo || h.id}`);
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

  const lineTotal  = (i: CartItem) => i.price * i.qty * (1 - i.discount / 100);
  const subtotal   = cart.reduce((s, c) => s + c.price * c.qty, 0);
  const discAmt    = cart.reduce((s, c) => s + c.price * c.qty * (c.discount / 100), 0);
  const vatAmt     = (subtotal - discAmt) * 0.05;
  const grandTotal = subtotal - discAmt + vatAmt;

  const fmt     = (n: number) => `${getCurrencySymbol()} ${n.toLocaleString(getActiveIntlLocale(), { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  const timeStr = time.toLocaleTimeString(getActiveIntlLocale(), { hour: "2-digit", minute: "2-digit", hour12: true });
  const dateStr = time.toLocaleDateString(getActiveIntlLocale(), { day: "2-digit", month: "long", year: "numeric" });

  const activeCustomerObj = customers.find(c => c.id === selectedCust);

  function openCheckoutModal() {
    if (cart.length === 0) {
      searchInputRef.current?.focus();
      triggerToast("Please add items to cart first!", "info");
      return;
    }
    setCheckoutPayMethod(mapPanelMethodToModal(payMethod));
    setCashTenderedInput("0");
    setPartialPaidInput("0");
    setCardReference("");
    setMfsTrxId("");
    setBankReference("");
    setShowCheckoutModal(true);
  }

  async function handleCompleteCheckout(methodOverride?: BakeryCheckoutMethod, cashTenderedArg?: number) {
    if (cart.length === 0 || submitting) return;
    setSubmitting(true);
    try {
      const cartSnapshot = [...cart];
      const method = methodOverride || checkoutPayMethod;
      const normalizedMethod =
        method === "MFS"
          ? (mfsProvider === "Upay" ? "GATEWAY" : mfsProvider.toUpperCase())
          : method === "DUE"
            ? "CASH"
            : method;

      const parsedCash = cashTenderedArg ?? (parseFloat(cashTenderedInput) || 0);
      const parsedPartial = parseFloat(partialPaidInput) || 0;
      const finalTendered =
        method === "CASH"
          ? parsedCash
          : method === "CREDIT"
            ? 0
            : method === "DUE"
              ? Math.min(Math.max(parsedPartial, 0), grandTotal)
              : grandTotal;

      const changeAmount = method === "CASH" ? Math.max(finalTendered - grandTotal, 0) : 0;
      const refValue =
        method === "CARD"
          ? cardReference.trim() || undefined
          : method === "MFS"
            ? (mfsTrxId.trim() ? `${mfsProvider}:${mfsTrxId.trim()}` : mfsProvider)
            : method === "BANK"
              ? bankReference.trim() || undefined
              : undefined;

      const paymentsSnapshot: PaymentLine[] = [
        { method: normalizedMethod, amount: finalTendered, reference: refValue },
      ];
      const customerNameSnapshot = activeCustomerObj?.name || "Walk-in Customer";

      const res: any = await api.post("/api/v1/pos/confirm", {
        customerId: selectedCust === "walkin" ? null : selectedCust,
        customerName: selectedCust === "walkin" ? undefined : activeCustomerObj?.name,
        customerPhone: activeCustomerObj?.phone || undefined,
        items: cartSnapshot.map(i => ({
          productId: i.id,
          variantId: null,
          name: i.name,
          qty: i.qty,
          unitPrice: i.price,
          discountAmount: i.price * i.qty * (i.discount / 100),
          lineTotal: lineTotal(i),
        })),
        payments: paymentsSnapshot,
        paymentMethod: normalizedMethod,
        subtotal,
        discountTotal: discAmt,
        taxTotal: vatAmt,
        grandTotal,
        total: grandTotal,
        paidTotal: finalTendered,
        source: "BAKERY",
        note: refValue ? `Bakery POS · ${normalizedMethod} (${refValue})` : `Bakery POS · ${normalizedMethod}`,
      });

      const serverData = res?.data ?? res ?? {};
      const invNo = serverData.invoiceNo || `#INV-${Math.floor(100000 + Math.random() * 900000)}`;
      const completedTotal = Number(serverData.total ?? grandTotal);
      const completedDue = Number(
        serverData.dueTotal ?? (
          method === "CREDIT"
            ? completedTotal
            : method === "DUE"
              ? Math.max(completedTotal - finalTendered, 0)
              : 0
        )
      );
      const completedPaid = Number(
        serverData.paidTotal ?? (method === "CASH" ? completedTotal : finalTendered)
      );

      const receiptData: SaleResult & { tenderedAmount?: number; discountTotal?: number } = {
        saleId: serverData.saleId || `bakery-${Date.now()}`,
        invoiceNo: invNo,
        invoiceId: serverData.invoiceId || serverData.saleId || `inv-${Date.now()}`,
        total: completedTotal,
        paidTotal: completedPaid,
        dueTotal: completedDue,
        discountTotal: Number(serverData.discountTotal ?? discAmt),
        taxTotal: Number(serverData.taxTotal ?? vatAmt),
        change: Number(serverData.changeReturn ?? serverData.change ?? changeAmount),
        changeReturn: Number(serverData.changeReturn ?? serverData.change ?? changeAmount),
        returnAmount: Number(serverData.changeReturn ?? serverData.change ?? changeAmount),
        tenderedAmount: finalTendered,
        paymentIds: serverData.paymentIds || [],
      };

      setLastInvoiceNo(invNo);
      setSaleSnapshot({
        cart: cartSnapshot.map(i => ({
          id: i.id,
          sku: i.sku,
          productId: i.id,
          name: i.name,
          qty: i.qty,
          unitPrice: i.price,
          discountAmount: i.price * i.qty * (i.discount / 100),
          lineTotal: lineTotal(i),
          taxRate: 5,
        })),
        payments: [
          {
            method: method === "MFS" ? mfsProvider.toUpperCase() : method === "DUE" ? "PARTIAL CASH" : normalizedMethod,
            amount: finalTendered,
            reference: refValue,
          },
        ],
        customerName: customerNameSnapshot,
      });
      setSaleResult(receiptData);
      setShowCheckoutModal(false);
      setCart([]);
      triggerToast(`Sale ${invNo} Completed & Stock Updated!`, "success");

      if (autoPrintReceipt) {
        setTimeout(() => window.print(), 350);
      }

      // Refresh stock levels and today stats from backend
      fetchProducts();
      fetchTodayStats();
    } catch (err: any) {
      console.error("Complete checkout error:", err);
      const msg = err?.response?.data?.error || err?.message || "Checkout failed";
      triggerToast(`Checkout Error: ${msg}`, "info");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div data-theme="manufacturing" className="theme-manufacturing fixed inset-0 flex flex-col bg-slate-50 select-none overflow-hidden"
         style={{ fontFamily: "'Inter', 'Segoe UI', sans-serif" }}>

      {/* ═══ GLOBAL VFX KEYFRAMES & SHIMMER STYLES ═══════════════════════════ */}
      <style>{`
        @keyframes floatUp {
          0% { opacity: 1; transform: translateY(0) scale(1); }
          100% { opacity: 0; transform: translateY(-38px) scale(1.3); }
        }
        @keyframes pulseGlow {
          0%, 100% { opacity: 0.35; transform: scale(1); }
          50% { opacity: 0.65; transform: scale(1.08); }
        }
        @keyframes shimmer {
          0% { background-position: -200% 0; }
          100% { background-position: 200% 0; }
        }
        .{
          background: #b45309;
          background-size: 200% 100%;
          animation: shimmer 3s infinite linear;
        }
        .card-shine::after {
          content: '';
          position: absolute;
          top: 0; left: 0; width: 100%; height: 100%;
          background: linear-gradient(90deg, transparent, rgba(255,255,255,0.45), transparent);
          transform: translateX(-100%);
          transition: transform 0.7s ease;
          pointer-events: none;
        }
        .card-shine:hover::after {
          transform: translateX(100%);
        }
      `}</style>



      {/* ═══ TOAST NOTIFICATION VFX ══════════════════════════════════════════ */}
      {toast && (
        <div className="fixed top-4 right-6 z-50 flex items-center gap-3 px-5 py-3.5 bg-gradient-to-r from-amber-950/95 via-amber-900/95 to-amber-950/95 backdrop-blur-2xl text-white text-xs font-black rounded-sm shadow-[0_12px_40px_rgba(217,119,6,0.45)] border border-amber-400/40 animate-bounce">
          <div className="relative flex items-center justify-center">
            <span className="absolute inset-0 rounded-full bg-amber-400 opacity-75" />
            <Sparkles size={18} className="text-amber-300 relative z-10 animate-spin" />
          </div>
          <span>{toast.msg}</span>
        </div>
      )}

      {/* ═══ HEADER (Retail & Wholesale POS Style) ═══════════════════════════ */}
      <header className="flex-none h-[56px] bg-white flex items-center justify-between gap-3 px-4 z-30 border-b border-slate-200 shadow-2xs relative">
        <div className="flex items-center gap-3 shrink-0">
          <Link
            href="/bakery"
            className="flex items-center justify-center w-9 h-9 rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 hover:text-slate-900 transition shrink-0"
            title="Back to Bakery Hub"
          >
            <ArrowLeft size={16} />
          </Link>

          <PosBrandLogo
            label="Bakery POS"
            variant="blue"
            size="sm"
          />
        </div>

        {/* Centered Search Bar */}
        <div className="flex-1 max-w-xl mx-auto">
          <div className="relative flex items-center">
            <Search size={15} className="absolute left-3.5 text-slate-400 pointer-events-none" />
            <input
              ref={searchInputRef}
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="Search product or scan barcode... (Ctrl+K)"
              className="w-full h-9 rounded-lg border border-slate-200 bg-slate-50 pl-9.5 pr-16 text-xs text-slate-700 placeholder-slate-400 outline-none focus:border-brand-primary focus:ring-2 focus:ring-brand-primary/20 focus:bg-white transition-all"
            />
            {search ? (
              <button onClick={() => setSearch("")} className="absolute right-3 p-0.5 text-slate-400 hover:text-slate-600 cursor-pointer">
                <X size={14} />
              </button>
            ) : (
              <div className="absolute right-3 flex items-center gap-1 pointer-events-none">
                <kbd className="text-[9px] font-bold text-slate-400 bg-white border border-slate-200 px-1.5 py-0.5 rounded shadow-2xs">Ctrl+K</kbd>
              </div>
            )}
          </div>
        </div>

        {/* Right Actions & Operator */}
        <div className="flex items-center gap-2 h-9 shrink-0">
          <LanguageToggle />
          <button
            type="button"
            onClick={toggleFullscreen}
            title={isFullscreen ? "Exit Fullscreen (F / Esc)" : "Toggle Fullscreen (F)"}
            aria-label="Toggle Fullscreen"
            className={`w-9 h-9 rounded-lg border flex items-center justify-center transition-all cursor-pointer active:scale-95 ${
              isFullscreen
                ? "bg-brand-gradient border-brand-primary text-white"
                : "bg-white border-slate-200 text-slate-600 hover:bg-slate-50"
            }`}
          >
            {isFullscreen ? <Minimize size={16} /> : <Maximize size={16} />}
          </button>

          <CustomButton
            type="button"
            variant="primary"
            size="sm"
            onClick={() => setShowHoldModal(true)}
            leftIcon={<Zap size={14} />}
            rightIcon={<ChevronDown size={13} />}
            className="rounded-lg !px-3.5"
          >
            Quick Actions
          </CustomButton>

          {/* Date & Time */}
          <div className="hidden lg:flex items-center gap-2.5 h-9 px-3 rounded-lg border border-slate-200 bg-white shadow-2xs shrink-0">
            <div className="w-6 h-6 rounded-md bg-violet-50 text-brand-primary flex items-center justify-center shrink-0">
              <Clock size={13} strokeWidth={2.3} />
            </div>
            <div className="flex flex-col leading-none gap-0.5">
              <span className="font-extrabold text-slate-900 text-[12px] tabular-nums tracking-tight">{timeStr}</span>
              <span className="text-[10px] font-semibold text-slate-500 tabular-nums">{dateStr}</span>
            </div>
          </div>

          {/* Cashier */}
          <div className="flex items-center gap-2 h-9 px-3 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 transition-colors cursor-pointer shrink-0">
            <div className="w-6 h-6 rounded-full bg-slate-900 text-white flex items-center justify-center text-[11px] font-bold shrink-0">
              {(user?.name || "A").charAt(0).toUpperCase()}
            </div>
            <div className="hidden sm:flex flex-col leading-none">
              <span className="text-[10px] text-slate-400 font-medium">Cashier</span>
              <span className="text-xs font-semibold text-slate-700">{user?.name || "Super Administrator"}</span>
            </div>
            <ChevronDown size={11} className="text-slate-400" />
          </div>

          {/* Online Status */}
          <div className={`flex items-center gap-1.5 h-9 px-3 rounded-lg text-xs font-semibold border shrink-0 ${
            isOnline ? "bg-emerald-50/80 text-emerald-700 border-emerald-200" : "bg-rose-50/80 text-rose-700 border-rose-200"
          }`}>
            <span className={`w-2 h-2 rounded-full ${isOnline ? "bg-emerald-500" : "bg-rose-500"}`} />
            <span>{isOnline ? "Online" : "Offline"}</span>
          </div>
        </div>
      </header>

      {/* ═══ METRICS & INSIGHTS BAR (6 Cards like Retail POS) ═══════════════ */}
      <div className="flex items-center gap-2.5 px-3.5 py-2 bg-slate-50/70 border-b border-slate-200 shrink-0 w-full overflow-x-auto">
        <div className="flex items-center gap-2.5 h-12 px-3 rounded-md border border-sky-200 bg-sky-50/80 flex-1 min-w-[125px] shadow-2xs">
          <div className="p-1.5 rounded-md bg-sky-600 text-white shrink-0 shadow-xs"><TrendingUp size={15} /></div>
          <div className="leading-tight min-w-0">
            <p className="text-[11px] font-medium text-sky-800/80 truncate">Today&apos;s Sales</p>
            <span className="text-sm font-bold text-slate-900 tabular-nums truncate block">{fmt(todaySales)}</span>
          </div>
        </div>

        <div className="flex items-center gap-2.5 h-12 px-3 rounded-md border border-indigo-200 bg-indigo-50/70 flex-1 min-w-[125px] shadow-2xs">
          <div className="p-1.5 rounded-md bg-indigo-600 text-white shrink-0 shadow-xs"><ShoppingBag size={15} /></div>
          <div className="leading-tight min-w-0">
            <p className="text-[11px] font-medium text-indigo-800/80 truncate">Orders</p>
            <span className="text-sm font-bold text-slate-900 tabular-nums truncate block">{todayOrders}</span>
          </div>
        </div>

        <div
          onClick={() => router.push("/delivery")}
          className="flex items-center gap-2.5 h-12 px-3 rounded-md border border-amber-200 bg-amber-50/75 flex-1 min-w-[125px] hover:border-amber-300 transition-colors cursor-pointer shadow-2xs"
        >
          <div className="p-1.5 rounded-md bg-amber-500 text-white shrink-0 shadow-xs"><Truck size={15} /></div>
          <div className="leading-tight min-w-0">
            <p className="text-[11px] font-medium text-amber-800/80 truncate">Delivery</p>
            <span className="text-sm font-bold text-slate-900 tabular-nums truncate block">0</span>
          </div>
        </div>

        <div
          onClick={() => { setCustModalTab("view"); setShowCustModal(true); }}
          className="flex items-center gap-2.5 h-12 px-3 rounded-md border border-emerald-200 bg-emerald-50/75 flex-1 min-w-[125px] hover:border-emerald-300 transition-colors cursor-pointer shadow-2xs"
        >
          <div className="p-1.5 rounded-md bg-emerald-600 text-white shrink-0 shadow-xs"><Users size={15} /></div>
          <div className="leading-tight min-w-0">
            <p className="text-[11px] font-medium text-emerald-800/80 truncate">Customers</p>
            <span className="text-sm font-bold text-slate-900 tabular-nums truncate block">{customers.length}</span>
          </div>
        </div>

        <div
          onClick={() => setShowHoldModal(true)}
          className="flex items-center gap-2.5 h-12 px-3 rounded-md border border-cyan-200 bg-cyan-50/75 flex-1 min-w-[125px] hover:border-cyan-300 transition-colors cursor-pointer shadow-2xs"
        >
          <div className="p-1.5 rounded-md bg-cyan-600 text-white shrink-0 shadow-xs"><ClipboardList size={15} /></div>
          <div className="leading-tight min-w-0">
            <p className="text-[11px] font-medium text-cyan-800/80 truncate">Pending Orders</p>
            <span className="text-sm font-bold text-slate-900 tabular-nums truncate block">{heldSales.length}</span>
          </div>
        </div>

        <div
          onClick={() => setLowStockOnly((v) => !v)}
          title="Click to toggle Low Stock filter"
          className="flex items-center gap-2.5 h-12 px-3 rounded-md border border-rose-200 bg-rose-50/80 flex-1 min-w-[125px] hover:border-rose-300 transition-colors cursor-pointer shadow-2xs"
        >
          <div className="p-1.5 rounded-md bg-rose-600 text-white shrink-0 shadow-xs"><Bell size={15} /></div>
          <div className="leading-tight min-w-0">
            <p className="text-[11px] font-medium text-rose-800/80 truncate">Low Stock Alerts</p>
            <div className="flex items-center gap-1.5">
              <span className="text-sm font-bold text-rose-700 tabular-nums truncate">
                {products.filter((p) => p.stock <= 10).length}
              </span>
              <span className="text-[10px] font-semibold text-rose-600 bg-rose-100 px-1.5 rounded">Low</span>
            </div>
          </div>
        </div>
      </div>

      {/* ═══ MAIN CONTENT BODY ═══════════════════════════════════════════════ */}
      <div className="flex-1 min-h-0 flex gap-2.5 p-2.5 overflow-hidden z-10 relative">

        {/* ── LEFT: Product Catalog ────────────────────────────────────────── */}
        <div className="flex-1 min-w-0 flex flex-col bg-white rounded-sm border border-slate-200 shadow-sm overflow-hidden">

          {/* Single-line Category, Warehouse, Low Stock, Sort & Grid/List Toolbar */}
          <div className="flex items-center justify-between px-3 py-2 border-b border-slate-200 shrink-0 gap-2 bg-slate-50/70 overflow-x-auto">
            <div className="flex items-center gap-2 shrink-0">
              <select
                aria-label="Filter by category"
                value={activeCat}
                onChange={(e) => setActiveCat(e.target.value)}
                className="h-8 rounded-md px-2.5 text-[11px] font-semibold bg-violet-50/60 border border-violet-200 text-violet-900 focus:outline-none focus:border-brand-primary cursor-pointer w-[190px]"
              >
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.id === "all" ? "All Categories" : c.label}
                  </option>
                ))}
              </select>

              <select
                aria-label="Warehouse"
                value="all"
                onChange={() => {}}
                className="h-8 rounded-md px-2.5 text-[11px] font-semibold bg-white border border-slate-200 text-slate-700 focus:outline-none cursor-pointer w-[160px]"
              >
                <option value="all">Warehouse: Main Bakery</option>
              </select>

              <label
                className={`inline-flex h-8 items-center gap-1.5 rounded-md border px-2.5 cursor-pointer transition-colors shrink-0 ${
                  lowStockOnly
                    ? "border-amber-400 bg-amber-100/80 shadow-2xs"
                    : "border-amber-200 bg-amber-50/60 hover:bg-amber-50"
                }`}
              >
                <input
                  type="checkbox"
                  checked={lowStockOnly}
                  onChange={(e) => setLowStockOnly(e.target.checked)}
                  className="rounded border-amber-300 text-amber-600 focus:ring-amber-500 cursor-pointer"
                />
                <span className="text-[11px] font-semibold whitespace-nowrap text-amber-800">
                  Low Stock Only
                </span>
              </label>

              {(search.trim() || activeCat !== "all" || lowStockOnly || sortBy !== "popular") && (
                <button
                  type="button"
                  onClick={() => {
                    setSearch("");
                    setActiveCat("all");
                    setLowStockOnly(false);
                    setSortBy("popular");
                    setPage(1);
                  }}
                  className="inline-flex h-8 items-center gap-1 rounded-md border border-rose-200 bg-rose-50/70 px-2.5 text-[11px] font-semibold text-rose-600 hover:bg-rose-100 transition cursor-pointer shrink-0"
                >
                  <RotateCcw size={12} />
                  Reset
                </button>
              )}
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <div className="h-8 flex items-center gap-1 bg-white border border-slate-200 rounded-md px-2.5 text-[11px] font-semibold text-slate-700">
                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
                  aria-label="Sort products"
                  className="bg-transparent font-semibold text-slate-700 focus:outline-none cursor-pointer pr-1"
                >
                  <option value="popular">Sort: Popular</option>
                  <option value="name_asc">Sort: Name A-Z</option>
                  <option value="price_asc">Sort: Price ↑</option>
                  <option value="price_desc">Sort: Price ↓</option>
                  <option value="stock_desc">Sort: Stock</option>
                </select>
              </div>
              <div className="h-8 flex items-center gap-0.5 bg-white p-0.5 rounded-md border border-slate-200 shrink-0">
                <button
                  type="button"
                  onClick={() => setViewMode("grid")}
                  className={`h-7 px-2.5 rounded text-[11px] font-bold transition-all flex items-center gap-1 cursor-pointer ${
                    viewMode === "grid" ? "bg-brand-gradient text-white shadow-xs" : "text-slate-500 hover:text-brand-primary"
                  }`}
                >
                  <LayoutGrid size={13} /><span>Grid</span>
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode("list")}
                  className={`h-7 px-2.5 rounded text-[11px] font-bold transition-all flex items-center gap-1 cursor-pointer ${
                    viewMode === "list" ? "bg-brand-gradient text-white shadow-xs" : "text-slate-500 hover:text-brand-primary"
                  }`}
                >
                  <List size={13} /><span>List</span>
                </button>
              </div>
            </div>
          </div>

          {/* Product Grid / List (Retail & Warehouse Compact Style) */}
          <div className="flex-1 min-h-0 overflow-y-auto p-3 bg-slate-50/30"
               style={{ scrollbarWidth: "thin", scrollbarColor: "#fde68a transparent" }}>
            <div className={`${viewMode === "grid"
              ? "grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 gap-2"
              : "flex flex-col gap-1.5"} pb-1`}>
              {filtered.map(p => {
                const isAdding = addedId === p.id;
                const outOfStock = p.stock <= 0;
                const inCart = cart.find((i) => i.id === p.id);
                const resolvedImg = assetUrl(p.imageUrl || "");

                if (viewMode === "list") {
                  return (
                    <div
                      key={p.id}
                      onClick={() => !outOfStock && addToCart(p)}
                      className={`group flex items-center gap-3 p-2 bg-white border rounded-lg transition-all cursor-pointer ${
                        outOfStock
                          ? "border-slate-200 opacity-55 cursor-not-allowed"
                          : inCart
                            ? "border-amber-500 ring-1 ring-amber-500/30 shadow-xs"
                            : "border-slate-200/90 hover:border-amber-500 hover:shadow-sm"
                      }`}
                    >
                      <div className="w-11 h-11 rounded-md bg-white border border-slate-100 overflow-hidden flex items-center justify-center shrink-0 p-0.5">
                        {resolvedImg ? (
                          <img src={resolvedImg} alt={p.name} className="w-full h-full object-contain" />
                        ) : (
                          <span className="text-xl">{p.emoji}</span>
                        )}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <h3 className="text-xs font-semibold text-slate-800 truncate group-hover:text-amber-700">{p.name}</h3>
                          {inCart && (
                            <span className="px-1.5 py-0.5 rounded-full bg-amber-600 text-white text-[9px] font-bold tabular-nums">
                              {inCart.qty} in cart
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-2 text-[10px] text-slate-400 mt-0.5">
                          <span>{p.catName || "Bakery"}</span>
                          <span>•</span>
                          <span className={outOfStock ? "text-rose-600 font-bold" : p.stock <= 5 ? "text-amber-600 font-bold" : "text-emerald-600 font-bold"}>
                            {outOfStock ? "Out of stock" : `${p.stock} ${p.unit}`}
                          </span>
                        </div>
                      </div>
                      <div className="flex items-center gap-2.5 shrink-0">
                        <span className="text-xs font-extrabold text-slate-800 tabular-nums">{getCurrencySymbol()} {p.price.toFixed(2)}</span>
                        <button
                          type="button"
                          disabled={outOfStock}
                          onClick={(e) => { e.stopPropagation(); if (!outOfStock) addToCart(p); }}
                          title="Add to Cart"
                          className="w-7 h-7 rounded-md bg-amber-600 hover:bg-amber-700 disabled:bg-slate-300 text-white flex items-center justify-center transition cursor-pointer"
                        >
                          <Plus size={14} />
                        </button>
                      </div>
                    </div>
                  );
                }

                return (
                  <div
                    key={p.id}
                    onClick={() => !outOfStock && addToCart(p)}
                    className={`group relative flex flex-col bg-white border rounded-lg overflow-hidden transition-all duration-150 shadow-xs cursor-pointer ${
                      isAdding
                        ? "scale-[1.02] border-brand-primary ring-2 ring-brand-primary/40"
                        : outOfStock
                          ? "border-slate-200 opacity-55 cursor-not-allowed"
                          : inCart
                            ? "border-brand-primary ring-2 ring-brand-primary/30 shadow-sm"
                            : "border-slate-200/90 hover:border-brand-primary hover:shadow-md"
                    }`}
                  >
                    {/* Compact Product Image Stage (16:10 exact match with Retail POS) */}
                    <div className="w-full aspect-[16/10] bg-sky-50/60 flex items-center justify-center relative overflow-hidden shrink-0 border-b border-slate-100">
                      <span
                        className={`absolute top-1.5 left-1.5 text-[9px] font-bold px-1.5 py-0.5 rounded z-10 shadow-2xs tabular-nums ${
                          outOfStock
                            ? "bg-rose-600 text-white"
                            : p.stock <= 5
                              ? "bg-amber-500 text-white"
                              : "bg-emerald-600/90 text-white"
                        }`}
                      >
                        {outOfStock ? "Out" : `${p.stock}`}
                      </span>
                      {inCart && (
                        <span className="absolute top-1.5 right-1.5 min-w-5 h-5 px-1 rounded-full bg-brand-gradient text-white flex items-center justify-center text-[10px] font-bold tabular-nums z-10 ring-2 ring-white shadow-xs">
                          {inCart.qty}
                        </span>
                      )}
                      {resolvedImg ? (
                        <>
                          <img
                            src={resolvedImg}
                            alt={p.name}
                            onError={(e) => {
                              const img = e.currentTarget;
                              img.style.display = "none";
                              const fallback = img.nextElementSibling as HTMLElement | null;
                              if (fallback) fallback.style.display = "flex";
                            }}
                            className="w-full h-full object-cover object-center group-hover:scale-105 transition-transform duration-300 ease-out"
                          />
                          <div style={{ display: "none" }} className="w-full h-full flex-col items-center justify-center bg-sky-50/70">
                            <ShoppingBag size={18} className="text-brand-primary" />
                          </div>
                        </>
                      ) : (
                        <div className="w-full h-full flex-col items-center justify-center bg-sky-50/70 flex">
                          <ShoppingBag size={18} className="text-brand-primary" />
                        </div>
                      )}
                    </div>

                    {/* Compact Card Info */}
                    <div className="px-2 py-1.5 flex-1 flex flex-col justify-between bg-white">
                      <p className="text-[11px] font-semibold text-slate-800 truncate leading-tight group-hover:text-brand-primary transition-colors" title={p.name}>
                        {p.name}
                      </p>
                      <span className="text-[9.5px] text-slate-400 font-mono truncate mt-0.5">
                        {p.sku}
                      </span>
                    </div>

                    {/* Compact Card Price Footer (exact match with Retail POS) */}
                    <div className="px-2 py-1.5 flex items-center justify-between gap-1 bg-sky-50/80 border-t border-sky-100">
                      <span className="text-xs font-bold text-brand-primary tabular-nums truncate">
                        {fmt(p.price)}
                      </span>
                      {!outOfStock && (
                        <CustomButton
                          type="button"
                          variant="primary"
                          size="xs"
                          onClick={(e) => { e.stopPropagation(); addToCart(p); }}
                          className="!w-6 !h-6 !p-0 !min-w-0 !rounded flex items-center justify-center shrink-0 cursor-pointer shadow-brand-button"
                          title="Add to Order"
                        >
                          <Plus size={13} className="stroke-[2.5]" />
                        </CustomButton>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="flex items-center justify-between px-4 py-2 border-t border-slate-200/80 bg-white shrink-0">
              <span className="text-xs font-semibold text-slate-600">
                Showing {filtered.length} of {totalProducts || filtered.length} products (Page {page} of {totalPages})
              </span>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="h-7 px-2.5 rounded-md border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer inline-flex items-center gap-1"
                >
                  <ChevronLeft size={13} /> Prev
                </button>
                {Array.from({ length: totalPages }, (_, i) => i + 1).map((pNum) => (
                  <button
                    key={pNum}
                    type="button"
                    onClick={() => setPage(pNum)}
                    className={`min-w-7 h-7 px-1.5 rounded-md text-xs font-semibold tabular-nums transition-colors cursor-pointer flex items-center justify-center ${
                      page === pNum
                        ? "bg-brand-primary text-white shadow-xs"
                        : "bg-white border border-slate-200 text-slate-700 hover:bg-sky-50 hover:text-brand-primary"
                    }`}
                  >
                    {pNum}
                  </button>
                ))}
                <button
                  type="button"
                  disabled={page >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  className="h-7 px-2.5 rounded-md border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer inline-flex items-center gap-1"
                >
                  Next <ChevronRight size={13} />
                </button>
              </div>
            </div>

        </div>

        {/* ── RIGHT: Current Order Panel (Exact Retail POS Style) ──────────── */}
        <div className="hidden lg:flex w-[420px] xl:w-[460px] shrink-0 flex-col bg-white rounded-md border border-slate-200 shadow-sm overflow-hidden">

          {/* Cart Header */}
          <div className="flex items-center justify-between px-3.5 py-2.5 border-b border-slate-200 shrink-0 bg-slate-50/70">
            <div className="flex items-center gap-2 min-w-0">
              <span className="text-sm font-semibold text-slate-800 whitespace-nowrap">Current Order</span>
              <span className="text-[11px] font-semibold text-brand-primary bg-brand-50 px-2 py-0.5 rounded-md border border-brand-border tabular-nums shrink-0 whitespace-nowrap">
                {cart.length} {cart.length === 1 ? "item" : "items"}
              </span>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => { setCustModalTab("add"); setShowCustModal(true); }}
                className="h-7 px-2.5 rounded-md border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 inline-flex items-center gap-1 cursor-pointer transition"
              >
                <UserPlus size={12} className="text-brand-primary" />
                Add Customer
              </button>
              <button
                type="button"
                onClick={() => {
                  if (cart.length > 0) { setCart([]); triggerToast("Cart Cleared", "info"); }
                }}
                disabled={cart.length === 0}
                className="h-7 px-2.5 rounded-md border border-rose-200 bg-rose-50 hover:bg-rose-100 text-xs font-semibold text-rose-600 inline-flex items-center gap-1 disabled:opacity-40 cursor-pointer transition"
              >
                <X size={12} />
                Clear Cart
              </button>
            </div>
          </div>

          {/* Column Headers */}
          <div className="grid grid-cols-12 px-3.5 py-1.5 bg-slate-50/50 border-b border-slate-200 text-[11px] font-semibold text-slate-500 shrink-0">
            <div className="col-span-5">Item</div>
            <div className="col-span-2 text-right">Price</div>
            <div className="col-span-3 text-center">Qty</div>
            <div className="col-span-2 text-right">Total</div>
          </div>

          {/* Cart Items */}
          <div className="flex-1 min-h-0 overflow-y-auto px-3.5 py-1 divide-y divide-slate-100">
            {cart.map(item => {
              const total = lineTotal(item);
              return (
                <div key={item.id} className="grid grid-cols-12 items-center py-2.5 gap-1 group">
                  <div className="col-span-5 flex items-center gap-2 min-w-0 pr-1">
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-slate-800 truncate leading-tight">{item.name}</div>
                      <div className="text-[10px] text-slate-400">{item.unit}</div>
                    </div>
                  </div>
                  <div className="col-span-2 text-right text-[11px] font-medium text-slate-600 tabular-nums">
                    {getCurrencySymbol()}{item.price.toFixed(0)}
                  </div>
                  <div className="col-span-3 flex items-center justify-center gap-1">
                    <button onClick={() => updQty(item.id, -1)}
                      className="w-5 h-5 rounded bg-slate-100 flex items-center justify-center hover:bg-slate-200 text-slate-700 cursor-pointer">
                      <Minus size={10} />
                    </button>
                    <span className="w-5 text-center text-xs font-bold text-slate-800 tabular-nums">{item.qty}</span>
                    <button onClick={() => updQty(item.id, 1)}
                      className="w-5 h-5 rounded bg-slate-100 flex items-center justify-center hover:bg-slate-200 text-slate-700 cursor-pointer">
                      <Plus size={10} />
                    </button>
                  </div>
                  <div className="col-span-2 flex items-center justify-end gap-1">
                    <span className="text-xs font-bold text-slate-900 tabular-nums">{getCurrencySymbol()}{total.toFixed(0)}</span>
                    <button onClick={() => remItem(item.id)}
                      className="text-slate-300 hover:text-rose-600 opacity-0 group-hover:opacity-100 cursor-pointer">
                      <X size={11} />
                    </button>
                  </div>
                </div>
              );
            })}

            {cart.length === 0 && (
              <div className="flex flex-col items-center justify-center h-full text-center py-10">
                <div className="w-11 h-11 rounded-lg bg-slate-100 text-slate-500 flex items-center justify-center mb-2.5 border border-slate-200/80">
                  <ShoppingCart size={20} />
                </div>
                <p className="text-xs font-semibold text-slate-700">No items in order</p>
                <p className="text-[11px] text-slate-400 mt-0.5">Select products from the grid to add</p>
              </div>
            )}
          </div>

          {/* Summary Box + Payment + Action Buttons */}
          <div className="shrink-0 border-t border-slate-200 bg-slate-50/60 p-3 space-y-2.5">
            <div className="grid grid-cols-2 gap-2.5 items-stretch">
              <div className="space-y-1 text-xs flex flex-col justify-center">
                <div className="flex justify-between">
                  <span className="text-slate-500">Subtotal</span>
                  <span className="font-semibold text-slate-800 tabular-nums">{fmt(subtotal)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Discount</span>
                  <span className="font-semibold text-rose-500 tabular-nums">-{fmt(discAmt)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">VAT (5%)</span>
                  <span className="font-semibold text-slate-800 tabular-nums">+{fmt(vatAmt)}</span>
                </div>
              </div>
              <div className="rounded-lg border border-violet-200 bg-violet-50/70 px-3 py-2 flex flex-col justify-center">
                <span className="text-[10.5px] font-semibold text-slate-600">Total payable</span>
                <span className="text-xl font-black text-brand-primary tabular-nums tracking-tight">
                  {fmt(grandTotal)}
                </span>
              </div>
            </div>

            {/* 5-Column Payment Methods */}
            <div className="grid grid-cols-5 gap-1.5">
              {[
                { key: "cash", label: "Cash", Icon: Banknote },
                { key: "card", label: "Card", Icon: CreditCard },
                { key: "mobile", label: "Mobile Pay", Icon: Smartphone },
                { key: "credit", label: "Credit", Icon: Gift },
                { key: "other", label: "More", Icon: MoreHorizontal },
              ].map(pm => {
                const active = payMethod === pm.key;
                return (
                  <button
                    key={pm.key}
                    type="button"
                    onClick={() => setPayMethod(pm.key)}
                    className={`flex flex-col items-center justify-center gap-1 p-1.5 rounded-md border text-center transition-all cursor-pointer h-13 ${
                      active
                        ? "bg-brand-gradient text-white border-brand-primary shadow-brand-button"
                        : "bg-white text-slate-700 border-slate-200 hover:bg-sky-50/70 hover:border-brand-primary/50 hover:text-brand-primary"
                    }`}
                  >
                    <pm.Icon size={15} />
                    <span className="text-[10px] font-semibold leading-none">{pm.label}</span>
                  </button>
                );
              })}
            </div>

            {/* Action Buttons: Save & Hold, Pay Now */}
            <div className="flex items-center gap-2">
              <CustomButton
                type="button"
                variant="outline"
                onClick={() => setShowHoldModal(true)}
                disabled={cart.length === 0}
                leftIcon={<PauseCircle size={15} />}
                className="flex-1 !h-11 !rounded-md !text-xs font-semibold"
              >
                Save &amp; Hold
              </CustomButton>

              <CustomButton
                type="button"
                variant="primary"
                disabled={cart.length === 0 || submitting}
                onClick={openCheckoutModal}
                className="flex-[2] !h-11 !rounded-md !text-sm font-bold flex !items-center !justify-between !px-4"
              >
                <div className="flex items-center gap-1.5 min-w-0">
                  <CheckCircle2 size={16} className="shrink-0" />
                  <span className="text-xs sm:text-sm font-extrabold whitespace-nowrap">Pay Now</span>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <span className="text-sm font-black tabular-nums whitespace-nowrap">{fmt(grandTotal)}</span>
                  <ArrowRight size={15} />
                </div>
              </CustomButton>
            </div>
          </div>
        </div>
      </div>

      {/* ═══ BOTTOM ENTERPRISE BAR & TODAY'S SUMMARY (Exact Retail POS Style) ═══ */}
      <div className="flex-none px-2.5 pb-2.5 flex gap-2.5 items-stretch bg-slate-50">
        <div className="flex-1 min-w-0 flex flex-col gap-1.5">
          {/* Row 1: Module Cards */}
          <div className="grid grid-cols-7 gap-1.5">
            {[
              { title: "Multi-Branch", sub: "Main Branch", Icon: Building2, cls: "bg-sky-50 border-sky-200 text-sky-700", iconBg: "bg-sky-600", href: "/branches" },
              { title: "Warehouse", sub: "Bakery Stock", Icon: Landmark, cls: "bg-indigo-50 border-indigo-200 text-indigo-700", iconBg: "bg-indigo-600", href: "/warehouses" },
              { title: "Accounting", sub: fmt(todaySales), Icon: BookOpen, cls: "bg-emerald-50 border-emerald-200 text-emerald-700", iconBg: "bg-emerald-600", href: "/accounting" },
              { title: "HR & Staff", sub: "Active Staff", Icon: Users, cls: "bg-amber-50 border-amber-200 text-amber-700", iconBg: "bg-amber-500", href: "/hrm" },
              { title: "BI Dashboard", sub: "Sales vs Target", Icon: BarChart2, cls: "bg-cyan-50 border-cyan-200 text-cyan-700", iconBg: "bg-cyan-600", href: "/reports" },
              { title: "Bakery Hub", sub: "Production", Icon: Brain, cls: "bg-rose-50 border-rose-200 text-rose-700", iconBg: "bg-rose-600", href: "/bakery" },
              { title: "Franchise", sub: "Outlets", Icon: Store, cls: "bg-violet-50 border-violet-200 text-violet-700", iconBg: "bg-violet-600", href: "/franchise" },
            ].map((m) => (
              <button
                key={m.title}
                type="button"
                onClick={() => router.push(m.href)}
                className={`flex items-center gap-2 px-2.5 py-1.5 rounded-md border text-left transition hover:shadow-xs cursor-pointer ${m.cls}`}
              >
                <div className={`p-1.5 rounded-md text-white shrink-0 ${m.iconBg}`}>
                  <m.Icon size={13} />
                </div>
                <div className="min-w-0 leading-tight">
                  <div className="text-[10.5px] font-bold text-slate-800 truncate">{m.title}</div>
                  <div className="text-[9.5px] font-medium truncate opacity-80">{m.sub}</div>
                </div>
              </button>
            ))}
          </div>

          {/* Row 2: Quick Tools */}
          <div className="grid grid-cols-8 gap-1.5">
            {[
              { label: "Hold Orders", Icon: PauseCircle, onClick: () => setShowHoldModal(true) },
              { label: "Recent Orders", Icon: Clock, onClick: () => router.push("/sales/orders") },
              { label: "Price Check", Icon: Tag, onClick: () => searchInputRef.current?.focus() },
              { label: "Stock Lookup", Icon: Search, onClick: () => setLowStockOnly((v) => !v) },
              { label: "Return", Icon: RotateCcw, onClick: () => router.push("/returns") },
              { label: "Discount", Icon: DollarSign, onClick: () => openCheckoutModal() },
              { label: "Note", Icon: FileText, onClick: () => setShowHoldModal(true) },
              { label: "Calculator", Icon: Calculator, onClick: () => openCheckoutModal() },
            ].map((t) => (
              <button
                key={t.label}
                type="button"
                onClick={t.onClick}
                className="h-8 px-2 rounded-md border border-slate-200 bg-white hover:bg-slate-50 text-[11px] font-semibold text-slate-700 flex items-center justify-center gap-1.5 cursor-pointer transition"
              >
                <t.Icon size={12} className="text-brand-primary shrink-0" />
                <span className="truncate">{t.label}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Right: Today's Summary */}
        <div className="hidden lg:flex w-[420px] xl:w-[460px] shrink-0 flex-col justify-between rounded-md border border-slate-200 bg-white p-2.5 shadow-2xs">
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
              <TrendingUp size={13} className="text-brand-primary" /> Today&apos;s summary
            </span>
            <span className="text-[10px] font-semibold text-violet-700 bg-violet-50 border border-violet-200 px-2 py-0.5 rounded">
              Bakery POS
            </span>
          </div>
          <div className="grid grid-cols-4 gap-1.5">
            <div className="rounded border border-sky-200 bg-sky-50/60 px-2 py-1 text-center">
              <div className="text-[9.5px] font-medium text-sky-700">Sales</div>
              <div className="text-xs font-extrabold text-slate-900 tabular-nums">{fmt(todaySales)}</div>
            </div>
            <div className="rounded border border-indigo-200 bg-indigo-50/60 px-2 py-1 text-center">
              <div className="text-[9.5px] font-medium text-indigo-700">Transactions</div>
              <div className="text-xs font-extrabold text-slate-900 tabular-nums">{todayOrders}</div>
            </div>
            <div className="rounded border border-amber-200 bg-amber-50/60 px-2 py-1 text-center">
              <div className="text-[9.5px] font-medium text-amber-700">Avg. sale</div>
              <div className="text-xs font-extrabold text-slate-900 tabular-nums">
                {fmt(todayOrders > 0 ? todaySales / todayOrders : 0)}
              </div>
            </div>
            <div className="rounded border border-emerald-200 bg-emerald-50/60 px-2 py-1 text-center">
              <div className="text-[9.5px] font-medium text-emerald-700">Items in cart</div>
              <div className="text-xs font-extrabold text-slate-900 tabular-nums">
                {cart.reduce((s, i) => s + i.qty, 0)}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* ═══ HOLD SALE MODAL ═════════════════════════════════════════════════ */}
      <CustomModal open={showHoldModal} onClose={() => setShowHoldModal(false)} title="Hold Sale & Saved Bills" size="md">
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
              <CustomButton themeColor="orange" onClick={handleHoldSale} disabled={cart.length === 0}>
                Hold Cart
              </CustomButton>
            </div>
          </div>

          <div>
            <h4 className="text-xs font-bold text-gray-600 mb-2">Held Orders ({heldSales.length})</h4>
            {heldSales.length === 0 ? (
              <p className="text-xs text-slate-400 py-4 text-center bg-slate-50 rounded-sm border border-dashed border-slate-200">No orders currently held.</p>
            ) : (
              <div className="space-y-2 max-h-[220px] overflow-y-auto pr-1">
                {heldSales.map(h => (
                  <div key={h.id} className="flex items-center justify-between p-3 bg-slate-50 border border-slate-200 rounded-sm hover:border-amber-300 transition-colors">
                    <div>
                      <div className="text-xs font-bold text-gray-600">{h.id} — <span className="text-amber-700">{h.note}</span></div>
                      <div className="text-[10px] text-slate-400">{h.items.length} Items • Saved at {h.time}</div>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="text-xs font-black text-slate-800">{fmt(h.total)}</span>
                      <button onClick={() => restoreHeldSale(h)} className="px-3 py-1.5 bg-amber-700 text-white text-xs font-bold rounded-lg hover:bg-amber-800 transition-colors">
                        Resume
                      </button>
                    </div>
                  </div>
                ))}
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
              className={`flex items-center gap-1.5 px-4 py-2 text-xs font-extrabold border-b-2 transition-all ${
                custModalTab === "view"
                  ? "border-amber-700 text-amber-900 bg-amber-50/80 rounded-t-xl"
                  : "border-transparent text-slate-500 hover:text-slate-800"
              }`}>
              <User size={14} className="text-amber-700" />
              View Customers ({customers.length})
            </button>
            <button
              type="button"
              onClick={() => setCustModalTab("add")}
              className={`flex items-center gap-1.5 px-4 py-2 text-xs font-extrabold border-b-2 transition-all ${
                custModalTab === "add"
                  ? "border-amber-700 text-amber-900 bg-amber-50/80 rounded-t-xl"
                  : "border-transparent text-slate-500 hover:text-slate-800"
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
                  className="w-full h-9 pl-9 pr-8 text-xs font-medium border border-amber-200 rounded-sm outline-none focus:border-amber-500 focus:ring-2 focus:ring-amber-500/20 bg-white"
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
                            <span className="text-xs font-black text-gray-600">{c.name}</span>
                            {isSelected && (
                              <span className="text-[9px] font-bold text-amber-800 bg-amber-100 border border-amber-200 px-1.5 py-0.2 rounded-full">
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
                              ? "bg-amber-700 text-white shadow-xs"
                              : "bg-white border border-slate-300 text-slate-700 hover:bg-amber-500 hover:text-white hover:border-amber-600"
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
                    No customer matching &ldquo;{custSearchQuery}&rdquo; found.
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

      {/* ═══ BAKERY CHECKOUT & PAYMENT MODAL ═══════════════════════════════════ */}
      <CustomModal
        open={showCheckoutModal}
        onClose={() => !submitting && setShowCheckoutModal(false)}
        title="Checkout & Payment"
        subtitle={`${cart.length} item${cart.length !== 1 ? "s" : ""} · ${activeCustomerObj?.name || "Walk-in Customer"} · Cashier: ${user?.name || "Admin"}`}
        icon={<ShoppingBag size={18} />}
        size="lg"
        maxWidth="max-w-xl"
        themeColor="amber"
      >
        <div className="space-y-4">
          {/* ── Total Payable Strip ── */}
          <div className="rounded-sm border border-amber-200 bg-gradient-to-br from-amber-50 to-orange-50/50 px-5 py-4">
            <div className="flex items-center justify-between gap-4">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-amber-800/80 mb-0.5">
                  Total Payable
                </p>
                <p className="text-2xl sm:text-3xl font-black tabular-nums text-amber-800 leading-none">
                  {fmt(grandTotal)}
                </p>
              </div>
              <div className="text-xs font-bold text-slate-600 space-y-1 text-right shrink-0">
                <div className="flex justify-between gap-5">
                  <span className="text-slate-400">Subtotal:</span>
                  <span>{fmt(subtotal)}</span>
                </div>
                {discAmt > 0 && (
                  <div className="flex justify-between gap-5 text-emerald-600">
                    <span>Discount:</span>
                    <span>−{fmt(discAmt)}</span>
                  </div>
                )}
                <div className="flex justify-between gap-5">
                  <span className="text-slate-400">VAT (5%):</span>
                  <span>{fmt(vatAmt)}</span>
                </div>
              </div>
            </div>
          </div>

          {/* ── Payment Method Selector ── */}
          <div>
            <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-2">
              Payment Method
            </label>
            <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
              {BAKERY_CHECKOUT_METHODS.map(({ id, label, Icon }) => {
                const active = checkoutPayMethod === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => {
                      setCheckoutPayMethod(id);
                      setPayMethod(mapModalMethodToPanel(id));
                    }}
                    className={`flex flex-col items-center justify-center gap-1.5 rounded-sm border-2 py-3 px-1.5 text-center transition cursor-pointer ${
                      active
                        ? "border-amber-600 bg-amber-700 text-white shadow-md shadow-amber-500/20 scale-[1.02]"
                        : "border-slate-200 bg-white text-slate-600 hover:border-amber-300 hover:bg-amber-50/50"
                    }`}
                  >
                    <Icon size={18} />
                    <span className="text-[10.5px] font-black leading-tight">{label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* ── CASH TENDERING INPUT & DENOMINATIONS ── */}
          {checkoutPayMethod === "CASH" && (
            <div className="rounded-sm border border-slate-200 bg-slate-50/70 p-4 space-y-3">
              <div className="flex items-center justify-between">
                <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  Cash Tendered ({getCurrencySymbol()})
                </label>
                <button
                  type="button"
                  onClick={() =>
                    setCashTenderedInput(
                      grandTotal % 1 === 0 ? grandTotal.toFixed(0) : grandTotal.toFixed(2)
                    )
                  }
                  className="px-2.5 py-1 text-xs font-bold text-amber-700 bg-amber-50 hover:bg-amber-100 rounded-sm border border-amber-200 transition cursor-pointer"
                >
                  Exact Amount ({fmt(grandTotal)})
                </button>
              </div>

              <div className="relative">
                <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-lg font-black text-slate-400">{getCurrencySymbol()}</span>
                <input
                  type="number"
                  min="0"
                  step="any"
                  autoFocus
                  value={cashTenderedInput}
                  onChange={(e) => setCashTenderedInput(e.target.value)}
                  onFocus={(e) => {
                    if (e.target.value === "0") setCashTenderedInput("");
                    else e.target.select();
                  }}
                  onBlur={(e) => {
                    if (!e.target.value) setCashTenderedInput("0");
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      const val = parseFloat(cashTenderedInput) || 0;
                      if (val >= grandTotal && !submitting) {
                        void handleCompleteCheckout("CASH", val);
                      }
                    }
                  }}
                  placeholder="0.00"
                  className="w-full rounded-sm border border-slate-300 bg-white py-2.5 pl-9 pr-4 text-2xl font-black text-right tabular-nums text-gray-600 focus:border-amber-600 focus:ring-2 focus:ring-amber-200 focus:outline-none transition"
                />
              </div>

              {/* Quick Denomination Presets */}
              <div className="grid grid-cols-4 gap-2 pt-0.5">
                {[10, 20, 50, 100, 200, 500, 1000, 2000].map((denom) => (
                  <button
                    key={denom}
                    type="button"
                    onClick={() => {
                      const cur = parseFloat(cashTenderedInput) || 0;
                      const next = Math.round((cur + denom) * 100) / 100;
                      setCashTenderedInput(next % 1 === 0 ? next.toFixed(0) : next.toFixed(2));
                    }}
                    className="rounded-sm border border-slate-200 bg-white py-1.5 text-xs font-bold text-gray-600 hover:bg-amber-50 hover:border-amber-300 hover:text-amber-800 transition cursor-pointer"
                  >
                    +{getCurrencySymbol()}{denom >= 1000 ? `${denom / 1000}k` : denom}
                  </button>
                ))}
              </div>

              {/* Live Return Change / Remaining Due */}
              {(parseFloat(cashTenderedInput) || 0) >= grandTotal ? (
                <div className="flex items-center justify-between rounded-sm bg-emerald-50 border border-emerald-200 p-3 text-emerald-800">
                  <span className="text-xs font-bold">Change to Return</span>
                  <span className="text-lg font-black tabular-nums">
                    {fmt(Math.max((parseFloat(cashTenderedInput) || 0) - grandTotal, 0))}
                  </span>
                </div>
              ) : (parseFloat(cashTenderedInput) || 0) > 0 ? (
                <div className="flex items-center justify-between rounded-sm bg-amber-50 border border-amber-200 p-3 text-amber-800">
                  <span className="text-xs font-bold">Remaining Due</span>
                  <span className="text-lg font-black tabular-nums">
                    {fmt(grandTotal - (parseFloat(cashTenderedInput) || 0))}
                  </span>
                </div>
              ) : (
                <div className="flex items-center justify-between rounded-sm bg-slate-100 border border-slate-200 p-3 text-slate-500">
                  <span className="text-xs font-medium">Enter cash amount received from customer</span>
                  <span className="text-xs font-bold tabular-nums">Total: {fmt(grandTotal)}</span>
                </div>
              )}
            </div>
          )}

          {/* ── CARD REFERENCE INPUT ── */}
          {checkoutPayMethod === "CARD" && (
            <div className="rounded-sm border border-slate-200 bg-slate-50/70 p-4 space-y-2.5">
              <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500">
                Card / POS Transaction Reference
              </label>
              <input
                type="text"
                autoFocus
                value={cardReference}
                onChange={(e) => setCardReference(e.target.value)}
                placeholder="Card authorization code or last 4 digits..."
                className="w-full rounded-sm border border-slate-300 bg-white py-2.5 px-3 text-xs font-semibold text-gray-600 focus:border-amber-600 focus:ring-2 focus:ring-amber-200 focus:outline-none transition"
              />
            </div>
          )}

          {/* ── MOBILE BANKING INPUT ── */}
          {checkoutPayMethod === "MFS" && (
            <div className="rounded-sm border border-slate-200 bg-slate-50/70 p-4 space-y-3">
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-2">
                  Mobile Banking Provider
                </label>
                <div className="grid grid-cols-4 gap-2">
                  {(["bKash", "Nagad", "Rocket", "Upay"] as const).map((p) => (
                    <button
                      key={p}
                      type="button"
                      onClick={() => setMfsProvider(p)}
                      className={`py-2 px-2 rounded-sm border text-xs font-bold transition cursor-pointer ${
                        mfsProvider === p
                          ? "border-amber-600 bg-amber-700 text-white shadow-xs"
                          : "border-slate-200 bg-white text-slate-600 hover:bg-amber-50 hover:border-amber-300"
                      }`}
                    >
                      {p}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                  Transaction ID (TrxID)
                </label>
                <input
                  type="text"
                  value={mfsTrxId}
                  onChange={(e) => setMfsTrxId(e.target.value)}
                  placeholder="Enter TrxID (e.g. 9J4K2L8X)..."
                  className="w-full rounded-sm border border-slate-300 bg-white py-2.5 px-3 text-xs font-semibold text-gray-600 focus:border-amber-600 focus:ring-2 focus:ring-amber-200 focus:outline-none transition"
                />
              </div>
            </div>
          )}

          {/* ── BANK / OTHER INPUT ── */}
          {checkoutPayMethod === "BANK" && (
            <div className="rounded-sm border border-slate-200 bg-slate-50/70 p-4 space-y-2.5">
              <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500">
                Bank Transfer / Voucher Reference
              </label>
              <input
                type="text"
                autoFocus
                value={bankReference}
                onChange={(e) => setBankReference(e.target.value)}
                placeholder="Enter bank slip / reference number..."
                className="w-full rounded-sm border border-slate-300 bg-white py-2.5 px-3 text-xs font-semibold text-gray-600 focus:border-amber-600 focus:ring-2 focus:ring-amber-200 focus:outline-none transition"
              />
            </div>
          )}

          {/* ── FULL CREDIT SALE NOTICE ── */}
          {checkoutPayMethod === "CREDIT" && (
            <div className="rounded-sm border border-amber-200 bg-amber-50/80 p-4 space-y-1">
              <p className="text-xs font-bold text-amber-900">Customer Credit Sale</p>
              <p className="text-[11px] text-amber-800">
                Total amount ({fmt(grandTotal)}) will be recorded as receivable against{" "}
                <span className="font-bold">{activeCustomerObj?.name || "Walk-in Customer"}</span>.
              </p>
            </div>
          )}

          {/* ── PARTIAL DUE INPUT ── */}
          {checkoutPayMethod === "DUE" && (
            <div className="rounded-sm border border-amber-200 bg-amber-50/60 p-4 space-y-3">
              <div className="flex items-center justify-between">
                <label className="text-[11px] font-bold uppercase tracking-wider text-amber-900">
                  Paid Now / Advance ({getCurrencySymbol()})
                </label>
                <span className="text-[11px] font-semibold text-amber-700">
                  Customer: {activeCustomerObj?.name || "Walk-in Customer"}
                </span>
              </div>
              <div className="relative">
                <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-lg font-black text-slate-400">{getCurrencySymbol()}</span>
                <input
                  type="number"
                  min="0"
                  max={grandTotal}
                  step="any"
                  autoFocus
                  value={partialPaidInput}
                  onChange={(e) => setPartialPaidInput(e.target.value)}
                  onFocus={(e) => {
                    if (e.target.value === "0") setPartialPaidInput("");
                    else e.target.select();
                  }}
                  onBlur={(e) => {
                    if (!e.target.value) setPartialPaidInput("0");
                  }}
                  placeholder="0.00"
                  className="w-full rounded-sm border border-amber-300 bg-white py-2.5 pl-9 pr-4 text-xl font-black text-right tabular-nums text-gray-600 focus:border-amber-600 focus:ring-2 focus:ring-amber-200 focus:outline-none transition"
                />
              </div>
              <div className="flex items-center justify-between rounded-sm bg-white border border-amber-200 px-3 py-2.5 text-amber-900">
                <span className="text-xs font-bold">Remaining Due on Account</span>
                <span className="text-base font-black tabular-nums">
                  {fmt(Math.max(grandTotal - (parseFloat(partialPaidInput) || 0), 0))}
                </span>
              </div>
            </div>
          )}

          {/* ── PRINT TOGGLE ── */}
          <div className="flex items-center justify-between rounded-sm border border-slate-200 bg-white px-4 py-3">
            <div className="flex items-center gap-3">
              <div className="flex h-8 w-8 items-center justify-center rounded-sm bg-amber-50 text-amber-700 border border-amber-100">
                <Printer size={15} />
              </div>
              <div>
                <p className="text-xs font-bold text-gray-600">Auto-Print Thermal Receipt</p>
                <p className="text-[10px] font-medium text-slate-400">Open print dialog after payment</p>
              </div>
            </div>
            <CustomSwitch
              checked={autoPrintReceipt}
              onChange={setAutoPrintReceipt}
              themeColor="amber"
              size="sm"
              aria-label="Auto print receipt toggle"
            />
          </div>

          {/* ── MODAL FOOTER ACTIONS ── */}
          <div className="flex items-center gap-2.5 pt-1">
            <button
              type="button"
              disabled={submitting}
              onClick={() => setShowCheckoutModal(false)}
              className="px-5 py-3 rounded-sm border border-slate-200 bg-white hover:bg-slate-50 text-xs font-bold text-slate-600 transition cursor-pointer disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={
                submitting ||
                (checkoutPayMethod === "CASH" && (parseFloat(cashTenderedInput) || 0) < grandTotal) ||
                (checkoutPayMethod === "DUE" && ((parseFloat(partialPaidInput) || 0) < 0 || (parseFloat(partialPaidInput) || 0) >= grandTotal))
              }
              onClick={() => void handleCompleteCheckout()}
              className="flex-1 flex items-center justify-center gap-2 py-3 px-4 rounded-sm bg-gradient-to-r from-amber-700 via-amber-600 to-orange-600 hover:from-amber-800 hover:to-orange-700 text-white font-black text-sm shadow-md shadow-amber-500/20 transition cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {submitting ? (
                <>
                  <RefreshCw size={17} className="animate-spin" /> Processing Payment...
                </>
              ) : checkoutPayMethod === "CASH" && (parseFloat(cashTenderedInput) || 0) < grandTotal ? (
                <>
                  <Banknote size={17} /> Enter Tendered Cash ({fmt(grandTotal)})
                </>
              ) : checkoutPayMethod === "DUE" && (parseFloat(partialPaidInput) || 0) >= grandTotal ? (
                <>
                  <Clock size={17} /> Use Cash for Full Payment
                </>
              ) : (
                <>
                  <CheckCircle2 size={17} /> Complete Sale ({fmt(grandTotal)})
                </>
              )}
            </button>
          </div>
        </div>
      </CustomModal>

      {/* ═══ THERMAL RECEIPT MODAL (SHOWN AFTER PAYMENT COMPLETION) ═══════════ */}
      {saleResult && (
        <CustomModal
          open={!!saleResult}
          onClose={() => {
            setSaleResult(null);
            setSaleSnapshot(null);
          }}
          title="Sale Invoice & Receipt"
          subtitle={`Invoice ${saleResult.invoiceNo}`}
          icon={<Receipt size={18} />}
          size="md"
          themeColor="amber"
        >
          <ReceiptModal
            result={saleResult}
            cart={saleSnapshot?.cart || []}
            payments={saleSnapshot?.payments || []}
            customerName={saleSnapshot?.customerName}
            cashierName={user?.name || "Admin"}
            onNewSale={() => {
              setSaleResult(null);
              setSaleSnapshot(null);
            }}
          />
        </CustomModal>
      )}

    </div>
  );
}
