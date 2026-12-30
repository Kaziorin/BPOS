"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import Link from "next/link";
import {
  ShoppingCart, Scale, Search, Plus, Trash2,
  PauseCircle, Play, CheckCircle2, Printer, ChevronLeft, ChevronRight,
  CreditCard, ShoppingBag, Clock, Users, History,
  Settings, Tag, RotateCcw, ScanLine, Gift, Package, Star,
  Apple, Coffee, Home, Wallet, FileText, X,
  Layers, Grid, AlignLeft, Camera, Info, AlertCircle,
  Utensils, Snowflake, Fish, Sparkles, Heart, ShieldCheck, ChevronDown,
  Maximize, Minimize, MoreVertical, TrendingUp, Truck, Bell, Zap, User, ArrowLeft,
} from "lucide-react";
import { api } from "@/lib/api";
import { fetchAllProducts, fetchBatches, applyBatchStock, fetchRegisterContext } from "@/lib/catalog";
import { CustomModal } from "@/components/custom/CustomModal";
import { CustomInput } from "@/components/custom/CustomInput";
import { CustomButton } from "@/components/custom/CustomButton";
import { CustomSelect } from "@/components/custom/CustomSelect";
import { CustomCheckbox } from "@/components/custom/CustomCheckbox";
import { publishCart } from "@/lib/customer-display";
import { useBarcodeScanner, playScanErrorBeep } from "@/lib/useBarcodeScanner";
import { PosBrandLogo } from "@/components/pos/PosBrandLogo";
import { LanguageToggle } from "@/lib/i18n";
import { resolveGroceryProductImage } from "@/components/grocery/grocery-image-helper";
import { getActiveIntlLocale, getCurrencySymbol } from "@/lib/format";

interface TenantInfo {
  branch: { id: string; name: string } | null;
  warehouse: { id: string; name: string } | null;
}
interface RawTenantInfo {
  tenant?: { id: string; slug: string; name: string; businessType: string; currency: string };
  branches?: { id: string; name: string }[];
  warehouses?: { id: string; name: string }[];
}
function pickTenantInfo(raw: RawTenantInfo): TenantInfo {
  return {
    branch: raw.branches?.[0] ? { id: raw.branches[0].id, name: raw.branches[0].name } : null,
    warehouse: raw.warehouses?.[0] ? { id: raw.warehouses[0].id, name: raw.warehouses[0].name } : null,
  };
}

interface CartItem {
  id: string; productId: string; name: string; sku: string;
  barcode?: string; unitPrice: number; qty: number;
  isWeighed?: boolean; weightKg?: number; lineTotal: number;
  discountPct?: number; uom?: string;
}
interface Product {
  id: string; name: string; sku: string; barcode?: string;
  sellingPrice: number; uom: string;
  category?: { name: string }; stock?: number;
  imageUrl?: string;
}

const EMOJI_MAP: [string, string][] = [
  ["banana", "🍌"], ["apple", "🍎"], ["potato", "🥔"], ["onion", "🧅"],
  ["tomato", "🍅"], ["cucumber", "🥒"], ["carrot", "🥕"], ["rice", "🌾"],
  ["oil", "🫙"], ["milk", "🥛"], ["egg", "🥚"], ["sugar", "🍬"],
  ["atta", "🌾"], ["flour", "🌾"], ["lays", "🍟"], ["chips", "🍟"],
  ["cola", "🥤"], ["coca", "🥤"], ["pepsi", "🥤"], ["nescafe", "☕"],
  ["coffee", "☕"], ["tea", "🍵"], ["soap", "🧼"], ["detergent", "🧴"],
  ["tissue", "🧻"], ["water", "💧"], ["bread", "🍞"], ["butter", "🧈"],
  ["cheese", "🧀"], ["yogurt", "🫙"], ["fish", "🐟"], ["meat", "🥩"],
  ["chicken", "🍗"], ["mango", "🥭"], ["orange", "🍊"], ["lemon", "🍋"],
  ["salt", "🧂"], ["pepper", "🌶"], ["biscuit", "🍪"], ["chocolate", "🍫"],
  ["croissant", "🥐"], ["cake", "🍰"], ["pizza", "🍕"], ["ice cream", "🍨"],
  ["nuggets", "🍗"], ["salmon", "🐟"], ["steak", "🥩"], ["wash", "🧴"],
  ["shampoo", "🧴"], ["baby", "🍼"], ["cat", "🐱"], ["dog", "🐶"],
];
function getEmoji(name: string) {
  const n = name.toLowerCase();
  for (const [k, e] of EMOJI_MAP) if (n.includes(k)) return e;
  return "🛒";
}
function getEmojiColor(_emoji: string) {
  return "#ffffff";
}

function getCustomerTier(pts: number) {
  if (pts >= 4000) return { name: "VIP", color: "text-purple-700", bg: "bg-purple-50", border: "border-purple-100" };
  if (pts >= 1500) return { name: "Gold", color: "text-amber-700", bg: "bg-amber-50", border: "border-amber-100" };
  if (pts >= 500) return { name: "Silver", color: "text-gray-600", bg: "bg-slate-50", border: "border-slate-100" };
  return { name: "Bronze", color: "text-orange-700", bg: "bg-orange-50", border: "border-orange-100" };
}

const PAY_CFG = [
  { id: "Cash", label: "Cash", Icon: Camera, bg: "bg-[#f0fdf4]", border: "border-[#dcfce7]", text: "text-[#15803d]", activeBorder: "border-[#16a34a]", activeRing: "ring-2 ring-[#16a34a]/30" },
  { id: "Card", label: "Card", Icon: CreditCard, bg: "bg-[#eff6ff]", border: "border-[#dbeafe]", text: "text-[#1d4ed8]", activeBorder: "border-[#2563eb]", activeRing: "ring-2 ring-[#2563eb]/30" },
  { id: "UPI / QR", label: "UPI / QR", Icon: Grid, bg: "bg-[#faf5ff]", border: "border-[#ede9fe]", text: "text-[#7c3aed]", activeBorder: "border-[#9333ea]", activeRing: "ring-2 ring-[#9333ea]/30" },
  { id: "Wallet", label: "Wallet", Icon: Wallet, bg: "bg-[#fff7ed]", border: "border-[#ffedd5]", text: "text-[#c2410c]", activeBorder: "border-[#ea580c]", activeRing: "ring-2 ring-[#ea580c]/30" },
  { id: "Split Payment", label: "Split Payment", Icon: Layers, bg: "bg-[#e6f4f1]", border: "border-[#ccfbf1]", text: "text-[#0d9488]", activeBorder: "border-[#0d9488]", activeRing: "ring-2 ring-[#0d9488]/30" },
] as const;

const FN_KEYS = [
  { label: "Price Check", key: "F3", Icon: Search },
  { label: "Barcode Lookup", key: "F4", Icon: ScanLine },
  { label: "Recent Sales", key: "F5", Icon: History },
  { label: "Return/Refund", key: "F6", Icon: RotateCcw },
] as const;

const NUM_KEYS = ["7", "8", "9", "⌫", "4", "5", "6", "+", "1", "2", "3", "−", "0", "00", ".", "="] as const;

export default function GroceryPOSPage() {
  const [tenantInfo, setTenantInfo] = useState<TenantInfo | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [cart, setCart] = useState<CartItem[]>(() => {
    if (typeof window === "undefined") return [];
    try {
      const saved = localStorage.getItem("bpos_grocery_cart");
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });
  const [scanInput, setScanInput] = useState("");
  const [searchFilter, setSearchFilter] = useState("");
  const [selectedCat, setSelectedCat] = useState("All Items");
  const [lowStockOnly, setLowStockOnly] = useState(false);
  const [sortBy, setSortBy] = useState<"name-asc" | "name-desc" | "price-asc" | "price-desc" | "stock">("name-asc");
  const [currentPage, setCurrentPage] = useState(1);
  const [totalProducts, setTotalProducts] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [apiCategories, setApiCategories] = useState<{ id: string; name: string }[]>([]);
  const [todaySales, setTodaySales] = useState(0);
  const [todayTxCount, setTodayTxCount] = useState(0);
  const [quickOpen, setQuickOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const [heldCarts, setHeldCarts] = useState<{ id: string; time: string; items: CartItem[] }[]>([]);
  const [payMethod, setPayMethod] = useState<"Cash" | "Card" | "UPI / QR" | "Wallet" | "Split Payment">("Cash");
  const [submitting, setSubmitting] = useState(false);
  const [completedInv, setCompletedInv] = useState<any | null>(null);
  const [discountPct, setDiscountPct] = useState("0.00");
  const [couponCode, setCouponCode] = useState("");
  const [salesNote, setSalesNote] = useState("");
  const [numBuf, setNumBuf] = useState("");
  const [numTarget, setNumTarget] = useState<string | null>(null);
  const [tenderedInput, setTenderedInput] = useState<string>("");
  const [now, setNow] = useState(new Date());
  const [scaleOpen, setScaleOpen] = useState(false);
  const [scaleProd, setScaleProd] = useState<Product | null>(null);
  const [grossKg, setGrossKg] = useState("1.000");

  // Additional Modal States
  const [customerModalOpen, setCustomerModalOpen] = useState(false);
  const [selectedCustomer, setSelectedCustomer] = useState<any>({ name: "Walk-in Customer", type: "Default Customer", points: 0, phone: "N/A", email: "", address: "" });
  const [customerList, setCustomerList] = useState<any[]>([]);
  const [isAddingCustomer, setIsAddingCustomer] = useState(false);
  const [newCustName, setNewCustName] = useState("");
  const [newCustPhone, setNewCustPhone] = useState("");
  const [newCustEmail, setNewCustEmail] = useState("");
  const [newCustAddress, setNewCustAddress] = useState("");
  const [newCustType, setNewCustType] = useState("Regular Customer");
  const [newCustPoints, setNewCustPoints] = useState("100");
  const [customerSearchQuery, setCustomerSearchQuery] = useState("");
  const [priceCheckOpen, setPriceCheckOpen] = useState(false);
  const [priceCheckQuery, setPriceCheckQuery] = useState("");
  const [recentSalesOpen, setRecentSalesOpen] = useState(false);
  const [salesSearchQuery, setSalesSearchQuery] = useState("");
  const [stockCheckOpen, setStockCheckOpen] = useState(false);
  const [offersOpen, setOffersOpen] = useState(false);
  const [heldCartsOpen, setHeldCartsOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [loyaltyModalOpen, setLoyaltyModalOpen] = useState(false);
  const [liveInvoiceModalOpen, setLiveInvoiceModalOpen] = useState(false);
  const [isLoyaltyApplied, setIsLoyaltyApplied] = useState(false);
  const [drawerToast, setDrawerToast] = useState(false);
  const [couponToast, setCouponToast] = useState("");
  const [soundEnabled, setSoundEnabled] = useState(true);

  // Hardware Settings State matching reference image (Kitchen printer removed, Scanner Audio Beep included)
  const [hardwareSettings, setHardwareSettings] = useState({
    receiptPrinter: true,
    cashDrawer: true,
    barcodeScanner: true,
    scannerBeep: true,
    cardTerminal: false,
    customerDisplay: false,
  });

  const [salesHistory, setSalesHistory] = useState<any[]>([]);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [showThreeDotMenu, setShowThreeDotMenu] = useState(false);

  const toggleFullscreen = useCallback(() => {
    if (typeof window === "undefined") return;
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen().catch((err) => {
        console.error("Error attempting to enable fullscreen:", err);
      });
    } else {
      if (document.exitFullscreen) {
        document.exitFullscreen().catch((err) => {
          console.error("Error attempting to exit fullscreen:", err);
        });
      }
    }
  }, []);

  const scanRef = useRef<HTMLInputElement>(null);
  const discountInputRef = useRef<HTMLInputElement>(null);
  const couponInputRef = useRef<HTMLInputElement>(null);
  const noteInputRef = useRef<HTMLInputElement>(null);

  const loadTenantInfo = useCallback(async () => {
    try {
      const ctx = await fetchRegisterContext();
      setTenantInfo(ctx as any);
    } catch {
      setTenantInfo(null);
    }
  }, []);

  useEffect(() => { const t = setInterval(() => setNow(new Date()), 30000); return () => clearInterval(t); }, []);

  useEffect(() => {
    const handleFullscreenChange = () => {
      setIsFullscreen(!!document.fullscreenElement);
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isTyping = target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.tagName === "SELECT" || target.isContentEditable);
      if (!isTyping && (e.key === "f" || e.key === "F")) {
        e.preventDefault();
        toggleFullscreen();
      }
    };
    document.addEventListener("fullscreenchange", handleFullscreenChange);
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("fullscreenchange", handleFullscreenChange);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [toggleFullscreen]);

  useEffect(() => {
    setCurrentPage(1);
  }, [searchFilter, selectedCat, sortBy]);

  useEffect(() => {
    api.get<any>("/products/categories", { params: { businessType: "GROCERY", status: "ACTIVE" } }).then((res) => {
      const list = Array.isArray(res?.data) ? res.data : Array.isArray(res) ? res : [];
      setApiCategories(list.filter((c: any) => c && c.id && c.name).map((c: any) => ({ id: String(c.id), name: String(c.name) })));
    }).catch(() => {});
    api.get<any>("/pos/stats/today").then((res) => {
      if (res?.data) {
        setTodaySales(Number(res.data.totalSales || res.data.revenue || 0));
        setTodayTxCount(Number(res.data.transactionCount || res.data.count || 0));
      }
    }).catch(() => {});
  }, []);

  const loadProducts = useCallback(async () => {
    try {
      const whId = tenantInfo?.warehouse?.id;
      const catObj = apiCategories.find((c) => c.name === selectedCat);
      const params: Record<string, any> = {
        page: currentPage,
        limit: 20,
        vertical: "grocery",
        status: "ACTIVE",
        sortBy,
      };
      if (whId) params.warehouseId = whId;
      if (searchFilter.trim()) params.search = searchFilter.trim();
      if (selectedCat !== "All Items" && catObj?.id) params.categoryId = catObj.id;

      const res: any = await api.get("/products", { params });
      const rawProducts = Array.isArray(res?.data?.data) ? res.data.data : Array.isArray(res?.data) ? res.data : Array.isArray(res) ? res : [];
      const pag = res?.data?.pagination ?? res?.pagination ?? {};
      setTotalProducts(Number(pag.total ?? rawProducts.length));
      setTotalPages(Math.max(1, Number(pag.totalPages ?? 1)));

      // Fetch batches; fall back cleanly to simple product totalStock when batches are absent
      const batches = await fetchBatches();
      const stockMap = new Map<string, number>();
      batches.forEach(b => {
        if (!whId || !b.warehouseId || b.warehouseId === whId) {
          stockMap.set(b.product.id, (stockMap.get(b.product.id) ?? 0) + Number(b.qty || 0));
        }
      });

      const formatted: Product[] = (Array.isArray(rawProducts) ? rawProducts : []).map(p => ({
        id: p.id,
        name: p.name,
        sku: p.sku,
        barcode: p.barcode || undefined,
        sellingPrice: Number(p.sellingPrice || 0),
        uom: p.unit?.name || p.uom || "pcs",
        category: p.category ? { name: p.category.name } : { name: "Grocery" },
        stock: stockMap.has(p.id) ? stockMap.get(p.id)! : Number(p.totalStock ?? p.stockQty ?? 0),
        imageUrl: p.imageUrl || p.images?.[0]?.url || undefined,
      }));
      setProducts(formatted);
    } catch (err) {
      console.warn("Load Products Warning:", err);
    }
  }, [tenantInfo?.warehouse?.id, currentPage, searchFilter, selectedCat, sortBy, apiCategories]);

  const loadCustomers = useCallback(async () => {
    try {
      const res: any = await api.get("/customers");
      const d = res?.data?.data ?? res?.data ?? res ?? [];
      if (Array.isArray(d)) {
        const formatted = d.map((c: any) => ({
          id: c.id,
          name: c.name || "Unknown Customer",
          phone: c.phone || "N/A",
          email: c.email || "",
          address: c.address || "",
          type: c.type || c.customerGroup?.name || "Regular Customer",
          points: c.loyaltyPoints || 0,
        }));
        setCustomerList(formatted);
      }
    } catch { }
  }, []);

  const loadSalesHistory = useCallback(async () => {
    try {
      const res: any = await api.get("/pos/sales", { params: { limit: 50 } });
      const data = res?.data ?? res ?? [];
      if (Array.isArray(data)) {
        const formatted = data.map((s: any) => ({
          id: s.id,
          invoiceNo: s.invoiceNo,
          grandTotal: Number(s.grandTotal ?? s.totalAmount ?? s.total ?? 0),
          subTotal: Number(s.subtotal ?? s.total ?? 0),
          discountTotal: Number(s.discountTotal ?? 0),
          taxTotal: Number(s.taxTotal ?? 0),
          paidTotal: Number(s.paidTotal ?? s.total ?? 0),
          changeReturn: Number(s.changeReturn ?? 0),
          items: s.items || [],
          customer: s.customer?.name || s.customerName || "Walk-in Customer",
          date: new Date(s.createdAt).toLocaleString(),
          paymentMethod: s.paymentMethod || "CASH",
          status: s.status
        }));
        setSalesHistory(formatted);
      }
    } catch { }
  }, []);

  useEffect(() => { loadTenantInfo(); loadProducts(); loadCustomers(); loadSalesHistory(); scanRef.current?.focus(); }, [loadTenantInfo, loadProducts, loadCustomers, loadSalesHistory]);

  const handleSaveNewCustomer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCustName.trim()) return;
    const createdCust = {
      name: newCustName.trim(),
      phone: newCustPhone.trim() || "N/A",
      email: newCustEmail.trim(),
      address: newCustAddress.trim(),
      type: "Regular Customer",
      points: 0,
    };
    try {
      await api.post("/customers", {
        name: createdCust.name,
        phone: createdCust.phone,
        email: createdCust.email,
        address: createdCust.address,
        status: "ACTIVE",
      });
    } catch { }

    setCustomerList(prev => [createdCust, ...prev]);
    setSelectedCustomer(createdCust);
    setNewCustName("");
    setNewCustPhone("");
    setNewCustEmail("");
    setNewCustAddress("");
    setNewCustPoints("100");
    setIsAddingCustomer(false);
    setCustomerModalOpen(false);
    setCouponToast(`New customer '${createdCust.name}' created & selected!`);
    setTimeout(() => setCouponToast(""), 3000);
  };

  const handleLoyaltyClick = () => {
    const pts = selectedCustomer.points || 0;

    // Toggle off if already applied
    if (isLoyaltyApplied) {
      setIsLoyaltyApplied(false);
      setDiscountPct("0.00");
      setCouponToast("Loyalty Cashback removed from cart.");
      setTimeout(() => setCouponToast(""), 3000);
      return;
    }

    // Minimum 500 points requirement check
    if (pts < 500) {
      const needed = 500 - pts;
      setCouponToast(`⚠️ Cashback alert: Minimum 500 points required! You need ${needed} more points.`);
      setTimeout(() => setCouponToast(""), 3500);
      return;
    }

    // Toggle on (Apply cashback)
    const cbPct = pts >= 4000 ? 10 : pts >= 1500 ? 7.5 : 5;
    setIsLoyaltyApplied(true);
    setDiscountPct(cbPct.toFixed(2));
    setCouponToast(`${cbPct}% Loyalty Cashback Applied to Cart! Click again to remove.`);
    setTimeout(() => setCouponToast(""), 3500);
  };

  const fmt = (n: number) => `${getCurrencySymbol()}${Number(n || 0).toLocaleString(getActiveIntlLocale(), { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

  const playBeep = () => {
    if (!soundEnabled || !hardwareSettings.scannerBeep) return;
    try {
      const ctx = new ((window as any).AudioContext || (window as any).webkitAudioContext)();
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = "sine"; o.frequency.setValueAtTime(1400, ctx.currentTime);
      g.gain.setValueAtTime(0.06, ctx.currentTime);
      g.gain.exponentialRampToValueAtTime(0.00001, ctx.currentTime + 0.07);
      o.connect(g); g.connect(ctx.destination);
      o.start(); o.stop(ctx.currentTime + 0.07);
    } catch { }
  };

  const playSuccessChime = () => {
    if (!soundEnabled) return;
    try {
      const ctx = new ((window as any).AudioContext || (window as any).webkitAudioContext)();
      const o1 = ctx.createOscillator(), g1 = ctx.createGain();
      o1.type = "sine"; o1.frequency.setValueAtTime(800, ctx.currentTime);
      g1.gain.setValueAtTime(0.1, ctx.currentTime);
      g1.gain.exponentialRampToValueAtTime(0.00001, ctx.currentTime + 0.12);
      o1.connect(g1); g1.connect(ctx.destination);
      o1.start(); o1.stop(ctx.currentTime + 0.12);

      setTimeout(() => {
        const o2 = ctx.createOscillator(), g2 = ctx.createGain();
        o2.type = "sine"; o2.frequency.setValueAtTime(1200, ctx.currentTime);
        g2.gain.setValueAtTime(0.1, ctx.currentTime);
        g2.gain.exponentialRampToValueAtTime(0.00001, ctx.currentTime + 0.2);
        o2.connect(g2); g2.connect(ctx.destination);
        o2.start(); o2.stop(ctx.currentTime + 0.2);
      }, 100);
    } catch { }
  };

  const triggerCashDrawer = () => {
    playBeep();
    setDrawerToast(true);
    setTimeout(() => setDrawerToast(false), 2500);
  };

  const applyCouponCode = (codeToApply?: string) => {
    const code = (codeToApply || couponCode).trim().toUpperCase();
    if (!code) return;
    if (code === "SAVE10" || code === "FRESH10") {
      setDiscountPct("10.00");
      setCouponCode(code);
      setCouponToast("🎉 10% Discount Coupon Applied!");
    } else if (code === "FLAT50" || code === "WELCOME15") {
      setDiscountPct("15.00");
      setCouponCode(code);
      setCouponToast("🎉 15% Special Coupon Applied!");
    } else if (code === "SUPER20") {
      setDiscountPct("20.00");
      setCouponCode(code);
      setCouponToast("🚀 20% Super Sale Coupon Applied!");
    } else {
      setCouponToast("⚠️ Invalid or expired coupon code");
    }
    setTimeout(() => setCouponToast(""), 3000);
  };

  const showStockAlert = (msg: string) => {
    playScanErrorBeep();
    setCouponToast(`⚠️ ${msg}`);
    setTimeout(() => setCouponToast(""), 3500);
  };

  const addToCart = (prod: Product, qty = 1, isWeighed = false, weightKg?: number): boolean => {
    const avail = Number(prod.stock ?? 0);
    const aq = isWeighed ? (weightKg || 1) : qty;
    if (avail <= 0) {
      showStockAlert(`"${prod.name}" is out of stock and cannot be added to cart.`);
      setScanInput("");
      return false;
    }
    const existingQty = cart.filter(i => i.productId === prod.id).reduce((s, i) => s + i.qty, 0);
    if (existingQty + aq > avail) {
      showStockAlert(`Insufficient stock for "${prod.name}": only ${avail} ${prod.uom || "pcs"} available.`);
      setScanInput("");
      return false;
    }
    playBeep();
    setCart(prev => {
      const prevQty = prev.filter(i => i.productId === prod.id).reduce((s, i) => s + i.qty, 0);
      if (prevQty + aq > avail) return prev;
      const idx = prev.findIndex(i => i.productId === prod.id && !i.isWeighed && !isWeighed);
      if (idx >= 0 && !isWeighed) {
        const copy = [...prev];
        const nq = copy[idx].qty + qty;
        copy[idx] = { ...copy[idx], qty: nq, lineTotal: nq * copy[idx].unitPrice };
        return copy;
      }
      const up = Number(prod.sellingPrice || 0);
      return [{ id: `${prod.id}-${Date.now()}`, productId: prod.id, name: prod.name, sku: prod.sku, barcode: prod.barcode, unitPrice: up, qty: aq, isWeighed, weightKg: isWeighed ? weightKg : undefined, lineTotal: aq * up, discountPct: 0, uom: prod.uom, image: (prod as any).image || (prod as any).imageUrl }, ...prev];
    });
    setScanInput(""); scanRef.current?.focus();
    return true;
  };

  const updateQty = (id: string, delta: number) => {
    const target = cart.find(i => i.id === id);
    if (!target) return;
    if (delta > 0) {
      const prod = products.find(p => p.id === target.productId);
      if (prod) {
        const avail = Number(prod.stock ?? 0);
        const totalInCart = cart.filter(i => i.productId === prod.id).reduce((s, i) => s + i.qty, 0);
        if (totalInCart + delta > avail) {
          showStockAlert(`Only ${avail} ${prod.uom || "pcs"} available for "${prod.name}".`);
          return;
        }
      }
    }
    setCart(prev => prev.map(i => { if (i.id !== id) return i; const nq = Math.max(i.isWeighed ? 0.05 : 1, Number((i.qty + delta).toFixed(3))); return { ...i, qty: nq, lineTotal: nq * i.unitPrice }; }).filter(i => i.qty > 0));
  };
  const removeItem = (id: string) => setCart(prev => prev.filter(i => i.id !== id));
  const clearCart = () => {
    setCart([]);
    try { localStorage.removeItem("bpos_grocery_cart"); } catch { }
    setDiscountPct("0.00");
    setCouponCode("");
    setSalesNote("");
    setTenderedInput("");
    setNumBuf("");
    setNumTarget(null);
  };

  useEffect(() => {
    try {
      if (cart.length > 0) {
        localStorage.setItem("bpos_grocery_cart", JSON.stringify(cart));
      } else {
        localStorage.removeItem("bpos_grocery_cart");
      }
    } catch { }
  }, [cart]);

  useEffect(() => {
    try {
      const resumeHoldId = localStorage.getItem("bpos_resume_hold_id");
      const rawCart = localStorage.getItem("bpos_general_cart");
      if (resumeHoldId && rawCart) {
        const parsed = JSON.parse(rawCart);
        if (Array.isArray(parsed) && parsed.length > 0) {
          setCart(parsed.map((it: any, idx: number) => ({
            id: String(it.id || `${it.productId || "item"}-${Date.now()}-${idx}`),
            productId: String(it.productId || it.id || ""),
            name: String(it.name || "Item"),
            sku: String(it.sku || ""),
            barcode: it.barcode || undefined,
            unitPrice: Number(it.unitPrice || it.price || 0),
            qty: Number(it.qty || 1),
            isWeighed: Boolean(it.isWeighed),
            weightKg: it.weightKg,
            lineTotal: Number(it.lineTotal ?? Number(it.qty || 1) * Number(it.unitPrice || it.price || 0)),
            discountPct: Number(it.discountPct || 0),
            uom: it.uom || "pcs",
            image: it.image || it.imageUrl,
          })));
          setCouponToast("📌 Held Cart Resumed");
          setTimeout(() => setCouponToast(""), 2500);
        }
        localStorage.removeItem("bpos_resume_hold_id");
        localStorage.removeItem("bpos_general_cart");
      }
    } catch { }
  }, []);

  const holdCart = () => {
    if (!cart.length) return;
    const holdId = `HOLD-${Date.now().toString().slice(-4)}`;
    const snapshot = [...cart];
    setHeldCarts(prev => [...prev, { id: holdId, time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }), items: snapshot }]);
    api.post("/api/v1/pos/holds", {
      holdRef: holdId,
      terminalMode: "GROCERY",
      items: snapshot,
      customerId: selectedCustomer?.id || null,
      subtotal: subTotal,
      total: grandTotal,
      notes: salesNote || "Grocery POS Hold",
    }).catch(() => { });
    clearCart();
    setCouponToast("📌 Bill Held Successfully");
    setTimeout(() => setCouponToast(""), 2500);
  };
  const recallCart = (h: { id: string; items: CartItem[] }) => { setCart(h.items); setHeldCarts(prev => prev.filter(x => x.id !== h.id)); setHeldCartsOpen(false); };
  const openScale = (prod: Product) => {
    if (Number(prod.stock ?? 0) <= 0) {
      showStockAlert(`"${prod.name}" is out of stock and cannot be added to cart.`);
      return;
    }
    setScaleProd(prod);
    setGrossKg("1.000");
    setScaleOpen(true);
  };
  const confirmScale = () => {
    if (!scaleProd) return;
    const net = Math.max(0.001, parseFloat(grossKg) || 0);
    if (addToCart(scaleProd, net, true, net)) {
      setScaleOpen(false);
      setScaleProd(null);
    }
  };

  const handleScanKey = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key !== "Enter") return;
    e.preventDefault();
    const code = scanInput.trim().toLowerCase();
    if (!code) return;
    const found = products.find(p => (p.barcode?.toLowerCase() === code) || (p.sku?.toLowerCase() === code) || p.name.toLowerCase() === code);
    if (found) {
      const isKg = found.uom?.toLowerCase().includes("kg") || found.uom?.toLowerCase().includes("gm");
      if (isKg) openScale(found);
      else addToCart(found);
    } else {
      showStockAlert(`Barcode "${scanInput}" not found.`);
    }
    setScanInput("");
  };

  useBarcodeScanner({
    enabled: hardwareSettings.barcodeScanner && !scaleOpen && !customerModalOpen && !settingsOpen,
    soundEnabled: hardwareSettings.scannerBeep,
    onScan: async (code) => {
      const norm = code.trim().toLowerCase();
      const found = products.find(
        (p) =>
          p.barcode?.toLowerCase() === norm ||
          p.sku?.toLowerCase() === norm ||
          p.name.toLowerCase() === norm ||
          p.id.toLowerCase() === norm
      );
      if (found) {
        const isKg = found.uom?.toLowerCase().includes("kg") || found.uom?.toLowerCase().includes("gm");
        if (isKg) openScale(found);
        else addToCart(found);
      } else {
        try {
          const whId = tenantInfo?.warehouse?.id;
          const res: any = await api.get("/products", {
            params: whId
              ? { search: code, limit: 1, warehouseId: whId, vertical: "grocery", status: "ACTIVE" }
              : { search: code, limit: 1, vertical: "grocery", status: "ACTIVE" },
          });
          const raw = res?.data?.data || res?.data || res;
          const fetched = Array.isArray(raw) ? raw[0] : null;
          if (fetched) {
            const mapped: Product = {
              id: fetched.id,
              name: fetched.name,
              sku: fetched.sku,
              barcode: fetched.barcode || undefined,
              sellingPrice: Number(fetched.sellingPrice || 0),
              uom: fetched.unit?.name || fetched.uom || "pcs",
              category: fetched.category ? { name: fetched.category.name } : { name: "Grocery" },
              stock: Number(fetched.totalStock ?? fetched.stockQty ?? 0),
              imageUrl: fetched.imageUrl || fetched.images?.[0]?.url || undefined,
            };
            addToCart(mapped);
          } else {
            showStockAlert(`Barcode "${code}" not found.`);
          }
        } catch {
          showStockAlert(`Barcode "${code}" not found.`);
        }
      }
    },
  });

  const subTotal = cart.reduce((a, i) => a + i.lineTotal, 0);
  const discAmt = subTotal * (parseFloat(discountPct) / 100 || 0);
  const totalItems = cart.length;
  const totalQty = cart.reduce((a, i) => a + i.qty, 0);
  const taxable = Math.max(0, subTotal - discAmt);
  const TAX_RATE = 0.15;
  const taxTotal = taxable * TAX_RATE;
  const grandTotal = taxable + taxTotal;
  const paidAmount = parseFloat(tenderedInput) > 0 ? parseFloat(tenderedInput) : grandTotal;
  const changeDue = Math.max(0, paidAmount - grandTotal);
  const remainingDue = Math.max(0, grandTotal - paidAmount);

  useEffect(() => {
    publishCart({
      updatedAt: Date.now(),
      lines: cart.map(i => ({
        name: i.name,
        qty: i.qty,
        unitPrice: i.unitPrice,
        discountAmount: i.discountPct ? (i.unitPrice * i.qty * i.discountPct / 100) : 0,
        uom: i.uom || "Pcs",
        image: (i as any).image || (i as any).imageUrl,
      })),
      subtotal: subTotal,
      discountTotal: discAmt,
      taxTotal: taxTotal,
      total: grandTotal,
      status: cart.length > 0 ? "ACTIVE" : "IDLE",
      customerName: selectedCustomer?.name !== "Walk-in Customer" ? selectedCustomer?.name : undefined,
      customerPoints: selectedCustomer?.points,
      customerTier: getCustomerTier(selectedCustomer?.points || 0).name,
      laneNo: "Lane 01",
    });
  }, [cart, subTotal, discAmt, grandTotal, selectedCustomer]);

  const numPress = (key: string) => {
    if (key === "⌫") {
      setNumBuf(p => {
        const next = p.slice(0, -1);
        if (!numTarget) setTenderedInput(next);
        return next;
      });
      return;
    }
    if (key === "=") {
      if (numTarget) {
        const v = parseFloat(numBuf);
        if (!isNaN(v) && v > 0) setCart(prev => prev.map(i => i.id === numTarget ? { ...i, qty: v, lineTotal: v * i.unitPrice } : i));
        setNumTarget(null);
        setNumBuf("");
      } else {
        handleCheckout();
      }
      return;
    }
    if (key === "C") {
      setNumBuf("");
      setNumTarget(null);
      setTenderedInput("");
      return;
    }
    setNumBuf(p => {
      const next = p + key;
      if (!numTarget) setTenderedInput(next);
      return next;
    });
  };

  const handleCheckout = async () => {
    if (!cart.length) return;

    // Pass branch/warehouse if available — backend auto-resolves if missing
    const bId = tenantInfo?.branch?.id || undefined;
    const wId = tenantInfo?.warehouse?.id || undefined;

    setSubmitting(true);

    const finalPaid = paidAmount;
    const finalChange = changeDue;

    try {
      const payload = {
        branchId: bId,
        warehouseId: wId,
        customerId: selectedCustomer?.id || null,
        items: cart.map(i => ({
          productId: i.productId,
          variantId: null,
          name: i.name,
          qty: i.qty,
          unitPrice: i.unitPrice,
          discountAmount: i.discountPct ? (i.unitPrice * i.qty * i.discountPct / 100) : 0,
          lineTotal: i.lineTotal
        })),
        payments: [{
          method: payMethod.toUpperCase().includes("CASH") ? "CASH" :
            payMethod.toUpperCase().includes("CARD") ? "CARD" :
              payMethod.toUpperCase().includes("WALLET") ? "WALLET" : "UPI",
          amount: grandTotal
        }],
        subTotal,
        grandTotal,
        discountTotal: discAmt,
        taxTotal: taxTotal,
        serviceCharge: 0,
        note: salesNote || `Grocery POS · ${payMethod}`
      };

      const res: any = await api.post("/api/v1/pos/confirm", payload);
      playSuccessChime();

      // The backend returns the full sale result
      const saleResult = res?.data ?? res ?? {};
      const invNo = saleResult.invoiceNo || `GRO-${Date.now().toString().slice(-6)}`;

      const completedRecord = {
        invoiceNo: invNo,
        items: [...cart],
        grandTotal,
        subTotal,
        discAmt,
        paymentMethod: payMethod,
        customer: selectedCustomer.name,
        date: new Date().toLocaleString(),
        paidAmount: finalPaid,
        changeReturn: finalChange
      };

      setCompletedInv(completedRecord);
      setSalesHistory(prev => [completedRecord, ...prev]);

      publishCart({
        updatedAt: Date.now(),
        invoiceNo: invNo,
        lines: cart.map(i => ({
          name: i.name,
          qty: i.qty,
          unitPrice: i.unitPrice,
          discountAmount: i.discountPct ? (i.unitPrice * i.qty * i.discountPct / 100) : 0,
          image: (i as any).image || (i as any).imageUrl,
        })),
        subtotal: subTotal,
        discountTotal: discAmt,
        taxTotal: taxTotal,
        total: grandTotal,
        paidTotal: finalPaid,
        changeTotal: finalChange,
        paymentMethod: payMethod,
        status: "PAID",
        customerName: selectedCustomer?.name !== "Walk-in Customer" ? selectedCustomer?.name : undefined,
        customerPoints: selectedCustomer?.points,
        customerTier: getCustomerTier(selectedCustomer?.points || 0).name,
        pointsEarned: Math.floor(grandTotal / 100),
      });

      // Reset POS state
      clearCart();
      setSelectedCustomer({ name: "Walk-in Customer", type: "Default Customer", points: 0, phone: "N/A", email: "", address: "" });

      // VITAL: Reload system products to show updated stock levels immediately
      await loadProducts();

      setCouponToast("🎉 Sale processed and synced with system successfully!");
      setTimeout(() => setCouponToast(""), 3500);

    } catch (err: any) {
      const errorMsg = err?.message || err?.response?.data?.error || err?.response?.data?.message || "Checkout failed. Please try again.";
      console.warn("POS Checkout Validation:", errorMsg);
      playScanErrorBeep();
      setCouponToast(`⚠️ ${errorMsg}`);
      setTimeout(() => setCouponToast(""), 6000);
    } finally {
      setSubmitting(false);
    }
  };

  // Global Keyboard listener
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (document.activeElement && ["INPUT", "TEXTAREA"].includes(document.activeElement.tagName)) {
        if (e.key === "Escape") (document.activeElement as HTMLElement).blur();
        return;
      }
      if (e.key === "F3") { e.preventDefault(); setPriceCheckOpen(true); }
      else if (e.key === "F4") { e.preventDefault(); scanRef.current?.focus(); }
      else if (e.key === "F5") { e.preventDefault(); setStockCheckOpen(true); }
      else if (e.key === "F6") { e.preventDefault(); setOffersOpen(true); }
      else if (e.key === "F7") { e.preventDefault(); if (cart.length) holdCart(); else setHeldCartsOpen(true); }
      else if (e.key === "F8") { e.preventDefault(); setRecentSalesOpen(true); }
      else if (e.key === "F9") { e.preventDefault(); triggerCashDrawer(); }
      else if (e.key === "F10") { e.preventDefault(); setIsAddingCustomer(true); setCustomerModalOpen(true); }
      else if (e.key === "F11") { e.preventDefault(); clearCart(); }
      else if (e.key === "F12") { e.preventDefault(); window.print(); }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [cart, payMethod]);

  const MAIN_CATS = ["All Items", "Fruits & Veg", "Grocery", "Beverages", "Snacks", "Dairy", "Household"];
  const MORE_CATS = ["Bakery", "Frozen Foods", "Meat & Fish", "Personal Care", "Baby Care", "Pet Supplies"];
  const CATS = [...MAIN_CATS, ...MORE_CATS];
  const CAT_ICON_MAP: Record<string, { icon: React.ReactNode; color: string }> = {
    "All Items": { icon: <Grid size={15} />, color: "text-emerald-600" },
    "Fruits & Veg": { icon: <Apple size={15} />, color: "text-emerald-500" },
    "Grocery": { icon: <ShoppingBag size={15} />, color: "text-orange-500" },
    "Beverages": { icon: <Coffee size={15} />, color: "text-blue-500" },
    "Snacks": { icon: <Package size={15} />, color: "text-amber-500" },
    "Dairy": { icon: <Star size={15} />, color: "text-emerald-600" },
    "Household": { icon: <Home size={15} />, color: "text-indigo-500" },
    "Bakery": { icon: <Utensils size={15} />, color: "text-amber-600" },
    "Frozen Foods": { icon: <Snowflake size={15} />, color: "text-cyan-500" },
    "Meat & Fish": { icon: <Fish size={15} />, color: "text-rose-500" },
    "Personal Care": { icon: <Sparkles size={15} />, color: "text-pink-500" },
    "Baby Care": { icon: <Heart size={15} />, color: "text-red-400" },
    "Pet Supplies": { icon: <ShieldCheck size={15} />, color: "text-emerald-700" },
  };
  const filteredProducts = products
    .filter((p) => {
      if (lowStockOnly && !((p.stock ?? 0) > 0 && (p.stock ?? 0) <= 10)) return false;
      const matchCat = selectedCat === "All Items" || (p.category?.name || "Grocery") === selectedCat;
      const q = searchFilter.toLowerCase().trim();
      return matchCat && (!q || p.name.toLowerCase().includes(q) || p.sku?.toLowerCase().includes(q) || p.barcode?.includes(q));
    })
    .sort((a, b) => {
      if (sortBy === "stock") return (b.stock ?? 0) - (a.stock ?? 0);
      return 0;
    });

  return (
    <>
      <div data-theme="grocery" className="theme-grocery relative flex flex-col h-screen w-screen bg-gradient-to-br from-[#dff8e9] via-[#f1fdf6] to-[#d2f4ea] select-none overflow-hidden" style={{ fontFamily: "var(--font-plus-jakarta), sans-serif" }}>

        {/* ══ FULL-CANVAS LUMINOUS BOTANICAL WAVE GRADIENT BACKDROP ══ */}
        <div className="absolute inset-0 pointer-events-none overflow-hidden z-0">
          {/* Ambient Luminous Mesh Auras across Full Viewport */}
          <div className="absolute -top-28 -left-24 w-[42vw] h-[42vw] max-w-[620px] max-h-[620px] rounded-full bg-lime-300/35 blur-3xl" />
          <div className="absolute -top-20 right-[-8%] w-[38vw] h-[38vw] max-w-[560px] max-h-[560px] rounded-full bg-teal-300/30 blur-3xl" />
          <div className="absolute top-[36%] left-[32%] w-[36vw] h-[36vw] max-w-[540px] max-h-[540px] rounded-full bg-emerald-300/25 blur-3xl" />

          {/* Top-Right Sculpted Botanical Ribbon Wave */}
          <svg className="absolute top-0 right-0 w-[60%] h-[300px] opacity-95" viewBox="0 0 860 300" fill="none" preserveAspectRatio="none">
            <path d="M 110 0 L 860 0 L 860 250 C 700 245, 575 140, 420 165 C 285 186, 190 95, 110 0 Z" fill="url(#top-right-mint-wave-1)" />
            <path d="M 240 0 L 860 0 L 860 185 C 720 170, 615 95, 485 112 C 375 126, 300 62, 240 0 Z" fill="url(#top-right-mint-wave-2)" />
            <path d="M 110 0 C 190 95, 285 186, 420 165 C 575 140, 700 245, 860 250" stroke="rgba(255, 255, 255, 0.72)" strokeWidth="1.8" strokeLinecap="round" />
            <defs>
              <linearGradient id="top-right-mint-wave-1" x1="100%" y1="0%" x2="0%" y2="100%">
                <stop offset="0%" stopColor="rgba(52, 211, 153, 0.42)" />
                <stop offset="50%" stopColor="rgba(167, 243, 208, 0.34)" />
                <stop offset="100%" stopColor="rgba(217, 249, 157, 0.08)" />
              </linearGradient>
              <linearGradient id="top-right-mint-wave-2" x1="100%" y1="0%" x2="10%" y2="100%">
                <stop offset="0%" stopColor="rgba(20, 184, 166, 0.34)" />
                <stop offset="60%" stopColor="rgba(110, 231, 183, 0.22)" />
                <stop offset="100%" stopColor="rgba(255, 255, 255, 0)" />
              </linearGradient>
            </defs>
          </svg>

          {/* Mid-Viewport Flowing Silk Contour Ribbons (Visible through Glass Gutters) */}
          <svg className="absolute inset-x-0 top-[24%] w-full h-[380px] opacity-90" viewBox="0 0 1440 380" fill="none" preserveAspectRatio="none">
            <path d="M 0 185 C 240 60, 520 265, 820 155 C 1090 55, 1280 185, 1440 120 L 1440 245 C 1250 295, 1060 175, 800 265 C 510 365, 240 175, 0 285 Z" fill="url(#mid-silk-ribbon)" />
            <path d="M 0 185 C 240 60, 520 265, 820 155 C 1090 55, 1280 185, 1440 120" stroke="rgba(16, 185, 129, 0.24)" strokeWidth="1.6" strokeLinecap="round" />
            <path d="M 0 235 C 260 125, 530 310, 815 205 C 1075 110, 1265 235, 1440 175" stroke="rgba(132, 204, 22, 0.22)" strokeWidth="1.3" strokeLinecap="round" />
            <defs>
              <linearGradient id="mid-silk-ribbon" x1="0%" y1="0%" x2="100%" y2="30%">
                <stop offset="0%" stopColor="rgba(190, 242, 100, 0.26)" />
                <stop offset="45%" stopColor="rgba(110, 231, 183, 0.24)" />
                <stop offset="100%" stopColor="rgba(94, 234, 212, 0.28)" />
              </linearGradient>
            </defs>
          </svg>

          {/* Bottom Layer 1: Sweeping High-Crest Mint-Emerald Silk Wave */}
          <svg className="absolute bottom-0 left-0 w-full h-[46%] opacity-95" viewBox="0 0 1440 420" fill="none" preserveAspectRatio="none">
            <path d="M 0 140 C 210 275, 445 30, 760 175 C 1030 295, 1235 85, 1440 155 L 1440 420 L 0 420 Z" fill="url(#mint-wave-top)" />
            <path d="M 0 140 C 210 275, 445 30, 760 175 C 1030 295, 1235 85, 1440 155" stroke="rgba(255, 255, 255, 0.78)" strokeWidth="2.2" strokeLinecap="round" />
            <defs>
              <linearGradient id="mint-wave-top" x1="0%" y1="0%" x2="100%" y2="35%">
                <stop offset="0%" stopColor="rgba(190, 242, 100, 0.64)" />
                <stop offset="35%" stopColor="rgba(110, 231, 183, 0.54)" />
                <stop offset="70%" stopColor="rgba(94, 234, 212, 0.48)" />
                <stop offset="100%" stopColor="rgba(52, 211, 153, 0.50)" />
              </linearGradient>
            </defs>
          </svg>

          {/* Bottom Layer 2: Vivid Lime-to-Emerald Botanical Wave */}
          <svg className="absolute bottom-0 left-0 w-full h-[33%] opacity-100" viewBox="0 0 1440 310" fill="none" preserveAspectRatio="none">
            <path d="M 0 65 C 215 215, 480 20, 800 155 C 1065 262, 1255 100, 1440 155 L 1440 310 L 0 310 Z" fill="url(#lime-wave-vivid)" />
            <path d="M 0 65 C 215 215, 480 20, 800 155 C 1065 262, 1255 100, 1440 155" stroke="rgba(236, 253, 245, 0.72)" strokeWidth="1.9" strokeLinecap="round" />
            <defs>
              <linearGradient id="lime-wave-vivid" x1="0%" y1="0%" x2="100%" y2="25%">
                <stop offset="0%" stopColor="rgba(163, 230, 53, 0.86)" />
                <stop offset="30%" stopColor="rgba(74, 222, 128, 0.74)" />
                <stop offset="68%" stopColor="rgba(16, 185, 129, 0.64)" />
                <stop offset="100%" stopColor="rgba(20, 184, 166, 0.60)" />
              </linearGradient>
            </defs>
          </svg>

          {/* Bottom Layer 3: Deep Luminous Emerald-Teal Foreground Ribbon */}
          <svg className="absolute -bottom-1 left-0 w-full h-[21%] opacity-95" viewBox="0 0 1440 200" fill="none" preserveAspectRatio="none">
            <path d="M 0 42 C 195 152, 435 16, 735 122 C 995 208, 1220 92, 1440 132 L 1440 200 L 0 200 Z" fill="url(#lime-wave-glow)" />
            <path d="M 0 42 C 195 152, 435 16, 735 122 C 995 208, 1220 92, 1440 132" stroke="rgba(255, 255, 255, 0.56)" strokeWidth="1.6" strokeLinecap="round" />
            <defs>
              <linearGradient id="lime-wave-glow" x1="0%" y1="0%" x2="100%" y2="15%">
                <stop offset="0%" stopColor="rgba(132, 204, 22, 0.90)" />
                <stop offset="34%" stopColor="rgba(34, 197, 94, 0.80)" />
                <stop offset="70%" stopColor="rgba(5, 150, 105, 0.74)" />
                <stop offset="100%" stopColor="rgba(13, 148, 136, 0.72)" />
              </linearGradient>
            </defs>
          </svg>
        </div>

        {/* ══ 1. TOP HEADER BAR (Floating Frosted Glass Botanical Header) ══ */}
        <header className="relative mx-3 mt-2.5 flex items-center justify-between px-3.5 py-2 rounded-2xl bg-white/82 backdrop-blur-2xl border border-white/95 ring-1 ring-emerald-500/15 z-30 shrink-0 shadow-[0_10px_30px_-12px_rgba(5,150,105,0.22)]">
          {/* Refined Whisper-Smooth Botanical Silk Sheen (No Clashing Strokes) */}
          <div className="absolute inset-0 rounded-2xl pointer-events-none overflow-hidden z-0">
            <svg className="absolute inset-0 w-full h-full" viewBox="0 0 1440 64" fill="none" preserveAspectRatio="none">
              <path d="M 260 64 C 460 12, 720 60, 1020 22 C 1200 0, 1340 20, 1440 6 L 1440 64 Z" fill="url(#header-silk-ribbon-a)" />
              <path d="M 0 48 C 190 66, 390 28, 650 54 C 920 76, 1180 18, 1440 42 L 1440 64 L 0 64 Z" fill="url(#header-silk-ribbon-b)" />
              <defs>
                <linearGradient id="header-silk-ribbon-a" x1="15%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="rgba(236, 253, 245, 0)" />
                  <stop offset="45%" stopColor="rgba(167, 243, 208, 0.24)" />
                  <stop offset="78%" stopColor="rgba(110, 231, 183, 0.30)" />
                  <stop offset="100%" stopColor="rgba(45, 212, 191, 0.26)" />
                </linearGradient>
                <linearGradient id="header-silk-ribbon-b" x1="0%" y1="100%" x2="100%" y2="0%">
                  <stop offset="0%" stopColor="rgba(217, 249, 157, 0.24)" />
                  <stop offset="35%" stopColor="rgba(167, 243, 208, 0.20)" />
                  <stop offset="72%" stopColor="rgba(153, 246, 228, 0.22)" />
                  <stop offset="100%" stopColor="rgba(52, 211, 153, 0.28)" />
                </linearGradient>
              </defs>
            </svg>
            {/* Subtle Bottom Specular Gradient Hairline */}
            <div className="absolute bottom-0 inset-x-8 h-[1.5px] bg-gradient-to-r from-transparent via-emerald-400/55 to-transparent" />
          </div>

          {/* Left Branding & Navigation */}
          <div className="relative z-10 flex items-center gap-2.5 h-9 shrink-0">
            <Link
              href="/grocery"
              title="Back to Grocery Hub"
              className="w-9 h-9 rounded-xl border border-emerald-200/80 bg-emerald-50/75 hover:bg-emerald-600 hover:border-emerald-600 hover:text-white text-emerald-700 flex items-center justify-center shadow-2xs transition-all duration-150 active:scale-95 cursor-pointer shrink-0"
            >
              <ArrowLeft size={16} strokeWidth={2.3} />
            </Link>
            <div className="h-5 w-px bg-emerald-200/70" />
            <PosBrandLogo
              label="Grocery POS"
              variant="blue"
              size="sm"
              showLabel={false}
            />
            <span className="hidden xl:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10.5px] font-bold tracking-wide bg-gradient-to-r from-emerald-50 to-teal-50 text-emerald-800 border border-emerald-200/80 shadow-2xs">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
              Grocery POS
            </span>
          </div>

          {/* Center Search Bar */}
          <div className="relative z-10 flex-1 max-w-lg mx-4 h-9 flex items-center">
            <div className="relative w-full h-9 flex items-center">
              <Search size={15} className="absolute left-3.5 text-emerald-600/75 pointer-events-none" />
              <input
                ref={scanRef}
                type="text"
                value={scanInput}
                onChange={e => { setScanInput(e.target.value); setSearchFilter(e.target.value); }}
                onKeyDown={handleScanKey}
                placeholder="Search product or scan barcode..."
                className="w-full h-9 pl-9 pr-20 bg-white/90 backdrop-blur-sm border border-emerald-200/80 rounded-xl text-xs font-medium text-slate-700 placeholder-slate-400 shadow-[inset_0_1px_2px_rgba(15,23,42,0.04)] focus:outline-none focus:ring-2 focus:ring-emerald-500/25 focus:border-emerald-500 focus:bg-white transition-all"
              />
              <div className="absolute right-2 flex items-center gap-1">
                {scanInput ? (
                  <button
                    type="button"
                    onClick={() => { setScanInput(""); setSearchFilter(""); }}
                    className="p-1 rounded-md text-slate-400 hover:text-slate-600 hover:bg-slate-100 cursor-pointer"
                    title="Clear search"
                  >
                    <X size={13} />
                  </button>
                ) : (
                  <span className="hidden sm:inline-flex items-center px-1.5 py-0.5 rounded-md text-[10px] font-mono font-bold text-emerald-700/70 bg-emerald-50/90 border border-emerald-200/70 pointer-events-none">
                    F4
                  </span>
                )}
                <button
                  type="button"
                  onClick={() => scanRef.current?.focus()}
                  title="Barcode Scanner Mode"
                  className="p-1.5 rounded-lg text-slate-400 hover:text-emerald-600 hover:bg-emerald-50 transition-all active:scale-90 cursor-pointer"
                >
                  <ScanLine size={14} />
                </button>
              </div>
            </div>
          </div>

          {/* Right Actions & Operator */}
          <div className="relative z-10 flex items-center gap-2 h-9 shrink-0">
            <LanguageToggle />
            <button
              type="button"
              onClick={toggleFullscreen}
              title={isFullscreen ? "Exit Fullscreen (F)" : "Fullscreen (F)"}
              className="w-9 h-9 rounded-xl border border-emerald-200/75 bg-white/88 hover:bg-emerald-50 hover:border-emerald-300 hover:text-emerald-700 text-slate-600 flex items-center justify-center shadow-2xs transition-all active:scale-95 cursor-pointer shrink-0"
            >
              {isFullscreen ? <Minimize size={15} /> : <Maximize size={15} />}
            </button>

            <div className="relative">
              <CustomButton
                type="button"
                variant="primary"
                size="sm"
                onClick={() => setQuickOpen(v => !v)}
                leftIcon={<Zap size={14} />}
                rightIcon={<ChevronDown size={13} />}
                className="!rounded-xl !h-9 !px-3.5 !bg-gradient-to-r !from-emerald-600 !to-teal-600 hover:!brightness-105 !shadow-[0_4px_14px_-4px_rgba(5,150,105,0.52)] !border-0 cursor-pointer"
              >
                Quick Actions
              </CustomButton>
              {quickOpen && (
                <>
                  <div className="fixed inset-0 z-30" onClick={() => setQuickOpen(false)} />
                  <div className="absolute right-0 mt-2 w-48 rounded-xl border border-emerald-100 bg-white/95 backdrop-blur-xl shadow-xl p-1.5 z-40">
                    {[
                      { label: "Price Check", icon: Search, action: () => setPriceCheckOpen(true) },
                      { label: "Stock Check", icon: Package, action: () => setStockCheckOpen(true) },
                      { label: "Offers & Promos", icon: Tag, action: () => setOffersOpen(true) },
                      { label: "Held Bills", icon: PauseCircle, action: () => setHeldCartsOpen(true) },
                      { label: "Settings", icon: Settings, action: () => setSettingsOpen(true) },
                    ].map((qa) => (
                      <button
                        key={qa.label}
                        type="button"
                        onClick={() => { setQuickOpen(false); qa.action(); }}
                        className="w-full flex items-center gap-2 px-2.5 py-2 rounded-lg text-xs font-semibold text-slate-700 hover:bg-emerald-50 hover:text-emerald-700 transition cursor-pointer"
                      >
                        <qa.icon size={14} className="text-emerald-600" />
                        <span>{qa.label}</span>
                      </button>
                    ))}
                  </div>
                </>
              )}
            </div>

            {/* Date & Time */}
            <div className="hidden lg:flex items-center gap-2 h-9 px-2.5 rounded-xl border border-emerald-200/75 bg-white/88 shadow-2xs shrink-0">
              <div className="w-6 h-6 rounded-lg bg-gradient-to-br from-emerald-50 to-teal-50 border border-emerald-200/60 text-emerald-600 flex items-center justify-center shrink-0">
                <Clock size={12.5} strokeWidth={2.3} />
              </div>
              <div className="flex flex-col leading-none gap-0.5">
                <span className="font-extrabold text-slate-900 text-[12px] tabular-nums tracking-tight">
                  {now.toLocaleTimeString(getActiveIntlLocale(), { hour: "numeric", minute: "2-digit", hour12: true })}
                </span>
                <span className="text-[9.5px] font-semibold text-slate-500 tabular-nums">
                  {now.toLocaleDateString(getActiveIntlLocale(), { weekday: "short", month: "short", day: "numeric" })}
                </span>
              </div>
            </div>

            {/* Customer / Member Selector */}
            <button
              type="button"
              onClick={() => setCustomerModalOpen(true)}
              className="flex items-center gap-2 h-9 px-2.5 pr-3 rounded-xl border border-emerald-200/75 bg-white/88 hover:bg-emerald-50/70 hover:border-emerald-300 transition-all shadow-2xs cursor-pointer shrink-0"
              title="Select Customer"
            >
              <div className="w-6 h-6 rounded-full bg-gradient-to-br from-emerald-600 to-teal-700 text-white flex items-center justify-center shrink-0 shadow-2xs">
                <User size={12} />
              </div>
              <div className="flex flex-col leading-none text-left">
                <span className="text-[9.5px] text-emerald-700/75 font-semibold">{getCustomerTier(selectedCustomer.points).name}</span>
                <span className="text-xs font-bold text-slate-700 hidden sm:block truncate max-w-[115px]">
                  {selectedCustomer.name}
                </span>
              </div>
              <ChevronDown size={11} className="text-slate-400" />
            </button>

            {/* Online Badge */}
            <div className="flex items-center gap-1.5 h-9 px-3 rounded-xl text-xs font-bold border bg-emerald-50/90 text-emerald-700 border-emerald-200/90 shadow-2xs shrink-0">
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500" />
              </span>
              <span>Online</span>
            </div>
          </div>
        </header>

        {/* ══ 2. METRICS & INSIGHTS BAR (Floating Frosted Glass KPI Strip) ══ */}
        <div className="relative z-10 flex items-center gap-2.5 px-3 pt-2 pb-1 bg-transparent shrink-0 w-full overflow-x-auto no-scrollbar">
          <div className="flex items-center gap-2.5 h-12 px-3 rounded-xl border border-white/85 ring-1 ring-sky-200/70 bg-gradient-to-br from-white/88 to-sky-50/80 backdrop-blur-md flex-1 min-w-[125px] shadow-[0_4px_16px_-6px_rgba(2,132,199,0.16)] hover:-translate-y-0.5 transition-all">
            <div className="p-1.5 rounded-lg bg-gradient-to-br from-sky-500 to-blue-600 text-white shrink-0 shadow-xs"><TrendingUp size={15} /></div>
            <div className="leading-tight min-w-0">
              <p className="text-[11px] font-semibold text-sky-800/85 truncate">Today&apos;s Sales</p>
              <span className="text-sm font-extrabold text-slate-900 tabular-nums truncate block">{fmt(todaySales)}</span>
            </div>
          </div>

          <div className="flex items-center gap-2.5 h-12 px-3 rounded-xl border border-white/85 ring-1 ring-indigo-200/70 bg-gradient-to-br from-white/88 to-indigo-50/78 backdrop-blur-md flex-1 min-w-[125px] shadow-[0_4px_16px_-6px_rgba(79,70,229,0.14)] hover:-translate-y-0.5 transition-all">
            <div className="p-1.5 rounded-lg bg-gradient-to-br from-indigo-500 to-violet-600 text-white shrink-0 shadow-xs"><ShoppingBag size={15} /></div>
            <div className="leading-tight min-w-0">
              <p className="text-[11px] font-semibold text-indigo-800/85 truncate">Orders</p>
              <span className="text-sm font-extrabold text-slate-900 tabular-nums truncate block">{todayTxCount}</span>
            </div>
          </div>

          <div className="flex items-center gap-2.5 h-12 px-3 rounded-xl border border-white/85 ring-1 ring-amber-200/70 bg-gradient-to-br from-white/88 to-amber-50/80 backdrop-blur-md flex-1 min-w-[125px] shadow-[0_4px_16px_-6px_rgba(217,119,6,0.14)] hover:-translate-y-0.5 transition-all">
            <div className="p-1.5 rounded-lg bg-gradient-to-br from-amber-500 to-orange-500 text-white shrink-0 shadow-xs"><Truck size={15} /></div>
            <div className="leading-tight min-w-0">
              <p className="text-[11px] font-semibold text-amber-800/85 truncate">Delivery</p>
              <span className="text-sm font-extrabold text-slate-900 tabular-nums truncate block">0</span>
            </div>
          </div>

          <div
            onClick={() => setCustomerModalOpen(true)}
            className="flex items-center gap-2.5 h-12 px-3 rounded-xl border border-white/85 ring-1 ring-emerald-200/80 bg-gradient-to-br from-white/88 to-emerald-50/80 backdrop-blur-md flex-1 min-w-[125px] hover:ring-emerald-400 hover:-translate-y-0.5 transition-all cursor-pointer shadow-[0_4px_16px_-6px_rgba(5,150,105,0.18)]"
          >
            <div className="p-1.5 rounded-lg bg-gradient-to-br from-emerald-500 to-teal-600 text-white shrink-0 shadow-xs"><Users size={15} /></div>
            <div className="leading-tight min-w-0">
              <p className="text-[11px] font-semibold text-emerald-800/85 truncate">Customers</p>
              <span className="text-sm font-extrabold text-slate-900 tabular-nums truncate block">{customerList.length}</span>
            </div>
          </div>

          <div
            onClick={() => setHeldCartsOpen(true)}
            className="flex items-center gap-2.5 h-12 px-3 rounded-xl border border-white/85 ring-1 ring-cyan-200/75 bg-gradient-to-br from-white/88 to-cyan-50/80 backdrop-blur-md flex-1 min-w-[125px] hover:ring-cyan-400 hover:-translate-y-0.5 transition-all cursor-pointer shadow-[0_4px_16px_-6px_rgba(8,145,178,0.16)]"
          >
            <div className="p-1.5 rounded-lg bg-gradient-to-br from-cyan-500 to-teal-600 text-white shrink-0 shadow-xs"><PauseCircle size={15} /></div>
            <div className="leading-tight min-w-0">
              <p className="text-[11px] font-semibold text-cyan-800/85 truncate">Pending Orders</p>
              <span className="text-sm font-extrabold text-slate-900 tabular-nums truncate block">{heldCarts.length}</span>
            </div>
          </div>

          <div
            onClick={() => setStockCheckOpen(true)}
            className="flex items-center gap-2.5 h-12 px-3 rounded-xl border border-white/85 ring-1 ring-rose-200/75 bg-gradient-to-br from-white/88 to-rose-50/82 backdrop-blur-md flex-1 min-w-[125px] hover:ring-rose-400 hover:-translate-y-0.5 transition-all cursor-pointer shadow-[0_4px_16px_-6px_rgba(225,29,72,0.15)]"
          >
            <div className="p-1.5 rounded-lg bg-gradient-to-br from-rose-500 to-red-600 text-white shrink-0 shadow-xs"><Bell size={15} /></div>
            <div className="leading-tight min-w-0">
              <p className="text-[11px] font-semibold text-rose-800/85 truncate">Low Stock Alerts</p>
              <div className="flex items-center gap-1.5">
                <span className="text-sm font-extrabold text-rose-700 tabular-nums truncate">
                  {products.filter((p) => Number(p.stock ?? 0) <= 5).length}
                </span>
                <span className="text-[10px] font-semibold text-rose-600 bg-rose-100/90 px-1.5 py-0.2 rounded-full">Low</span>
              </div>
            </div>
          </div>
        </div>

        {/* ══ BODY ══ */}
        <div className="relative z-10 flex-1 min-h-0 flex overflow-hidden px-3 py-2 gap-3">

          {/* ════ LEFT — Product Grid ════ */}
          <div className="flex flex-col flex-1 min-w-0 bg-white/36 backdrop-blur-[10px] rounded-2xl border border-white/80 ring-1 ring-emerald-500/12 shadow-[0_12px_36px_-12px_rgba(5,150,105,0.18)] overflow-hidden">

            {/* Single-line Category, Warehouse, Low Stock, Sort & Quick Actions Toolbar */}
            <div className="flex items-center justify-between px-3 py-2 border-b border-white/70 shrink-0 gap-2 bg-white/62 backdrop-blur-md overflow-x-auto no-scrollbar">
              <div className="flex items-center gap-2 shrink-0">
                <CustomSelect
                  aria-label="Filter by category"
                  value={selectedCat}
                  onChange={(e) => setSelectedCat(e.target.value)}
                  options={[
                    { value: "All Items", label: "All Categories" },
                    ...Array.from(new Set([...apiCategories.map((c) => c.name), ...CATS.filter((c) => c !== "All Items")])).map((name) => ({
                      value: name,
                      label: name,
                    })),
                  ]}
                  className="!h-8 !rounded-md !py-1 !text-[11px] !font-semibold !bg-emerald-50/60 !border-emerald-200 !text-emerald-900"
                  containerClassName="w-[200px]"
                />

                <CustomSelect
                  aria-label="Warehouse"
                  value="all"
                  onChange={() => {}}
                  options={[
                    {
                      value: "all",
                      label: tenantInfo?.warehouse?.name ? `Warehouse: ${tenantInfo.warehouse.name}` : "All Warehouses",
                    },
                  ]}
                  className="!h-8 !rounded-md !py-1 !text-[11px] !font-semibold !bg-white !border-slate-200 !text-slate-700"
                  containerClassName="w-[160px]"
                />

                <div
                  className={`inline-flex h-8 items-center rounded-md border px-2.5 transition-colors shrink-0 ${
                    lowStockOnly
                      ? "border-amber-400 bg-amber-100/80 shadow-2xs"
                      : "border-amber-200 bg-amber-50/60 hover:bg-amber-50"
                  }`}
                >
                  <CustomCheckbox
                    themeColor="amber"
                    label={<span className="text-[11px] font-semibold whitespace-nowrap text-amber-800">Low Stock Only</span>}
                    checked={lowStockOnly}
                    onChange={(e) => setLowStockOnly(e.target.checked)}
                  />
                </div>

                {(searchFilter.trim() || selectedCat !== "All Items" || lowStockOnly || sortBy !== "name-asc") && (
                  <button
                    type="button"
                    onClick={() => {
                      setScanInput("");
                      setSearchFilter("");
                      setSelectedCat("All Items");
                      setLowStockOnly(false);
                      setSortBy("name-asc");
                    }}
                    className="inline-flex h-8 items-center gap-1 rounded-md border border-rose-200 bg-rose-50/70 px-2.5 text-[11px] font-semibold text-rose-600 hover:bg-rose-100 transition cursor-pointer shrink-0"
                  >
                    <RotateCcw size={12} />
                    Reset
                  </button>
                )}
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <CustomSelect
                  aria-label="Sort products"
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as any)}
                  options={[
                    { value: "name-asc", label: "Sort: Name A-Z" },
                    { value: "name-desc", label: "Sort: Name Z-A" },
                    { value: "price-asc", label: "Sort: Price ↑" },
                    { value: "price-desc", label: "Sort: Price ↓" },
                    { value: "stock", label: "Sort: Stock" },
                  ]}
                  className="!h-8 !rounded-md !py-1 !text-[11px] !font-semibold !bg-white !border-slate-200 !text-slate-700"
                  containerClassName="w-[135px]"
                />
                <button
                  type="button"
                  onClick={() => setSettingsOpen(true)}
                  className="h-8 w-8 rounded-md border border-slate-200 bg-white text-slate-600 hover:text-emerald-700 hover:border-emerald-300 flex items-center justify-center transition cursor-pointer shrink-0"
                  title="POS Settings"
                >
                  <Settings size={14} />
                </button>
              </div>
            </div>

            {/* Product grid - 6 Columns (Product Cards Untouched) */}
            <div className="flex-1 min-h-0 overflow-y-auto p-3.5 bg-transparent">
              <div className="grid grid-cols-6 gap-3">
                {filteredProducts.map(p => {
                  const isKg = p.uom?.toLowerCase().includes("kg") || p.uom?.toLowerCase().includes("gm");
                  const emoji = getEmoji(p.name);
                  const cartItem = cart.find(c => c.productId === p.id);
                  const inCartQty = cartItem ? cartItem.qty : 0;
                  const stockQty = Number(p.stock ?? 0);
                  const isOutOfStock = stockQty <= 0;
                  const isMaxInCart = !isOutOfStock && inCartQty >= stockQty;

                  return (
                    <button
                      key={p.id}
                      type="button"
                      disabled={isOutOfStock}
                      aria-disabled={isOutOfStock}
                      onClick={() => {
                        if (isOutOfStock) {
                          showStockAlert(`"${p.name}" is out of stock.`);
                          return;
                        }
                        if (isKg) openScale(p);
                        else addToCart(p);
                      }}
                      title={isOutOfStock ? `${p.name} — Out of Stock` : `${p.name} (${stockQty} ${p.uom || "pcs"} in stock)`}
                      className={`flex flex-col rounded-xl border transition-all duration-200 overflow-hidden p-2.5 text-left group relative ${
                        isOutOfStock
                          ? "border-rose-200/80 bg-slate-50/85 opacity-65 cursor-not-allowed"
                          : "border-white/95 ring-1 ring-emerald-900/[0.06] bg-white/92 backdrop-blur-xs shadow-[0_4px_14px_-6px_rgba(5,150,105,0.14)] hover:shadow-[0_14px_28px_-10px_rgba(5,150,105,0.28)] hover:border-emerald-400 hover:bg-white hover:-translate-y-0.5 active:translate-y-0 active:scale-[0.98] cursor-pointer"
                      } ${inCartQty > 0 && !isOutOfStock ? "ring-2 ring-emerald-500 border-emerald-500" : ""}`}
                    >

                      {/* Stock Status Badge (Top Left) */}
                      <div
                        className={`absolute top-2 left-2 z-20 text-[9px] font-bold px-1.5 py-0.5 rounded-sm border shadow-2xs flex items-center gap-1 ${
                          isOutOfStock
                            ? "bg-rose-50 text-rose-700 border-rose-200"
                            : stockQty <= 5
                              ? "bg-amber-50 text-amber-800 border-amber-200"
                              : "bg-emerald-50 text-emerald-700 border-emerald-200"
                        }`}
                      >
                        <span
                          className={`w-1.5 h-1.5 rounded-full ${
                            isOutOfStock ? "bg-rose-500" : stockQty <= 5 ? "bg-amber-500" : "bg-emerald-500"
                          }`}
                        />
                        {isOutOfStock ? "Out of Stock" : `${stockQty} stock`}
                      </div>

                      {/* Floating Cart Quantity Badge */}
                      {inCartQty > 0 && (
                        <div className="absolute top-2 right-2 z-20 bg-emerald-600 text-white text-[9.5px] font-bold px-2 py-0.5 rounded-full shadow-2xs border border-white/80 animate-in zoom-in-75">
                          {inCartQty} in cart
                        </div>
                      )}

                      {/* Pure White Square Image / Emoji Showcase */}
                      <div className={`w-full h-20 sm:h-22 aspect-square flex items-center justify-center rounded-sm text-[38px] leading-none mb-2 select-none transition-all duration-200 border border-gray-100 bg-white relative overflow-hidden shrink-0 shadow-2xs ${
                        !isOutOfStock ? "group-hover:scale-108" : "grayscale-[40%]"
                      }`}>
                        {(() => {
                          const src = resolveGroceryProductImage(p.name, p.imageUrl);
                          return (
                            <>
                              <img
                                src={src}
                                alt={p.name}
                                onError={(e) => {
                                  const img = e.currentTarget;
                                  img.style.display = "none";
                                  const fb = img.nextElementSibling as HTMLElement | null;
                                  if (fb) fb.style.display = "inline";
                                }}
                                className="w-full h-full object-cover rounded-sm"
                              />
                              <span style={{ display: "none" }} className="relative z-10 drop-shadow-xs select-none">{emoji}</span>
                            </>
                          );
                        })()}
                      </div>

                      <div className="flex-1 flex flex-col justify-between min-w-0">
                        <div>
                          <p className={`text-xs font-bold truncate transition-colors leading-snug tracking-tight ${
                            isOutOfStock ? "text-slate-400" : "text-gray-600 group-hover:text-emerald-700"
                          }`}>{p.name}</p>
                          <div className="flex items-center justify-between gap-1 mt-1">
                            <div className="flex items-center gap-1 min-w-0">
                              <span className="text-[10px] font-semibold font-mono text-slate-600 bg-gray-100 border border-gray-200 px-1.5 py-0.2 rounded-sm">{p.uom || "1kg"}</span>
                              {isKg && !isOutOfStock && <span className="text-[9px] font-semibold text-amber-800 bg-amber-50 border border-amber-200 px-1 rounded-sm">Scale</span>}
                            </div>
                            <span className={`text-[9.5px] font-bold tabular-nums ${
                              isOutOfStock ? "text-rose-600" : stockQty <= 5 ? "text-amber-700" : "text-emerald-700"
                            }`}>
                              {isOutOfStock ? "0 avail" : `${stockQty} ${p.uom || "pcs"}`}
                            </span>
                          </div>
                        </div>

                        <div className="flex items-center justify-between mt-2 pt-1.5 border-t border-gray-100">
                          <span className="text-xs font-extrabold text-gray-600 bg-white border border-gray-200 px-2 py-0.5 rounded-sm shadow-2xs">
                            {getCurrencySymbol()} {Number(p.sellingPrice).toFixed(2)}
                          </span>
                          <div className={`w-6 h-6 rounded-sm flex items-center justify-center shadow-2xs transition-all duration-200 ${
                            isOutOfStock || isMaxInCart
                              ? "bg-slate-200 text-slate-400"
                              : "bg-emerald-600 text-white group-hover:scale-110 group-hover:bg-emerald-500"
                          }`}>
                            <Plus size={13} strokeWidth={2.5} />
                          </div>
                        </div>
                      </div>
                    </button>
                  );
                })}
                {filteredProducts.length === 0 && (
                  <div className="col-span-6 py-12 text-center bg-white rounded-sm border border-gray-200 shadow-2xs">
                    <Package size={36} className="mx-auto mb-2 opacity-40 text-gray-400" />
                    <p className="text-xs font-bold text-gray-500">No products found</p>
                  </div>
                )}
              </div>
            </div>

            {/* Server-Side Pagination Bar */}
            {totalProducts > 0 && (
              <div className="flex items-center justify-between px-3.5 py-2 border-t border-white/70 bg-white/46 backdrop-blur-md shrink-0">
                <span className="text-xs font-semibold text-slate-700 tabular-nums">
                  Showing {filteredProducts.length} of {totalProducts} products (Page {currentPage} of {totalPages})
                </span>
                <div className="flex items-center gap-1">
                  <CustomButton
                    type="button"
                    variant="outline"
                    size="xs"
                    disabled={currentPage <= 1}
                    onClick={() => setCurrentPage((p) => Math.max(p - 1, 1))}
                    leftIcon={<ChevronLeft size={13} />}
                    className="!h-7 !px-2.5 !rounded-md text-xs font-semibold cursor-pointer"
                  >
                    Prev
                  </CustomButton>
                  {(() => {
                    const items: Array<number | "left-dots" | "right-dots"> = [];
                    if (totalPages <= 7) {
                      for (let i = 1; i <= totalPages; i++) items.push(i);
                    } else {
                      items.push(1);
                      if (currentPage > 3) items.push("left-dots");
                      const start = Math.max(2, currentPage - 1);
                      const end = Math.min(totalPages - 1, currentPage + 1);
                      for (let i = start; i <= end; i++) items.push(i);
                      if (currentPage < totalPages - 2) items.push("right-dots");
                      items.push(totalPages);
                    }
                    return items.map((entry) =>
                      typeof entry === "string" ? (
                        <span key={entry} className="w-6 h-7 flex items-center justify-center text-xs text-slate-400 select-none">
                          ...
                        </span>
                      ) : (
                        <button
                          key={entry}
                          type="button"
                          onClick={() => setCurrentPage(entry)}
                          className={`min-w-7 h-7 px-1.5 rounded-md text-xs font-semibold tabular-nums transition-colors cursor-pointer flex items-center justify-center ${
                            currentPage === entry
                              ? "bg-emerald-600 text-white shadow-xs"
                              : "bg-white border border-slate-200 text-slate-700 hover:bg-emerald-50 hover:text-emerald-700 hover:border-emerald-300"
                          }`}
                        >
                          {entry}
                        </button>
                      )
                    );
                  })()}
                  <CustomButton
                    type="button"
                    variant="outline"
                    size="xs"
                    disabled={currentPage >= totalPages}
                    onClick={() => setCurrentPage((p) => Math.min(p + 1, totalPages))}
                    rightIcon={<ChevronRight size={13} />}
                    className="!h-7 !px-2.5 !rounded-md text-xs font-semibold cursor-pointer"
                  >
                    Next
                  </CustomButton>
                </div>
              </div>
            )}

            {/* Clean Single-Row Bottom Action Bar */}
            <div className="flex-none border-t border-white/65 bg-white/40 backdrop-blur-md px-3 py-2">
              <div className="grid grid-cols-5 gap-2">
                {[
                  { label: "Sales History", icon: <History size={14} />, onClick: () => setRecentSalesOpen(true), iconCls: "bg-sky-100 text-sky-600" },
                  { label: "Open Drawer", icon: <Printer size={14} />, onClick: triggerCashDrawer, iconCls: "bg-emerald-100 text-emerald-700" },
                  { label: "Add Customer", icon: <Users size={14} />, onClick: () => { setIsAddingCustomer(true); setCustomerModalOpen(true); }, iconCls: "bg-indigo-100 text-indigo-600" },
                  { label: "Clear Cart", icon: <Trash2 size={14} />, isDanger: true, onClick: clearCart, iconCls: "bg-rose-100 text-rose-600" },
                  { label: "Save & Print", icon: <Printer size={14} />, onClick: () => window.print(), iconCls: "bg-amber-100 text-amber-600" },
                ].map((a) => (
                  <button
                    key={a.label}
                    type="button"
                    onClick={a.onClick}
                    className={`flex h-9 items-center justify-center gap-2 rounded-xl border px-2.5 text-xs font-semibold shadow-xs backdrop-blur-sm transition-all cursor-pointer hover:-translate-y-0.5 ${
                      a.isDanger
                        ? "border-rose-200/90 bg-rose-50/82 text-rose-700 hover:bg-rose-100/95"
                        : "border-white/90 bg-white/85 text-slate-700 hover:border-emerald-300 hover:bg-white hover:text-emerald-800"
                    }`}
                  >
                    <span className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-lg ${a.iconCls}`}>
                      {a.icon}
                    </span>
                    <span className="truncate">{a.label}</span>
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* ════ RIGHT — Cart / Summary / Payment ════ */}
          <div className="flex flex-col gap-2.5 p-0 bg-transparent overflow-hidden shrink-0 w-[35%] relative z-10" style={{ width: "35%" }}>

            {/* ── 1. CART CARD — flex-1 so it fills remaining space ── */}
            <div className="bg-white/76 backdrop-blur-xl rounded-2xl border border-white/85 ring-1 ring-emerald-500/12 shadow-[0_10px_32px_-10px_rgba(5,150,105,0.16)] flex flex-col flex-1 min-h-0 overflow-hidden">

              {/* Cart header */}
              <div className="shrink-0 flex items-center justify-between px-4 py-2.5 bg-gradient-to-r from-emerald-50/80 via-white/65 to-teal-50/75 border-b border-emerald-100/80">
                <div className="flex items-center gap-2">
                  <h2 className="text-base font-bold text-gray-600">Cart</h2>
                  <span className="text-emerald-600 font-bold text-xs">({totalItems} Items)</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <button onClick={() => { if (cart.length) holdCart(); else setHeldCartsOpen(true); }}
                    className={`flex items-center gap-1 px-2.5 py-1 rounded-sm border text-xs font-bold transition cursor-pointer ${heldCarts.length > 0 ? "border-amber-300 bg-amber-50 text-amber-800" : "border-emerald-200 bg-emerald-50/70 text-emerald-800 hover:bg-emerald-100/70"
                      }`}>
                    Hold (F7) {heldCarts.length > 0 ? `(${heldCarts.length})` : ""}
                  </button>
                  <button onClick={clearCart} disabled={!cart.length}
                    className="flex items-center gap-1 px-2.5 py-1 rounded-sm border border-red-200 bg-red-50/70 text-xs font-bold text-red-600 hover:bg-red-100 transition disabled:opacity-40 cursor-pointer">
                    <Trash2 size={12} /> Clear
                  </button>
                </div>
              </div>

              {/* Table header */}
              <div className="shrink-0 grid px-3 py-1.5 text-[10px] font-bold uppercase tracking-wide text-slate-400 border-b border-gray-100"
                style={{ gridTemplateColumns: "1.8fr 1fr 0.9fr 0.9fr 0.9fr 26px" }}>
                <span>ITEM</span><span className="text-center">QTY</span><span className="text-right">PRICE</span>
                <span className="text-center">DISC</span><span className="text-right">TOTAL</span><span />
              </div>

              {/* Cart rows — flex-1 min-h-0 overflow-y-auto: scrolls internally */}
              <div className="flex-1 min-h-0 overflow-y-auto divide-y divide-gray-50">
                {cart.length === 0 ? (
                  <div className="py-8 text-center">
                    <ShoppingCart size={32} className="mx-auto text-slate-300 mb-2" />
                    <p className="text-xs text-slate-500 font-bold">Cart is empty</p>
                    <p className="text-[11px] text-slate-400 mt-0.5">Click products on left to add</p>
                  </div>
                ) : cart.map(item => {
                  const emoji = getEmoji(item.name); const bg = getEmojiColor(emoji);
                  const lineFinal = item.discountPct ? item.lineTotal * (1 - item.discountPct / 100) : item.lineTotal;
                  return (
                    <div key={item.id} onClick={() => setNumTarget(item.id)}
                      className={`grid items-center px-3 py-2 hover:bg-emerald-50/30 cursor-pointer transition ${numTarget === item.id ? "bg-emerald-50/60" : ""}`}
                      style={{ gridTemplateColumns: "1.8fr 1fr 0.9fr 0.9fr 0.9fr 26px" }}>
                      <div className="flex items-center gap-2 min-w-0">
                        {(item as any).image ? (
                          <div className="w-6 h-6 rounded-sm flex-shrink-0 overflow-hidden border border-gray-100 shadow-2xs bg-white">
                            <img src={resolveGroceryProductImage(item.name, (item as any).image)} alt={item.name} className="w-full h-full object-cover" />
                          </div>
                        ) : (
                          <div className="w-6 h-6 rounded-sm flex items-center justify-center flex-shrink-0 text-sm leading-none" style={{ background: bg }}>{emoji}</div>
                        )}
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-gray-600 truncate leading-tight">{item.name}</p>
                          <p className="text-[10px] text-slate-500 font-medium">{getCurrencySymbol()} {item.unitPrice.toFixed(2)} / {item.uom || "pcs"}</p>
                        </div>
                      </div>
                      <div className="flex items-center justify-center">
                        <div className="flex items-center bg-white border border-gray-200 rounded-sm px-1 py-0.5 shadow-2xs">
                          <button onClick={e => { e.stopPropagation(); updateQty(item.id, item.isWeighed ? -0.1 : -1); }} className="w-4 h-4 flex items-center justify-center text-slate-500 hover:text-gray-600 font-bold text-xs flex-shrink-0 cursor-pointer">−</button>
                          <span className="w-6 text-center font-bold text-xs text-gray-600">{item.isWeighed ? item.qty.toFixed(1) : item.qty}</span>
                          <button onClick={e => { e.stopPropagation(); updateQty(item.id, item.isWeighed ? 0.1 : 1); }} className="w-4 h-4 flex items-center justify-center text-slate-500 hover:text-gray-600 font-bold text-xs flex-shrink-0 cursor-pointer">+</button>
                        </div>
                      </div>
                      <div className="text-right text-xs font-semibold text-gray-600">{getCurrencySymbol()} {item.unitPrice.toFixed(2)}</div>
                      <div className="text-center">
                        {item.discountPct
                          ? <span className="bg-emerald-100 text-emerald-800 text-[10px] font-bold px-1.5 py-0.2 rounded-sm inline-block">{item.discountPct}%</span>
                          : <span className="text-slate-300">-</span>}
                      </div>
                      <div className="text-right text-xs font-bold text-emerald-700">{getCurrencySymbol()} {lineFinal.toFixed(2)}</div>
                      <div className="text-right">
                        <button onClick={e => { e.stopPropagation(); removeItem(item.id); }}
                          className="w-5 h-5 rounded-full bg-gray-50 text-slate-400 hover:text-red-600 hover:bg-red-50 flex items-center justify-center transition border border-gray-200 cursor-pointer">
                          <X size={11} />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Cart footer */}
              <div className="shrink-0 flex items-center justify-between px-3 py-2 bg-white/55 border-t border-emerald-100/70">
                <div className="flex items-center gap-1.5">
                  <button onClick={() => noteInputRef.current?.focus()} className="flex items-center gap-1 px-2 py-1 rounded-md border border-emerald-100 bg-white/90 text-xs font-bold text-gray-600 hover:bg-emerald-50/70 transition cursor-pointer">
                    <Plus size={12} className="text-emerald-600" /> Note
                  </button>
                  <button onClick={() => discountInputRef.current?.focus()} className="flex items-center gap-1 px-2 py-1 rounded-md border border-emerald-100 bg-white/90 text-xs font-bold text-emerald-700 hover:bg-emerald-50/70 transition cursor-pointer">
                    <Tag size={12} className="text-emerald-600" /> Discount
                  </button>
                  <button onClick={() => couponInputRef.current?.focus()} className="flex items-center gap-1 px-2 py-1 rounded-md border border-rose-100 bg-white/90 text-xs font-bold text-rose-600 hover:bg-rose-50/70 transition cursor-pointer">
                    <Gift size={12} className="text-rose-500" /> Coupon
                  </button>
                </div>
                <div className="text-xs font-bold text-gray-600">
                  Items: <b className="text-gray-600">{totalItems}</b> <span className="ml-2">Qty: <b className="text-gray-600">{Math.round(totalQty * 100) / 100}</b></span>
                </div>
              </div>
            </div>

            {/* ── 2. MIDDLE — Discount+Note | Financial Summary ── shrink-0 */}
            <div className="shrink-0 grid grid-cols-2 gap-2.5">

              {/* Discount / Coupon / Note */}
              <div className="bg-gradient-to-br from-white/78 via-emerald-50/72 to-lime-50/72 backdrop-blur-xl rounded-xl p-2.5 border border-white/85 ring-1 ring-emerald-500/12 flex flex-col gap-1.5 shadow-[0_6px_22px_-8px_rgba(5,150,105,0.16)]">
                <div className="flex items-center gap-1.5">
                  <span className="text-[11px] font-bold text-gray-600 w-14 shrink-0">Discount</span>
                  <div className="flex-1 bg-white/90 rounded-md border border-emerald-200/70 px-2 py-1 flex items-center shadow-2xs">
                    <input ref={discountInputRef} type="number" value={discountPct} onChange={e => setDiscountPct(e.target.value)}
                      className="w-full bg-transparent text-xs font-bold text-gray-600 text-right focus:outline-none pr-1" />
                    <span className="text-xs font-semibold text-slate-400">%</span>
                  </div>
                  <button onClick={() => { setCouponToast("Discount Percentage Updated!"); setTimeout(() => setCouponToast(""), 2500); }}
                    className="rounded-md text-xs font-bold text-white px-2.5 py-1 shadow-xs transition hover:brightness-110 active:scale-95 cursor-pointer bg-emerald-600 border-b border-emerald-800">Apply</button>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="text-[11px] font-bold text-gray-600 w-14 shrink-0">Coupon</span>
                  <div className="flex-1 bg-white/90 rounded-md border border-emerald-200/70 px-2 py-1 flex items-center shadow-2xs">
                    <input ref={couponInputRef} type="text" value={couponCode} onChange={e => setCouponCode(e.target.value)} placeholder="e.g. SAVE10"
                      className="w-full bg-transparent text-xs font-medium text-gray-600 placeholder:text-slate-400 focus:outline-none" />
                  </div>
                  <button onClick={() => applyCouponCode()}
                    className="rounded-md text-xs font-bold text-white px-2.5 py-1 shadow-xs transition hover:brightness-110 active:scale-95 cursor-pointer bg-emerald-600 border-b border-emerald-800">Apply</button>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="text-[11px] font-bold text-gray-600 w-14 shrink-0">Note</span>
                  <div className="flex-1 bg-white/90 rounded-md border border-emerald-200/70 pl-2 pr-1 py-0.5 flex items-center shadow-2xs">
                    <input ref={noteInputRef} type="text" value={salesNote} onChange={e => setSalesNote(e.target.value)} placeholder="Add note..."
                      className="w-full bg-transparent text-xs font-medium text-gray-600 placeholder:text-slate-400 focus:outline-none" />
                    <div className="w-5 h-5 rounded-sm bg-emerald-50 flex items-center justify-center text-emerald-600 shrink-0 ml-1">
                      <AlignLeft size={11} />
                    </div>
                  </div>
                </div>
              </div>

              {/* Financial Summary */}
              <div className="bg-gradient-to-br from-white/84 via-emerald-50/68 to-teal-50/76 backdrop-blur-xl rounded-xl px-3 py-2 border border-white/85 ring-1 ring-emerald-500/14 shadow-[0_6px_22px_-8px_rgba(5,150,105,0.16)] flex flex-col justify-between">
                <div className="space-y-1 text-xs">
                  <div className="flex justify-between items-center text-slate-500 font-semibold">
                    <span>Subtotal</span><span className="text-gray-600 font-bold">{getCurrencySymbol()} {subTotal.toFixed(2)}</span>
                  </div>
                  {discAmt > 0 && (
                    <div className="flex justify-between items-center text-slate-500 font-semibold">
                      <span>Discount</span><span className="text-emerald-700 font-bold">- {getCurrencySymbol()} {discAmt.toFixed(2)}</span>
                    </div>
                  )}
                  <div className="flex justify-between items-center text-slate-500 font-semibold">
                    <span>Tax (15%)</span><span className="text-gray-600 font-bold">{getCurrencySymbol()} {taxTotal.toFixed(2)}</span>
                  </div>
                  <div className="pt-1 border-t border-dashed border-emerald-200 flex justify-between items-baseline">
                    <span className="text-xs font-bold text-gray-600 uppercase">Net Total</span>
                    <span className="text-lg font-extrabold text-emerald-600">{getCurrencySymbol()} {grandTotal.toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between items-center text-[11px] pt-0.5">
                    <span className="text-slate-600 font-semibold">Cash Given:</span>
                    <span className="text-gray-600 font-mono font-bold">{getCurrencySymbol()} {paidAmount.toFixed(2)}</span>
                  </div>
                </div>
                {changeDue > 0 ? (
                  <div className="mt-1 bg-emerald-600 text-white py-1 px-2.5 rounded-sm font-extrabold text-xs shadow-xs animate-in zoom-in-95 flex items-center justify-between">
                    <span className="text-[10px] uppercase tracking-wide opacity-90">Change:</span>
                    <span className="font-mono text-sm font-black">{getCurrencySymbol()} {changeDue.toFixed(2)}</span>
                  </div>
                ) : remainingDue > 0 ? (
                  <div className="mt-1 bg-amber-500 text-white py-1 px-2.5 rounded-sm font-extrabold text-xs shadow-xs flex items-center justify-between">
                    <span className="text-[10px] uppercase tracking-wide opacity-90">Due:</span>
                    <span className="font-mono text-sm font-black">{getCurrencySymbol()} {remainingDue.toFixed(2)}</span>
                  </div>
                ) : (
                  <div className="mt-1 bg-emerald-50 border border-emerald-200/80 text-emerald-700 text-center py-0.5 px-2 rounded-sm font-bold text-[11px]">
                    Change: {getCurrencySymbol()} 0.00
                  </div>
                )}
              </div>
            </div>

            {/* ── 3. BOTTOM — Clean Numpad | Payment Tiles + Pay Now + Hold/Print ── */}
            <div className="shrink-0 bg-white/74 backdrop-blur-xl rounded-2xl border border-white/85 ring-1 ring-emerald-500/15 shadow-[0_12px_32px_-10px_rgba(5,150,105,0.22)] overflow-hidden" style={{ height: 215 }}>
              <div className="grid grid-cols-12 divide-x divide-emerald-100/80 h-full">

                {/* LEFT: Compact Numpad & Quick Tools (5 columns) */}
                <div className="col-span-5 flex flex-col gap-1.5 p-2.5 h-full">
                  <div className="flex-1 grid grid-cols-4 gap-1 min-h-0">
                    {NUM_KEYS.map(k => (
                      <button
                        key={k}
                        type="button"
                        onClick={() => numPress(k)}
                        className={`rounded-lg font-bold text-sm flex items-center justify-center transition-all active:scale-95 cursor-pointer ${
                          k === "="
                            ? "bg-gradient-to-br from-emerald-600 to-teal-600 hover:brightness-105 text-white shadow-xs text-base"
                            : k === "⌫"
                              ? "bg-rose-50/90 text-rose-600 border border-rose-200/80 hover:bg-rose-100"
                              : "bg-white/85 border border-emerald-100/90 text-slate-700 hover:bg-white hover:border-emerald-300 shadow-2xs"
                        }`}
                      >
                        {k}
                      </button>
                    ))}
                  </div>
                  <div className="grid grid-cols-4 gap-1 shrink-0">
                    {[
                      { label: "Price", Icon: Search, onClick: () => setPriceCheckOpen(true) },
                      { label: "Scan", Icon: ScanLine, onClick: () => scanRef.current?.focus() },
                      { label: "Recent", Icon: History, onClick: () => setRecentSalesOpen(true) },
                      { label: "Return", Icon: RotateCcw, onClick: () => setRecentSalesOpen(true) },
                    ].map(({ label, Icon, onClick }) => (
                      <button
                        key={label}
                        type="button"
                        onClick={onClick}
                        className="h-7 rounded-lg border border-emerald-100/90 bg-white/85 hover:bg-emerald-50 hover:border-emerald-300 hover:text-emerald-700 text-slate-600 flex items-center justify-center gap-1 text-[10px] font-semibold transition cursor-pointer shadow-2xs"
                      >
                        <Icon size={11} />
                        <span>{label}</span>
                      </button>
                    ))}
                  </div>
                </div>

                {/* RIGHT: 5 Payment Tiles + Pay Now + Hold & Print (7 columns) */}
                <div className="col-span-7 flex flex-col justify-between gap-2 p-2.5 h-full">
                  {/* 5 Payment Method Tiles */}
                  <div className="grid grid-cols-5 gap-1.5 shrink-0">
                    {PAY_CFG.map(pm => {
                      const on = payMethod === pm.id;
                      const shortLabel = pm.id === "Split Payment" ? "Split" : pm.id === "UPI / QR" ? "QR Pay" : pm.label;
                      return (
                        <button
                          key={pm.id}
                          type="button"
                          onClick={() => setPayMethod(pm.id as any)}
                          className={`flex flex-col items-center justify-center gap-1 h-12 rounded-xl border text-center transition-all cursor-pointer px-1 ${
                            on
                              ? "bg-gradient-to-br from-emerald-600 to-teal-600 text-white border-emerald-700 shadow-sm"
                              : "bg-white/88 border-emerald-100/90 text-slate-700 hover:border-emerald-300 hover:bg-emerald-50/70 hover:text-emerald-700 shadow-2xs"
                          }`}
                        >
                          <pm.Icon size={14} className="shrink-0" />
                          <span className="text-[10px] font-semibold leading-none truncate w-full">{shortLabel}</span>
                        </button>
                      );
                    })}
                  </div>

                  {/* Hero Pay Now Button */}
                  <button
                    type="button"
                    onClick={handleCheckout}
                    disabled={!cart.length || submitting}
                    className="flex-1 w-full rounded-xl text-white flex items-center justify-between px-4 shadow-[0_8px_20px_-6px_rgba(5,150,105,0.55)] ring-1 ring-inset ring-white/25 hover:shadow-[0_12px_26px_-6px_rgba(5,150,105,0.65)] active:scale-[0.99] transition-all disabled:opacity-45 bg-gradient-to-r from-emerald-600 via-emerald-500 to-teal-600 hover:brightness-105 cursor-pointer min-w-0"
                  >
                    <div className="flex items-center gap-2">
                      <CreditCard size={18} className="text-white/95 shrink-0" />
                      <span className="text-sm font-bold tracking-wide">
                        {submitting ? "Processing..." : "Pay Now"}
                      </span>
                    </div>
                    <span className="text-lg font-extrabold tabular-nums whitespace-nowrap">
                      {getCurrencySymbol()} {grandTotal.toLocaleString(getActiveIntlLocale(), { minimumFractionDigits: 2, maximumFractionDigits: 2 })} →
                    </span>
                  </button>

                  {/* Bottom Hold & Print Row */}
                  <div className="grid grid-cols-2 gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => { if (cart.length) holdCart(); else setHeldCartsOpen(true); }}
                      className="h-9 rounded-xl border border-amber-200/90 bg-amber-50/85 hover:bg-amber-100/90 text-amber-800 text-xs font-semibold flex items-center justify-center gap-1.5 transition cursor-pointer shadow-2xs"
                    >
                      <PauseCircle size={14} className="text-amber-600 shrink-0" />
                      <span>Hold Bill</span>
                      {heldCarts.length > 0 && (
                        <span className="bg-amber-600 text-white text-[9.5px] font-bold px-1.5 py-0.2 rounded-full tabular-nums">
                          {heldCarts.length}
                        </span>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => window.print()}
                      disabled={!cart.length}
                      className="h-9 rounded-xl border border-emerald-100/90 bg-white/88 hover:bg-white hover:border-emerald-300 text-slate-700 text-xs font-semibold flex items-center justify-center gap-1.5 transition disabled:opacity-45 cursor-pointer shadow-2xs"
                    >
                      <Printer size={14} className="text-slate-500 shrink-0" />
                      <span>Print Bill</span>
                    </button>
                  </div>
                </div>

              </div>
            </div>

          </div>
        </div>

        {/* ══ CUSTOMER SELECTION & ADD CUSTOMER MODAL (F10) ══ */}
        <CustomModal
          open={customerModalOpen}
          onClose={() => { setCustomerModalOpen(false); setIsAddingCustomer(false); }}
          title={isAddingCustomer ? "Add New Customer" : "Select Customer (F10)"}
          size="lg"
        >
          {/* Sub-header Navigation Tabs */}
          <div className="flex items-center border-b border-gray-100 bg-gray-50 px-4 py-2 gap-2 mb-4 -mx-6 -mt-5">
            <button onClick={() => setIsAddingCustomer(false)}
              className={`flex-1 py-1.5 rounded-sm text-xs font-black transition-all cursor-pointer ${!isAddingCustomer ? "bg-white text-emerald-700 shadow-2xs border border-gray-200" : "text-gray-500 hover:text-gray-600"}`}>
              Select Customer ({customerList.length})
            </button>
            <button onClick={() => setIsAddingCustomer(true)}
              className={`flex-1 py-1.5 rounded-sm text-xs font-black transition-all cursor-pointer ${isAddingCustomer ? "bg-emerald-600 text-white shadow-xs" : "bg-emerald-100 text-emerald-800 hover:bg-emerald-200"}`}>
              ＋ Add New Customer
            </button>
          </div>

          <div>
            {isAddingCustomer ? (
              /* ── ADD NEW CUSTOMER FORM ── */
              <form onSubmit={handleSaveNewCustomer} className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <CustomInput
                    label="Full Name"
                    required
                    autoFocus
                    value={newCustName}
                    onChange={e => setNewCustName(e.target.value)}
                    placeholder="John Doe"
                  />
                  <CustomInput
                    label="Phone Number"
                    type="tel"
                    value={newCustPhone}
                    onChange={e => setNewCustPhone(e.target.value)}
                    placeholder="01711XXXXXX"
                  />
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <CustomInput
                    label="Email Address"
                    type="email"
                    value={newCustEmail}
                    onChange={e => setNewCustEmail(e.target.value)}
                    placeholder="customer@example.com"
                  />
                  <div>
                    <label className="mb-1.5 block text-[15px] font-semibold text-gray-600 capitalize">Customer Group</label>
                    <input type="text" readOnly value="Regular Customer"
                      className="w-full rounded-sm border border-gray-200 bg-gray-50 px-3 py-2 text-sm text-gray-500 outline-none" />
                  </div>
                </div>

                <CustomInput
                  label="Residential Address"
                  value={newCustAddress}
                  onChange={e => setNewCustAddress(e.target.value)}
                  placeholder="House #, Road #, Area, City"
                />

                <div className="pt-2 flex items-center gap-2.5">
                  <CustomButton
                    type="button"
                    variant="outline"
                    fullWidth
                    onClick={() => setIsAddingCustomer(false)}
                  >
                    Cancel
                  </CustomButton>
                  <CustomButton
                    type="submit"
                    themeColor="emerald"
                    fullWidth
                    leftIcon={<Plus size={15} strokeWidth={2.5} />}
                  >
                    Save & Select
                  </CustomButton>
                </div>
              </form>
            ) : (
              /* ── SELECT CUSTOMER LIST ── */
              <div className="space-y-4">
                <CustomInput
                  autoFocus
                  placeholder="Search by name or phone number..."
                  value={customerSearchQuery}
                  onChange={e => setCustomerSearchQuery(e.target.value)}
                  leftIcon={<Search size={16} />}
                />

                <div className="space-y-2 max-h-[350px] overflow-y-auto pr-1 custom-scrollbar">
                  {customerList
                    .filter(c =>
                      !customerSearchQuery ||
                      c.name.toLowerCase().includes(customerSearchQuery.toLowerCase()) ||
                      c.phone.includes(customerSearchQuery)
                    )
                    .map((c, idx) => {
                      const tier = getCustomerTier(c.points);
                      return (
                        <button key={idx} onClick={() => { setSelectedCustomer(c); setCustomerModalOpen(false); setCouponToast(`Customer set to ${c.name}`); setTimeout(() => setCouponToast(""), 2500); }}
                          className={`w-full p-3 rounded-sm border text-left flex items-center justify-between transition-all cursor-pointer ${selectedCustomer.name === c.name ? "border-emerald-500 bg-emerald-50/80 shadow-xs ring-2 ring-emerald-500/20" : "border-gray-200/80 bg-white hover:bg-gray-50"
                            }`}>
                          <div className="flex items-center gap-3">
                            <div className="w-10 h-10 rounded-full bg-emerald-100 text-emerald-800 font-black flex items-center justify-center text-sm">
                              {c.name.slice(0, 2).toUpperCase()}
                            </div>
                            <div>
                              <p className="text-xs font-black text-gray-600">{c.name}</p>
                              <div className="flex items-center gap-2 mt-0.5">
                                <p className="text-[10px] font-semibold text-gray-400">{c.phone}</p>
                                <span className={`text-[9px] font-black px-1.5 py-0.2 rounded-sm border uppercase tracking-tighter ${tier.color} ${tier.bg} ${tier.border}`}>
                                  {tier.name}
                                </span>
                              </div>
                            </div>
                          </div>
                          <span className="text-xs font-extrabold text-emerald-700 bg-emerald-100/70 px-2.5 py-1 rounded-sm">
                            ★ {c.points} Pts
                          </span>
                        </button>
                      );
                    })}
                </div>
              </div>
            )}
          </div>
        </CustomModal>



        {/* ══ CURRENT CART LIVE INVOICE PREVIEW MODAL ══ */}
        <CustomModal
          open={liveInvoiceModalOpen}
          onClose={() => setLiveInvoiceModalOpen(false)}
          title="Current Cart Invoice"
          size="lg"
        >
          <div className="flex flex-col gap-4">
            <div className="flex items-center gap-3 bg-emerald-50 p-4 rounded-sm border border-emerald-100">
              <div className="w-10 h-10 rounded-sm bg-emerald-600 flex items-center justify-center text-white shadow-inner">
                <FileText size={22} strokeWidth={2.2} />
              </div>
              <div>
                <h3 className="font-extrabold text-sm text-emerald-900 leading-tight">Invoice Preview</h3>
                <p className="text-[10px] text-emerald-600 mt-0.5 uppercase font-bold tracking-wider">Live Draft • INV-250520-0012</p>
              </div>
            </div>

            <div className="bg-white p-5 rounded-sm border border-gray-200 shadow-sm font-mono text-xs text-gray-600 space-y-3">
              {cart.length === 0 ? (
                <div className="py-12 text-center text-slate-400">
                  <ShoppingCart size={40} className="mx-auto mb-3 text-slate-300" />
                  <p className="text-sm font-extrabold text-gray-600">Cart is currently empty</p>
                  <p className="text-xs text-slate-400 mt-1 uppercase">Add items to the cart to preview active cart invoice.</p>
                </div>
              ) : (
                <>
                  {/* Shop Header */}
                  <div className="text-center border-b border-dashed border-gray-300 pb-3 space-y-1">
                    <p className="text-base font-extrabold text-gray-600 tracking-tight uppercase">SalePay Superstore</p>
                    <p className="text-[11px] text-slate-500">Dhaka Main Outlet • POS Terminal-01</p>
                    <p className="text-[10px] text-slate-400 font-bold uppercase mt-1">Draft Cart Invoice</p>
                  </div>

                  {/* Metadata */}
                  <div className="space-y-1 text-[11px] text-slate-600 border-b border-dashed border-gray-300 pb-2">
                    <div className="flex justify-between">
                      <span>Invoice No:</span>
                      <span className="font-bold text-gray-600">INV-250520-0012</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Date & Time:</span>
                      <span>{now.toLocaleString()}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Customer:</span>
                      <span className="font-bold text-gray-600">{selectedCustomer.name}</span>
                    </div>
                  </div>

                  {/* Itemized List */}
                  <div className="space-y-1.5 text-xs py-1 border-b border-dashed border-gray-300">
                    <div className="flex justify-between font-bold text-[10px] uppercase text-slate-400 pb-1">
                      <span>Item</span>
                      <span>Qty x Price</span>
                      <span>Total</span>
                    </div>
                    {cart.map((item, idx) => (
                      <div key={idx} className="flex justify-between text-[11px] py-0.5 border-b border-gray-50 last:border-0">
                        <div className="min-w-0 max-w-[170px]">
                          <p className="font-bold text-gray-600 truncate">{item.name}</p>
                        </div>
                        <div className="text-slate-500 font-mono text-[10px]">
                          {item.qty} {item.uom || "pcs"} x {getCurrencySymbol()}{item.unitPrice.toFixed(2)}
                        </div>
                        <div className="font-bold text-gray-600 font-mono">
                          {getCurrencySymbol()}{item.lineTotal.toFixed(2)}
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Financial Summary */}
                  <div className="space-y-1 text-xs pt-1">
                    <div className="flex justify-between text-slate-600">
                      <span>Subtotal:</span>
                      <span>{getCurrencySymbol()}{subTotal.toFixed(2)}</span>
                    </div>
                    {discAmt > 0 && (
                      <div className="flex justify-between text-emerald-600 font-semibold">
                        <span>Discount Saved:</span>
                        <span>- {getCurrencySymbol()}{discAmt.toFixed(2)}</span>
                      </div>
                    )}
                    <div className="flex justify-between font-extrabold text-sm text-gray-600 border-t border-b border-gray-200 py-1 my-1">
                      <span>Net Cart Total:</span>
                      <span className="text-emerald-700 font-black">{getCurrencySymbol()}{grandTotal.toFixed(2)}</span>
                    </div>
                  </div>

                  {/* Barcode & Footer */}
                  <div className="text-center border-t border-dashed border-gray-300 pt-3 space-y-1">
                    <p className="text-[10px] text-slate-400">Cart Preview Invoice</p>
                    <p className="text-[9px] text-slate-400 uppercase tracking-widest font-black">SalePay</p>
                  </div>
                </>
              )}
            </div>

            <div className="flex gap-3">
              <CustomButton
                fullWidth
                variant="outline"
                disabled={!cart.length}
                onClick={() => window.print()}
                leftIcon={<Printer size={16} />}
              >
                Print Draft
              </CustomButton>
              <CustomButton
                fullWidth
                themeColor="emerald"
                onClick={() => setLiveInvoiceModalOpen(false)}
              >
                Close Preview
              </CustomButton>
            </div>
          </div>
        </CustomModal>

        {/* ══ PRICE CHECK MODAL ══ */}
        <CustomModal
          open={priceCheckOpen}
          onClose={() => setPriceCheckOpen(false)}
          title="Price & Stock Check (F3)"
          size="lg"
        >
          <div className="space-y-4">
            <CustomInput
              autoFocus
              leftIcon={<Search size={18} />}
              value={priceCheckQuery}
              onChange={e => setPriceCheckQuery(e.target.value)}
              placeholder="Search product by name or SKU..."
            />
            <div className="max-h-[350px] overflow-y-auto space-y-2 custom-scrollbar pr-1">
              {products.filter(p => !priceCheckQuery || p.name.toLowerCase().includes(priceCheckQuery.toLowerCase()) || p.sku.toLowerCase().includes(priceCheckQuery.toLowerCase())).slice(0, 8).map(p => (
                <div key={p.id} className="p-3.5 rounded-sm border border-gray-100 bg-slate-50/50 flex items-center justify-between group hover:bg-white hover:border-emerald-200 transition-all">
                  <div className="flex items-center gap-3">
                    <span className="text-2xl group-hover:scale-110 transition-transform">{getEmoji(p.name)}</span>
                    <div>
                      <p className="text-xs font-black text-gray-600 leading-tight">{p.name}</p>
                      <p className="text-[10px] font-bold text-gray-400 uppercase tracking-tighter mt-0.5">
                        SKU: {p.sku} • {p.category?.name} • Stock: {Number(p.stock ?? 0)} {p.uom}
                      </p>
                    </div>
                  </div>
                  <div className="text-right flex items-center gap-4">
                    <div className="leading-tight">
                      <p className="text-sm font-black text-emerald-700">{getCurrencySymbol()} {p.sellingPrice.toFixed(2)}</p>
                      <p className="text-[9px] font-black text-gray-400 uppercase tracking-widest mt-0.5">Per {p.uom}</p>
                    </div>
                    <CustomButton
                      size="sm"
                      themeColor="emerald"
                      disabled={Number(p.stock ?? 0) <= 0}
                      onClick={() => {
                        if (addToCart(p)) setPriceCheckOpen(false);
                      }}
                    >
                      {Number(p.stock ?? 0) <= 0 ? "Out of Stock" : "Add"}
                    </CustomButton>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </CustomModal>

        {/* ══ STOCK CHECK MODAL ══ */}
        <CustomModal
          open={stockCheckOpen}
          onClose={() => setStockCheckOpen(false)}
          title="Inventory Stock Check (F5)"
          size="lg"
        >
          <div className="space-y-3 max-h-[450px] overflow-y-auto pr-1 custom-scrollbar">
            {products.slice(0, 15).map((p) => (
              <div key={p.id} className="p-3.5 rounded-sm border border-gray-100 bg-white flex items-center justify-between shadow-xs hover:border-emerald-200 transition-all">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-sm bg-slate-50 flex items-center justify-center text-xl">
                    {getEmoji(p.name)}
                  </div>
                  <div>
                    <p className="text-xs font-black text-gray-600 leading-tight">{p.name}</p>
                    <p className="text-[10px] font-bold text-gray-400 mt-0.5">Rate: {getCurrencySymbol()}{p.sellingPrice.toFixed(2)} / {p.uom}</p>
                  </div>
                </div>
                <span className={`text-[10px] font-black px-3 py-1 rounded-sm border uppercase tracking-wider ${(p.stock ?? 0) <= 0
                  ? "bg-rose-50 text-rose-700 border-rose-200"
                  : (p.stock ?? 0) > 10
                    ? "bg-emerald-50 text-emerald-700 border-emerald-100"
                    : "bg-amber-50 text-amber-700 border-amber-100"
                  }`}>
                  {(p.stock ?? 0) <= 0 ? "Out of Stock" : `Stock: ${p.stock ?? 0} ${p.uom}`}
                </span>
              </div>
            ))}
          </div>
        </CustomModal>

        {/* ══ RECENT SALES / REFUND MODAL ══ */}
        <CustomModal
          open={recentSalesOpen}
          onClose={() => setRecentSalesOpen(false)}
          title="Recent Sales & Refunds (F8)"
          size="lg"
        >
          <div className="space-y-4">
            <CustomInput
              autoFocus
              leftIcon={<Search size={18} />}
              value={salesSearchQuery}
              onChange={e => setSalesSearchQuery(e.target.value)}
              placeholder="Search past sales by Invoice No, Customer, Payment..."
            />

            <div className="space-y-2.5 max-h-[380px] overflow-y-auto pr-1 custom-scrollbar">
              {salesHistory
                .filter(s => {
                  if (!salesSearchQuery.trim()) return true;
                  const q = salesSearchQuery.toLowerCase().trim();
                  return (
                    s.invoiceNo?.toLowerCase().includes(q) ||
                    s.customer?.toLowerCase().includes(q) ||
                    s.paymentMethod?.toLowerCase().includes(q) ||
                    s.date?.toLowerCase().includes(q) ||
                    s.grandTotal?.toString().includes(q)
                  );
                })
                .map((s, idx) => (
                  <div key={idx} className="p-4 rounded-sm border border-gray-100 bg-white flex items-center justify-between shadow-xs hover:border-emerald-200 transition-all">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-[11px] font-black text-gray-600 uppercase font-mono tracking-tighter">#{s.invoiceNo}</span>
                        <span className="text-[9px] font-black px-2 py-0.5 rounded-sm bg-emerald-50 text-emerald-700 border border-emerald-100 uppercase tracking-widest">{s.paymentMethod}</span>
                      </div>
                      <p className="text-[10px] font-bold text-slate-400 mt-1 uppercase tracking-tight">{s.customer} • {s.date}</p>
                    </div>
                    <div className="text-right flex items-center gap-4">
                      <div className="leading-tight">
                        <p className="text-sm font-black text-emerald-700">{getCurrencySymbol()} {s.grandTotal.toFixed(2)}</p>
                        <p className="text-[9px] font-black text-gray-400 uppercase tracking-widest mt-0.5">Sale Confirmed</p>
                      </div>
                      <button onClick={() => {
                        setRecentSalesOpen(false);
                        setCompletedInv({
                          invoiceNo: s.invoiceNo,
                          customer: s.customer,
                          date: s.date,
                          grandTotal: s.grandTotal,
                          subTotal: s.subTotal || s.grandTotal,
                          discAmt: s.discountTotal || 0,
                          taxTotal: s.taxTotal || 0,
                          paidAmount: s.paidTotal || s.grandTotal,
                          changeReturn: s.changeReturn || 0,
                          items: s.items || [],
                          paymentMethod: s.paymentMethod
                        });
                        setTimeout(() => window.print(), 150);
                      }} className="p-2.5 rounded-sm border border-gray-100 bg-slate-50 hover:bg-emerald-50 text-slate-500 hover:text-emerald-600 transition-all active:scale-90">
                        <Printer size={16} />
                      </button>
                    </div>
                  </div>
                ))}
              {salesHistory.filter(s => {
                if (!salesSearchQuery.trim()) return true;
                const q = salesSearchQuery.toLowerCase().trim();
                return (
                  s.invoiceNo?.toLowerCase().includes(q) ||
                  s.customer?.toLowerCase().includes(q) ||
                  s.paymentMethod?.toLowerCase().includes(q) ||
                  s.date?.toLowerCase().includes(q) ||
                  s.grandTotal?.toString().includes(q)
                );
              }).length === 0 && (
                  <div className="py-12 text-center text-slate-400">
                    <History size={36} className="mx-auto mb-2 opacity-30" />
                    <p className="text-xs font-bold uppercase tracking-widest">
                      {salesSearchQuery ? `No sales match "${salesSearchQuery}"` : "No recent sales found"}
                    </p>
                  </div>
                )}
            </div>
          </div>
        </CustomModal>

        {/* ══ OFFERS & COUPONS MODAL ══ */}
        <CustomModal
          open={offersOpen}
          onClose={() => setOffersOpen(false)}
          title="Active Offers & Promo Codes (F6)"
          size="md"
        >
          <div className="space-y-3">
            {[
              { code: "SAVE10", title: "10% Off Grocery Special", desc: "Valid on all grocery items", disc: "10% OFF" },
              { code: "FLAT50", title: "15% Off Family Shopping", desc: "Special weekend promo discount", disc: "15% OFF" },
              { code: "SUPER20", title: "20% Super Store Sale", desc: `Applicable on orders over ${getCurrencySymbol()}1,000`, disc: "20% OFF" },
            ].map(o => (
              <div key={o.code} className="p-4 rounded-sm border border-emerald-100 bg-emerald-50/50 flex items-center justify-between group hover:bg-white transition-all">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] font-black text-emerald-800 font-mono bg-white px-2 py-0.5 rounded-sm border border-emerald-200">{o.code}</span>
                    <span className="text-xs font-black text-gray-600">{o.title}</span>
                  </div>
                  <p className="text-[10px] font-bold text-emerald-600 mt-1 uppercase tracking-tight">{o.desc}</p>
                </div>
                <CustomButton
                  size="sm"
                  themeColor="emerald"
                  onClick={() => { applyCouponCode(o.code); setOffersOpen(false); }}
                >
                  Apply
                </CustomButton>
              </div>
            ))}
          </div>
        </CustomModal>

        {/* ══ HELD BILLS DRAWER ══ */}
        <CustomModal
          open={heldCartsOpen}
          onClose={() => setHeldCartsOpen(false)}
          title="Held Bills (F7)"
          size="md"
        >
          <div className="space-y-3 max-h-[400px] overflow-y-auto pr-1 custom-scrollbar">
            {heldCarts.length === 0 ? (
              <div className="py-12 text-center text-gray-400">
                <PauseCircle size={48} className="mx-auto mb-3 opacity-20" />
                <p className="text-sm font-bold uppercase tracking-widest">No held bills found</p>
              </div>
            ) : heldCarts.map(h => (
              <div key={h.id} className="p-4 rounded-sm border border-amber-100 bg-amber-50/30 flex items-center justify-between group hover:bg-white hover:border-amber-300 transition-all">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] font-black text-amber-900 uppercase font-mono tracking-tighter">#{h.id}</span>
                    <span className="text-[10px] font-bold text-slate-500 uppercase tracking-tight">{h.time}</span>
                  </div>
                  <p className="text-[10px] font-bold text-amber-700 mt-1 uppercase tracking-tight">
                    {h.items.length} Items • Total: {getCurrencySymbol()}{h.items.reduce((a, i) => a + i.lineTotal, 0).toFixed(2)}
                  </p>
                </div>
                <CustomButton
                  size="sm"
                  themeColor="amber"
                  onClick={() => recallCart(h)}
                >
                  Recall
                </CustomButton>
              </div>
            ))}
          </div>
        </CustomModal>

        {/* ══ HARDWARE SETTINGS MODAL ══ */}
        <CustomModal
          open={settingsOpen}
          onClose={() => setSettingsOpen(false)}
          title="Hardware Settings"
          size="md"
        >
          <div className="space-y-5">
            <div className="divide-y divide-gray-100 bg-slate-50 rounded-sm p-2 border border-gray-100">
              {[
                { key: "receiptPrinter", emoji: "🖨️", label: "Thermal Receipt Printer", desc: hardwareSettings.receiptPrinter ? "Enabled" : "Disabled" },
                { key: "cashDrawer", emoji: "💵", label: "Cash Drawer", desc: hardwareSettings.cashDrawer ? "Enabled" : "Disabled" },
                { key: "barcodeScanner", emoji: "🔍", label: "Barcode Scanner", desc: hardwareSettings.barcodeScanner ? "Enabled" : "Disabled" },
                { key: "scannerBeep", emoji: "🔊", label: "Scanner Audio Beep", desc: hardwareSettings.scannerBeep ? "Audio feedback enabled" : "Audio feedback muted" },
                { key: "cardTerminal", emoji: "💳", label: "Card Terminal", desc: hardwareSettings.cardTerminal ? "Enabled" : "Disabled" },
                { key: "customerDisplay", emoji: "📺", label: "Customer Display", desc: hardwareSettings.customerDisplay ? "Enabled" : "Disabled" },
              ].map(item => {
                const isON = (hardwareSettings as any)[item.key];
                return (
                  <div key={item.key} className="flex items-center justify-between p-3.5 transition hover:bg-white rounded-sm group">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-sm bg-white border border-gray-100 flex items-center justify-center text-xl shadow-xs group-hover:border-emerald-200 transition-colors">
                        {item.emoji}
                      </div>
                      <div>
                        <p className="text-xs font-black text-gray-600 leading-tight">{item.label}</p>
                        <p className="text-[10px] font-bold text-slate-400 uppercase tracking-tight mt-0.5">{item.desc}</p>
                      </div>
                    </div>
                    {/* iOS Style Toggle */}
                    <button onClick={() => setHardwareSettings(prev => ({ ...prev, [item.key]: !(prev as any)[item.key] }))}
                      className={`w-11 h-6 flex items-center rounded-full p-0.5 transition-colors duration-300 ${isON ? "bg-emerald-500" : "bg-gray-300"}`}>
                      <div className={`bg-white w-5 h-5 rounded-full shadow-md transform transition-transform duration-300 ${isON ? "translate-x-5" : "translate-x-0"}`} />
                    </button>
                  </div>
                );
              })}
            </div>

            <div className="rounded-sm bg-blue-50/50 border border-blue-100 p-4 flex items-start gap-3">
              <div className="w-5 h-5 rounded-full bg-blue-500 text-white flex items-center justify-center font-bold text-[10px] shrink-0 mt-0.5 italic">i</div>
              <p className="text-[11px] font-bold text-blue-700 leading-relaxed uppercase tracking-tight">
                Full hardware activation requires SDK/driver integration. UI is ready — connect ESC/POS or USB packages to activate.
              </p>
            </div>

            <div className="flex items-center justify-end gap-3 pt-1">
              <CustomButton variant="outline" onClick={() => setSettingsOpen(false)}>
                Close
              </CustomButton>
              <CustomButton themeColor="emerald" onClick={() => { setSettingsOpen(false); setCouponToast("💾 Hardware Settings Saved!"); setTimeout(() => setCouponToast(""), 2500); }}>
                Save Settings
              </CustomButton>
            </div>
          </div>
        </CustomModal>

        {/* ══ CASH DRAWER TOAST ══ */}
        {drawerToast && (
          <div className="fixed top-6 right-6 z-[100] max-w-[360px] w-full animate-in slide-in-from-top-4 duration-300">
            <div className="relative overflow-hidden rounded-sm bg-white shadow-[0_25px_60px_-15px_rgba(0,0,0,0.2)] border border-emerald-100 flex p-4 gap-4">
              <div className="flex-shrink-0 w-12 h-12 rounded-sm bg-emerald-50 text-emerald-600 border border-emerald-100 flex items-center justify-center text-2xl shadow-sm">
                <Wallet size={24} strokeWidth={2.5} />
              </div>
              <div>
                <p className="text-[10px] font-black text-emerald-700 uppercase tracking-widest mb-0.5">Hardware Event</p>
                <p className="text-xs font-extrabold text-gray-600">Cash Drawer Opened</p>
                <p className="text-[10px] font-bold text-slate-400 mt-0.5">RJ11 pulse signal sent to port</p>
              </div>
            </div>
          </div>
        )}

        {/* ══ NOTIFICATION / COUPON TOAST ══ */}
        {couponToast && (
          <div className="fixed top-6 right-6 z-[100] max-w-[400px] w-full animate-in slide-in-from-top-4 duration-300">
            <div className="relative group overflow-hidden rounded-sm bg-white/95 backdrop-blur-xl shadow-[0_25px_60px_-15px_rgba(0,0,0,0.2)] border border-white/40 flex p-4.5 gap-4 ring-1 ring-black/5">

              {/* Status-based Glow Effect */}
              <div className={`absolute -left-10 -top-10 w-32 h-32 blur-3xl opacity-20 rounded-full ${couponToast.includes("⚠️") ? "bg-amber-500" :
                couponToast.includes("Loyalty") ? "bg-indigo-500" :
                  "bg-emerald-500"
                }`} />

              {/* Icon Container */}
              <div className={`relative flex-shrink-0 w-12 h-12 rounded-sm flex items-center justify-center shadow-sm transform group-hover:scale-110 transition-transform duration-300 ${couponToast.includes("⚠️") ? "bg-amber-100 text-amber-600 border border-amber-200" :
                couponToast.includes("Loyalty") ? "bg-indigo-100 text-indigo-600 border border-indigo-200" :
                  "bg-emerald-100 text-emerald-600 border border-emerald-200"
                }`}>
                {couponToast.includes("⚠️") ? <AlertCircle size={24} strokeWidth={2.5} /> :
                  couponToast.includes("Loyalty") ? <Gift size={24} strokeWidth={2.5} /> :
                    couponToast.includes("🚀") ? <Sparkles size={24} strokeWidth={2.5} /> :
                      couponToast.includes("📌") ? <PauseCircle size={24} strokeWidth={2.5} /> :
                        couponToast.includes("💾") ? <Settings size={24} strokeWidth={2.5} /> :
                          <CheckCircle2 size={24} strokeWidth={2.5} />}
              </div>

              {/* Text Content */}
              <div className="relative flex-1 min-w-0 py-0.5">
                <div className="flex items-center justify-between mb-1">
                  <span className={`text-[10px] font-black uppercase tracking-[0.15em] ${couponToast.includes("⚠️") ? "text-amber-700" :
                    couponToast.includes("Loyalty") ? "text-indigo-700" :
                      couponToast.includes("🚀") ? "text-blue-700" :
                        "text-emerald-700"
                    }`}>
                    {couponToast.includes("⚠️") ? "Attention" :
                      couponToast.includes("Loyalty") ? "Loyalty Reward" :
                        couponToast.includes("🚀") ? "Special Offer" :
                          couponToast.includes("📌") ? "Bill Status" :
                            couponToast.includes("💾") ? "Settings" :
                              "Success"}
                  </span>
                  <button onClick={() => setCouponToast("")} className="text-slate-300 hover:text-slate-600 transition-colors p-1 -mr-1">
                    <X size={14} strokeWidth={3} />
                  </button>
                </div>
                <p className="text-xs font-extrabold text-gray-600 leading-snug">
                  {couponToast.replace(/^[⚠️🎉✨💾🚀📌ℹ️]\s*/, "")}
                </p>
              </div>

              {/* Interactive Progress Bar */}
              <div className="absolute bottom-0 left-0 h-1 bg-slate-100 w-full overflow-hidden">
                <div className={`h-full animate-[shrink-width_3.5s_linear_forwards] ${couponToast.includes("⚠️") ? "bg-amber-500" :
                  couponToast.includes("Loyalty") ? "bg-indigo-500" :
                    "bg-emerald-600"
                  }`} />
              </div>
            </div>
          </div>
        )}


        {/* ══ SALE COMPLETED & THERMAL RECEIPT MODAL ══ */}
        {completedInv && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-md animate-in fade-in p-4">
            <div className="w-[450px] max-h-[90vh] rounded-sm bg-white shadow-2xl overflow-hidden border border-gray-100 flex flex-col animate-in zoom-in-95">

              {/* Header Banner */}
              <div className="px-6 py-4 text-white flex items-center justify-between shrink-0" style={{ background: "linear-gradient(135deg,#16a34a,#15803d)" }}>
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-sm bg-white/20 flex items-center justify-center text-white backdrop-blur-xs shadow-inner">
                    <CheckCircle2 size={24} strokeWidth={2.5} className="animate-pulse" />
                  </div>
                  <div>
                    <h3 className="font-extrabold text-base leading-tight">Payment Received!</h3>
                    <p className="text-xs text-emerald-100 mt-0.5">Invoice #{completedInv.invoiceNo}</p>
                  </div>
                </div>
                <button onClick={() => setCompletedInv(null)} className="w-8 h-8 rounded-full bg-white/20 hover:bg-white/30 flex items-center justify-center text-white transition cursor-pointer">
                  <X size={18} />
                </button>
              </div>

              {/* Content area */}
              <div className="flex-1 overflow-y-auto p-5 space-y-4 bg-slate-50">

                {/* Payment Summary Box */}
                <div className="bg-white rounded-sm p-4 border border-emerald-200 shadow-2xs text-center space-y-2">
                  <p className="text-[11px] font-bold text-slate-500 uppercase tracking-wide">Transaction Completed</p>
                  <div className="flex items-center justify-center gap-3 text-center">
                    <div>
                      <p className="text-[10px] text-slate-400 font-bold">Bill Total</p>
                      <p className="text-base font-extrabold text-gray-600">{getCurrencySymbol()} {completedInv.grandTotal.toFixed(2)}</p>
                    </div>
                    <div className="h-7 w-px bg-gray-200" />
                    <div>
                      <p className="text-[10px] text-slate-400 font-bold">Cash Received</p>
                      <p className="text-base font-extrabold text-gray-600">{getCurrencySymbol()} {(completedInv.paidAmount || completedInv.grandTotal).toFixed(2)}</p>
                    </div>
                    <div className="h-7 w-px bg-gray-200" />
                    <div>
                      <p className="text-[10px] text-emerald-600 font-bold">Change Return</p>
                      <p className="text-lg font-black text-emerald-600">{getCurrencySymbol()} {(completedInv.changeReturn || 0).toFixed(2)}</p>
                    </div>
                  </div>
                </div>

                {/* Printable 80mm Receipt Slip Container */}
                <div id="printable-thermal-receipt" className="bg-white p-5 rounded-sm border border-gray-200 shadow-sm font-mono text-xs text-gray-600 space-y-3">

                  {/* Shop Header */}
                  <div className="text-center border-b border-dashed border-gray-300 pb-3 space-y-1">
                    <p className="text-base font-extrabold text-gray-600 tracking-tight uppercase">SalePay Superstore</p>
                    <p className="text-[11px] text-slate-500">Dhaka Main Outlet • POS Terminal-01</p>
                    <p className="text-[10px] text-slate-400">BIN: 002938194-0101 • Mushak-6.3 Tax Invoice</p>
                  </div>

                  {/* Metadata */}
                  <div className="space-y-1 text-[11px] text-slate-600 border-b border-dashed border-gray-300 pb-2">
                    <div className="flex justify-between">
                      <span>Invoice:</span>
                      <span className="font-bold text-gray-600">{completedInv.invoiceNo}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Date &amp; Time:</span>
                      <span>{completedInv.date}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Customer:</span>
                      <span className="font-bold text-gray-600">{completedInv.customer}</span>
                    </div>
                  </div>

                  {/* Itemized List */}
                  <div className="space-y-1.5 text-xs py-1 border-b border-dashed border-gray-300">
                    <div className="flex justify-between font-bold text-[10px] uppercase text-slate-400 pb-1">
                      <span>Item</span>
                      <span>Qty x Price</span>
                      <span>Total</span>
                    </div>
                    {(completedInv.items || []).map((item: any, idx: number) => (
                      <div key={idx} className="flex justify-between text-[11px] py-0.5 border-b border-gray-50 last:border-0">
                        <div className="min-w-0 flex-1 pr-2">
                          <p className="font-bold text-gray-600 break-words">{item.name}</p>
                        </div>
                        <div className="text-slate-500 font-mono text-[10px] whitespace-nowrap">
                          {item.qty} {item.uom || "pcs"} x {getCurrencySymbol()}{item.unitPrice.toFixed(2)}
                        </div>
                        <div className="font-bold text-gray-600 font-mono">
                          {getCurrencySymbol()}{item.lineTotal.toFixed(2)}
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Financial Summary */}
                  <div className="space-y-1 text-xs pt-1">
                    <div className="flex justify-between text-slate-600">
                      <span>Subtotal:</span>
                      <span>{getCurrencySymbol()}{completedInv.subTotal.toFixed(2)}</span>
                    </div>
                    {completedInv.discAmt > 0 && (
                      <div className="flex justify-between text-emerald-600 font-semibold">
                        <span>Discount Saved:</span>
                        <span>- {getCurrencySymbol()}{completedInv.discAmt.toFixed(2)}</span>
                      </div>
                    )}
                    <div className="flex justify-between text-slate-600">
                      <span>VAT (15%):</span>
                      <span>{getCurrencySymbol()}{(completedInv.grandTotal - completedInv.subTotal + completedInv.discAmt).toFixed(2)}</span>
                    </div>
                    <div className="flex justify-between font-extrabold text-sm text-gray-600 border-t border-b border-gray-200 py-1 my-1">
                      <span>Net Bill Total:</span>
                      <span className="text-gray-600">{getCurrencySymbol()}{completedInv.grandTotal.toFixed(2)}</span>
                    </div>
                    <div className="flex justify-between text-gray-600 font-semibold text-[11px]">
                      <span>Cash Received:</span>
                      <span>{getCurrencySymbol()}{(completedInv.paidAmount || completedInv.grandTotal).toFixed(2)}</span>
                    </div>
                    <div className="flex justify-between text-emerald-700 font-black text-sm pt-0.5">
                      <span>Change Returned:</span>
                      <span>{getCurrencySymbol()}{(completedInv.changeReturn || 0).toFixed(2)}</span>
                    </div>
                  </div>

                  {/* Barcode & Footer */}
                  <div className="text-center border-t border-dashed border-gray-300 pt-3 space-y-1">
                    <div className="flex justify-center py-1">
                      <div className="flex items-center gap-0.5 h-6 px-2 bg-gray-100 rounded-sm">
                        <div className="w-0.5 h-5 bg-black" />
                        <div className="w-1 h-5 bg-black" />
                        <div className="w-0.5 h-5 bg-black" />
                        <div className="w-1.5 h-5 bg-black" />
                        <div className="w-0.5 h-5 bg-black" />
                        <div className="w-1 h-5 bg-black" />
                        <div className="w-0.5 h-5 bg-black" />
                        <div className="w-1.5 h-5 bg-black" />
                      </div>
                    </div>
                    <p className="text-[10px] text-slate-400">Thank you for your business!</p>
                    <p className="text-[9px] text-slate-400">Software By Blue Oceans Technologies Ltd</p>
                  </div>

                </div>

              </div>

              {/* Actions */}
              <div className="p-4 bg-white border-t border-gray-100 flex gap-2.5 shrink-0">
                <button onClick={() => window.print()} className="flex-1 py-3 rounded-sm border border-gray-300 bg-white hover:bg-gray-50 text-gray-600 font-extrabold text-xs flex items-center justify-center gap-2 shadow-2xs transition cursor-pointer active:scale-95">
                  <Printer size={16} /> Print Receipt (80mm)
                </button>
                <button onClick={() => setCompletedInv(null)} className="flex-1 py-3 rounded-sm bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold text-xs flex items-center justify-center gap-2 shadow-md shadow-emerald-600/30 transition cursor-pointer active:scale-95">
                  <RotateCcw size={16} /> New Sale (F1)
                </button>
              </div>

            </div>
          </div>
        )}
      </div>
      <style jsx global>{`
      @keyframes shrink-width {
        from { width: 100%; }
        to { width: 0%; }
      }
      @media print {
        @page {
          margin: 0.5cm;
        }
        body * {
          visibility: hidden !important;
        }
        #printable-thermal-receipt, #printable-thermal-receipt * {
          visibility: visible !important;
        }
        #printable-thermal-receipt {
          position: absolute !important;
          left: 0 !important;
          top: 0 !important;
          width: 100% !important;
          max-width: 210mm !important;
          margin: 0 auto !important;
          padding: 12px !important;
          background: white !important;
          color: black !important;
          box-shadow: none !important;
          border: none !important;
          font-size: 12px !important;
        }
        /* Remove max-width on item name for A4 stretching */
        #printable-thermal-receipt .truncate {
          max-width: none !important;
          white-space: normal !important;
        }
      }
    `}</style>
    </>
  );
}
