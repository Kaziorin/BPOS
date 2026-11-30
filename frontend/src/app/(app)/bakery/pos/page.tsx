"use client";

import React, { useState, useEffect, useRef, useCallback, useMemo } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Search, ChevronDown, ChevronRight, MoreHorizontal,
  Plus, Minus, X, Pause, Printer, DollarSign, CreditCard,
  Smartphone, Receipt, Clock, LayoutGrid, List,
  UserPlus, ShoppingBag, FileText, Tag, Landmark,
  BarChart2, Truck, Star, ShoppingCart, ArrowRight, ArrowLeft,
  User, Check, Sparkles, RefreshCw, Zap, ShieldCheck, Maximize, Minimize,
  Banknote, CheckCircle2, Building2,
} from "lucide-react";
import { CustomModal, CustomButton, CustomInput, CustomSelect, CustomSwitch } from "@/components/custom";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { LanguageToggle } from "@/lib/i18n";
import { useBarcodeScanner, playScanErrorBeep } from "@/lib/useBarcodeScanner";
import { PosBrandLogo } from "@/components/pos/PosBrandLogo";
import { ReceiptModal } from "../../retail-pos/ReceiptModal";
import type { SaleResult, PaymentLine } from "../../retail-pos/pos-types";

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
  const fetchProducts = useCallback(async (pageArg = page, catArg = activeCat, searchArg = search) => {
    try {
      const qs = new URLSearchParams({
        page: String(pageArg),
        limit: String(PAGE_SIZE),
      });
      if (catArg && catArg !== "all") qs.set("categoryId", catArg);
      if (searchArg && searchArg.trim()) qs.set("search", searchArg.trim());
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
            emoji: attr.emoji || "🧁",
            bgGradient: attr.bgGradient || "from-amber-100/80 via-amber-50/60 to-yellow-100/40",
            sku: p.sku || "",
            barcode: p.barcode || "",
          };
        });
        setProducts(mapped);
      }
    } catch (err) {
      console.error("Failed to fetch products:", err);
    }
  }, [page, activeCat, search]);

  const fetchCategories = useCallback(async () => {
    try {
      const res: any = await api.get("/api/v1/products/categories");
      const list = res?.data?.data || res?.data || (Array.isArray(res) ? res : []);
      if (Array.isArray(list)) {
        const mapped: Category[] = list
          .filter((c: any) => {
            const cid = String(c.id || "").trim().toLowerCase();
            const cname = String(c.name || "").trim().toLowerCase();
            return cid !== "all" && cname !== "all" && cname !== "all products";
          })
          .map((c: any) => ({
            id: String(c.id),
            label: c.name || "Category",
            emoji: c.icon || "🧁",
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
  }, [activeCat, search]);

  useEffect(() => {
    const tId = setTimeout(() => {
      fetchProducts(page, activeCat, search);
    }, 150);
    return () => clearTimeout(tId);
  }, [page, activeCat, search, fetchProducts]);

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
          const res: any = await api.get("/products", { params: { search: code, limit: 1 } });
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

  const fmt     = (n: number) => `৳ ${n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  const timeStr = time.toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit", hour12: true });
  const dateStr = time.toLocaleDateString("en-US", { day: "2-digit", month: "long", year: "numeric" });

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
    <div data-theme="manufacturing" className="theme-manufacturing fixed inset-0 flex flex-col bg-[#fffbeb] select-none overflow-hidden"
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

      {/* ═══ HEADER ══════════════════════════════════════════════════════════ */}
      <header className="flex-none h-[60px] bg-white/85 backdrop-blur-xl flex items-center gap-3 px-4 z-30 border-b border-amber-200/60 shadow-[0_4px_20px_-2px_rgba(245,158,11,0.06)] relative">
        <Link
          href="/bakery"
          className="flex items-center justify-center w-9 h-9 rounded-sm border border-amber-200 bg-amber-50/80 text-amber-800 hover:bg-amber-100 transition shrink-0"
          title="Back to Bakery Hub"
        >
          <ArrowLeft size={16} />
        </Link>

        {/* Logo */}
        <PosBrandLogo
          label="Bakery POS"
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
            className="w-full h-[38px] rounded-sm border border-amber-200 bg-white/95 pl-9.5 pr-20 text-[12px] font-medium outline-none focus:border-amber-500 focus:ring-2 focus:ring-amber-500/20 transition-all placeholder:text-slate-400 shadow-sm"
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
          <div className="flex items-center gap-2.5 bg-white/90 border border-slate-200 rounded-sm px-3 h-[38px] shadow-sm hover:border-amber-300 transition-all">
            <div className="w-6.5 h-6.5 rounded-sm bg-amber-50 border border-amber-100 flex items-center justify-center flex-none">
              <FileText size={14} className="text-amber-700" />
            </div>
            <div>
              <div className="text-[9px] text-slate-400 font-bold uppercase tracking-wider leading-none mb-0.5">Today&apos;s Sales</div>
              <div className="text-[12px] font-black text-amber-800 leading-none">{fmt(todaySales)}</div>
            </div>
          </div>

          {/* Total Orders */}
          <div className="flex items-center gap-2.5 bg-white/90 border border-slate-200 rounded-sm px-3 h-[38px] shadow-sm hover:border-slate-300 transition-all">
            <div className="w-6.5 h-6.5 rounded-sm bg-slate-100 border border-slate-200 flex items-center justify-center flex-none">
              <ShoppingBag size={14} className="text-gray-600" />
            </div>
            <div>
              <div className="text-[9px] text-slate-400 font-bold uppercase tracking-wider leading-none mb-0.5">Total Orders</div>
              <div className="text-[12px] font-black text-gray-600 leading-none">{todayOrders} Orders</div>
            </div>
          </div>

          {/* Live Clock */}
          <div className="flex items-center gap-2.5 bg-white/90 border border-slate-200 rounded-sm px-3 h-[38px] shadow-sm hover:border-amber-300 transition-all">
            <div className="w-6.5 h-6.5 rounded-sm bg-amber-50 border border-amber-100 flex items-center justify-center flex-none">
              <Clock size={14} className="text-amber-600" />
            </div>
            <div>
              <div className="text-[12px] font-black text-gray-600 leading-none">{timeStr}</div>
              <div className="text-[9px] text-slate-400 font-semibold leading-none mt-0.5">{dateStr}</div>
            </div>
          </div>

          {/* Admin User */}
          <div className="flex items-center gap-2.5 bg-white/90 border border-slate-200 rounded-sm px-3 h-[38px] cursor-pointer hover:border-amber-400 hover:shadow-md transition-all">
            <div className="w-6.5 h-6.5 rounded-sm bg-gradient-to-br from-amber-500 to-yellow-600 flex items-center justify-center text-white text-[11px] font-black flex-none shadow-sm">
              {(user?.name || "Admin").charAt(0).toUpperCase()}
            </div>
            <div>
              <div className="text-[11.5px] font-bold text-gray-600 leading-none">{user?.name || "Admin"}</div>
              <div className="text-[9px] text-slate-400 font-semibold leading-none mt-0.5">{user?.role || "Administrator"}</div>
            </div>
            <ChevronDown size={13} className="text-slate-400" />
          </div>

          <LanguageToggle />
          {/* Fullscreen Toggle Button */}
          <button
            type="button"
            onClick={toggleFullscreen}
            title={isFullscreen ? "Exit Fullscreen (F / Esc)" : "Toggle Fullscreen (F)"}
            aria-label="Toggle Fullscreen"
            className={`w-[38px] h-[38px] rounded-sm border flex items-center justify-center shadow-2xs transition-all cursor-pointer active:scale-95 ${
              isFullscreen
                ? "bg-amber-700 border-amber-700 text-white"
                : "bg-white border-slate-200 text-slate-600 hover:border-amber-300 hover:bg-amber-50/50 hover:text-amber-700"
            }`}
          >
            {isFullscreen ? <Minimize size={16} /> : <Maximize size={16} />}
          </button>
        </div>
      </header>

      {/* ═══ BODY ════════════════════════════════════════════════════════════ */}
      <div className="flex-1 min-h-0 flex gap-3 px-3.5 pb-2.5 pt-1.5 overflow-hidden z-10 relative">

        {/* ── LEFT PANEL (70%) ──────────────────────────────────────────────── */}
        <div className="w-[70%] min-w-0 flex flex-col bg-white/90 backdrop-blur-xl rounded-sm border border-amber-200/80 overflow-hidden shadow-[0_4px_25px_rgba(0,0,0,0.03)]">

          {/* Category Bar */}
          {(() => {
            const VISIBLE_CAT_LIMIT = 6;
            const visibleCategories = categories.slice(0, VISIBLE_CAT_LIMIT);
            const overflowCategories = categories.slice(VISIBLE_CAT_LIMIT);
            const isOverflowActive = overflowCategories.some(c => c.id === activeCat);
            const getCategoryCount = (c: Category) =>
              c.id === "all"
                ? products.length
                : products.filter(
                    (p) =>
                      p.cat === c.id ||
                      p.cat.toLowerCase() === c.id.toLowerCase() ||
                      p.cat.toLowerCase() === c.label.toLowerCase() ||
                      (p.catName || "").toLowerCase() === c.label.toLowerCase()
                  ).length;

            return (
              <div className="relative flex-none flex items-center justify-between gap-2.5 px-4 py-2.5 bg-amber-50/40 border-b border-amber-100/80">
                <div
                  className="flex items-center gap-2 overflow-x-auto flex-1 min-w-0"
                  style={{ scrollbarWidth: "none" }}
                >
                  {visibleCategories.map((c) => {
                    const active = activeCat === c.id;
                    const count = getCategoryCount(c);
                    return (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => {
                          setActiveCat(c.id);
                          setShowCatMoreMenu(false);
                        }}
                        className={`shrink-0 inline-flex items-center gap-2 rounded-lg border px-3.5 h-9 text-xs font-bold transition-colors cursor-pointer ${
                          active
                            ? "bg-amber-700 border-amber-700 text-white shadow-xs"
                            : "bg-white border-amber-200/70 text-slate-700 hover:border-amber-400 hover:bg-amber-50"
                        }`}
                      >
                        {c.id === "all" ? (
                          <LayoutGrid size={15} className={active ? "text-white" : "text-amber-600"} />
                        ) : (
                          <span className="text-sm leading-none">{c.emoji}</span>
                        )}
                        <span className="whitespace-nowrap">{c.label}</span>
                        <span
                          className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold tabular-nums ${
                            active ? "bg-white/20 text-white" : "bg-amber-100 text-amber-800"
                          }`}
                        >
                          {count}
                        </span>
                      </button>
                    );
                  })}
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {overflowCategories.length > 0 && (
                    <div ref={catMoreRef} className="relative">
                      <button
                        type="button"
                        onClick={() => setShowCatMoreMenu(prev => !prev)}
                        className={`inline-flex items-center gap-1.5 h-9 px-3 rounded-lg border text-xs font-bold transition-colors cursor-pointer ${
                          isOverflowActive || showCatMoreMenu
                            ? "bg-amber-700 border-amber-700 text-white shadow-xs"
                            : "border-amber-200/80 bg-white hover:bg-amber-50 text-amber-800"
                        }`}
                      >
                        <MoreHorizontal size={14} />
                        <span>More ({overflowCategories.length})</span>
                      </button>

                      {showCatMoreMenu && (
                        <div className="absolute right-0 top-11 z-40 w-56 rounded-lg border border-amber-200 bg-white shadow-xl p-1.5 space-y-0.5">
                          {overflowCategories.map((c) => {
                            const count = getCategoryCount(c);
                            const isSelected = activeCat === c.id;
                            return (
                              <button
                                key={c.id}
                                type="button"
                                onClick={() => {
                                  setActiveCat(c.id);
                                  setShowCatMoreMenu(false);
                                }}
                                className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-md text-xs font-bold transition-colors cursor-pointer ${
                                  isSelected
                                    ? "bg-amber-700 text-white"
                                    : "text-slate-700 hover:bg-amber-50 hover:text-amber-900"
                                }`}
                              >
                                <span className="flex items-center gap-2 min-w-0">
                                  <span className="text-sm leading-none">{c.emoji}</span>
                                  <span className="truncate">{c.label}</span>
                                </span>
                                <span
                                  className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold tabular-nums ${
                                    isSelected ? "bg-white/20 text-white" : "bg-amber-100 text-amber-800"
                                  }`}
                                >
                                  {count}
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      fetchProducts();
                      fetchCategories();
                      triggerToast("Menu & stock refreshed", "info");
                    }}
                    title="Refresh Menu & Categories"
                    className="shrink-0 inline-flex items-center gap-1.5 h-9 px-3 rounded-lg border border-amber-200/80 bg-white hover:bg-amber-50 text-xs font-bold text-amber-800 transition-colors cursor-pointer"
                  >
                    <RefreshCw size={13} />
                    <span className="hidden sm:inline">Refresh</span>
                  </button>
                </div>
              </div>
            );
          })()}

          {/* Products Header */}
          <div className="flex-none flex items-center justify-between px-4 py-2">
            <div className="flex items-center gap-2.5">
              <h2 className="text-[17px] font-black text-gray-600 flex items-center gap-2">
                Products
                <span className="text-[10.5px] font-bold text-amber-800 bg-amber-100/70 border border-amber-200 px-2.5 py-0.5 rounded-full shadow-2xs">
                  {totalProducts || filtered.length}
                </span>
              </h2>
              {activeCat !== "all" && (
                <button onClick={() => setActiveCat("all")}
                  className="flex items-center gap-1 bg-amber-50 hover:bg-amber-100 border border-amber-200 text-amber-700 font-bold text-[11px] px-3 py-0.5 rounded-full transition-colors ml-1 shadow-2xs">
                  View All <ArrowRight size={12} />
                </button>
              )}
            </div>

            <div className="flex items-center gap-2.5">
              <div className="flex items-center gap-1.5 bg-white border border-slate-200 rounded-sm px-2.5 py-1 text-[11.5px] font-semibold text-slate-600 hover:border-amber-400 shadow-sm transition-all">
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
                  <option value="name_asc">Name: A – Z</option>
                </select>
              </div>
              <div className="flex items-center gap-0.5 bg-slate-100/80 p-1 rounded-sm border border-slate-200/60">
                <button onClick={() => setViewMode("grid")}
                  className={`p-1 rounded-lg transition-all ${
                    viewMode === "grid" ? "bg-amber-600 text-white shadow-sm" : "text-slate-400 hover:text-slate-700"
                  }`}>
                  <LayoutGrid size={14} />
                </button>
                <button onClick={() => setViewMode("list")}
                  className={`p-1 rounded-lg transition-all ${
                    viewMode === "list" ? "bg-amber-600 text-white shadow-sm" : "text-slate-400 hover:text-slate-700"
                  }`}>
                  <List size={14} />
                </button>
              </div>
            </div>
          </div>

          {/* Product Grid */}
          <div className="flex-1 min-h-0 overflow-y-auto px-3.5 pb-2"
               style={{ scrollbarWidth: "thin", scrollbarColor: "#fde68a transparent" }}>
            <div className={`${viewMode === "grid"
              ? "grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-5 2xl:grid-cols-6 gap-2.5"
              : "flex flex-col gap-2"} pb-1`}>
              {filtered.map(p => {
                const isAdding = addedId === p.id;
                const stockRatio = Math.min(100, (p.stock / (p.maxStock || 150)) * 100);
                return (
                  <div key={p.id}
                    onClick={() => addToCart(p)}
                    className={`bg-white rounded-sm border border-slate-200/90 overflow-hidden cursor-pointer relative group transition-all duration-300 hover:-translate-y-1.5 hover:shadow-[0_16px_35px_-6px_rgba(245,158,11,0.25)] hover:border-amber-400 card-shine ${
                      isAdding ? "scale-[1.04] border-amber-500 shadow-[0_0_22px_rgba(249,115,22,0.45)] ring-2 ring-amber-400/50" : ""
                    } ${viewMode === "list" ? "flex items-center gap-3 p-2.5" : ""}`}>

                    {/* Floating +1 Particle Effect */}
                    {isAdding && (
                      <div className="absolute top-2 right-2 z-30 bg-gradient-to-r from-amber-600 to-amber-500 text-white font-black text-[11px] px-2.5 py-0.5 rounded-full shadow-lg border border-amber-300 animate-[floatUp_0.6s_ease-out_forwards] pointer-events-none flex items-center gap-0.5">
                        <Sparkles size={10} /> +1
                      </div>
                    )}

                    {/* Badge */}
                    {p.badge && (
                      <div className={`absolute top-2 left-2 z-10 text-[8px] font-black uppercase px-2 py-0.5 rounded-full border shadow-2xs ${p.badgeColor}`}>
                        {p.badge}
                      </div>
                    )}

                    {/* Image Area */}
                    {viewMode === "grid" ? (
                      <div className={`w-full h-[96px] bg-gradient-to-br ${p.bgGradient || "from-amber-50 via-amber-50/40 to-yellow-50/70"} flex items-center justify-center relative overflow-hidden group-hover:brightness-105 transition-all`}>
                        {/* Category Tag Top Right */}
                        <div className="absolute top-2 right-2 z-10 text-[8px] font-black uppercase tracking-wider text-amber-800 bg-white/85 backdrop-blur-sm border border-amber-200/60 px-1.5 py-0.5 rounded-full shadow-2xs">
                          {p.catName || p.cat}
                        </div>
                        {/* Circular Spotlight Disc */}
                        <div className="w-13 h-13 rounded-full bg-white/70 backdrop-blur-md border border-white/80 shadow-[0_4px_14px_rgba(0,0,0,0.06)] flex items-center justify-center group-hover:scale-115 group-hover:bg-white group-hover:rotate-6 transition-all duration-300">
                          <span className="text-[34px] leading-none drop-shadow-sm">{p.emoji}</span>
                        </div>
                      </div>
                    ) : (
                      <div className="w-11 h-11 rounded-sm bg-gradient-to-br from-amber-50 to-amber-50 flex items-center justify-center flex-none border border-amber-100 text-2xl shadow-2xs">
                        {p.emoji}
                      </div>
                    )}

                    {/* Info */}
                    <div className={viewMode === "grid" ? "p-2.5" : "flex-1 min-w-0"}>
                      <h3 className={`font-extrabold text-slate-800 leading-tight truncate group-hover:text-amber-950 ${viewMode === "grid" ? "text-[12.5px]" : "text-[13.5px]"}`}>{p.name}</h3>
                      
                      <div className="flex items-center justify-between text-[9.5px] font-semibold text-slate-400 mt-1">
                        <span>{p.unit}</span>
                        <span className="text-amber-600 font-bold flex items-center gap-1">
                          <span className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-pulse" />
                          {p.stock} in stock
                        </span>
                      </div>

                      {/* Visual Stock Level Progress Bar */}
                      {viewMode === "grid" && (
                        <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden mt-1.5 flex shadow-inner">
                          <div className={`h-full rounded-full transition-all duration-500 ${
                            stockRatio > 50 ? "bg-gradient-to-r from-amber-500 to-amber-400" : stockRatio > 20 ? "bg-gradient-to-r from-amber-500 to-yellow-400" : "bg-gradient-to-r from-rose-500 to-red-400"
                          }`} style={{ width: `${Math.max(12, stockRatio)}%` }} />
                        </div>
                      )}

                      {viewMode === "grid" ? (
                        <div className="flex items-center justify-between mt-2 pt-1.5 border-t border-slate-100">
                          <div className="bg-amber-50/90 border border-amber-200/80 text-amber-900 px-2 py-0.5 rounded-lg text-[13px] font-black shadow-2xs">
                            ৳ {p.price.toFixed(2)}
                          </div>
                          <button onClick={(e) => { e.stopPropagation(); addToCart(p); }}
                            title="Add to Cart"
                            className="w-7.5 h-7.5 rounded-full bg-gradient-to-tr from-amber-600 to-amber-500 hover:from-amber-700 hover:to-amber-600 active:scale-90 text-white flex items-center justify-center transition-all shadow-[0_4px_14px_rgba(217,119,6,0.35)] group-hover:scale-110 group-hover:shadow-[0_6px_18px_rgba(217,119,6,0.45)] flex-none">
                            <Plus size={14} strokeWidth={2.5} />
                          </button>
                        </div>
                      ) : (
                        <div className="flex items-center gap-3 mt-1">
                          <span className="bg-amber-50/90 border border-amber-200/80 text-amber-900 px-2 py-0.5 rounded-lg text-[13px] font-black shadow-2xs">৳ {p.price.toFixed(2)}</span>
                          <button onClick={(e) => { e.stopPropagation(); addToCart(p); }}
                            title="Add to Cart"
                            className="ml-auto w-7.5 h-7.5 rounded-full bg-gradient-to-tr from-amber-600 to-amber-500 hover:from-amber-700 hover:to-amber-600 active:scale-90 text-white flex items-center justify-center transition-all shadow-[0_4px_14px_rgba(217,119,6,0.35)] flex-none">
                            <Plus size={14} strokeWidth={2.5} />
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {totalPages > 1 && (
              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-sm border border-amber-200/80 bg-white px-3.5 py-2 shadow-2xs">
                <span className="text-xs font-semibold text-slate-500">
                  Showing {filtered.length} of {totalProducts || filtered.length} products (Page {page} of {totalPages})
                </span>
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    disabled={page <= 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    className="h-7 px-2.5 rounded-sm border border-amber-200 bg-white text-xs font-bold text-amber-900 hover:bg-amber-50 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer inline-flex items-center gap-1"
                  >
                    Prev
                  </button>
                  {Array.from({ length: totalPages }, (_, i) => i + 1).map((pNum) => (
                    <button
                      key={pNum}
                      type="button"
                      onClick={() => setPage(pNum)}
                      className={`w-7 h-7 rounded-sm text-xs font-bold transition-all cursor-pointer flex items-center justify-center ${
                        page === pNum
                          ? "bg-amber-600 text-white shadow-sm"
                          : "bg-white border border-amber-200 text-slate-700 hover:bg-amber-50 hover:text-amber-800 hover:border-amber-400"
                      }`}
                    >
                      {pNum}
                    </button>
                  ))}
                  <button
                    type="button"
                    disabled={page >= totalPages}
                    onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                    className="h-7 px-2.5 rounded-sm border border-amber-200 bg-white text-xs font-bold text-amber-900 hover:bg-amber-50 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer inline-flex items-center gap-1"
                  >
                    Next
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Action Buttons (Wired to real system routes & actions) */}
          <div className="relative flex-none flex items-center gap-2 px-3.5 py-2 bg-[#fffbeb] border-t border-amber-100/70">
            <div className="flex-1 flex items-center gap-2 overflow-x-auto" style={{ scrollbarWidth: "none" }}>
              {ACTION_BTNS.map(btn => {
                const isFilled = btn.label === "New Sale" || btn.label === "Hold Bill";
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
                        triggerToast("Payment mode set to Credit Sale");
                      } else if (btn.id === "hold") {
                        setShowHoldModal(true);
                      } else if (btn.id === "wh") {
                        router.push("/warehouses");
                      } else if (btn.id === "reports") {
                        router.push("/reports");
                      }
                    }}
                    className={`flex-1 min-w-[84px] h-[36px] flex items-center justify-center gap-1.5 px-2.5 border rounded-sm text-[11.5px] font-bold transition-colors whitespace-nowrap shadow-2xs cursor-pointer ${
                      btn.id === "credit" && payMethod === "credit"
                        ? "bg-amber-700 border-amber-700 text-white"
                        : "bg-[#fffbeb] hover:bg-[#fef3c7] border-amber-100/60 text-amber-950"
                    }`}
                  >
                    {isFilled ? (
                      <span className="w-5 h-5 rounded-full bg-amber-600 text-white flex items-center justify-center flex-none shadow-xs">
                        <btn.Icon size={11} strokeWidth={2.5} />
                      </span>
                    ) : (
                      <btn.Icon size={14} className={btn.id === "credit" && payMethod === "credit" ? "text-white flex-none" : "text-amber-700 flex-none"} />
                    )}
                    {btn.label}
                  </button>
                );
              })}
            </div>

            <div className="relative flex-none">
              <button
                type="button"
                onClick={() => setShowMoreMenu(prev => !prev)}
                title="More POS & System Modules"
                className="h-[36px] px-3 bg-[#fffbeb] hover:bg-[#fef3c7] border border-amber-100/60 rounded-sm text-amber-700 transition-colors flex items-center justify-center shadow-2xs cursor-pointer"
              >
                <MoreHorizontal size={16} />
              </button>
              {showMoreMenu && (
                <div className="absolute right-0 bottom-11 z-40 w-52 rounded-lg border border-amber-200 bg-white shadow-xl p-1.5 space-y-0.5 text-xs font-semibold text-slate-700">
                  {[
                    { label: "Held Orders Queue", href: "/pos/holds" },
                    { label: "Invoices & Receipts", href: "/invoices" },
                    { label: "Product Catalog", href: "/products" },
                    { label: "Bakery Production", href: "/bakery" },
                    { label: "Customer Display", href: "/customer-display" },
                    { label: "Printers & Hardware", href: "/hardware" },
                  ].map(item => (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={() => setShowMoreMenu(false)}
                      className="flex items-center justify-between px-3 py-2 rounded-md hover:bg-amber-50 hover:text-amber-900 transition-colors"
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
                    openCheckoutModal();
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
                className="flex-1 min-w-[82px] h-[36px] flex items-center gap-1.5 px-2.5 bg-[#fef3c7] hover:bg-[#fde68a] active:scale-[0.98] text-amber-950 rounded-sm transition-colors border border-amber-200/50 whitespace-nowrap shadow-2xs cursor-pointer"
              >
                <btn.Icon size={14} className="text-amber-700 flex-none" />
                <div className="text-left leading-none">
                  <div className="text-[10.5px] font-bold text-amber-950 mb-0.5">{btn.label}</div>
                  <div className="text-[9px] font-semibold text-amber-700/85">({btn.key})</div>
                </div>
              </button>
            ))}

            {/* Live Connectivity Status Pill */}
            <div className="flex-none h-[36px] flex items-center gap-2 px-3 bg-[#fef3c7] rounded-sm border border-amber-200/50 whitespace-nowrap ml-auto shadow-2xs">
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
                  {loading ? "Syncing..." : "Synced"}
                </div>
              </div>
            </div>
          </div>

        </div>

        {/* ── RIGHT CART PANEL (30%) ─────────────────────────────────────────── */}
        <div className="w-[30%] min-w-[350px] flex-none flex flex-col bg-white/95 backdrop-blur-xl rounded-sm border border-slate-200/90 shadow-[0_4px_25px_rgba(0,0,0,0.04)] overflow-hidden">

          {/* Cart Header */}
          <div className="flex-none px-3.5 py-3 flex items-center justify-between border-b border-slate-100 bg-gradient-to-r from-slate-50/90 via-white to-amber-50/40">
            <div className="flex items-center gap-2.5">
              <div className="w-8.5 h-8.5 rounded-sm bg-gradient-to-br from-amber-50 to-amber-50 border border-amber-200 flex items-center justify-center flex-none shadow-sm">
                <ShoppingCart size={16} className="text-amber-700" />
              </div>
              <div>
                <div className="text-[13px] font-black text-gray-600 leading-tight flex items-center gap-1.5">
                  Current Sale
                  <span className="w-1.5 h-1.5 rounded-full bg-amber-500 inline-block shadow-[0_0_6px_#f59e0b]" />
                </div>
                <div className="text-[10px] font-mono font-bold text-slate-400">
                  Order #{String(todayOrders + 1).padStart(4, "0")}
                </div>
              </div>
            </div>
            <div className="flex gap-1.5">
              <button onClick={() => setShowHoldModal(true)}
                className="flex items-center gap-1 px-2.5 py-1 bg-amber-50 border border-amber-200 text-amber-800 text-[11px] font-bold rounded-lg hover:bg-amber-100 transition-all shadow-2xs">
                <Pause size={11} /> Hold <span className="opacity-60">(F7)</span>
              </button>
              <button onClick={() => {
                  if (cart.length > 0) { setCart([]); triggerToast("Cart Cleared", "info"); }
                }}
                className="flex items-center gap-1 px-2.5 py-1 bg-rose-50 border border-rose-200 text-rose-700 text-[11px] font-bold rounded-sm hover:bg-rose-100 transition-all shadow-2xs">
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
               style={{ scrollbarWidth: "thin", scrollbarColor: "#fde68a transparent" }}>
            {cart.map(item => {
              const total = lineTotal(item);
              return (
                <div key={item.id}
                  className="grid items-center px-3 py-2 hover:bg-amber-50/50 border-b border-slate-50 group transition-all"
                  style={{ gridTemplateColumns: "1fr 72px 60px 52px 64px 20px" }}>
                  {/* Item */}
                  <div className="flex items-center gap-2 min-w-0 pr-1">
                    <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-amber-50 to-amber-50 border border-amber-100 flex items-center justify-center flex-none text-[16px] shadow-2xs group-hover:scale-110 transition-transform">
                      {item.emoji}
                    </div>
                    <div className="min-w-0">
                      <div className="text-[11px] font-bold text-gray-600 truncate leading-tight">{item.name}</div>
                      <div className="text-[9.5px] text-slate-400 font-medium">{item.unit}</div>
                    </div>
                  </div>
                  {/* Qty */}
                  <div className="flex items-center justify-center gap-1">
                    <button onClick={() => updQty(item.id, -1)}
                      className="w-5 h-5 rounded bg-slate-100 flex items-center justify-center hover:bg-amber-200 text-slate-700 active:scale-95 transition-all">
                      <Minus size={9} />
                    </button>
                    <span className="w-4 text-center text-[11.5px] font-bold text-gray-600">{item.qty}</span>
                    <button onClick={() => updQty(item.id, 1)}
                      className="w-5 h-5 rounded bg-slate-100 flex items-center justify-center hover:bg-amber-200 text-slate-700 active:scale-95 transition-all">
                      <Plus size={9} />
                    </button>
                  </div>
                  {/* Price */}
                  <div className="text-right text-[10.5px] font-semibold text-slate-600">৳ {item.price.toFixed(2)}</div>
                  {/* Discount */}
                  <div className="text-right">
                    {item.discount > 0
                      ? <span className="text-[9px] font-bold text-amber-700 bg-amber-50 border border-amber-200 px-1 py-0.5 rounded shadow-2xs">{item.discount}%</span>
                      : <span className="text-[10px] text-slate-300">—</span>}
                  </div>
                  {/* Total */}
                  <div className="text-right text-[11px] font-black text-gray-600">৳ {total.toFixed(2)}</div>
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
                <div className="w-12 h-12 rounded-full bg-amber-50 flex items-center justify-center text-amber-600 mb-2 border border-amber-100 shadow-inner">
                  <ShoppingCart size={22} strokeWidth={1.5} />
                </div>
                <h4 className="text-xs font-bold text-gray-600">Cart is Empty</h4>
                <p className="text-[10px] text-slate-400 mt-0.5 max-w-[180px]">Click any product card to start building this sale.</p>
              </div>
            )}
          </div>

          {/* Summary Box */}
          <div className="flex-none border-t border-slate-100 px-3.5 pt-2.5 pb-2 bg-gradient-to-b from-white via-amber-50/20 to-amber-50/50">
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
                <span className="text-slate-500 font-medium">VAT (5%)</span>
                <span className="font-bold text-gray-600">{fmt(vatAmt)}</span>
              </div>
            </div>
            <div className="flex justify-between items-center pt-2 mt-2 border-t border-dashed border-amber-200/80 bg-amber-50/80 -mx-3.5 px-3.5 py-2">
              <span className="text-[14.5px] font-black text-amber-950">Grand Total</span>
              <span className="text-[22px] font-black bg-gradient-to-r from-amber-800 via-amber-600 to-amber-700 bg-clip-text text-transparent tracking-tight">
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
            <button onClick={() => setShowCustModal(true)}
              className="flex-none flex items-center gap-1 border border-amber-200 rounded-sm px-3 py-1.5 text-[11px] font-bold text-amber-700 hover:bg-amber-50 transition-colors shadow-2xs bg-white whitespace-nowrap">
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
                      ? "bg-amber-700 border-amber-800 text-white shadow-xs"
                      : "bg-slate-50 border-slate-200 hover:border-amber-300 hover:bg-amber-50/50 text-slate-700 hover:scale-[1.01]"
                  }`}>
                  <pm.Icon size={12} className={active ? "text-white" : pm.color} />
                  <span className="truncate">{pm.label}</span>
                </button>
              );
            })}
          </div>

          {/* ── RIGHT PANEL FOOTER (PROCESS SALE BUTTON) ─────────────────────── */}
          <div className="flex-none p-3 bg-slate-50/90 border-t border-slate-100">
            <button
              type="button"
              onClick={openCheckoutModal}
              className="w-full flex items-center justify-between bg-amber-700 hover:bg-amber-800 text-white rounded-sm px-4 py-3 transition-all active:scale-[0.98] group relative overflow-hidden shadow-xs cursor-pointer"
            >
              <div className="flex items-center gap-2.5 relative z-10">
                <div className="w-8.5 h-8.5 rounded-sm bg-white/20 backdrop-blur-md flex items-center justify-center shadow-inner group-hover:scale-110 group-hover:rotate-6 transition-transform">
                  <Printer size={16} />
                </div>
                <div className="text-left">
                  <div className="text-[14px] font-black leading-tight tracking-wide">Process Sale</div>
                  <div className="text-[10px] font-semibold opacity-90">Shortcut Key (F9)</div>
                </div>
              </div>
              <div className="flex items-center gap-2 relative z-10">
                <span className="text-[14px] font-black tabular-nums">৳{grandTotal.toFixed(2)}</span>
                <ArrowRight size={20} className="group-hover:translate-x-1.5 transition-transform" />
              </div>
            </button>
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
                  Cash Tendered (৳)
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
                <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-lg font-black text-slate-400">৳</span>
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
                    +৳{denom >= 1000 ? `${denom / 1000}k` : denom}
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
                  Paid Now / Advance (৳)
                </label>
                <span className="text-[11px] font-semibold text-amber-700">
                  Customer: {activeCustomerObj?.name || "Walk-in Customer"}
                </span>
              </div>
              <div className="relative">
                <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-lg font-black text-slate-400">৳</span>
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
