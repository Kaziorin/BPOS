"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "react-toastify";
import { assetUrl } from "@/lib/assets";
import {
  Search, ShoppingCart, PauseCircle, PlayCircle,
  XCircle, RotateCcw, User, ChevronDown, Settings2, WifiOff, CloudOff,
  Keyboard, Scan, Zap, TrendingUp, BarChart2, Package, Bell, Cpu,
  CreditCard, Banknote, Smartphone, Gift, Plus, Minus, Trash2,
  MoreHorizontal, CheckCircle2, ArrowRight, ArrowLeft, ChevronLeft, ChevronRight,
  Monitor, Tag, ShoppingBag, Star, Clock, RefreshCcw, LayoutGrid,
  ListFilter, Building2, Store, Users, FileText, PieChart,
  Bot, Calculator, Check, ArrowUpRight, Briefcase, Network,
  Receipt, X, RefreshCw, Printer, Maximize, Minimize,
  Sparkles, AlertTriangle, Mic, MicOff, Camera, Truck, ClipboardList
} from "lucide-react";
import { api } from "@/lib/api";
import { cn } from "@/lib/cn";
import { useAuth } from "@/lib/auth";
import { LanguageToggle } from "@/lib/i18n";
import { CustomButton } from "@/components/custom/CustomButton";
import { CustomModal } from "@/components/custom/CustomModal";
import { CustomSelect } from "@/components/custom/CustomSelect";
import { CustomCheckbox } from "@/components/custom/CustomCheckbox";
import { CustomTabs, type TabItem } from "@/components/custom/CustomTabs";
import { PosBrandLogo } from "@/components/pos/PosBrandLogo";
import { ReceiptModal } from "./ReceiptModal";
import type { CartItem, PaymentLine, HeldSale, SaleResult } from "./pos-types";
import { syncManager } from "@/lib/offline/sync";
import {
  loadShortcuts, saveShortcuts, matchesBinding,
  ACTION_LABELS, SHORTCUT_ACTIONS, DEFAULT_SHORTCUTS,
  type PosShortcutAction,
} from "@/lib/pos-shortcuts";
import { publishCart, type DisplayCart } from "@/lib/customer-display";
import {
  getOfflineCache, isOnline,
} from "@/lib/offline/db";
import type { CachedProduct, CachedCustomer, CachedShift } from "@/lib/offline/types";
import { fetchAllProducts, fetchBatches, applyBatchStock, toRegisterProduct } from "@/lib/catalog";
import { useBarcodeScanner, playScanErrorBeep } from "@/lib/useBarcodeScanner";
import { getActiveIntlLocale, getCurrencySymbol } from "@/lib/format";

// ── Interfaces ──────────────────────────────────────────────────────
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

function calcLine(item: CartItem): CartItem {
  return { ...item, lineTotal: item.qty * item.unitPrice - item.discountAmount };
}

function makeOfflineResult(invoiceNo: string, cart: CartItem[], total: number, payments: PaymentLine[]): SaleResult {
  return {
    saleId: crypto.randomUUID(),
    invoiceNo,
    invoiceId: crypto.randomUUID(),
    total,
    paidTotal: payments.reduce((s, p) => s + p.amount, 0),
    dueTotal: Math.max(total - payments.reduce((s, p) => s + p.amount, 0), 0),
    paymentIds: [],
  } as SaleResult;
}

// ── Currency Formatter ─────────────────────────────────────────────
function fmt(n: number): string {
  return `${getCurrencySymbol()}${Number(n || 0).toLocaleString(getActiveIntlLocale(), { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

// ── Category List ──────────────────────────────────────────────────
const STANDARD_CATEGORIES = ["All", "Beverages", "Snacks", "Grocery", "Personal Care", "Household", "Dairy", "Frozen"];

function getCategories(products: CachedProduct[], apiCats: { id: string; name: string }[]): string[] {
  const cats = new Set<string>(["All"]);
  if (Array.isArray(apiCats) && apiCats.length > 0) {
    apiCats.forEach((c) => {
      if (c && c.name) cats.add(c.name);
    });
  }
  products.forEach((p) => {
    const cat = (p as any).category?.name || (p as any).categoryName || (typeof (p as any).category === "string" ? (p as any).category : null);
    if (cat) cats.add(cat);
  });
  if (cats.size <= 1) {
    STANDARD_CATEGORIES.forEach((c) => cats.add(c));
  }
  return Array.from(cats);
}


// ── Payment Methods ────────────────────────────────────────────────
const PAYMENT_METHODS = [
  { method: "CASH", label: "Cash", shortcut: "F3", icon: Banknote },
  { method: "CARD", label: "Card", shortcut: "F4", icon: CreditCard },
  { method: "MOBILE_PAY", label: "Mobile Pay", shortcut: "F5", icon: Smartphone },
  { method: "GIFT_CARD", label: "Gift Card", shortcut: "F6", icon: Gift },
  { method: "MORE", label: "More", shortcut: "F7", icon: MoreHorizontal },
];

export default function PosPage() {
  const router = useRouter();

  const handleBack = useCallback(() => {
    if (typeof window !== "undefined" && window.history.length > 1) {
      router.back();
    } else {
      router.push("/dashboard");
    }
  }, [router]);

  // ── Online status & Offline Sync ──
  const [online, setOnline] = useState(true);
  const [syncStatus, setSyncStatus] = useState<{
    online: boolean;
    syncing: boolean;
    pendingCount: number;
    failedCount: number;
    lastSyncAt: string | null;
  }>({
    online: true,
    syncing: false,
    pendingCount: 0,
    failedCount: 0,
    lastSyncAt: null,
  });

  // ── Manager PIN / RBAC Security Override ──
  const [showManagerPinModal, setShowManagerPinModal] = useState(false);
  const [managerPinAction, setManagerPinAction] = useState<{
    type: "CLEAR_CART" | "HIGH_DISCOUNT";
    payload?: any;
  } | null>(null);
  const [managerPinInput, setManagerPinInput] = useState("");
  const [managerPinError, setManagerPinError] = useState("");
  const [currentTime, setCurrentTime] = useState(new Date());

  // Context
  const [tenantInfo, setTenantInfo] = useState<TenantInfo | null>(null);
  const [openShift, setOpenShift] = useState<CachedShift | null>(null);

  // User & Cashier context (resolves actual logged-in user)
  const { user: authUser } = useAuth();
  const [localUser, setLocalUser] = useState<{ name?: string; email?: string } | null>(() => {
    if (typeof window === "undefined") return null;
    try {
      const raw = localStorage.getItem("modernpos_user");
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  });

  const currentUser = authUser || localUser;

  const cashierName = useMemo(() => {
    return (
      (openShift as any)?.cashierName ||
      (openShift as any)?.user?.name ||
      currentUser?.name ||
      (currentUser?.email ? currentUser.email.split("@")[0] : null) ||
      "Cashier"
    );
  }, [openShift, currentUser]);

  // Product search & category view
  const [search, setSearch] = useState("");
  const [products, setProducts] = useState<CachedProduct[]>([]);
  const [loadingProducts, setLoadingProducts] = useState(true);
  const [activeCategory, setActiveCategory] = useState("All");
  const [lowStockOnly, setLowStockOnly] = useState(false);
  const [sortBy, setSortBy] = useState<"name-asc" | "name-desc" | "price-asc" | "price-desc" | "stock">("name-asc");
  const [viewMode, setViewMode] = useState<"grid" | "list">("grid");
  const [currentPage, setCurrentPage] = useState(1);
  const searchRef = useRef<HTMLInputElement>(null);
  const isRemoteCartUpdate = useRef(false);
  const subtotalRef = useRef(0);

  // AI POS Voice-Based Product Search
  const [isListening, setIsListening] = useState(false);
  const startVoiceSearch = useCallback(() => {
    if (typeof window === "undefined") return;
    const SpeechRec = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRec) {
      toast.info("Speech recognition not supported in this browser. Please use Chrome/Edge.");
      return;
    }
    try {
      const rec = new SpeechRec();
      rec.lang = "bn-BD";
      rec.continuous = false;
      rec.interimResults = false;
      rec.onstart = () => {
        setIsListening(true);
        toast.info("Listening... speak product name or command (বাংলা বা English)");
      };
      rec.onresult = (e: any) => {
        const text = e.results?.[0]?.[0]?.transcript || "";
        if (text) {
          setSearch(text);
          toast.success(`Heard: "${text}"`);
          // Try NL checkout command interpretation
          api.post<any>("/api/v1/ai/pos/nl-checkout", { command: text }).then((res) => {
            const data = res?.data || res;
            if (data?.action === "APPLY_DISCOUNT" && data.discountPct) {
              const discAmt = Math.round((subtotalRef.current * (Number(data.discountPct) / 100)) * 100) / 100;
              setDiscountTotal(discAmt);
              toast.success(`AI applied ${data.discountPct}% discount!`);
            }
          }).catch(() => {});
        }
      };
      rec.onerror = () => setIsListening(false);
      rec.onend = () => setIsListening(false);
      rec.start();
    } catch {
      setIsListening(false);
    }
  }, []);

  // Cart (restored from localStorage if available, otherwise empty)
  const [cart, setCart] = useState<CartItem[]>(() => {
    if (typeof window === "undefined") return [];
    try {
      const saved = localStorage.getItem("bpos_general_cart");
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
      return [];
    } catch { return []; }
  });
  const [customerId, setCustomerId] = useState<string>(() => {
    if (typeof window === "undefined") return "";
    try { return localStorage.getItem("bpos_general_customer") || ""; } catch { return ""; }
  });
  const [customers, setCustomers] = useState<CachedCustomer[]>([]);
  const [discountTotal, setDiscountTotal] = useState<number>(0);
  const [serviceCharge, setServiceCharge] = useState<number>(0);
  const [note, setNote] = useState<string>("");

  // Payment
  const [activePaymentMethod, setActivePaymentMethod] = useState("CASH");
  const [payments, setPayments] = useState<PaymentLine[]>([{ method: "CASH", amount: 0 }]);

  // ── Checkout & Payment Modal (Matching Restaurant POS) ──
  const [showCheckoutModal, setShowCheckoutModal] = useState(false);
  const [checkoutPayMethod, setCheckoutPayMethod] = useState<"CASH" | "CARD" | "MFS" | "DUE">("CASH");
  const [cashTenderedInput, setCashTenderedInput] = useState<string>("");
  const [cardReference, setCardReference] = useState<string>("");
  const [mfsProvider, setMfsProvider] = useState<string>("bKash");
  const [mfsTrxId, setMfsTrxId] = useState<string>("");

  // UI state
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<SaleResult | null>(null);
  const [showExtras, setShowExtras] = useState(false);
  const [showMorePayMenu, setShowMorePayMenu] = useState(false);
  const [showCustomerModal, setShowCustomerModal] = useState(false);
  const [customerSearch, setCustomerSearch] = useState("");
  const [customerTab, setCustomerTab] = useState<"view" | "add">("view");
  const [newCustomer, setNewCustomer] = useState({ name: "", phone: "", email: "", address: "" });
  const [addingCustomer, setAddingCustomer] = useState(false);

  // AI Assistant & Insights Modal state
  const [showAiModal, setShowAiModal] = useState(false);
  const [aiModalTab, setAiModalTab] = useState<"recommendations" | "predictions" | "summary">("recommendations");

  // Mobile Cart Sheet state
  const [showMobileCartModal, setShowMobileCartModal] = useState(false);

  // Fullscreen state & toggle
  const [isFullscreen, setIsFullscreen] = useState(false);

  const toggleFullscreen = useCallback(() => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen().catch(() => {});
    } else {
      if (document.exitFullscreen) {
        document.exitFullscreen().catch(() => {});
      }
    }
  }, []);

  useEffect(() => {
    const handleFullscreenChange = () => {
      setIsFullscreen(!!document.fullscreenElement);
    };
    document.addEventListener("fullscreenchange", handleFullscreenChange);
    return () => document.removeEventListener("fullscreenchange", handleFullscreenChange);
  }, []);

  const handleAddCustomer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCustomer.name) return toast.error("Name is required");

    // Create a temporary ID for local use
    const tempId = `local_${Date.now()}`;
    const localCust: CachedCustomer = {
      id: tempId,
      name: newCustomer.name,
      phone: newCustomer.phone || null,
      email: newCustomer.email || null,
      address: newCustomer.address || null,
      creditLimit: 0,
      currentDue: 0,
      loyaltyPoints: 0,
      status: "ACTIVE",
    };

    setAddingCustomer(true);
    try {
      const res = await api.post<any>("/api/v1/customers", newCustomer);
      const added = res.data?.data || res.data;

      if (added && added.id) {
        toast.success("Customer added successfully");
        const formattedCust: CachedCustomer = {
          id: String(added.id),
          name: added.name || newCustomer.name,
          phone: added.phone || newCustomer.phone || null,
          email: added.email || newCustomer.email || null,
          address: added.address || newCustomer.address || null,
          creditLimit: Number(added.creditLimit) || 0,
          currentDue: Number(added.currentDue) || 0,
          loyaltyPoints: Number(added.loyaltyPoints) || 0,
          status: added.status || "ACTIVE",
        };
        setCustomers(prev => [formattedCust, ...prev.filter(c => c.id !== tempId)]);
        setCustomerId(added.id);
        setNewCustomer({ name: "", phone: "", email: "", address: "" });
        setCustomerTab("view");
        setShowCustomerModal(false);

        // Save to persistent local storage for fallback
        try {
          const raw = localStorage.getItem("bpos_custom_customers");
          const list = raw ? JSON.parse(raw) : [];
          localStorage.setItem("bpos_custom_customers", JSON.stringify([...list, formattedCust]));
        } catch {}
      }
    } catch (err: any) {
      console.error("Failed to add customer:", err);
      // If duplicate or other error, show the real message
      const errorMsg = err.message || "Failed to add customer";
      toast.error(errorMsg);

      // If it's a network error or server down, we could fallback to local-only,
      // but if it's a 409 (duplicate), we shouldn't.
      if (err.status !== 409 && err.status !== 400) {
        setCustomers(prev => [localCust, ...prev]);
        setCustomerId(tempId);
        setNewCustomer({ name: "", phone: "", email: "", address: "" });
        setCustomerTab("view");
        setShowCustomerModal(false);
        toast.info("Customer saved locally (Offline)");
      }
    } finally {
      setAddingCustomer(false);
    }
  };

  // Stats matching reference screenshot & real enterprise modules
  const [todaySales, setTodaySales] = useState(0);
  const [todayTxCount, setTodayTxCount] = useState(0);
  const [todayCollection, setTodayCollection] = useState(0);
  const [todayDue, setTodayDue] = useState(0);
  const [branchesCount, setBranchesCount] = useState(1);
  const [employeesCount, setEmployeesCount] = useState(1);
  const [todayItemsSold, setTodayItemsSold] = useState(0);
  const [branchesList, setBranchesList] = useState<any[]>([]);
  const [warehousesList, setWarehousesList] = useState<any[]>([]);
  const [employeesList, setEmployeesList] = useState<any[]>([]);
  const [franchisesList, setFranchisesList] = useState<any[]>([]);
  const [biTargetData, setBiTargetData] = useState<any | null>(null);
  const [activeEnterpriseModal, setActiveEnterpriseModal] = useState<
    "branch" | "warehouse" | "accounting" | "hr" | "bi" | "franchise" | null
  >(null);
  const [aiBackendRecs, setAiBackendRecs] = useState<any[]>([]);
  const [aiDiscountSugg, setAiDiscountSugg] = useState<any | null>(null);

  const [saleSnapshot, setSaleSnapshot] = useState<{
    cart: CartItem[];
    payments: PaymentLine[];
    customerName: string;
  } | null>(null);

  // Keyboard shortcuts
  const [shortcuts, setShortcuts] = useState(loadShortcuts);
  const [showShortcutSettings, setShowShortcutSettings] = useState(false);
  const [draftShortcuts, setDraftShortcuts] = useState(shortcuts);
  const [recordingAction, setRecordingAction] = useState<PosShortcutAction | null>(null);

  // Holds
  const [holds, setHolds] = useState<HeldSale[]>([]);
  const [showHolds, setShowHolds] = useState(false);
  const [resumingHoldId, setResumingHoldId] = useState<string | null>(null);

  // Void / Return
  const [showVoid, setShowVoid] = useState(false);
  const [voidSaleId, setVoidSaleId] = useState("");
  const [voidReason, setVoidReason] = useState("");
  const [showReturn, setShowReturn] = useState(false);
  const [returnSaleId, setReturnSaleId] = useState("");
  const [returnAmount, setReturnAmount] = useState("");
  const [returnReason, setReturnReason] = useState("");
  const [actionSaving, setActionSaving] = useState(false);

  // ── Clock ──
  useEffect(() => {
    const t = setInterval(() => setCurrentTime(new Date()), 1000);
    return () => clearInterval(t);
  }, []);

  // ── Online/offline & Background Sync listener ──
  useEffect(() => {
    setOnline(isOnline());
    syncManager.init();
    const unsub = syncManager.subscribe((st) => {
      setSyncStatus(st);
      setOnline(st.online);
    });

    const handleOnline = () => {
      setOnline(true);
      syncManager.syncPending().then((syncedCount) => {
        if (syncedCount > 0) {
          toast.success(`Online: Synced ${syncedCount} offline transaction(s)!`);
          loadData();
        }
      }).catch(() => {});
    };
    const handleOffline = () => setOnline(false);

    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
    return () => {
      unsub();
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, []);

  const handleManualSync = async () => {
    if (!online) {
      toast.warning("Cannot sync while offline. Please connect to internet.");
      return;
    }
    const toastId = toast.loading("Syncing offline sales to server...");
    try {
      const syncedCount = await syncManager.syncPending();
      toast.dismiss(toastId);
      if (syncedCount > 0) {
        toast.success(`Successfully synced ${syncedCount} offline sale(s)!`);
        await loadData();
        fetchRecentOrders();
      } else if (syncStatus.failedCount > 0) {
        toast.error(`${syncStatus.failedCount} sale(s) failed to sync.`);
      } else {
        toast.info("Offline sales queue is clean. All sales synced.");
      }
    } catch (err: any) {
      toast.dismiss(toastId);
      toast.error(`Sync error: ${err.message || "Failed to sync"}`);
    }
  };

  const handleManagerPinSubmit = async () => {
    if (managerPinInput.trim() !== "1234") {
      setManagerPinError("Invalid Manager PIN. Access denied.");
      return;
    }

    try {
      await api.post("/api/v1/audit/ingest", {
        logs: [
          {
            entityType: "POS_RBAC",
            action: managerPinAction?.type || "PIN_OVERRIDE",
            entityId: `POS-${Date.now()}`,
            newValues: JSON.stringify({
              cashier: cashierName,
              action: managerPinAction?.type,
              cartItemsCount: cart.length,
              subtotal,
              payload: managerPinAction?.payload,
              timestamp: new Date().toISOString(),
            }),
          },
        ],
      }).catch(() => {});
    } catch {}

    if (managerPinAction?.type === "CLEAR_CART") {
      resetSale();
      toast.success("Cart cleared via Manager PIN authorization.");
    } else if (managerPinAction?.type === "HIGH_DISCOUNT") {
      setDiscountTotal(Number(managerPinAction.payload) || 0);
      toast.success("High discount approved via Manager PIN.");
    }

    setShowManagerPinModal(false);
    setManagerPinInput("");
    setManagerPinError("");
    setManagerPinAction(null);
  };

  const requestClearCart = () => {
    if (cart.length === 0) return;
    const role = (currentUser as any)?.role?.toLowerCase() || "";
    if (role.includes("admin") || role.includes("manager")) {
      resetSale();
      toast.success("Cart cleared by manager.");
    } else {
      setManagerPinAction({ type: "CLEAR_CART" });
      setManagerPinInput("");
      setManagerPinError("");
      setShowManagerPinModal(true);
    }
  };

  // Categories state from API
  const [apiCategories, setApiCategories] = useState<{ id: string; name: string }[]>([]);
  // System Default Tax Rate (from /api/v1/tax/rates, default 15%)
  const [systemTaxRate, setSystemTaxRate] = useState<number>(15);

  // ── Extra Features State ──
  const [showRecentOrders, setShowRecentOrders] = useState(false);
  const [recentOrdersList, setRecentOrdersList] = useState<any[]>([]);
  const [showPriceCheck, setShowPriceCheck] = useState(false);
  const [priceCheckSearch, setPriceCheckSearch] = useState("");
  const [showCalculator, setShowCalculator] = useState(false);
  const [calcInput, setCalcInput] = useState("");

  const fetchRecentOrders = useCallback(async () => {
    try {
      if (isOnline()) {
        const res = await api.get<any>("/api/v1/pos/sales");
        if (res.data?.data) {
           setRecentOrdersList(res.data.data.slice(0, 10));
        } else if (Array.isArray(res.data)) {
           setRecentOrdersList(res.data.slice(0, 10));
        }
      }
    } catch (e) {}
  }, []);

  // ── Load data ──
  // ── Load data ──
  const loadData = useCallback(async () => {
    const onlineNow = isOnline();
    if (onlineNow) {
      setLoadingProducts(true);
      try {
        const raw = await api.get<{ data: RawTenantInfo }>("/api/v1/tenant");
        const info = pickTenantInfo(raw.data ?? (raw as unknown as RawTenantInfo));
        setTenantInfo({ branch: info.branch, warehouse: info.warehouse });
      } catch {
        setTenantInfo(null);
      }

      try {
        const catRes: any = await api
          .get("/api/v1/products/categories", { params: { businessType: "RETAIL", status: "ACTIVE" } })
          .catch(() => api.get("/api/v1/categories", { params: { businessType: "RETAIL", status: "ACTIVE" } }));
        const catRows = Array.isArray(catRes?.data?.data)
          ? catRes.data.data
          : Array.isArray(catRes?.data)
          ? catRes.data
          : Array.isArray(catRes)
          ? catRes
          : [];
        setApiCategories(catRows);
      } catch {
        setApiCategories([]);
      }

      try {
        const taxRes: any = await api.get("/api/v1/tax/rates");
        const taxRows = Array.isArray(taxRes?.data?.data)
          ? taxRes.data.data
          : Array.isArray(taxRes?.data)
          ? taxRes.data
          : Array.isArray(taxRes)
          ? taxRes
          : [];
        const activeRates = taxRows.filter((r: any) => r && (r.status === "ACTIVE" || r.isActive === 1 || r.isActive === true || r.status == null));
        const defaultRate = activeRates.find((r: any) => r.isDefault) || activeRates[0];
        if (defaultRate && defaultRate.rate !== undefined && defaultRate.rate !== null) {
          const parsed = parseFloat(defaultRate.rate);
          if (!isNaN(parsed) && parsed >= 0) {
            setSystemTaxRate(parsed);
          }
        }
      } catch {
        // Keep default 15%
      }

      try {
        const [prods, batches] = await Promise.all([
          fetchAllProducts({ vertical: "retail", status: "ACTIVE" }).catch(async () => {
            const res: any = await api.get("/api/v1/products?limit=500&vertical=retail&status=ACTIVE");
            const raw = Array.isArray(res?.data?.data)
              ? res.data.data
              : Array.isArray(res?.data)
              ? res.data
              : Array.isArray(res)
              ? res
              : [];
            return raw.map(toRegisterProduct);
          }),
          fetchBatches().catch(() => [])
        ]);
        const loaded = applyBatchStock(prods, batches) as unknown as CachedProduct[];
        setProducts(Array.isArray(loaded) ? loaded : []);
      } catch {
        setProducts([]);
      } finally {
        setLoadingProducts(false);
      }

      try {
        const res: any = await api.get("/api/v1/customers?limit=500");
        const list = res?.data?.data ?? res?.data ?? (Array.isArray(res) ? res : []);
        let localCusts: any[] = [];
        try {
          const raw = localStorage.getItem("bpos_custom_customers");
          if (raw) localCusts = JSON.parse(raw);
        } catch {}
        const mergedMap = new Map();
        (Array.isArray(list) ? list : []).forEach((c: any) => { if (c && c.id) mergedMap.set(c.id, c); });
        localCusts.forEach((c: any) => { if (c && c.id) mergedMap.set(c.id, c); });
        setCustomers(Array.from(mergedMap.values()));
      } catch {
        let localCusts: any[] = [];
        try {
          const raw = localStorage.getItem("bpos_custom_customers");
          if (raw) localCusts = JSON.parse(raw);
        } catch {}
        setCustomers(localCusts);
      }

      try {
        const [statsRes, branchesRes, whRes, empRes, frRes, biRes] = await Promise.allSettled([
          api.get<any>("/api/v1/pos/stats/today"),
          api.get<any>("/api/v1/branches"),
          api.get<any>("/api/v1/warehouses"),
          api.get<any>("/api/v1/hrm/employees?limit=100"),
          api.get<any>("/api/v1/franchise/franchisees"),
          api.get<any>("/api/v1/ai/sales/targets"),
        ]);

        if (statsRes.status === "fulfilled") {
          const stats = statsRes.value?.data || statsRes.value;
          if (stats) {
            setTodaySales(Number(stats.totalSales || stats.revenue || 0));
            setTodayTxCount(Number(stats.transactionCount || stats.count || 0));
            setTodayCollection(Number(stats.paidTotal || 0));
            setTodayDue(Number(stats.dueTotal || 0));
            if (stats.itemsSold !== undefined) setTodayItemsSold(Number(stats.itemsSold));
            if (stats.branchesCount !== undefined) setBranchesCount(Number(stats.branchesCount));
            if (stats.employeesCount !== undefined) setEmployeesCount(Number(stats.employeesCount));
          }
        }

        if (branchesRes.status === "fulfilled") {
          const bRows = branchesRes.value?.data?.data ?? branchesRes.value?.data ?? branchesRes.value;
          if (Array.isArray(bRows)) {
            setBranchesList(bRows);
            setBranchesCount(bRows.length);
          }
        }

        if (whRes.status === "fulfilled") {
          const wRows = whRes.value?.data?.data ?? whRes.value?.data ?? whRes.value;
          if (Array.isArray(wRows)) {
            setWarehousesList(wRows);
          }
        }

        if (empRes.status === "fulfilled") {
          const empPayload = empRes.value;
          const eRows = empPayload?.data?.data ?? empPayload?.data ?? empPayload;
          const totalEmps = empPayload?.pagination?.total ?? empPayload?.data?.pagination?.total;
          if (Array.isArray(eRows)) {
            setEmployeesList(eRows);
            if (Number(totalEmps || eRows.length) > 0) {
              setEmployeesCount(Number(totalEmps || eRows.length));
            }
          }
        }

        if (frRes.status === "fulfilled") {
          const fRows = frRes.value?.data?.data ?? frRes.value?.data ?? frRes.value;
          if (Array.isArray(fRows)) {
            setFranchisesList(fRows);
          }
        }

        if (biRes.status === "fulfilled") {
          const tData = biRes.value?.data || biRes.value;
          if (tData && typeof tData === "object") {
            setBiTargetData(tData);
          }
        }
      } catch {}
    } else {
      setLoadingProducts(false);
      const cache = await getOfflineCache();
      if (cache && cache.products && cache.products.length > 0) {
        setProducts(cache.products);
        setCustomers(cache.customers || []);
        if (cache.openShifts?.length) setOpenShift(cache.openShifts[0]);
      } else {
        setProducts([]);
        setCustomers([]);
      }
    }
  }, []);

  useEffect(() => { loadData(); }, [loadData]);

  // ── Filter to Retail-relevant products (exclude service/restaurant/pharma/factory/salon items) ──
  const retailProducts = useMemo(() => {
    const NON_RETAIL_CATEGORIES = new Set([
      "salon services", "outlet equipment", "laptop parts", "antibiotics",
      "first aid", "packaging", "burgers", "cake & pastry", "bread & bakery",
      "cookies & biscuits", "raw materials", "franchise", "repair services",
    ]);
    const NON_RETAIL_SKU_PREFIXES = [
      "FR-", "WH-", "WHS-", "RST-", "RES-", "BAK-", "PHM-", "MFG-",
      "SAL-", "SLN-", "SRV-", "REP-", "RPR-", "GRC-", "LAB-", "BUR-", "TEST-",
    ];
    const NON_RETAIL_EXACT_SKUS = new Set([
      "F1", "P1", "P2", "DEMO-1", "PRD-215438", "PRD-223444", "PRD-393868",
      "PRD-485772", "PRD-698402", "PRD-823790", "PRD-844236", "PRD-CPAT-02", "PRD-CSLI-03",
    ]);
    return products.filter((p) => {
      const pType = String((p as any).productType || "STANDARD").toUpperCase();
      if (pType === "SERVICE" || pType === "RECIPE") return false;
      const skuUpper = String(p.sku || "").trim().toUpperCase();
      if (NON_RETAIL_EXACT_SKUS.has(skuUpper)) return false;
      if (NON_RETAIL_SKU_PREFIXES.some((pfx) => skuUpper.startsWith(pfx))) return false;
      const catName = String(
        (p as any).category?.name || (p as any).categoryName || (typeof (p as any).category === "string" ? (p as any).category : "")
      ).trim().toLowerCase();
      if (catName && NON_RETAIL_CATEGORIES.has(catName)) return false;
      return true;
    });
  }, [products]);

  // ── Filtered products by category, search, low stock & sort ──
  const filteredProducts = useMemo(() => {
    let base = [...retailProducts];
    if (search.trim()) {
      const term = search.toLowerCase();
      base = base.filter(
        (p) => p.name.toLowerCase().includes(term) || p.sku.toLowerCase().includes(term) || (p.barcode && p.barcode.toLowerCase().includes(term)),
      );
    }
    if (activeCategory !== "All") {
      base = base.filter((p) => {
        const catName = (p as any).category?.name || (p as any).categoryName || (typeof (p as any).category === "string" ? (p as any).category : null);
        return catName === activeCategory || (p as any).categoryId === activeCategory || (p as any).category === activeCategory;
      });
    }
    if (lowStockOnly) {
      base = base.filter((p) => Number(p.stockQty ?? 0) > 0 && Number(p.stockQty ?? 0) <= 10);
    }
    switch (sortBy) {
      case "name-desc":
        base.sort((a, b) => b.name.localeCompare(a.name));
        break;
      case "price-asc":
        base.sort((a, b) => Number(a.sellingPrice) - Number(b.sellingPrice));
        break;
      case "price-desc":
        base.sort((a, b) => Number(b.sellingPrice) - Number(a.sellingPrice));
        break;
      case "stock":
        base.sort((a, b) => Number(b.stockQty ?? 0) - Number(a.stockQty ?? 0));
        break;
      default:
        base.sort((a, b) => a.name.localeCompare(b.name));
    }
    return base;
  }, [retailProducts, search, activeCategory, lowStockOnly, sortBy]);

  const categories = useMemo(() => getCategories(retailProducts, apiCategories), [retailProducts, apiCategories]);

  // Category Tab Items for CustomTabs component
  const categoryTabs: TabItem[] = useMemo(() => {
    return categories.map((cat) => ({
      id: cat,
      label: cat,
    }));
  }, [categories]);

  // Dynamic API Pagination (20 products per page)
  const ITEMS_PER_PAGE = 20;
  const totalPages = Math.max(1, Math.ceil(filteredProducts.length / ITEMS_PER_PAGE));
  const paginatedProducts = useMemo(() => {
    const start = (currentPage - 1) * ITEMS_PER_PAGE;
    return filteredProducts.slice(start, start + ITEMS_PER_PAGE);
  }, [filteredProducts, currentPage]);

  // ── AI Insights & Smart Recommendations Calculation ──
  const aiRecommendations = useMemo(() => {
    const allProds = products;
    const cartIds = new Set(cart.map(c => c.productId || c.name));

    // Products not in cart yet, prioritizing in-stock items
    const available = allProds.filter(
      p => !cartIds.has(p.id) && !cartIds.has(p.name) && (p.stockQty === undefined || Number(p.stockQty) > 0)
    );

    const pool = available.length > 0 ? available : allProds;
    return pool.slice(0, 6).map((prod, i) => {
      let matchReason = "Customer Favorite";
      let matchScore = 88 + (i * 2) % 9;
      if (cart.length > 0) {
        matchReason = i % 2 === 0 ? "Frequent combo with cart items" : "Trending snack / impulse buy";
        matchScore = 95 - i * 3;
      }
      return {
        ...prod,
        matchReason,
        matchScore: Math.min(Math.max(matchScore, 76), 98),
      };
    });
  }, [products, cart]);

  // ── Totals ──
  const subtotal = useMemo(() => cart.reduce((s, i) => s + i.lineTotal, 0), [cart]);
  subtotalRef.current = subtotal;

  useEffect(() => {
    if (!showAiModal || !online) return;
    let active = true;
    const cartProductIds = cart.map((c) => c.productId).filter(Boolean);
    const itemCount = cart.reduce((s, c) => s + c.qty, 0);

    Promise.allSettled([
      api.post<any>("/api/v1/ai/pos/smart-recommendations", { cartProductIds, limit: 6 }),
      cart.length > 0
        ? api.post<any>("/api/v1/ai/pos/discount-suggestion", { subtotal, itemCount, customerId: customerId || undefined })
        : Promise.resolve(null),
    ]).then(([recRes, discRes]) => {
      if (!active) return;
      if (recRes.status === "fulfilled") {
        const recs = recRes.value?.data?.recommendations ?? recRes.value?.recommendations;
        if (Array.isArray(recs)) setAiBackendRecs(recs);
      }
      if (discRes.status === "fulfilled" && discRes.value) {
        const sugList = discRes.value?.data?.suggestions ?? discRes.value?.suggestions;
        setAiDiscountSugg(Array.isArray(sugList) && sugList.length > 0 ? sugList[0] : null);
      } else {
        setAiDiscountSugg(null);
      }
    });
    return () => { active = false; };
  }, [showAiModal, online, cart, subtotal, customerId]);
  
  // Dynamic VAT/Tax calculation per product or system default rate
  const taxTotal = useMemo(() => {
    return cart.reduce((acc, item) => {
      const rate = item.taxRate !== undefined && item.taxRate !== null && !isNaN(Number(item.taxRate))
        ? Number(item.taxRate)
        : systemTaxRate;
      const lineNet = Math.max(item.lineTotal, 0);
      return acc + (lineNet * (rate / 100));
    }, 0);
  }, [cart, systemTaxRate]);

  const { taxLabel, isMixedTax, taxBreakdown } = useMemo(() => {
    if (cart.length === 0) return { taxLabel: `Tax (${systemTaxRate}%)`, isMixedTax: false, taxBreakdown: [] };
    const rateMap = new Map<number, { count: number; taxableBase: number; taxAmount: number }>();
    cart.forEach((i) => {
      const r = i.taxRate !== undefined && i.taxRate !== null && !isNaN(Number(i.taxRate))
        ? Number(i.taxRate)
        : systemTaxRate;
      const prev = rateMap.get(r) || { count: 0, taxableBase: 0, taxAmount: 0 };
      const lineNet = Math.max(i.lineTotal, 0);
      rateMap.set(r, {
        count: prev.count + 1,
        taxableBase: prev.taxableBase + lineNet,
        taxAmount: prev.taxAmount + (lineNet * (r / 100)),
      });
    });

    const uniqueRates = Array.from(rateMap.keys());
    const breakdown = Array.from(rateMap.entries()).map(([rate, data]) => ({
      rate,
      ...data,
    })).sort((a, b) => a.rate - b.rate);

    if (uniqueRates.length === 1) {
      return {
        taxLabel: `Tax (${uniqueRates[0]}%)`,
        isMixedTax: false,
        taxBreakdown: breakdown,
      };
    }
    return {
      taxLabel: "Tax / VAT (Itemized)",
      isMixedTax: true,
      taxBreakdown: breakdown,
    };
  }, [cart, systemTaxRate]);

  const taxable = Math.max(subtotal - discountTotal, 0);
  const total = Math.max(taxable + taxTotal + serviceCharge, 0);

  // ── Customer name lookup ──
  const selectedCustomer = useMemo(
    () => customers.find((c) => c.id === customerId) || null,
    [customers, customerId],
  );
  const customerName = selectedCustomer
    ? (selectedCustomer as any).name || (selectedCustomer as any).fullName || "Customer"
    : "";

  // ── Customer display & Live Cart sync ──
  useEffect(() => {
    publishCart({
      updatedAt: Date.now(),
      lines: cart.map((i) => ({
        name: i.name, qty: i.qty, unitPrice: i.unitPrice, discountAmount: i.discountAmount,
        image: (i as any).image || (i as any).imageUrl,
      })),
      subtotal, discountTotal, taxTotal, total,
      status: cart.length > 0 ? "ACTIVE" : "IDLE",
      source: "RETAIL",
      customerName: customerName || undefined,
      cashierName: cashierName,
    });

    try {
      if (cart.length > 0) localStorage.setItem("bpos_general_cart", JSON.stringify(cart));
      else localStorage.removeItem("bpos_general_cart");
      if (customerId) localStorage.setItem("bpos_general_customer", customerId);
      else localStorage.removeItem("bpos_general_customer");
    } catch {}

    // Broadcast to backend for real-time mobile app sync
    if (isRemoteCartUpdate.current) {
      isRemoteCartUpdate.current = false;
      return;
    }

    try {
      api.post("/api/v1/pos/live-cart", {
        items: cart,
        customerId,
        customerName,
        discountTotal,
        serviceCharge,
        taxTotal,
        subtotal,
        total,
        source: "WEB_RETAIL",
      }).catch(() => {});
    } catch {}
  }, [cart, customerId, note, discountTotal, serviceCharge, subtotal, taxTotal, total, customerName, cashierName]);

  // ── Real-time Mobile App Cart Synchronization (SSE + Initial Fetch) ──
  useEffect(() => {
    // 1. Initial live cart restore from backend
    api.get<any>("/api/v1/pos/live-cart")
      .then((res) => {
        const live = res.data?.data || res.data;
        if (live && Array.isArray(live.items) && live.items.length > 0) {
          isRemoteCartUpdate.current = true;
          setCart(live.items.map((i: any) => calcLine({
            productId: i.productId || i.id || "",
            variantId: i.variantId || null,
            name: i.name || "Item",
            qty: Number(i.qty || 1),
            unitPrice: Number(i.unitPrice || 0),
            discountAmount: Number(i.discountAmount || 0),
            lineTotal: Number(i.lineTotal || (Number(i.unitPrice || 0) * Number(i.qty || 1))),
            image: i.imageUrl || i.image || "",
            sku: i.sku || "",
          })));
          if (live.customerId) setCustomerId(live.customerId);
          if (live.discountTotal) setDiscountTotal(Number(live.discountTotal));
        }
      })
      .catch(() => {});

    // 2. Real-time SSE listener
    let sseTenantId = (currentUser as any)?.tenantId || "";
    if (!sseTenantId && typeof window !== "undefined") {
      try {
        const storedTenant = localStorage.getItem("blueoceans_tenant");
        if (storedTenant) sseTenantId = JSON.parse(storedTenant)?.id || "";
      } catch {}
    }
    sseTenantId = sseTenantId || "19f2452c-78dc-4309-9a41-6463c93ccaf7";
    let es: EventSource | null = null;
    try {
      es = new EventSource(
        assetUrl(`/api/v1/realtime/stream?channel=POS&tenantId=${encodeURIComponent(sseTenantId)}`)
      );
      es.onmessage = (e) => {
        try {
          const msg = JSON.parse(e.data);
          if (msg.type === "CART_UPDATED" && msg.payload) {
            const payload = msg.payload;
            if (payload.source !== "WEB_RETAIL") {
              isRemoteCartUpdate.current = true;
              const newItems: CartItem[] = (payload.items || []).map((i: any) => calcLine({
                productId: i.productId || i.id || "",
                variantId: i.variantId || null,
                name: i.name || "Item",
                qty: Number(i.qty || 1),
                unitPrice: Number(i.unitPrice || 0),
                discountAmount: Number(i.discountAmount || 0),
                lineTotal: Number(i.lineTotal || (Number(i.unitPrice || 0) * Number(i.qty || 1))),
                image: i.imageUrl || i.image || "",
                sku: i.sku || "",
              }));
              setCart(newItems);
              if (payload.customerId !== undefined) setCustomerId(payload.customerId || "");
              if (payload.discountTotal !== undefined) setDiscountTotal(Number(payload.discountTotal || 0));
              if (newItems.length > 0) {
                toast.info(`Cart updated from Mobile POS (${newItems.length} items)`, {
                  autoClose: 2000,
                  toastId: "mobile-cart-sync",
                });
              }
            }
          }
        } catch (_) {}
      };
    } catch (_) {}

    return () => {
      es?.close();
    };
  }, []);

  // Sync payment amount with total
  useEffect(() => {
    setPayments([{ method: activePaymentMethod, amount: total }]);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [total, activePaymentMethod]);

  // ── Cart operations ──
  function addProduct(p: CachedProduct) {
    const maxStock = p.stockQty !== undefined ? Number(p.stockQty) : undefined;
    if (maxStock !== undefined && maxStock <= 0) {
      toast.error(`"${p.name}" is Out of Stock! Cannot add to cart.`);
      return;
    }

    const existing = cart.find((i) => (i.productId === p.id || i.name === p.name) && !i.variantId);
    const curQty = existing ? existing.qty : 0;
    if (maxStock !== undefined && curQty + 1 > maxStock) {
      toast.warning(`Cannot add more "${p.name}". Available stock is only ${maxStock}!`);
      return;
    }

    setCart((prev) => {
      const idx = prev.findIndex((i) => (i.productId === p.id || i.name === p.name) && !i.variantId);
      if (idx >= 0) {
        const updated = [...prev];
        updated[idx] = calcLine({ ...updated[idx], qty: updated[idx].qty + 1 });
        return updated;
      }
      return [...prev, calcLine({
        productId: p.id, variantId: null,
        name: p.name, qty: 1,
        unitPrice: Number(p.sellingPrice),
        discountAmount: 0, lineTotal: Number(p.sellingPrice),
        image: (p as any).imageUrl || (p as any).image,
        sku: p.sku,
        stockQty: p.stockQty,
        taxRate: (p as any).taxRate !== undefined && (p as any).taxRate !== null && !isNaN(Number((p as any).taxRate))
          ? Number((p as any).taxRate)
          : systemTaxRate,
      } as any)];
    });
  }

  function handleQtyChange(idx: number, qty: number) {
    if (qty <= 0) { removeItem(idx); return; }
    const currentItem = cart[idx];
    if (currentItem && (currentItem as any).stockQty !== undefined) {
      const maxStock = Number((currentItem as any).stockQty);
      if (qty > maxStock) {
        toast.warning(`Cannot order ${qty} of "${currentItem.name}". Available stock: ${maxStock}`);
        return;
      }
    }
    setCart((prev) => prev.map((item, i) => i === idx ? calcLine({ ...item, qty }) : item));
  }

  function removeItem(idx: number) {
    setCart((prev) => prev.filter((_, i) => i !== idx));
  }

  function handleSearchKey(e: React.KeyboardEvent) {
    if (e.key === "Enter" && search.trim()) {
      const match = filteredProducts.find((p) => p.barcode === search.trim() || p.sku === search.trim());
      if (match) { addProduct(match); setSearch(""); searchRef.current?.focus(); }
    }
  }

  useBarcodeScanner({
    enabled: !showCheckoutModal && !showCustomerModal && !showHolds && !showReturn,
    onScan: async (code) => {
      const norm = code.trim().toLowerCase();
      const match = products.find(
        (p) =>
          p.barcode?.trim().toLowerCase() === norm ||
          p.sku?.trim().toLowerCase() === norm ||
          p.id?.trim().toLowerCase() === norm
      );
      if (match) {
        addProduct(match);
        toast.success(`Scanned: ${match.name}`);
      } else {
        try {
          const res: any = await api.get("/products", { params: { search: code, limit: 1, vertical: "retail", status: "ACTIVE" } });
          const raw = res?.data || res;
          const found = Array.isArray(raw) ? raw[0] : null;
          if (found) {
            addProduct(found);
            toast.success(`Scanned: ${found.name}`);
          } else {
            playScanErrorBeep();
            toast.error(`Barcode "${code}" not found`);
          }
        } catch {
          playScanErrorBeep();
          toast.error(`Barcode "${code}" not found`);
        }
      }
    },
  });

  // ── Checkout ──
  function openCheckoutModal() {
    if (cart.length === 0) return;
    setCheckoutPayMethod(
      activePaymentMethod === "CARD" ? "CARD" :
      activePaymentMethod === "MOBILE_PAY" ? "MFS" :
      activePaymentMethod === "DUE" ? "DUE" : "CASH"
    );
    setCashTenderedInput("0");
    setCardReference("");
    setMfsTrxId("");
    setShowCheckoutModal(true);
  }

  async function confirmSale(methodOverride?: string, tenderedAmount?: number) {
    if (cart.length === 0) {
      toast.warning("Cart is empty");
      return;
    }
    setError(null);
    setSubmitting(true);

    const onlineNow = isOnline();
    try {
      const cartSnapshot = [...cart];
      const rawPayMethod = methodOverride || checkoutPayMethod || activePaymentMethod;
      const payMethod =
        rawPayMethod === "MFS" ? (mfsProvider?.toUpperCase() || "BKASH") :
        rawPayMethod === "DUE" ? "CREDIT" :
        rawPayMethod;

      const finalTendered =
        payMethod === "CASH" && tenderedAmount !== undefined && tenderedAmount > 0
          ? tenderedAmount
          : (payMethod === "CREDIT" ? 0 : total);
      const changeAmount = payMethod === "CASH" ? Math.max(finalTendered - total, 0) : 0;

      const paymentsSnapshot: PaymentLine[] = [{ method: payMethod, amount: finalTendered }];
      const customerNameSnapshot = selectedCustomer
        ? (selectedCustomer as any).name || (selectedCustomer as any).fullName || "Walk-in Retail Customer"
        : "Walk-in Retail Customer";

      const branchId = tenantInfo?.branch?.id || undefined;
      const warehouseId = tenantInfo?.warehouse?.id || undefined;

      let saleRes: SaleResult;

      if (onlineNow) {
        const validCustomerId = customerId && !customerId.startsWith("local_") ? customerId : null;
        const payload = {
          branchId,
          warehouseId,
          customerId: validCustomerId,
          customerName: customerNameSnapshot !== "Walk-in Retail Customer" ? customerNameSnapshot : undefined,
          customerPhone: (selectedCustomer as any)?.phone || undefined,
          items: cart.map((i) => ({
            productId: i.productId,
            variantId: i.variantId || null,
            name: i.name,
            qty: i.qty,
            unitPrice: i.unitPrice,
            discountAmount: i.discountAmount || 0,
            lineTotal: i.lineTotal,
          })),
          payments: paymentsSnapshot,
          subtotal,
          total,
          discountTotal,
          taxTotal,
          serviceCharge,
          note: note || `Retail POS · ${payMethod}`,
          source: "RETAIL",
          heldSaleId: resumingHoldId ?? undefined,
        };

        const res: any = await api.post("/api/v1/pos/confirm", payload);
        const serverData = res?.data ?? res ?? {};

        saleRes = {
          saleId: serverData.saleId || crypto.randomUUID(),
          invoiceNo: serverData.invoiceNo || `INV-${Date.now().toString(36).toUpperCase()}`,
          invoiceId: serverData.invoiceId || serverData.saleId || crypto.randomUUID(),
          total: Number(serverData.total ?? total),
          paidTotal: Number(serverData.paidTotal ?? (payMethod === "CREDIT" ? 0 : Math.min(finalTendered, total))),
          tendered: Number(serverData.tendered ?? serverData.tenderedAmount ?? finalTendered),
          tenderedAmount: Number(serverData.tendered ?? serverData.tenderedAmount ?? finalTendered),
          dueTotal: Number(serverData.dueTotal ?? (payMethod === "CREDIT" ? total : 0)),
          change: Number(serverData.changeReturn ?? serverData.change ?? changeAmount),
          changeAmount: Number(serverData.changeReturn ?? serverData.change ?? changeAmount),
          paymentIds: serverData.paymentIds || [],
        } as any;

        setSaleSnapshot({ cart: cartSnapshot, payments: paymentsSnapshot, customerName: customerNameSnapshot });
        setResult(saleRes);
        toast.success(`Sale completed! Invoice #${saleRes.invoiceNo}`);
      } else {
        const invoiceNo = `INV-${Date.now().toString(36).toUpperCase()}`;
        const saleId = crypto.randomUUID();
        await syncManager.createOfflineTransaction({
          entityType: "SALE",
          entityId: saleId,
          branchId: branchId || "offline-branch",
          payload: {
            saleId,
            branchId,
            warehouseId,
            customerId: customerId || null,
            items: cart,
            payments: paymentsSnapshot,
            discountTotal,
            taxTotal,
            serviceCharge,
            note,
          },
        }).catch(() => {});

        const localResult = makeOfflineResult(invoiceNo, cartSnapshot, total, paymentsSnapshot);
        (localResult as any).change = changeAmount;
        (localResult as any).changeAmount = changeAmount;
        (localResult as any).tendered = finalTendered;
        (localResult as any).tenderedAmount = finalTendered;
        saleRes = localResult;
        setSaleSnapshot({ cart: cartSnapshot, payments: paymentsSnapshot, customerName: customerNameSnapshot });
        setResult(saleRes);
        toast.info("Offline: transaction cached locally and will sync when online.");
      }

      // Customer display sync
      publishCart({
        updatedAt: Date.now(),
        invoiceNo: saleRes.invoiceNo,
        lines: cartSnapshot.map((i) => ({
          name: i.name,
          qty: i.qty,
          unitPrice: i.unitPrice,
          discountAmount: i.discountAmount,
          image: (i as any).image || (i as any).imageUrl,
        })),
        subtotal,
        discountTotal,
        taxTotal,
        total,
        paidTotal: saleRes.paidTotal,
        changeTotal: changeAmount,
        status: "PAID",
        source: "RETAIL",
        customerName: customerNameSnapshot !== "Walk-in Retail Customer" ? customerNameSnapshot : undefined,
        cashierName: cashierName,
      });

      // Reset state
      setCart([]);
      setCustomerId("");
      setDiscountTotal(0);
      setServiceCharge(0);
      setNote("");
      setPayments([{ method: activePaymentMethod, amount: 0 }]);
      try {
        localStorage.removeItem("bpos_general_cart");
        localStorage.removeItem("bpos_general_customer");
      } catch {}
      setShowCheckoutModal(false);

      // Re-sync catalog, stock and stats immediately with backend!
      await loadData();
      fetchRecentOrders();
    } catch (err: any) {
      console.error("Sale confirmation error:", err);
      const msg = err?.response?.data?.error || err?.message || "Failed to confirm sale. Please try again.";
      setError(msg);
      toast.error(`Sale Failed: ${msg}`);
    } finally {
      setSubmitting(false);
    }
  }

  function resetSale() {
    setCart([]); setCustomerId(""); setDiscountTotal(0); setServiceCharge(0); setNote("");
    setPayments([{ method: activePaymentMethod, amount: 0 }]);
    setResult(null); setSaleSnapshot(null); setResumingHoldId(null); setError(null); setShowExtras(false);
    try {
      localStorage.removeItem("bpos_general_cart");
      localStorage.removeItem("bpos_general_customer");
    } catch {}
    searchRef.current?.focus();
  }

  // ── Keyboard shortcuts ──
  const shortcutsRef = useRef(shortcuts);
  shortcutsRef.current = shortcuts;
  const actionsRef = useRef({ resetSale, holdSale, openCheckoutModal, confirmSale, loadHolds, cartHasItems: () => cart.length > 0 });
  actionsRef.current = { resetSale, holdSale, openCheckoutModal, confirmSale, loadHolds, cartHasItems: () => cart.length > 0 };

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      const tag = (e.target as HTMLElement)?.tagName;
      const plainKey = /^[A-Za-z0-9 ]$/.test(e.key);
      if ((tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") && plainKey) return;

      // Toggle fullscreen on 'f' or 'F' (when not typing in an input)
      if ((e.key === "f" || e.key === "F") && !e.ctrlKey && !e.altKey && !e.metaKey) {
        e.preventDefault();
        toggleFullscreen();
        return;
      }
      if (recordingAction) {
        e.preventDefault();
        const mods: string[] = [];
        if (e.ctrlKey) mods.push("Ctrl");
        if (e.altKey) mods.push("Alt");
        if (e.shiftKey) mods.push("Shift");
        if (e.metaKey) mods.push("Cmd");
        const keyName = e.key === " " ? "Space" : e.key.length === 1 ? e.key.toUpperCase() : e.key;
        setDraftShortcuts((prev) => ({ ...prev, [recordingAction]: [...mods, keyName].join("+") }));
        setRecordingAction(null);
        return;
      }
      const map = shortcutsRef.current;
      for (const action of SHORTCUT_ACTIONS) {
        if (matchesBinding(e, map[action])) {
          e.preventDefault();
          switch (action) {
            case "search": searchRef.current?.focus(); searchRef.current?.select(); break;
            case "customer": setShowCustomerModal(true); break;
            case "discount": setShowExtras(true); break;
            case "payment": if (actionsRef.current.cartHasItems()) openCheckoutModal(); break;
            case "hold": if (actionsRef.current.cartHasItems()) holdSale(); break;
            case "resume": loadHolds(); setShowHolds(true); break;
            case "return": setShowReturn(true); break;
          }
          return;
        }
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [recordingAction]);

  async function loadHolds() {
    if (!tenantInfo?.branch?.id) return;
    if (isOnline()) {
      try {
        const res: any = await api.get(`/api/v1/pos/holds?branchId=${tenantInfo.branch.id}`).catch(() => []);
        const list = Array.isArray(res) ? res : (res?.data?.data || res?.data || []);
        const mapped = (Array.isArray(list) ? list : []).map((h: any) => {
          let items: any[] = [];
          if (h.cartSnapshot) {
            try {
              items = typeof h.cartSnapshot === "string" ? JSON.parse(h.cartSnapshot) : h.cartSnapshot;
            } catch {}
          }
          return {
            id: String(h.id),
            holdNo: h.holdNo || `#HOLD-${String(h.id).slice(0, 4)}`,
            createdAt: h.createdAt || new Date().toISOString(),
            cartSnapshot: Array.isArray(items) ? items : (Array.isArray(h.items) ? h.items : []),
            customerId: h.customerId,
            note: h.note,
          };
        });
        setHolds(mapped);
      } catch {
        setHolds([]);
      }
    }
  }

  useEffect(() => { if (tenantInfo) loadHolds(); }, [tenantInfo]);

  async function holdSale() {
    if (cart.length === 0) return;
    if (isOnline() && tenantInfo?.branch?.id) {
      await api.post("/api/v1/pos/holds", { branchId: tenantInfo?.branch?.id, customerId: customerId || null, items: cart, note }).catch(() => {});
    } else {
      await syncManager.createOfflineTransaction({ entityType: "HOLD", branchId: tenantInfo?.branch?.id, payload: { branchId: tenantInfo?.branch?.id, customerId: customerId || null, items: cart, note } }).catch(() => {});
    }
    resetSale();
    loadHolds();
  }

  function resumeHold(hold: HeldSale) {
    setCart(hold.cartSnapshot);
    setCustomerId(hold.customerId ?? "");
    setNote(hold.note ?? "");
    setResumingHoldId(hold.id);
    setShowHolds(false);
  }

  async function deleteHold(id: string) {
    if (isOnline()) await api.del(`/api/v1/pos/holds/${id}`).catch(() => {});
    loadHolds();
  }

  // ── Void / Return ──
  async function doVoid() {
    if (!voidSaleId) return;
    setActionSaving(true);
    try {
      if (isOnline()) {
        await api.post(`/api/v1/pos/sales/${voidSaleId}/void`, { reason: voidReason });
        toast.success(`Sale #${voidSaleId} voided successfully`);
        await loadData();
        fetchRecentOrders();
      }
      setShowVoid(false); setVoidSaleId(""); setVoidReason("");
    } catch (err: any) {
      toast.error(err.message || "Failed to void sale");
    } finally {
      setActionSaving(false);
    }
  }

  async function doReturn() {
    if (!returnSaleId || !returnAmount) return;
    setActionSaving(true);
    try {
      if (isOnline()) {
        await api.post(`/api/v1/pos/sales/${returnSaleId}/return`, {
          branchId: tenantInfo?.branch?.id,
          warehouseId: tenantInfo?.warehouse?.id,
          refundAmount: Number(returnAmount),
          reason: returnReason,
          refundMethod: "CASH"
        });
        toast.success("Return processed successfully");
        await loadData();
        fetchRecentOrders();
      }
      setShowReturn(false); setReturnSaleId(""); setReturnAmount(""); setReturnReason("");
    } catch (err: any) {
      toast.error(err.message || "Failed to process return");
    } finally {
      setActionSaving(false);
    }
  }

  // ── Stats ──
  const avgSale = todayTxCount > 0 ? todaySales / todayTxCount : 0;

  // ── Filtered customers for modal ──
  const filteredCustomers = useMemo(() => {
    if (!customerSearch.trim()) return customers.slice(0, 30);
    const t = customerSearch.toLowerCase();
    return customers.filter((c) => ((c as any).name || "").toLowerCase().includes(t) || ((c as any).phone || "").includes(t)).slice(0, 20);
  }, [customers, customerSearch]);

  // ── Receipt Modal Screen ──
  if (result) {
    return (
      <div className="mx-auto max-w-md p-6">
        <ReceiptModal
          result={result}
          cart={saleSnapshot?.cart}
          payments={saleSnapshot?.payments}
          customerName={saleSnapshot?.customerName}
          cashierName={cashierName}
          onNewSale={resetSale}
        />
      </div>
    );
  }

  // ── MAIN RENDER ────────────────────────────────────────────────     
  return (
    <div data-theme="retail" className="theme-retail h-screen w-screen flex flex-col bg-[#f4f5fa] text-gray-600 select-none overflow-hidden" style={{ fontFamily: "'Inter', 'Segoe UI', system-ui, sans-serif" }}>
      <style>{`
        .scrollbar-hide::-webkit-scrollbar { display: none; }
        .scrollbar-hide { -ms-overflow-style: none; scrollbar-width: none; }

        /* ── VFX & 3D ANIMATIONS ── */
        @keyframes vfxShimmer {
          0% { transform: translateX(-160%) skewX(-20deg); }
          35%, 100% { transform: translateX(260%) skewX(-20deg); }
        }
        .vfx-shimmer-btn {
          position: relative;
          overflow: hidden;
        }
        .vfx-shimmer-btn::after {
          content: '';
          position: absolute;
          top: -50%;
          left: -50%;
          width: 200%;
          height: 200%;
          background: linear-gradient(
            60deg,
            transparent 35%,
            rgba(255, 255, 255, 0.32) 50%,
            transparent 65%
          );
          transform: translateX(-160%) skewX(-20deg);
          animation: vfxShimmer 4.5s cubic-bezier(0.4, 0, 0.2, 1) infinite;
          pointer-events: none;
        }

        @keyframes vfxAIPulse {
          0%, 100% {
            box-shadow: 0 0 0 1px rgba(139, 92, 246, 0.25), 0 2px 10px rgba(139, 92, 246, 0.08);
          }
          50% {
            box-shadow: 0 0 0 2px rgba(139, 92, 246, 0.5), 0 4px 18px rgba(139, 92, 246, 0.2);
          }
        }
        .vfx-ai-card {
          animation: vfxAIPulse 3s ease-in-out infinite;
        }

        @keyframes floatMicro {
          0%, 100% { transform: translateY(0px); }
          50% { transform: translateY(-2px); }
        }
        .vfx-float {
          animation: floatMicro 2.8s ease-in-out infinite;
        }

        @keyframes radarPing {
          0% { transform: scale(0.95); opacity: 0.85; }
          80%, 100% { transform: scale(2.4); opacity: 0; }
        }
        .radar-ring {
          position: absolute;
          inset: 0;
          border-radius: 9999px;
          background-color: rgb(16, 185, 129);
          animation: radarPing 2.2s cubic-bezier(0, 0, 0.2, 1) infinite;
        }

        .card-3d {
          transition: all 0.22s cubic-bezier(0.34, 1.56, 0.64, 1);
        }
        .card-3d:hover {
          transform: translateY(-3px) scale(1.012);
          box-shadow: 0 12px 24px -4px rgba(139, 92, 246, 0.12), 0 6px 12px -2px rgba(0, 0, 0, 0.05);
        }
        .card-3d:active {
          transform: translateY(0px) scale(0.99);
        }

        .btn-3d {
          transition: all 0.18s cubic-bezier(0.4, 0, 0.2, 1);
        }
        .btn-3d:hover {
          transform: translateY(-1px);
        }
        .btn-3d:active {
          transform: translateY(1px) scale(0.97);
        }

        .payable-card-3d {
          position: relative;
          overflow: hidden;
          box-shadow: 0 6px 20px -3px rgba(124, 58, 237, 0.15), 0 2px 6px -1px rgba(0, 0, 0, 0.04);
          transition: all 0.25s ease;
        }
        .payable-card-3d:hover {
          box-shadow: 0 10px 28px -4px rgba(124, 58, 237, 0.22), 0 4px 10px -2px rgba(0, 0, 0, 0.06);
          transform: translateY(-1px);
        }
        .payable-card-3d::after {
          content: '';
          position: absolute;
          top: -40%;
          right: -20%;
          width: 150px;
          height: 150px;
          border-radius: 9999px;
          background: radial-gradient(circle, rgba(168, 85, 247, 0.2) 0%, transparent 70%);
          pointer-events: none;
        }
        .payable-card-3d::before {
          content: '';
          position: absolute;
          top: 0;
          left: 0;
          right: 0;
          height: 1px;
          background: linear-gradient(90deg, transparent, rgba(255, 255, 255, 0.9), transparent);
          pointer-events: none;
        }
      `}</style>

      {/* ── 1. TOP HEADER BAR ─────────────────────────────────────── */}
      <header className="flex items-center justify-between px-4 py-2 bg-white border-b border-slate-200 z-30 shrink-0 shadow-xs">
        {/* Left Branding & Navigation */}
        <div className="flex items-center gap-2.5 h-9">
          {/* Back Button with 3D tactile feel */}
          <button
            onClick={handleBack}
            title="Back"
            className="w-9 h-9 rounded-sm border border-slate-200 bg-white hover:bg-violet-50 hover:text-violet-600 text-gray-600 flex items-center justify-center shadow-xs transition-all duration-150 active:scale-95 cursor-pointer shrink-0"
          >
            <ArrowLeft size={17} />
          </button>

          <PosBrandLogo
            label="Retail POS"
            variant="blue"
            size="sm"
            showLabel={false}
          />
        </div>

        {/* Center Search Bar */}
        <div className="flex-1 max-w-lg mx-4 h-9 flex items-center">
          <div className="relative w-full h-9 flex items-center">
            <Search size={15} className="absolute left-3.5 text-slate-400 pointer-events-none" />
            <input
              ref={searchRef}
              autoFocus
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onKeyDown={handleSearchKey}
              placeholder="Search product or scan barcode..."
              className="w-full h-9 pl-9 pr-16 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-700 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-brand-primary/20 focus:border-brand-primary focus:bg-white transition-all"
            />
            <div className="absolute right-2.5 flex items-center gap-1.5">
              <button
                type="button"
                onClick={startVoiceSearch}
                title={isListening ? "Listening (click to stop)..." : "Voice Product Search (ভয়েস সার্চ)"}
                className={`p-1 rounded-full transition-all active:scale-90 cursor-pointer ${
                  isListening
                    ? "bg-rose-500 text-white animate-pulse shadow-sm"
                    : "text-slate-400 hover:text-violet-600 hover:bg-violet-50"
                }`}
              >
                {isListening ? <MicOff size={14} /> : <Mic size={14} />}
              </button>
              <button
                type="button"
                title="Barcode Scanner Mode"
                className="p-1 text-slate-400 hover:text-violet-500 transition-transform active:scale-90 cursor-pointer"
              >
                <Scan size={14} />
              </button>
            </div>
          </div>
        </div>

        {/* Right Actions & Operator */}
        <div className="flex items-center gap-2 h-9">
          <LanguageToggle />
          {/* Fullscreen Button */}
          <button
            onClick={toggleFullscreen}
            title={isFullscreen ? "Exit Fullscreen" : "Fullscreen"}
            className="w-9 h-9 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-600 flex items-center justify-center transition-colors active:scale-95 cursor-pointer shrink-0"
          >
            {isFullscreen ? (
              <Minimize size={16} />
            ) : (
              <Maximize size={16} />
            )}
          </button>

          {/* Quick Actions CustomButton */}
          <CustomButton
            type="button"
            variant="primary"
            size="sm"
            onClick={() => { loadHolds(); setShowHolds(true); }}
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
              <span className="font-extrabold text-slate-900 text-[12.5px] tabular-nums tracking-tight">
                {currentTime.toLocaleTimeString(getActiveIntlLocale(), { hour: "numeric", minute: "2-digit", hour12: true })}
              </span>
              <span className="text-[10px] font-semibold text-slate-500 tabular-nums">
                {currentTime.toLocaleDateString(getActiveIntlLocale(), { weekday: "short", month: "short", day: "numeric" })}
              </span>
            </div>
          </div>

          {/* Cashier Selector */}
          <div className="flex items-center gap-2 h-9 px-3 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 transition-colors cursor-pointer shrink-0">
            <div className="w-6 h-6 rounded-full bg-slate-900 text-white flex items-center justify-center shrink-0">
              <User size={12} />
            </div>
            <div className="flex flex-col leading-none">
              <span className="text-[10px] text-slate-400 font-medium">Cashier</span>
              <span className="text-xs font-semibold text-slate-700 hidden sm:block">
                {cashierName}
              </span>
            </div>
            <ChevronDown size={11} className="text-slate-400" />
          </div>

          {/* Status Badge & Pending Sync Count */}
          <div className="flex items-center gap-2">
            <div className={cn(
              "flex items-center gap-1.5 h-9 px-3 rounded-lg text-xs font-semibold border shrink-0",
              online ? "bg-emerald-50/80 text-emerald-700 border-emerald-200" : "bg-rose-50/80 text-rose-700 border-rose-200"
            )}>
              <span className={cn("w-2 h-2 rounded-full", online ? "bg-emerald-500" : "bg-rose-500")} />
              <span>{online ? "Online" : "Offline"}</span>
            </div>

            {syncStatus.pendingCount > 0 && (
              <button
                type="button"
                onClick={handleManualSync}
                title="Sync offline sales to server"
                className="flex items-center gap-1.5 h-9 px-3 rounded-lg text-xs font-semibold bg-amber-50 text-amber-800 border border-amber-200 hover:bg-amber-100 transition-colors cursor-pointer"
              >
                <RefreshCw size={13} className={cn(syncStatus.syncing && "animate-spin")} />
                <span className="tabular-nums">{syncStatus.pendingCount} pending</span>
              </button>
            )}
          </div>
        </div>
      </header>

      {/* ── 2. METRICS & INSIGHTS BAR ── */}
      <div className="flex items-center gap-2.5 px-3.5 py-2 bg-slate-50/70 border-b border-slate-200 shrink-0 w-full overflow-x-auto scrollbar-hide">
        {/* 1. Today's Sales */}
        <div className="flex items-center gap-2.5 h-12 px-3 rounded-md border border-sky-200 bg-sky-50/80 flex-1 min-w-[125px] shadow-2xs">
          <div className="p-1.5 rounded-md bg-sky-600 text-white shrink-0 shadow-xs"><TrendingUp size={15} /></div>
          <div className="leading-tight min-w-0">
            <p className="text-[11px] font-medium text-sky-800/80 truncate">Today&apos;s Sales</p>
            <span className="text-sm font-bold text-slate-900 tabular-nums truncate block">{fmt(todaySales)}</span>
          </div>
        </div>

        {/* 2. Orders */}
        <div className="flex items-center gap-2.5 h-12 px-3 rounded-md border border-indigo-200 bg-indigo-50/70 flex-1 min-w-[125px] shadow-2xs">
          <div className="p-1.5 rounded-md bg-indigo-600 text-white shrink-0 shadow-xs"><ShoppingBag size={15} /></div>
          <div className="leading-tight min-w-0">
            <p className="text-[11px] font-medium text-indigo-800/80 truncate">Orders</p>
            <span className="text-sm font-bold text-slate-900 tabular-nums truncate block">{todayTxCount}</span>
          </div>
        </div>

        {/* 3. Delivery */}
        <div className="flex items-center gap-2.5 h-12 px-3 rounded-md border border-amber-200 bg-amber-50/75 flex-1 min-w-[125px] shadow-2xs">
          <div className="p-1.5 rounded-md bg-amber-500 text-white shrink-0 shadow-xs"><Truck size={15} /></div>
          <div className="leading-tight min-w-0">
            <p className="text-[11px] font-medium text-amber-800/80 truncate">Delivery</p>
            <span className="text-sm font-bold text-slate-900 tabular-nums truncate block">0</span>
          </div>
        </div>

        {/* 4. Customers */}
        <div
          onClick={() => setShowCustomerModal(true)}
          className="flex items-center gap-2.5 h-12 px-3 rounded-md border border-emerald-200 bg-emerald-50/75 flex-1 min-w-[125px] hover:border-emerald-300 transition-colors cursor-pointer shadow-2xs"
        >
          <div className="p-1.5 rounded-md bg-emerald-600 text-white shrink-0 shadow-xs"><Users size={15} /></div>
          <div className="leading-tight min-w-0">
            <p className="text-[11px] font-medium text-emerald-800/80 truncate">Customers</p>
            <span className="text-sm font-bold text-slate-900 tabular-nums truncate block">{customers.length}</span>
          </div>
        </div>

        {/* 5. Pending Orders */}
        <div
          onClick={() => { loadHolds(); setShowHolds(true); }}
          className="flex items-center gap-2.5 h-12 px-3 rounded-md border border-cyan-200 bg-cyan-50/75 flex-1 min-w-[125px] hover:border-cyan-300 transition-colors cursor-pointer shadow-2xs"
        >
          <div className="p-1.5 rounded-md bg-cyan-600 text-white shrink-0 shadow-xs"><ClipboardList size={15} /></div>
          <div className="leading-tight min-w-0">
            <p className="text-[11px] font-medium text-cyan-800/80 truncate">Pending Orders</p>
            <span className="text-sm font-bold text-slate-900 tabular-nums truncate block">{holds.length}</span>
          </div>
        </div>

        {/* 6. Low Stock Alerts */}
        <div
          onClick={() => setActiveEnterpriseModal("warehouse")}
          title="Inspect low-stock & warehouse inventory"
          className="flex items-center gap-2.5 h-12 px-3 rounded-md border border-rose-200 bg-rose-50/80 flex-1 min-w-[125px] hover:border-rose-300 transition-colors cursor-pointer shadow-2xs"
        >
          <div className="p-1.5 rounded-md bg-rose-600 text-white shrink-0 shadow-xs"><Bell size={15} /></div>
          <div className="leading-tight min-w-0">
            <p className="text-[11px] font-medium text-rose-800/80 truncate">Low Stock Alerts</p>
            <div className="flex items-center gap-1.5">
              <span className="text-sm font-bold text-rose-700 tabular-nums truncate">
                {products.filter((p) => Number(p.stockQty ?? 0) <= 5).length}
              </span>
              <span className="text-[10px] font-semibold text-rose-600 bg-rose-100 px-1.5 py-0.2 rounded">Low</span>
            </div>
          </div>
        </div>
      </div>

      {/* ── 3. MAIN CONTENT BODY ──────────────────────────────────── */}
      <div className="flex flex-1 min-h-0 overflow-hidden p-2.5 gap-2.5">

        {/* ── LEFT: Product Catalog ───────────────────────────────── */}
        <div className="flex flex-col flex-1 min-w-0 bg-white rounded-sm border border-slate-200 shadow-sm overflow-hidden">

          {/* Single-line Category, Warehouse, Low Stock, Sort & Grid/List Toolbar */}
          <div className="flex items-center justify-between px-3 py-2 border-b border-slate-200 shrink-0 gap-2 bg-slate-50/70 overflow-x-auto no-scrollbar">
            <div className="flex items-center gap-2 shrink-0">
              <CustomSelect
                aria-label="Filter by category"
                value={activeCategory}
                onChange={(e) => { setActiveCategory(e.target.value); setCurrentPage(1); }}
                options={categoryTabs.map((t) => ({
                  value: t.id,
                  label: t.id === "All" ? "All Categories" : (t.badge !== undefined ? `${t.label} (${t.badge})` : t.label),
                }))}
                className="!h-8 !rounded-md !py-1 !text-[11px] !font-semibold !bg-violet-50/60 !border-violet-200 !text-violet-900 focus:!border-brand-primary"
                containerClassName="w-[205px]"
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
                containerClassName="w-[165px]"
              />

              <div
                className={cn(
                  "inline-flex h-8 items-center rounded-md border px-2.5 transition-colors shrink-0",
                  lowStockOnly
                    ? "border-amber-400 bg-amber-100/80 shadow-2xs"
                    : "border-amber-200 bg-amber-50/60 hover:bg-amber-50",
                )}
              >
                <CustomCheckbox
                  themeColor="amber"
                  label={
                    <span className="text-[11px] font-semibold whitespace-nowrap text-amber-800">
                      Low Stock Only
                    </span>
                  }
                  checked={lowStockOnly}
                  onChange={(e) => { setLowStockOnly(e.target.checked); setCurrentPage(1); }}
                />
              </div>

              {(search.trim() || activeCategory !== "All" || lowStockOnly || sortBy !== "name-asc") && (
                <button
                  type="button"
                  onClick={() => {
                    setSearch("");
                    setActiveCategory("All");
                    setLowStockOnly(false);
                    setSortBy("name-asc");
                    setCurrentPage(1);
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
                onChange={(e) => { setSortBy(e.target.value as any); setCurrentPage(1); }}
                options={[
                  { value: "name-asc", label: "Sort: Name A-Z" },
                  { value: "name-desc", label: "Sort: Name Z-A" },
                  { value: "price-asc", label: "Sort: Price ↑" },
                  { value: "price-desc", label: "Sort: Price ↓" },
                  { value: "stock", label: "Sort: Stock" },
                ]}
                className="!h-8 !rounded-md !py-1 !text-[11px] !font-semibold !bg-white !border-slate-200 !text-slate-700"
                containerClassName="w-[140px]"
              />

              {/* View Mode Toggle */}
              <div className="h-8 flex items-center gap-0.5 bg-white p-0.5 rounded-md border border-slate-200 shrink-0">
                <button
                  type="button"
                  onClick={() => setViewMode("grid")}
                  className={cn("h-7 px-2.5 rounded text-[11px] font-bold transition-all flex items-center gap-1 cursor-pointer",
                    viewMode === "grid" ? "bg-brand-gradient text-white shadow-xs" : "text-slate-500 hover:text-brand-primary"
                  )}
                >
                  <LayoutGrid size={13} /><span>Grid</span>
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode("list")}
                  className={cn("h-7 px-2.5 rounded text-[11px] font-bold transition-all flex items-center gap-1 cursor-pointer",
                    viewMode === "list" ? "bg-brand-gradient text-white shadow-xs" : "text-slate-500 hover:text-brand-primary"
                  )}
                >
                  <ListFilter size={13} /><span>List</span>
                </button>
              </div>
            </div>
          </div>

          {/* ★ PRODUCT CARDS GRID (COMPACT, FAST, 3D ELEVATION, VFX SHINE) ★ */}
          <div className="flex-1 overflow-y-auto p-3 bg-slate-50/30">
            {loadingProducts && products.length === 0 ? (
              <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 gap-2.5">
                {Array.from({ length: 10 }).map((_, i) => (
                  <div key={i} className="flex flex-col bg-white border border-slate-200 rounded-sm p-2 animate-pulse">
                    <div className="w-full h-24 bg-slate-200 rounded-sm mb-2" />
                    <div className="h-3 bg-slate-200 rounded w-3/4 mb-1.5" />
                    <div className="h-2.5 bg-slate-200 rounded w-1/2 mb-2" />
                    <div className="h-4 bg-slate-200 rounded w-1/3" />
                  </div>
                ))}
              </div>
            ) : filteredProducts.length === 0 ? (
              <div className="flex flex-col items-center justify-center h-full min-h-[260px] text-center py-12">
                <div className="w-14 h-14 rounded-full bg-violet-50 text-violet-500 flex items-center justify-center mb-3 border border-violet-100 shadow-2xs">
                  <Package size={26} />
                </div>
                <h4 className="text-sm font-bold text-slate-700">No products found</h4>
                <p className="text-xs text-slate-400 mt-1 max-w-xs">
                  {search ? `No products match "${search}" in this category.` : "No products available in this category."}
                </p>
                <button
                  type="button"
                  onClick={() => { setSearch(""); setActiveCategory("All"); loadData(); }}
                  className="mt-3.5 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-sm bg-gradient-to-r from-violet-500 to-indigo-500 text-white text-xs font-semibold hover:opacity-90 shadow-2xs cursor-pointer"
                >
                  <RefreshCw size={12} /> Refresh Products
                </button>
              </div>
            ) : viewMode === "grid" ? (
              <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 gap-2">
                {paginatedProducts.map((p) => {
                  const stock = p.stockQty !== undefined ? Number(p.stockQty) : 0;
                  const outOfStock = stock <= 0;
                  const price = Number(p.sellingPrice);
                  const inCart = cart.find((i) => i.productId === p.id || i.name === p.name);

                  return (
                    <div
                      key={p.id}
                      onClick={() => !outOfStock && addProduct(p)}
                      className={cn(
                        "group relative flex flex-col bg-white border rounded-lg cursor-pointer overflow-hidden transition-all duration-150 shadow-xs",
                        outOfStock
                          ? "border-slate-200 opacity-55 cursor-not-allowed"
                          : inCart
                            ? "border-brand-primary ring-2 ring-brand-primary/30 shadow-sm"
                            : "border-slate-200/90 hover:border-brand-primary hover:shadow-md"
                      )}
                    >
                      {/* Compact Product Image Stage (16:10 exact match, zero crop or side blank) */}
                      <div className="w-full aspect-[16/10] bg-sky-50/60 flex items-center justify-center relative overflow-hidden shrink-0 border-b border-slate-100">
                        <span className={cn(
                          "absolute top-1.5 left-1.5 text-[9px] font-bold px-1.5 py-0.5 rounded z-10 shadow-2xs tabular-nums",
                          outOfStock
                            ? "bg-rose-600 text-white"
                            : stock <= 5
                              ? "bg-amber-500 text-white"
                              : "bg-emerald-600/90 text-white"
                        )}>
                          {outOfStock ? "Out" : `${stock}`}
                        </span>
                        {inCart && (
                          <span className="absolute top-1.5 right-1.5 min-w-5 h-5 px-1 rounded-full bg-brand-gradient text-white flex items-center justify-center text-[10px] font-bold tabular-nums z-10 ring-2 ring-white shadow-xs">
                            {inCart.qty}
                          </span>
                        )}
                        {(() => {
                          const resolvedImg = assetUrl((p as any).imageUrl || (p as any).image || "");
                          return resolvedImg ? (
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
                              <div
                                style={{ display: "none" }}
                                className="w-full h-full flex-col items-center justify-center bg-sky-50/70"
                              >
                                <ShoppingBag size={18} className="text-brand-primary" />
                              </div>
                            </>
                          ) : (
                            <div className="w-full h-full flex flex-col items-center justify-center bg-sky-50/70">
                              <ShoppingBag size={18} className="text-brand-primary" />
                            </div>
                          );
                        })()}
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
                      {/* Compact Card Price Footer */}
                      <div className="px-2 py-1.5 flex items-center justify-between gap-1 bg-sky-50/80 border-t border-sky-100">
                        <span className="text-xs font-bold text-brand-primary tabular-nums truncate">{fmt(price)}</span>
                        {!outOfStock && (
                          <CustomButton
                            type="button"
                            variant="primary"
                            size="xs"
                            onClick={(e) => { e.stopPropagation(); addProduct(p); }}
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
            ) : (
              /* List View */
              <div className="space-y-2">
                {paginatedProducts.map((p) => {
                  const stock = p.stockQty !== undefined ? Number(p.stockQty) : 0;
                  const outOfStock = stock <= 0;
                  return (
                    <div
                      key={p.id}
                      onClick={() => !outOfStock && addProduct(p)}
                      className={cn(
                        "flex items-center justify-between p-2.5 rounded-lg border border-slate-200/90 bg-white transition",
                        outOfStock ? "opacity-60 cursor-not-allowed" : "hover:border-brand-primary/60 hover:bg-sky-50/40 hover:shadow-xs cursor-pointer"
                      )}
                    >
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-sm bg-slate-50 flex items-center justify-center overflow-hidden border border-slate-100 shrink-0 relative">
                          {(p as any).imageUrl ? (
                            <img src={assetUrl((p as any).imageUrl)} alt={p.name} className="w-full h-full object-contain p-1" />
                          ) : (
                            <Package size={18} className="text-slate-300" />
                          )}
                        </div>
                        <div>
                          <p className="text-xs font-bold text-gray-700">{p.name}</p>
                          <div className="flex items-center gap-2">
                            <span className="text-[11px] text-gray-500 font-mono">SKU: {p.sku}</span>
                            {outOfStock ? (
                              <span className="text-[10px] font-bold text-rose-500 bg-rose-50 px-1.5 py-0.2 rounded border border-rose-200">
                                Out of Stock
                              </span>
                            ) : (
                              <span className="text-[11px] text-gray-500 font-mono">Stock: {stock}</span>
                            )}
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-3">
                        <span className="text-xs font-black text-slate-800">{fmt(Number(p.sellingPrice))}</span>
                        {!outOfStock && (
                          <CustomButton
                            type="button"
                            variant="primary"
                            size="xs"
                            onClick={(e) => { e.stopPropagation(); addProduct(p); }}
                            leftIcon={<Plus size={12} className="stroke-[2.5]" />}
                            className="!h-7 !px-3 !rounded-sm text-xs font-bold"
                          >
                            Add
                          </CustomButton>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Dynamic API Pagination Bar */}
          <div className="flex items-center justify-between px-4 py-2 border-t border-slate-200/80 bg-white shrink-0">
            <span className="text-xs font-semibold text-slate-600">
              Showing {paginatedProducts.length} of {filteredProducts.length} products (Page {currentPage} of {totalPages})
            </span>
            <div className="flex items-center gap-1">
              <CustomButton
                type="button"
                variant="outline"
                size="xs"
                disabled={currentPage <= 1}
                onClick={() => setCurrentPage((p) => Math.max(p - 1, 1))}
                leftIcon={<ChevronLeft size={13} />}
                className="!h-7 !px-2.5 !rounded-md text-xs font-semibold"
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
                    <span
                      key={entry}
                      className="w-6 h-7 flex items-center justify-center text-xs text-slate-400 select-none"
                    >
                      ...
                    </span>
                  ) : (
                    <button
                      key={entry}
                      type="button"
                      onClick={() => setCurrentPage(entry)}
                      className={cn(
                        "min-w-7 h-7 px-1.5 rounded-md text-xs font-semibold tabular-nums transition-colors cursor-pointer flex items-center justify-center",
                        currentPage === entry
                          ? "bg-brand-primary text-white shadow-xs"
                          : "bg-white border border-slate-200 text-slate-700 hover:bg-sky-50 hover:text-brand-primary hover:border-brand-primary/50"
                      )}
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
                className="!h-7 !px-2.5 !rounded-md text-xs font-semibold"
              >
                Next
              </CustomButton>
            </div>
          </div>
        </div>

        {/* ── RIGHT: Current Order Panel (Desktop >= lg) ──────────── */}
        <div className="hidden lg:flex w-[420px] xl:w-[480px] shrink-0 flex-col bg-white rounded-md border border-slate-200 shadow-sm overflow-hidden">

          {/* Cart Header */}
          <div className="flex items-center justify-between px-3.5 py-2.5 border-b border-slate-200 shrink-0 bg-slate-50/70">
            <div className="flex items-center gap-2 min-w-0">
              <span className="text-sm font-semibold text-slate-800 whitespace-nowrap">Current Order</span>
              <span className="text-[11px] font-semibold text-brand-primary bg-brand-50 px-2 py-0.5 rounded-md border border-brand-border tabular-nums shrink-0 whitespace-nowrap">
                {cart.length} {cart.length === 1 ? "Item" : "Items"}
              </span>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <CustomButton
                type="button"
                variant="outline"
                size="xs"
                onClick={() => setShowCustomerModal(true)}
                leftIcon={<User size={12} className="text-brand-primary" />}
                className="!h-7 !px-2.5 !rounded-md text-xs font-semibold"
              >
                Add Customer
              </CustomButton>
              <CustomButton
                type="button"
                variant="danger"
                size="xs"
                onClick={requestClearCart}
                disabled={cart.length === 0}
                leftIcon={<Trash2 size={12} />}
                className="!h-7 !px-2.5 !rounded-md text-xs font-semibold !bg-rose-50 !text-rose-600 border border-rose-200 hover:!bg-rose-100 disabled:opacity-40"
              >
                Clear Cart
              </CustomButton>
            </div>
          </div>

          {/* Column Headers */}
          <div className="grid grid-cols-12 px-3.5 py-1.5 bg-slate-50/50 border-b border-slate-200 text-[11px] font-semibold text-slate-500 shrink-0">
            <div className="col-span-5">Item</div>
            <div className="col-span-2 text-right">Price</div>
            <div className="col-span-3 text-center">Qty</div>
            <div className="col-span-2 text-right">Total</div>
          </div>

          {/* Cart Items List */}
          <div className="flex-1 overflow-y-auto px-3.5 py-1 divide-y divide-slate-100">
            {cart.length === 0 ? (
              <div className="flex flex-col items-center justify-center h-full text-center py-10">
                <div className="w-11 h-11 rounded-lg bg-slate-100 text-slate-500 flex items-center justify-center mb-2.5 border border-slate-200/80">
                  <ShoppingCart size={20} />
                </div>
                <p className="text-xs font-semibold text-slate-700">No items in order</p>
                <p className="text-[11px] text-slate-400 mt-0.5">Select products from the grid to add</p>
              </div>
            ) : (
              cart.map((item, idx) => (
                <div key={idx} className="grid grid-cols-12 items-center py-2.5 gap-1 group">
                  <div className="col-span-5 flex items-center gap-2.5 min-w-0 pr-1">
                    {/* Cart Item Thumbnail Image */}
                    <div className="w-12 h-9 rounded-md bg-slate-100 flex items-center justify-center text-slate-400 shrink-0 border border-slate-200/80 overflow-hidden">
                      {(item as any).image || (item as any).imageUrl ? (
                        <img src={assetUrl((item as any).image || (item as any).imageUrl)} alt={item.name} className="w-full h-full object-cover object-center" />
                      ) : (
                        <Package size={16} />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-bold text-gray-600 truncate leading-tight">{item.name}</p>
                      <div className="flex items-center gap-1.5 truncate mt-0.5">
                        <span className="text-[10px] text-slate-500 font-mono bg-slate-100 px-1.5 py-0.2 rounded">{(item as any).sku || item.productId?.slice(0, 9)}</span>
                        {((item as any).taxRate !== undefined && (item as any).taxRate !== null && !isNaN(Number((item as any).taxRate))) ? (
                          <span className="text-[9.5px] font-semibold text-brand-primary bg-brand-50 px-1.5 py-0.2 rounded border border-brand-border">
                            VAT {Number((item as any).taxRate)}%
                          </span>
                        ) : null}
                      </div>
                    </div>
                  </div>
                  <div className="col-span-2 text-right text-xs font-semibold text-slate-700 tabular-nums">
                    {fmt(item.unitPrice)}
                  </div>
                  <div className="col-span-3 flex items-center justify-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => handleQtyChange(idx, item.qty - 1)}
                      className="w-6 h-6 rounded-md border border-slate-200 bg-white hover:bg-brand-50 hover:text-brand-primary hover:border-brand-primary/50 text-slate-700 flex items-center justify-center transition-colors active:scale-95 cursor-pointer"
                    >
                      <Minus size={12} className="stroke-[2.5]" />
                    </button>
                    <span className="text-xs font-semibold text-slate-900 w-5 text-center tabular-nums">{item.qty}</span>
                    <button
                      type="button"
                      onClick={() => handleQtyChange(idx, item.qty + 1)}
                      className="w-6 h-6 rounded-md border border-slate-200 bg-white hover:bg-brand-50 hover:text-brand-primary hover:border-brand-primary/50 text-slate-700 flex items-center justify-center transition-colors active:scale-95 cursor-pointer"
                    >
                      <Plus size={12} className="stroke-[2.5]" />
                    </button>
                  </div>
                  <div className="col-span-2 text-right flex items-center justify-end gap-1.5">
                    <span className="text-xs font-semibold text-slate-900 tabular-nums">{fmt(item.lineTotal)}</span>
                    <button
                      type="button"
                      onClick={() => removeItem(idx)}
                      className="text-slate-400 hover:text-rose-500 hover:bg-rose-50 rounded-sm p-1 transition-all cursor-pointer active:scale-85"
                      title="Remove item"
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>

          {/* Cart Summary & Calculations */}
          <div className="p-3 border-t border-slate-200 bg-slate-50/50 space-y-2.5 shrink-0">
            {/* Side-by-Side Subtotal/Discount/Tax & Total Payable Card */}
            <div className="grid grid-cols-2 gap-3 items-stretch">
              {/* Left Column: Subtotal, Discount, Tax */}
              <div className="flex flex-col justify-center space-y-1.5 text-xs">
                <div className="flex justify-between text-slate-600 font-medium">
                  <span>Subtotal</span>
                  <span className="font-semibold text-slate-800 tabular-nums">{fmt(subtotal)}</span>
                </div>
                <div className={cn("flex justify-between font-medium", discountTotal > 0 ? "text-emerald-600" : "text-slate-500")}>
                  <span>Discount</span>
                  <span className="font-semibold tabular-nums">-{fmt(discountTotal)}</span>
                </div>
                <div className="flex justify-between items-center text-slate-600 font-medium">
                  <div className="flex items-center gap-1">
                    <span>{taxLabel}</span>
                    {isMixedTax && (
                      <span
                        title={taxBreakdown.map(b => `${b.rate}% on ${getCurrencySymbol()}${b.taxableBase.toFixed(2)} = ${getCurrencySymbol()}${b.taxAmount.toFixed(2)}`).join(" | ")}
                        className="cursor-help text-[10px] text-brand-primary bg-brand-50 px-1 py-0.2 rounded font-semibold border border-brand-border"
                      >
                        ℹ
                      </span>
                    )}
                  </div>
                  <span className="font-semibold text-slate-800 tabular-nums">{fmt(taxTotal)}</span>
                </div>
              </div>

              {/* Right Column: Total Payable Card */}
              <div className="flex flex-col justify-between p-3.5 rounded-md bg-brand-50/75 border border-brand-border">
                <span className="text-[11px] font-medium text-slate-600">Total payable</span>
                <span className="text-2xl font-semibold text-brand-primary tracking-tight tabular-nums">{fmt(total)}</span>
                {discountTotal > 0 && (
                  <div className="flex items-center gap-1 text-[10px] font-semibold text-emerald-600 tabular-nums">
                    <Tag size={10} className="shrink-0" />
                    <span>Save {fmt(discountTotal)}</span>
                  </div>
                )}
              </div>
            </div>

            {/* Payment Methods */}
            <div className="relative">
              {showMorePayMenu && (
                <>
                  <div
                    className="fixed inset-0 z-20"
                    onClick={() => setShowMorePayMenu(false)}
                  />
                  <div className="absolute bottom-full right-0 mb-2 w-72 bg-white rounded-xl border border-slate-200 shadow-xl p-2 z-30">
                    <div className="px-2.5 py-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      More Payment Options
                    </div>
                    {[
                      { method: "DUE", label: "Customer Due / Credit", desc: "Pay later on account" },
                      { method: "BANK_TRANSFER", label: "Bank Transfer", desc: "NPSB / EFT / RTGS" },
                      { method: "STORE_CREDIT", label: "Store Credit", desc: "Redeem customer wallet" },
                      { method: "CHEQUE", label: "Cheque", desc: "Bank cheque payment" },
                    ].map((opt) => (
                      <button
                        key={opt.method}
                        type="button"
                        onClick={() => {
                          setActivePaymentMethod(opt.method);
                          setPayments([{ method: opt.method, amount: total }]);
                          setShowMorePayMenu(false);
                          if (opt.method === "DUE" && cart.length > 0) {
                            setCheckoutPayMethod("DUE");
                            setShowCheckoutModal(true);
                          }
                        }}
                        className={cn(
                          "w-full text-left px-2.5 py-2 rounded-lg transition-colors flex flex-col gap-0.5 cursor-pointer",
                          activePaymentMethod === opt.method
                            ? "bg-violet-50 text-violet-700"
                            : "hover:bg-slate-50 text-slate-700"
                        )}
                      >
                        <span className="text-xs font-semibold">{opt.label}</span>
                        <span className="text-[10px] text-slate-400">{opt.desc}</span>
                      </button>
                    ))}
                    <div className="my-1 border-t border-slate-100" />
                    <button
                      type="button"
                      onClick={() => {
                        setShowMorePayMenu(false);
                        if (cart.length === 0) {
                          toast.warning("Cart is empty");
                          return;
                        }
                        openCheckoutModal();
                      }}
                      className="w-full text-left px-2.5 py-2 rounded-lg text-xs font-semibold text-brand-primary hover:bg-sky-50 transition-colors cursor-pointer"
                    >
                      Open Full Checkout Modal →
                    </button>
                  </div>
                </>
              )}
              <div className="grid grid-cols-5 gap-1.5">
                {PAYMENT_METHODS.map((pm) => {
                  const isExtraActive =
                    pm.method === "MORE" &&
                    ["MORE", "DUE", "BANK_TRANSFER", "STORE_CREDIT", "CHEQUE"].includes(activePaymentMethod);
                  const isActive = activePaymentMethod === pm.method || isExtraActive;
                  return (
                    <button
                      key={pm.method}
                      type="button"
                      onClick={() => {
                        if (pm.method === "MORE") {
                          setShowMorePayMenu((prev) => !prev);
                          return;
                        }
                        setShowMorePayMenu(false);
                        setActivePaymentMethod(pm.method);
                        setPayments([{ method: pm.method, amount: total }]);
                      }}
                      className={cn(
                        "flex flex-col items-center justify-center gap-1 p-1.5 rounded-md border text-center transition-all cursor-pointer h-14 relative",
                        isActive
                          ? "bg-brand-gradient text-white border-brand-primary shadow-brand-button"
                          : "bg-white text-slate-700 border-slate-200 hover:bg-sky-50/70 hover:border-brand-primary/50 hover:text-brand-primary"
                      )}
                    >
                      <pm.icon size={16} />
                      <span className="text-[10px] font-semibold leading-none">{pm.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Action Buttons: Save & Hold, Pay Now */}
            <div className="flex items-center gap-2">
              <CustomButton
                type="button"
                variant="outline"
                onClick={holdSale}
                disabled={cart.length === 0}
                leftIcon={<PauseCircle size={16} />}
                className="flex-1 !h-12 !rounded-md !text-xs font-semibold"
              >
                Save &amp; Hold
              </CustomButton>

              {/* Flagship CTA: Pay Now Button with matching brand gradient */}
              <CustomButton
                type="button"
                variant="primary"
                disabled={cart.length === 0 || submitting}
                onClick={openCheckoutModal}
                className="flex-[2] !h-12 !rounded-md !text-sm font-bold flex !items-center !justify-between !px-4"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <CheckCircle2 size={18} className="shrink-0" />
                  <span className="text-sm font-extrabold whitespace-nowrap">Pay Now</span>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <span className="text-base font-black whitespace-nowrap">{fmt(total)}</span>
                  <ArrowRight size={16} />
                </div>
              </CustomButton>
            </div>
          </div>
        </div>
      </div>

      {/* ── MOBILE BOTTOM FLOATING CART BAR (< lg) ── */}
      <div className="lg:hidden shrink-0 bg-white border-t border-slate-200 px-4 py-2.5 flex items-center justify-between shadow-lg z-30">
        <div className="flex flex-col cursor-pointer" onClick={() => setShowMobileCartModal(true)}>
          <span className="text-[10px] font-extrabold text-violet-600 uppercase tracking-wider">
            {cart.reduce((s, i) => s + i.qty, 0)} Items in Order
          </span>
          <span className="text-base font-black text-gray-800">{fmt(total)}</span>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setShowMobileCartModal(true)}
            className="h-10 px-3.5 rounded-full border border-violet-200 bg-violet-50 text-violet-700 text-xs font-bold flex items-center gap-1.5 active:scale-95 transition cursor-pointer"
          >
            <ShoppingCart size={15} />
            <span>View Cart</span>
          </button>
          <button
            onClick={openCheckoutModal}
            disabled={cart.length === 0}
            className="h-10 px-4 rounded-full bg-gradient-to-r from-violet-500 via-purple-500 to-indigo-600 text-white text-xs font-black flex items-center gap-1.5 shadow-md shadow-violet-300 active:scale-95 transition cursor-pointer disabled:opacity-40"
          >
            <span>Pay Now</span>
            <ArrowRight size={14} />
          </button>
        </div>
      </div>

      {/* ── MOBILE CART MODAL SHEET (< lg) ── */}
      {showMobileCartModal && (
        <CustomModal
          isOpen={showMobileCartModal}
          onClose={() => setShowMobileCartModal(false)}
          title={`Current Order (${cart.length} items)`}
          size="lg"
        >
          <div className="flex flex-col max-h-[75vh] overflow-hidden">
            {/* Cart Items */}
            <div className="flex-1 overflow-y-auto divide-y divide-slate-100 p-3 max-h-[45vh]">
              {cart.length === 0 ? (
                <div className="py-8 text-center text-slate-400 text-xs">No items in order</div>
              ) : (
                cart.map((item, idx) => (
                  <div key={idx} className="flex items-center justify-between py-2 gap-2">
                    <div className="flex items-center gap-2.5 flex-1 min-w-0">
                      <div className="w-8 h-8 rounded-sm bg-slate-100 flex items-center justify-center shrink-0 overflow-hidden">
                        {(item as any).image || (item as any).imageUrl ? (
                          <img src={assetUrl((item as any).image || (item as any).imageUrl)} alt={item.name} className="w-full h-full object-cover" />
                        ) : (
                          <Package size={14} className="text-slate-400" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-gray-700 truncate">{item.name}</p>
                        <p className="text-[10px] text-slate-400">{fmt(item.unitPrice)} each</p>
                      </div>
                    </div>

                    <div className="flex items-center gap-1">
                      <button
                        onClick={() => handleQtyChange(idx, item.qty - 1)}
                        className="w-6 h-6 rounded-sm bg-slate-100 text-gray-600 flex items-center justify-center text-xs font-bold active:scale-90"
                      >
                        <Minus size={11} />
                      </button>
                      <span className="w-5 text-center text-xs font-bold">{item.qty}</span>
                      <button
                        onClick={() => handleQtyChange(idx, item.qty + 1)}
                        className="w-6 h-6 rounded-sm bg-slate-100 text-gray-600 flex items-center justify-center text-xs font-bold active:scale-90"
                      >
                        <Plus size={11} />
                      </button>
                    </div>

                    <span className="text-xs font-extrabold text-gray-800 w-16 text-right">{fmt(item.lineTotal)}</span>

                    <button onClick={() => removeItem(idx)} className="text-slate-300 hover:text-rose-500">
                      <Trash2 size={13} />
                    </button>
                  </div>
                ))
              )}
            </div>

            {/* Totals & Pay */}
            <div className="p-3 bg-slate-50 border-t border-slate-200 space-y-2">
              <div className="flex justify-between text-xs font-semibold text-gray-600">
                <span>Subtotal</span>
                <span>{fmt(subtotal)}</span>
              </div>
              <div className="flex justify-between text-xs font-bold text-violet-700 text-sm">
                <span>Total Payable</span>
                <span>{fmt(total)}</span>
              </div>

              <div className="flex items-center gap-2 pt-1">
                <button
                  onClick={() => setShowMobileCartModal(false)}
                  className="flex-1 h-10 rounded-full border border-slate-200 text-xs font-bold text-slate-600"
                >
                  Back to Menu
                </button>
                <button
                  onClick={() => {
                    setShowMobileCartModal(false);
                    openCheckoutModal();
                  }}
                  disabled={cart.length === 0}
                  className="flex-1 h-10 rounded-full bg-gradient-to-r from-violet-500 to-indigo-600 text-white text-xs font-bold shadow-md disabled:opacity-40"
                >
                  Proceed to Pay
                </button>
              </div>
            </div>
          </div>
        </CustomModal>
      )}

      {/* ── 4. FOOTER ─────────────────────────────────────────────── */}
      <div className="px-3 py-2 bg-white border-t border-slate-200 shrink-0 flex items-stretch gap-2.5">
        {/* Left Column: Modules & Action Buttons (Aligned with Product Catalog) */}
        <div className="flex-1 min-w-0 flex flex-col justify-between gap-1.5">
          {/* Module Cards Row (Live Enterprise Telemetry & Interactive Drill-down) */}
          {(() => {
            const totalBranchCount = branchesList.length || branchesCount;
            const activeWarehouseName = tenantInfo?.warehouse?.name || warehousesList[0]?.name || "Main Warehouse";
            const inStockSkus = products.filter((p) => Number(p.stockQty ?? 0) > 0).length;
            const lowStockSkus = products.filter((p) => Number(p.stockQty ?? 0) <= 5).length;
            const stockHealthPct = products.length > 0 ? Math.round((inStockSkus / products.length) * 100) : 0;
            const biPct =
              biTargetData?.targetRevenue > 0
                ? Math.min(999, Math.round((Number(biTargetData.currentRevenue || 0) / Number(biTargetData.targetRevenue || 1)) * 100))
                : null;
            const biStatusText = biTargetData?.status
              ? String(biTargetData.status).replace(/_/g, " ")
              : "";
            const activeFranchisesCount = franchisesList.filter(
              (f) => String(f?.status || "ACTIVE").toUpperCase() === "ACTIVE"
            ).length;

            const enterpriseModules: {
              key: "branch" | "warehouse" | "accounting" | "hr" | "bi" | "ai" | "franchise";
              icon: any;
              title: string;
              sub: string;
              sub2: string;
              color: string;
              cardTone: string;
            }[] = [
              {
                key: "branch",
                icon: Building2,
                title: "Multi-Branch",
                sub: `${totalBranchCount} ${totalBranchCount === 1 ? "Branch" : "Branches"}`,
                sub2: tenantInfo?.branch?.name || branchesList[0]?.name || (online ? "Sync Active" : "Offline"),
                color: "bg-sky-600",
                cardTone: "bg-sky-50/75 border-sky-200 hover:border-sky-400",
              },
              {
                key: "warehouse",
                icon: Package,
                title: "Warehouse",
                sub: activeWarehouseName,
                sub2: products.length > 0 ? `Stock: ${stockHealthPct}% (${inStockSkus}/${products.length})` : `${warehousesList.length || 1} Warehouse`,
                color: "bg-blue-600",
                cardTone: "bg-blue-50/75 border-blue-200 hover:border-blue-400",
              },
              {
                key: "accounting",
                icon: Briefcase,
                title: "Accounting",
                sub: todayDue > 0 ? `Due: ${fmt(todayDue)}` : "Today's Collection",
                sub2: fmt(todayCollection),
                color: "bg-emerald-600",
                cardTone: "bg-emerald-50/75 border-emerald-200 hover:border-emerald-400",
              },
              {
                key: "hr",
                icon: Users,
                title: "HR & Staff",
                sub: "Total Employees",
                sub2: `${employeesCount} Staff`,
                color: "bg-amber-500",
                cardTone: "bg-amber-50/75 border-amber-200 hover:border-amber-400",
              },
              {
                key: "bi",
                icon: PieChart,
                title: "BI Dashboard",
                sub: "Sales vs Target",
                sub2: biPct !== null ? `${biPct}% · ${biStatusText}` : fmt(todaySales),
                color: "bg-cyan-600",
                cardTone: "bg-cyan-50/75 border-cyan-200 hover:border-cyan-400",
              },
              {
                key: "ai",
                icon: Bot,
                title: "AI Assistant",
                sub: "Smart Suggestion",
                sub2: lowStockSkus > 0 ? `${lowStockSkus} Stock Alert${lowStockSkus > 1 ? "s" : ""}` : `${aiRecommendations.length} Picks Ready`,
                color: "bg-rose-600",
                cardTone: "bg-rose-50/75 border-rose-200 hover:border-rose-400",
              },
              {
                key: "franchise",
                icon: Network,
                title: "Franchise",
                sub: `${franchisesList.length} ${franchisesList.length === 1 ? "Outlet" : "Outlets"}`,
                sub2: `${activeFranchisesCount} Active`,
                color: "bg-indigo-600",
                cardTone: "bg-indigo-50/75 border-indigo-200 hover:border-indigo-400",
              },
            ];

            return (
              <div className="grid grid-cols-7 gap-2">
                {enterpriseModules.map((mod) => (
                  <button
                    key={mod.key}
                    type="button"
                    onClick={() => {
                      if (mod.key === "ai") {
                        setShowAiModal(true);
                      } else {
                        setActiveEnterpriseModal(mod.key);
                      }
                    }}
                    title={`Open ${mod.title} details & actions`}
                    className={cn(
                      "flex items-center gap-2 p-2 rounded-md border hover:shadow-sm transition-all duration-150 cursor-pointer min-w-0 group text-left shadow-2xs",
                      mod.cardTone
                    )}
                  >
                    <div className={cn("p-1.5 rounded-md text-white shrink-0 shadow-xs", mod.color)}>
                      <mod.icon size={14} />
                    </div>
                    <div className="leading-tight min-w-0 flex-1 truncate">
                      <span className="text-[10.5px] font-bold text-slate-800 block truncate">{mod.title}</span>
                      <span className="text-[9.5px] font-medium text-slate-500 block truncate">{mod.sub}</span>
                      <span className="text-[9.5px] font-bold text-brand-primary tabular-nums block truncate">{mod.sub2}</span>
                    </div>
                  </button>
                ))}
              </div>
            );
          })()}

          {/* Bottom Toolbar (8 Buttons spanning 100% of left column) */}
          <div className="grid grid-cols-8 gap-2">
            {[
              { label: "Hold Orders", fkey: "", icon: PauseCircle, action: () => { loadHolds(); setShowHolds(true); } },
              { label: "Recent Orders", fkey: "", icon: Clock, action: () => { fetchRecentOrders(); setShowRecentOrders(true); } },
              { label: "Price Check", fkey: "", icon: Search, action: () => { setPriceCheckSearch(""); setShowPriceCheck(true); } },
              { label: "Stock Lookup", fkey: "", icon: Package, action: () => { setPriceCheckSearch(""); setShowPriceCheck(true); } },
              { label: "Return", fkey: "", icon: RotateCcw, action: () => setShowReturn(true) },
              { label: "Discount", fkey: "", icon: Tag, action: () => setShowExtras(true) },
              { label: "Note", fkey: "", icon: FileText, action: () => setShowExtras(true) },
              { label: "Calculator", fkey: "", icon: Calculator, action: () => setShowCalculator(true) },
            ].map((btn, i) => (
              <CustomButton
                key={i}
                type="button"
                variant="outline"
                size="xs"
                onClick={btn.action}
                leftIcon={<btn.icon size={13} className="text-brand-primary shrink-0" />}
                className="!h-8 !px-2 !rounded-md !text-[11px] font-semibold !justify-center truncate bg-white hover:!bg-sky-50 hover:!border-brand-primary/60 hover:!text-brand-primary"
              >
                <span className="truncate">{btn.label}</span>
              </CustomButton>
            ))}
          </div>
        </div>

        {/* Right Column: Today's Summary (Full Width Aligned with Cart) */}
        <div className="hidden lg:flex w-[420px] xl:w-[480px] shrink-0 items-stretch">
          <div className="flex-1 p-2.5 rounded-md bg-white border border-brand-border flex flex-col justify-between gap-2 shadow-xs">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5">
                <TrendingUp size={13} className="text-brand-primary" />
                <span className="text-[11px] font-bold text-slate-800">Today&apos;s summary</span>
              </div>
              <span className="text-[10px] font-semibold text-brand-primary bg-brand-50 border border-brand-border px-2 py-0.5 rounded-md">
                {tenantInfo?.branch?.name || "Main Branch"}
              </span>
            </div>
            <div className="grid grid-cols-4 gap-2 text-center">
              <div className="min-w-0 rounded-md bg-sky-50/70 border border-sky-200/80 px-2 py-1.5">
                <span className="text-[9.5px] text-sky-800/80 block font-semibold">Sales</span>
                <span className="text-xs font-bold text-slate-900 tabular-nums truncate block mt-0.5">{fmt(todaySales)}</span>
              </div>
              <div className="min-w-0 rounded-md bg-indigo-50/60 border border-indigo-200/80 px-2 py-1.5">
                <span className="text-[9.5px] text-indigo-800/80 block font-semibold">Transactions</span>
                <span className="text-xs font-bold text-slate-900 tabular-nums truncate block mt-0.5">{todayTxCount}</span>
              </div>
              <div className="min-w-0 rounded-md bg-amber-50/70 border border-amber-200/80 px-2 py-1.5">
                <span className="text-[9.5px] text-amber-800/80 block font-semibold">Avg. sale</span>
                <span className="text-xs font-bold text-slate-900 tabular-nums truncate block mt-0.5">{fmt(avgSale)}</span>
              </div>
              <div className="min-w-0 rounded-md bg-emerald-50/70 border border-emerald-200/80 px-2 py-1.5">
                <span className="text-[9.5px] text-emerald-800/80 block font-semibold">Items sold</span>
                <span className="text-xs font-bold text-slate-900 tabular-nums truncate block mt-0.5">{todayItemsSold}</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* ── MODALS ────────────────────────────────────────────────── */}

      {/* Customer Select Modal */}
      <CustomModal open={showCustomerModal} onClose={() => { setShowCustomerModal(false); setCustomerSearch(""); setCustomerTab("view"); }} title="Select Customer">
        <div className="flex bg-slate-100 p-1 rounded-sm mb-4">
          <button
            className={cn("flex-1 py-1.5 text-xs font-bold rounded-sm transition cursor-pointer", customerTab === "view" ? "bg-gradient-to-r from-violet-500 to-indigo-400 text-white shadow-xs" : "text-slate-500 hover:text-gray-600")}
            onClick={() => setCustomerTab("view")}
          >
            View Customer
          </button>
          <button
            className={cn("flex-1 py-1.5 text-xs font-bold rounded-sm transition cursor-pointer", customerTab === "add" ? "bg-gradient-to-r from-violet-500 to-indigo-400 text-white shadow-xs" : "text-slate-500 hover:text-gray-600")}
            onClick={() => setCustomerTab("add")}
          >
            Add Customer
          </button>
        </div>

        {customerTab === "view" ? (
          <div className="space-y-3">
            <input
              autoFocus
              value={customerSearch}
              onChange={(e) => setCustomerSearch(e.target.value)}
              placeholder="Search by name or phone…"
              className="w-full h-9 px-3 border border-slate-300 rounded-sm text-xs focus:outline-none focus:ring-2 focus:ring-violet-400/30 focus:border-violet-400"
            />
            <div className="space-y-1 max-h-64 overflow-y-auto">
              <button
                onClick={() => { setCustomerId(""); setShowCustomerModal(false); setCustomerSearch(""); }}
                className="w-full flex items-center gap-2 px-3 py-2 rounded-sm border border-dashed border-slate-300 text-xs text-slate-600 hover:border-violet-400 hover:text-violet-600 transition cursor-pointer"
              >
                <User size={14} /> Walk-in Customer
              </button>
              {filteredCustomers.map((c) => (
                <button
                  key={c.id}
                  onClick={() => { setCustomerId(c.id); setShowCustomerModal(false); setCustomerSearch(""); }}
                  className={cn("w-full flex items-center justify-between px-3 py-2 rounded-sm border text-xs transition cursor-pointer", customerId === c.id ? "border-violet-400 bg-violet-50/80 text-violet-700 font-bold" : "border-slate-200 hover:border-violet-300 hover:bg-slate-50")}
                >
                  <div className="flex items-center gap-2">
                    <div className="w-7 h-7 rounded-full bg-violet-100 text-violet-600 flex items-center justify-center text-xs font-bold">
                      {((c as any).name || "?")[0].toUpperCase()}
                    </div>
                    <div className="text-left">
                      <p className="text-xs font-bold text-gray-600">{(c as any).name || (c as any).fullName}</p>
                      <p className="text-[10px] text-slate-400">{(c as any).phone || "No phone"}</p>
                    </div>
                  </div>
                  {customerId === c.id && <CheckCircle2 size={14} className="text-violet-500" />}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <form onSubmit={handleAddCustomer} className="space-y-3">
            <div>
              <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">Name *</label>
              <input
                autoFocus
                required
                value={newCustomer.name}
                onChange={(e) => setNewCustomer(prev => ({ ...prev, name: e.target.value }))}
                className="w-full h-9 px-3 border border-slate-300 rounded-sm text-xs focus:outline-none focus:ring-2 focus:ring-violet-400/30 focus:border-violet-400"
              />
            </div>
            <div>
              <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">Phone Number</label>
              <input
                type="tel"
                value={newCustomer.phone}
                onChange={(e) => setNewCustomer(prev => ({ ...prev, phone: e.target.value }))}
                className="w-full h-9 px-3 border border-slate-300 rounded-sm text-xs focus:outline-none focus:ring-2 focus:ring-violet-400/30 focus:border-violet-400"
              />
            </div>
            <div>
              <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">Email</label>
              <input
                type="email"
                value={newCustomer.email}
                onChange={(e) => setNewCustomer(prev => ({ ...prev, email: e.target.value }))}
                className="w-full h-9 px-3 border border-slate-300 rounded-sm text-xs focus:outline-none focus:ring-2 focus:ring-violet-400/30 focus:border-violet-400"
              />
            </div>
            <div>
              <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">Address</label>
              <input
                type="text"
                value={newCustomer.address}
                onChange={(e) => setNewCustomer(prev => ({ ...prev, address: e.target.value }))}
                className="w-full h-9 px-3 border border-slate-300 rounded-sm text-xs focus:outline-none focus:ring-2 focus:ring-violet-400/30 focus:border-violet-400"
              />
            </div>
            <button
              type="submit"
              disabled={addingCustomer}
              className="w-full h-9 rounded-sm bg-gradient-to-r from-violet-500 to-indigo-400 hover:from-violet-600 hover:to-indigo-500 text-white font-bold text-xs shadow-xs disabled:opacity-50 mt-2 cursor-pointer transition"
            >
              {addingCustomer ? "Adding..." : "Save Customer"}
            </button>
          </form>
        )}
      </CustomModal>

      {/* Held Sales Modal */}
      <CustomModal open={showHolds} onClose={() => setShowHolds(false)} title="Held Sales">
        <div className="space-y-2">
          {holds.length === 0 ? (
            <p className="text-slate-400 text-sm">No held sales found.</p>
          ) : (
            holds.map((h: any) => (
              <div key={h.id} className="flex items-center justify-between p-3 border border-slate-200 rounded-sm bg-slate-50">
                <div>
                  <p className="font-bold text-xs text-gray-600">{h.holdReference || "No Ref"} &bull; {fmt(Number(h.total))}</p>
                  <p className="text-[10px] text-slate-400">{new Date(h.createdAt).toLocaleTimeString()}</p>
                </div>
                <button onClick={() => resumeHold(h)} className="px-3 py-1.5 rounded-sm bg-gradient-to-r from-violet-500 to-indigo-400 hover:from-violet-600 hover:to-indigo-500 text-white font-bold text-xs shadow-xs cursor-pointer">
                  Resume
                </button>
              </div>
            ))
          )}
        </div>
      </CustomModal>

      {/* Void Modal */}
      <CustomModal open={showVoid} onClose={() => setShowVoid(false)} title="Void Transaction">
        <div className="space-y-3">
          <div>
            <label className="text-[11px] font-bold text-slate-600 block mb-1">Sale ID</label>
            <input value={voidSaleId} onChange={(e) => setVoidSaleId(e.target.value)} placeholder="Paste Sale ID" className="w-full h-9 px-3 border border-slate-300 rounded-sm text-xs focus:outline-none focus:ring-2 focus:ring-violet-400/30 focus:border-violet-400" />
          </div>
          <div>
            <label className="text-[11px] font-bold text-slate-600 block mb-1">Reason</label>
            <input value={voidReason} onChange={(e) => setVoidReason(e.target.value)} placeholder="Reason for void" className="w-full h-9 px-3 border border-slate-300 rounded-sm text-xs focus:outline-none focus:ring-2 focus:ring-violet-400/30 focus:border-violet-400" />
          </div>
          <button onClick={doVoid} className="px-4 py-2 rounded-sm bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs shadow-xs cursor-pointer">Confirm Void</button>
        </div>
      </CustomModal>

      {/* Return Modal */}
      <CustomModal open={showReturn} onClose={() => setShowReturn(false)} title="Process Return / Refund">
        <div className="space-y-3">
          <div>
            <label className="text-[11px] font-bold text-slate-600 block mb-1">Original Sale ID</label>
            <input value={returnSaleId} onChange={(e) => setReturnSaleId(e.target.value)} placeholder="Paste original Sale ID" className="w-full h-9 px-3 border border-slate-300 rounded-sm text-xs focus:outline-none focus:ring-2 focus:ring-violet-400/30 focus:border-violet-400" />
          </div>
          <div>
            <label className="text-[11px] font-bold text-slate-600 block mb-1">Refund Amount</label>
            <input type="number" min={0} step="0.01" value={returnAmount} onChange={(e) => setReturnAmount(e.target.value)} placeholder="0.00" className="w-full h-9 px-3 border border-slate-300 rounded-sm text-xs focus:outline-none focus:ring-2 focus:ring-violet-400/30 focus:border-violet-400" />
          </div>
          <div>
            <label className="text-[11px] font-bold text-slate-600 block mb-1">Return Reason</label>
            <input value={returnReason} onChange={(e) => setReturnReason(e.target.value)} className="w-full h-9 px-3 border border-slate-300 rounded-sm text-xs focus:outline-none focus:ring-2 focus:ring-violet-400/30 focus:border-violet-400" placeholder="Damaged, wrong item, etc." />
          </div>
          <button onClick={doReturn} className="px-4 py-2 rounded-sm bg-gradient-to-r from-violet-500 to-indigo-400 hover:from-violet-600 hover:to-indigo-500 text-white font-bold text-xs shadow-xs cursor-pointer">Process Return</button>
        </div>
      </CustomModal>

      {/* Extras Modal (Discount & Note) */}
      <CustomModal open={showExtras} onClose={() => setShowExtras(false)} title="Order Discount & Note">
        <div className="space-y-3">
          <div>
            <label className="text-[11px] font-bold text-slate-600 block mb-1">Order Discount Amount ({getCurrencySymbol()})</label>
            <input
              type="number"
              min={0}
              step="0.01"
              value={discountTotal || ""}
              onChange={(e) => setDiscountTotal(Number(e.target.value) || 0)}
              placeholder="0.00"
              className="w-full h-9 px-3 border border-slate-300 rounded-sm text-xs focus:outline-none focus:ring-2 focus:ring-violet-400/30 focus:border-violet-400"
            />
          </div>
          <div>
            <label className="text-xs font-semibold text-slate-500 mb-1 block">Order Note</label>
            <textarea
              value={note}
              onChange={(e) => setNote(e.target.value)}
              rows={2}
              placeholder="Add a note to this order..."
              className="w-full px-3 py-2 border border-slate-300 rounded-sm text-xs focus:outline-none focus:ring-2 focus:ring-violet-400/30 focus:border-violet-400 resize-none"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button onClick={() => setShowExtras(false)} className="px-4 py-2 rounded-sm border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer">Cancel</button>
            <button onClick={() => setShowExtras(false)} className="px-4 py-2 rounded-sm bg-gradient-to-r from-violet-500 to-indigo-400 hover:from-violet-600 hover:to-indigo-500 text-white text-xs font-bold shadow-xs cursor-pointer">Apply</button>
          </div>
        </div>
      </CustomModal>

      {/* Keyboard Shortcut Settings */}
      <CustomModal open={showShortcutSettings} onClose={() => setShowShortcutSettings(false)} title="Keyboard Shortcuts">
        <div className="space-y-3">
          <p className="flex items-start gap-2 rounded-sm bg-violet-50 px-3 py-2 text-xs text-violet-800">
            <Keyboard size={14} className="mt-0.5 shrink-0" />
            Click an action then press the key combination you want to assign.
          </p>
          <div className="space-y-1">
            {SHORTCUT_ACTIONS.map((action) => {
              const isRecording = recordingAction === action;
              return (
                <div key={action} className="flex items-center justify-between rounded-sm border border-slate-200 px-3 py-1.5">
                  <span className="text-xs font-bold text-slate-600">{ACTION_LABELS[action]}</span>
                  <button
                    type="button"
                    onClick={() => setRecordingAction(isRecording ? null : action)}
                    className={`min-w-[80px] rounded-sm border px-2.5 py-1 text-center text-xs font-semibold transition ${isRecording ? "animate-pulse border-violet-500 bg-violet-50 text-violet-700" : "border-slate-300 bg-slate-50 text-slate-600 hover:border-violet-300"}`}
                  >
                    {isRecording ? "Press key…" : (draftShortcuts[action] ?? shortcuts[action])}
                  </button>
                </div>
              );
            })}
          </div>
          <div className="flex justify-between gap-2 pt-1">
            <CustomButton variant="outline" onClick={() => { setDraftShortcuts({ ...DEFAULT_SHORTCUTS }); setRecordingAction(null); }}>Reset to defaults</CustomButton>
            <div className="flex gap-2">
              <CustomButton variant="outline" onClick={() => setShowShortcutSettings(false)}>Cancel</CustomButton>
              <CustomButton onClick={() => { setShortcuts(draftShortcuts); saveShortcuts(draftShortcuts); setShowShortcutSettings(false); }} className="bg-brand-primary hover:bg-brand-dark text-white">Save Shortcuts</CustomButton>
            </div>
          </div>
        </div>
      </CustomModal>

      {/* ── RETAIL PAYMENT CHECKOUT MODAL (MATCHING RESTAURANT POS) ── */}
      <CustomModal
        open={showCheckoutModal}
        onClose={() => !submitting && setShowCheckoutModal(false)}
        title=""
        size="lg"
      >
        {/* ── Violet Header ── */}
        <div className="bg-gradient-to-r from-violet-500 via-purple-500 to-indigo-400 -mx-6 -mt-5 mb-4 px-6 py-4 flex items-center justify-between rounded-t-sm shadow-md">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-sm bg-white/20 backdrop-blur-md text-white shadow-inner">
              <ShoppingBag size={22} />
            </div>
            <div>
              <h2 className="text-lg font-black text-white tracking-wide">Checkout &amp; Payment</h2>
              <p className="text-xs font-semibold text-violet-100">
                {cart.length} item{cart.length !== 1 ? "s" : ""} · Customer: {customerName || "Walk-in Retail Customer"} · Cashier: {cashierName}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => !submitting && setShowCheckoutModal(false)}
            className="rounded-sm p-1.5 text-white/80 hover:bg-white/20 hover:text-white transition cursor-pointer"
          >
            <X size={20} />
          </button>
        </div>

        {/* ── Total Due Strip ── */}
        <div className="rounded-sm border border-violet-200/80 bg-gradient-to-br from-violet-50/80 to-indigo-50/40 p-4 space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-[10px] font-bold text-slate-500">Total Payable</p>
              <p className="text-3xl font-black tabular-nums text-violet-600 leading-tight">
                {fmt(total)}
              </p>
            </div>
            <div className="text-xs font-bold text-slate-600 space-y-1 text-right">
              <div className="flex justify-between gap-4">
                <span className="text-slate-400">Subtotal:</span>
                <span>{fmt(subtotal)}</span>
              </div>
              {discountTotal > 0 && (
                <div className="flex justify-between gap-4 text-emerald-600">
                  <span>Discount:</span>
                  <span>−{fmt(discountTotal)}</span>
                </div>
              )}
              <div className="flex justify-between gap-4">
                <span className="text-slate-400">{taxLabel}:</span>
                <span>{fmt(taxTotal)}</span>
              </div>
            </div>
          </div>
        </div>

        {/* ── Payment Options ── */}
        <div className="space-y-4 pt-3">
          <div>
            <label className="block text-[11px] font-black uppercase tracking-wider text-slate-500 mb-2">
              Payment Method
            </label>
            <div className="grid grid-cols-4 gap-2">
              {[
                { id: "CASH", label: "Cash", icon: Banknote },
                { id: "CARD", label: "Card / POS", icon: CreditCard },
                { id: "MFS", label: "Mobile Banking", icon: Smartphone },
                { id: "DUE", label: "Customer Due", icon: Receipt },
              ].map(({ id, label, icon: Icon }) => {
                const active = checkoutPayMethod === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setCheckoutPayMethod(id as any)}
                    className={`flex flex-col items-center justify-center gap-1.5 rounded-sm border-2 py-3.5 px-2 text-center transition cursor-pointer ${
                      active
                        ? "border-violet-500 bg-gradient-to-r from-violet-500 to-indigo-400 text-white shadow-md shadow-violet-300/30 scale-[1.02]"
                        : "border-slate-200 bg-white text-slate-600 hover:border-violet-300 hover:bg-violet-50/50"
                    }`}
                  >
                    <Icon size={20} />
                    <span className="text-[11px] font-black">{label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* ── CASH TENDERING INPUT & DENOMINATIONS ── */}
          {checkoutPayMethod === "CASH" && (
            <div className="rounded-sm border border-slate-200 bg-slate-50/70 p-4 space-y-3">
              <div className="flex items-center justify-between">
                <label className="text-[11px] font-black uppercase tracking-wider text-slate-500">
                  Cash Tendered ({getCurrencySymbol()})
                </label>
                <button
                  type="button"
                  onClick={() => setCashTenderedInput(total.toFixed(2))}
                  className="text-xs font-bold text-violet-500 hover:underline cursor-pointer"
                >
                  Exact Amount
                </button>
              </div>

              <div className="relative">
                <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-lg font-black text-slate-400">{getCurrencySymbol()}</span>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  autoFocus
                  value={cashTenderedInput}
                  onChange={(e) => setCashTenderedInput(e.target.value)}
                  onFocus={(e) => e.target.select()}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      const val = parseFloat(cashTenderedInput) || 0;
                      if (val >= total && !submitting) {
                        confirmSale("CASH", val);
                      }
                    }
                  }}
                  placeholder="0.00"
                  className="w-full rounded-sm border border-slate-300 bg-white py-2.5 pl-9 pr-4 text-2xl font-black text-right tabular-nums text-gray-600 focus:border-violet-400 focus:ring-2 focus:ring-violet-200 focus:outline-none transition"
                />
              </div>

              {/* Presets */}
              <div className="grid grid-cols-4 gap-2 pt-1">
                {[10, 20, 50, 100, 200, 500, 1000, 2000].map((denom) => (
                  <button
                    key={denom}
                    type="button"
                    onClick={() => {
                      const cur = parseFloat(cashTenderedInput) || 0;
                      setCashTenderedInput((cur + denom).toFixed(2));
                    }}
                    className="rounded-sm border border-slate-200 bg-white py-1.5 text-xs font-bold text-gray-600 hover:bg-violet-50 hover:border-violet-300 hover:text-violet-600 transition cursor-pointer"
                  >
                    +{getCurrencySymbol()}{denom >= 1000 ? `${denom / 1000}k` : denom}
                  </button>
                ))}
              </div>

              {/* Return Change calculation */}
              {(parseFloat(cashTenderedInput) || 0) >= total ? (
                <div className="flex items-center justify-between rounded-sm bg-emerald-50 border border-emerald-200 p-3 text-emerald-800">
                  <span className="text-xs font-bold">Change to Return</span>
                  <span className="text-lg font-black tabular-nums">
                    {fmt(Math.max((parseFloat(cashTenderedInput) || 0) - total, 0))}
                  </span>
                </div>
              ) : (parseFloat(cashTenderedInput) || 0) > 0 ? (
                <div className="flex items-center justify-between rounded-sm bg-amber-50 border border-amber-200 p-3 text-amber-800">
                  <span className="text-xs font-bold">Remaining Due</span>
                  <span className="text-lg font-black tabular-nums">
                    {fmt(total - (parseFloat(cashTenderedInput) || 0))}
                  </span>
                </div>
              ) : (
                <div className="flex items-center justify-between rounded-sm bg-slate-100 border border-slate-200 p-3 text-slate-500">
                  <span className="text-xs font-medium">Please enter cash amount received</span>
                  <span className="text-xs font-bold tabular-nums">Total: {fmt(total)}</span>
                </div>
              )}
            </div>
          )}

          {/* ── CARD REFERENCE INPUT ── */}
          {checkoutPayMethod === "CARD" && (
            <div className="rounded-sm border border-slate-200 bg-slate-50/70 p-4 space-y-3">
              <label className="text-[11px] font-black uppercase tracking-wider text-slate-500">
                Card / POS Transaction Reference
              </label>
              <input
                type="text"
                value={cardReference}
                onChange={(e) => setCardReference(e.target.value)}
                placeholder="Card Authorization Code or Last 4 Digits..."
                className="w-full rounded-sm border border-slate-300 bg-white py-2.5 px-3 text-xs font-semibold text-gray-600 focus:border-violet-400 focus:ring-2 focus:ring-violet-200 focus:outline-none transition"
              />
            </div>
          )}

          {/* ── MOBILE BANKING INPUT ── */}
          {checkoutPayMethod === "MFS" && (
            <div className="rounded-sm border border-slate-200 bg-slate-50/70 p-4 space-y-3">
              <label className="text-[11px] font-black uppercase tracking-wider text-slate-500">
                Mobile Banking Provider
              </label>
              <div className="grid grid-cols-4 gap-2">
                {["bKash", "Nagad", "Rocket", "Upay"].map((p) => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => setMfsProvider(p)}
                    className={cn(
                      "py-1.5 px-2 rounded-sm border text-xs font-bold transition",
                      mfsProvider === p
                        ? "border-violet-400 bg-gradient-to-r from-violet-500 to-indigo-400 text-white"
                        : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                    )}
                  >
                    {p}
                  </button>
                ))}
              </div>
              <div>
                <label className="text-[11px] font-black uppercase tracking-wider text-slate-500 block mb-1">
                  Transaction ID (TrxID)
                </label>
                <input
                  type="text"
                  value={mfsTrxId}
                  onChange={(e) => setMfsTrxId(e.target.value)}
                  placeholder="Enter TrxID (e.g. 9J4K2L8X)..."
                  className="w-full rounded-sm border border-slate-300 bg-white py-2.5 px-3 text-xs font-semibold text-gray-600 focus:border-violet-400 focus:ring-2 focus:ring-violet-200 focus:outline-none transition"
                />
              </div>
            </div>
          )}

          {/* ── CUSTOMER DUE ── */}
          {checkoutPayMethod === "DUE" && (
            <div className="rounded-sm border border-amber-200 bg-amber-50/80 p-4 space-y-1">
              <p className="text-xs font-bold text-amber-900">Customer Credit / Due Sale</p>
              <p className="text-[11px] text-amber-700">
                The total amount ({fmt(total)}) will be recorded as receivable against {customerName || "Walk-in Retail Customer"}.
              </p>
            </div>
          )}

          {/* ── ACTION BUTTON ── */}
          <div className="pt-2">
            <CustomButton
              type="button"
              variant="primary"
              size="lg"
              fullWidth
              loading={submitting}
              disabled={
                submitting ||
                (checkoutPayMethod === "CASH" &&
                  (parseFloat(cashTenderedInput) || 0) < total)
              }
              onClick={() => {
                const tendered = parseFloat(cashTenderedInput) || total;
                const payLineMethod = checkoutPayMethod === "MFS" ? "MOBILE_PAY" : checkoutPayMethod;
                confirmSale(payLineMethod, tendered);
              }}
              leftIcon={<CheckCircle2 size={18} />}
              className="!h-12 !rounded-sm !text-sm font-black"
            >
              {checkoutPayMethod === "CASH" && (parseFloat(cashTenderedInput) || 0) < total ? (
                `Enter Tendered Cash (${fmt(total)})`
              ) : (
                `Complete Sale (${fmt(total)})`
              )}
            </CustomButton>
          </div>
        </div>
      </CustomModal>

      {/* ── RECEIPT MODAL ── */}
      {result && (
        <CustomModal
          open={!!result}
          onClose={() => { setResult(null); setSaleSnapshot(null); }}
          title=""
          size="md"
        >
          <ReceiptModal
            result={result}
            cart={saleSnapshot?.cart || []}
            payments={saleSnapshot?.payments || []}
            customerName={saleSnapshot?.customerName}
            cashierName={cashierName}
            onNewSale={() => { setResult(null); setSaleSnapshot(null); }}
          />
        </CustomModal>
      )}

      {/* ── AI ASSISTANT & SMART INSIGHTS MODAL ── */}
      <CustomModal
        open={showAiModal}
        onClose={() => setShowAiModal(false)}
        title="AI Assistant & Smart Insights"
        size="2xl"
      >
        <div className="space-y-4 py-1 select-none">
          {/* Top AI Status Banner */}
          <div className="flex items-center justify-between p-3.5 rounded-sm bg-gradient-to-r from-violet-500 via-purple-500 to-indigo-500 text-white shadow-md shadow-violet-300/40 relative overflow-hidden">
            <div className="flex items-center gap-3 relative z-10">
              <div className="w-10 h-10 rounded-sm bg-white/20 backdrop-blur-xs flex items-center justify-center text-white shrink-0 shadow-inner">
                <Bot size={22} className="animate-pulse" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="text-sm font-bold tracking-tight">Enterprise POS AI Engine</h3>
                  <span className="text-[9px] font-bold bg-emerald-400 text-gray-600 px-2 py-0.5 rounded-full flex items-center gap-1">
                    <span className="w-1.5 h-1.5 rounded-full bg-slate-950 animate-ping" />
                    LIVE
                  </span>
                </div>
                <p className="text-xs text-violet-100 font-medium mt-0.5">
                  {cart.length > 0
                    ? `Analyzing ${cart.length} item${cart.length > 1 ? "s" : ""} in order for live cross-sell & bundle recommendations`
                    : "Real-time demand forecasting, smart upselling & inventory intelligence"}
                </p>
              </div>
            </div>
            <Sparkles size={32} className="text-amber-300 opacity-50 absolute -right-2 -bottom-2 pointer-events-none" />
          </div>

          {/* Tab Selection */}
          <div className="flex items-center bg-slate-100 p-1 rounded-sm gap-1">
            <button
              onClick={() => setAiModalTab("recommendations")}
              className={cn(
                "flex-1 py-2 px-2.5 rounded-sm text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer",
                aiModalTab === "recommendations"
                  ? "bg-white text-violet-700 shadow-xs"
                  : "text-slate-600 hover:text-gray-600"
              )}
            >
              <Sparkles size={14} className={aiModalTab === "recommendations" ? "text-amber-500" : "text-slate-400"} />
              <span>Smart Recommendations</span>
              {aiRecommendations.length > 0 && (
                <span className="text-[9px] bg-violet-100 text-violet-700 px-1.5 py-0.2 rounded-full font-extrabold">
                  {aiRecommendations.length}
                </span>
              )}
            </button>

            <button
              onClick={() => setAiModalTab("predictions")}
              className={cn(
                "flex-1 py-2 px-2.5 rounded-sm text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer",
                aiModalTab === "predictions"
                  ? "bg-white text-violet-700 shadow-xs"
                  : "text-slate-600 hover:text-gray-600"
              )}
            >
              <TrendingUp size={14} className={aiModalTab === "predictions" ? "text-emerald-500" : "text-slate-400"} />
              <span>Demand & Stock Predictions</span>
            </button>

            <button
              onClick={() => setAiModalTab("summary")}
              className={cn(
                "flex-1 py-2 px-2.5 rounded-sm text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer",
                aiModalTab === "summary"
                  ? "bg-white text-violet-700 shadow-xs"
                  : "text-slate-600 hover:text-gray-600"
              )}
            >
              <PieChart size={14} className={aiModalTab === "summary" ? "text-blue-500" : "text-slate-400"} />
              <span>Store Intelligence</span>
            </button>
          </div>

          {/* Tab 1: Smart Recommendations */}
          {aiModalTab === "recommendations" && (
            <div className="space-y-2.5">
              {aiDiscountSugg && (
                <div className="flex items-center justify-between gap-2 rounded-sm border border-emerald-200 bg-emerald-50/70 px-3 py-2 text-xs">
                  <div className="min-w-0">
                    <p className="font-bold text-emerald-800 truncate">{aiDiscountSugg.title}</p>
                    <p className="text-[10.5px] text-emerald-700 truncate">{aiDiscountSugg.reason}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      const amt = Number(aiDiscountSugg.savings || Math.round(subtotal * (Number(aiDiscountSugg.discountPct || 0) / 100) * 100) / 100);
                      if (amt > 0) {
                        setDiscountTotal(amt);
                        toast.success(`Applied ${fmt(amt)} discount`);
                      }
                    }}
                    className="px-2.5 py-1 rounded-sm bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold shrink-0 cursor-pointer"
                  >
                    Apply ({fmt(Number(aiDiscountSugg.savings || 0))})
                  </button>
                </div>
              )}

              <div className="flex items-center justify-between text-xs text-slate-500 px-1">
                <span>
                  {cart.length > 0
                    ? "Co-purchased & impulse items matching current cart:"
                    : "Top in-stock items ready for 1-click checkout:"}
                </span>
                <span className="text-violet-600 font-bold text-[11px]">1-Click Add to Cart</span>
              </div>

              {(() => {
                const displayRecs =
                  aiBackendRecs.length > 0
                    ? aiBackendRecs
                        .map((r: any) => {
                          const matched = products.find((p) => p.id === r.productId);
                          return matched
                            ? { ...matched, matchReason: r.upsellMessage || r.upsellType, matchScore: r.upsellType === "FREQUENTLY_BOUGHT_TOGETHER" ? 96 : 89 }
                            : null;
                        })
                        .filter(Boolean) as typeof aiRecommendations
                    : aiRecommendations;
                const finalRecs = displayRecs.length > 0 ? displayRecs : aiRecommendations;

                return finalRecs.length === 0 ? (
                  <div className="py-10 text-center text-xs text-slate-400">No catalog items available for recommendations yet.</div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-[46vh] overflow-y-auto p-0.5">
                    {finalRecs.map((p) => {
                      const price = Number(p.sellingPrice);
                      const inOrder = cart.find(i => i.productId === p.id || i.name === p.name);
                      return (
                        <div
                          key={p.id}
                          className="flex items-center justify-between p-3 rounded-sm border border-slate-200 bg-white hover:border-violet-300 hover:shadow-xs transition-all group"
                        >
                          <div className="flex items-center gap-2.5 min-w-0 flex-1">
                            <div className="w-12 h-12 rounded-sm bg-slate-50 flex items-center justify-center overflow-hidden border border-slate-100 shrink-0">
                              {(p as any).imageUrl || (p as any).image ? (
                                <img src={assetUrl((p as any).imageUrl || (p as any).image)} alt={p.name} className="w-full h-full object-cover group-hover:scale-105 transition-transform" />
                              ) : (
                                <Package size={20} className="text-slate-300" />
                              )}
                            </div>
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-1.5">
                                <span className="text-[9px] font-extrabold text-violet-700 bg-violet-50 px-1.5 py-0.2 rounded-sm border border-violet-200">
                                  {(p as any).matchScore || 90}% Match
                                </span>
                                <span className="text-[10px] text-slate-400 font-mono">Stock: {Number(p.stockQty ?? 0)}</span>
                              </div>
                              <p className="text-xs font-bold text-gray-600 truncate leading-tight mt-0.5" title={p.name}>{p.name}</p>
                              <p className="text-[11px] text-violet-700 font-extrabold">{fmt(price)}</p>
                            </div>
                          </div>

                          <button
                            onClick={() => {
                              addProduct(p);
                              toast.success(`Added ${p.name} to order!`);
                            }}
                            className="ml-2 px-3 py-1.5 rounded-sm bg-gradient-to-r from-violet-500 to-indigo-500 hover:from-violet-600 hover:to-indigo-600 text-white text-xs font-bold flex items-center gap-1 shadow-xs hover:shadow-sm active:scale-95 transition-all cursor-pointer shrink-0"
                          >
                            <Plus size={13} />
                            <span>{inOrder ? `Add (${inOrder.qty})` : "Add"}</span>
                          </button>
                        </div>
                      );
                    })}
                  </div>
                );
              })()}
            </div>
          )}

          {/* Tab 2: Live Stock & Demand Predictions */}
          {aiModalTab === "predictions" && (() => {
            const outOfStockList = products.filter((p) => Number(p.stockQty ?? 0) <= 0);
            const lowStockList = products
              .filter((p) => Number(p.stockQty ?? 0) > 0 && Number(p.stockQty ?? 0) <= 10)
              .sort((a, b) => Number(a.stockQty ?? 0) - Number(b.stockQty ?? 0));
            const healthyList = products.filter((p) => Number(p.stockQty ?? 0) > 10);
            const healthPct = products.length > 0 ? Math.round((healthyList.length / products.length) * 100) : 0;
            const mostUrgent = outOfStockList[0] || lowStockList[0];

            return (
              <div className="space-y-3 max-h-[46vh] overflow-y-auto p-0.5">
                {mostUrgent ? (
                  <div className="p-3 rounded-sm border border-rose-200 bg-rose-50/60 flex items-start gap-3">
                    <div className="p-2 rounded-sm bg-rose-100 text-rose-600 shrink-0">
                      <AlertTriangle size={18} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2">
                        <h4 className="text-xs font-bold text-rose-800">Inventory Reorder Alert</h4>
                        <span className="text-[9px] font-bold text-rose-700 bg-rose-200/80 px-1.5 py-0.5 rounded-sm shrink-0">
                          {outOfStockList.length} Out · {lowStockList.length} Low
                        </span>
                      </div>
                      <p className="text-[11px] text-rose-700 mt-0.5">
                        <strong>{mostUrgent.name}</strong> has <strong>{Number(mostUrgent.stockQty ?? 0)} {mostUrgent.unit || "pcs"}</strong> remaining
                        {lowStockList.length + outOfStockList.length > 1
                          ? ` (${lowStockList.length + outOfStockList.length} SKUs total need replenishment)`
                          : ""}.
                      </p>
                      <div className="mt-2 flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setShowAiModal(false);
                            router.push("/purchasing/orders");
                          }}
                          className="px-2.5 py-1 rounded-sm bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-bold shadow-2xs active:scale-95 transition cursor-pointer"
                        >
                          Open Purchase Orders
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setShowAiModal(false);
                            setActiveEnterpriseModal("warehouse");
                          }}
                          className="px-2.5 py-1 rounded-sm bg-white border border-rose-200 hover:bg-rose-50 text-rose-700 text-[11px] font-bold cursor-pointer"
                        >
                          View All Low Stock
                        </button>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="p-3 rounded-sm border border-emerald-200 bg-emerald-50/60 flex items-center gap-3">
                    <CheckCircle2 size={18} className="text-emerald-600 shrink-0" />
                    <span className="text-xs font-bold text-emerald-800">All {products.length} catalog SKUs currently have sufficient stock (&gt;10 units).</span>
                  </div>
                )}

                {biTargetData && (
                  <div className="p-3 rounded-sm border border-violet-200 bg-violet-50/50 flex items-start gap-3">
                    <div className="p-2 rounded-sm bg-violet-100 text-violet-600 shrink-0">
                      <TrendingUp size={18} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2">
                        <h4 className="text-xs font-bold text-violet-800">Monthly Target Forecast</h4>
                        <span className="text-[9px] font-bold text-violet-700 bg-violet-200/80 px-1.5 py-0.5 rounded-sm">
                          {String(biTargetData.status || "ON_TRACK").replace(/_/g, " ")}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-600 mt-0.5">
                        Projected revenue: <strong>{fmt(Number(biTargetData.projectedRevenue || 0))}</strong> vs target{" "}
                        <strong>{fmt(Number(biTargetData.targetRevenue || 0))}</strong> ({Number(biTargetData.daysRemaining || 0)} days left).
                      </p>
                    </div>
                  </div>
                )}

                <div className="p-3 rounded-sm border border-emerald-200 bg-emerald-50/50 flex items-start gap-3">
                  <div className="p-2 rounded-sm bg-emerald-100 text-emerald-600 shrink-0">
                    <CheckCircle2 size={18} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between">
                      <h4 className="text-xs font-bold text-emerald-800">Catalog Stock Health</h4>
                      <span className="text-[9px] font-bold text-emerald-700 bg-emerald-200/80 px-1.5 py-0.5 rounded-sm">{healthPct}% Healthy</span>
                    </div>
                    <p className="text-[11px] text-slate-600 mt-0.5">
                      {healthyList.length} of {products.length} active SKUs in {tenantInfo?.warehouse?.name || "Main Warehouse"} have buffer stock (&gt;10 units).
                    </p>
                  </div>
                </div>
              </div>
            );
          })()}

          {/* Tab 3: Live Store Intelligence & Summary */}
          {aiModalTab === "summary" && (
            <div className="space-y-3 max-h-[46vh] overflow-y-auto p-0.5">
              <div className="grid grid-cols-3 gap-2.5">
                <div className="p-3 rounded-sm bg-slate-50 border border-slate-200">
                  <span className="text-[10px] font-bold text-slate-400 uppercase block">Today&apos;s Revenue</span>
                  <span className="text-sm font-extrabold text-gray-600 mt-0.5 block">{fmt(todaySales)}</span>
                  <span className="text-[9px] text-emerald-600 font-semibold block mt-1">{todayTxCount} completed bills</span>
                </div>
                <div className="p-3 rounded-sm bg-slate-50 border border-slate-200">
                  <span className="text-[10px] font-bold text-slate-400 uppercase block">Avg. Basket</span>
                  <span className="text-sm font-extrabold text-violet-700 mt-0.5 block">{fmt(avgSale)}</span>
                  <span className="text-[9px] text-violet-500 font-semibold block mt-1">{todayItemsSold} units sold today</span>
                </div>
                <div className="p-3 rounded-sm bg-slate-50 border border-slate-200">
                  <span className="text-[10px] font-bold text-slate-400 uppercase block">Daily Run Rate</span>
                  <span className="text-sm font-extrabold text-emerald-700 mt-0.5 block">
                    {fmt(Number(biTargetData?.dailyCurrentRunRate || todaySales))}
                  </span>
                  <span className="text-[9px] text-emerald-600 font-semibold block mt-1">
                    {biTargetData?.daysRemaining !== undefined ? `${biTargetData.daysRemaining}d remaining` : "Live Rate"}
                  </span>
                </div>
              </div>

              <div className="p-3.5 rounded-sm border border-slate-200 bg-white space-y-2">
                <h4 className="text-xs font-bold text-gray-600 flex items-center gap-1.5">
                  <Sparkles size={14} className="text-violet-500" />
                  <span>Live AI Store Insights</span>
                </h4>
                <ul className="text-xs text-slate-600 space-y-1.5 pl-4 list-disc">
                  {biTargetData?.recommendation && <li>{biTargetData.recommendation}</li>}
                  <li>
                    Catalog covers <strong>{Math.max(0, categories.length - 1)} categories</strong> and <strong>{products.length} SKUs</strong> across{" "}
                    <strong>{branchesList.length || branchesCount} branch{(branchesList.length || branchesCount) !== 1 ? "es" : ""}</strong>.
                  </li>
                  <li>
                    Use <strong>Hold ({shortcuts.hold})</strong> &amp; <strong>Resume ({shortcuts.resume})</strong> to serve multiple queue customers smoothly.
                  </li>
                </ul>
              </div>
            </div>
          )}

          {/* Modal Footer */}
          <div className="flex items-center justify-between pt-2 border-t border-slate-200 text-xs">
            <span className="text-[11px] text-slate-400 font-medium">
              Enterprise AI POS Engine &bull; {online ? "Connected" : "Offline"}
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setShowAiModal(false);
                  router.push("/ai");
                }}
                className="px-3 py-1.5 rounded-sm bg-violet-50 border border-violet-200 text-violet-700 hover:bg-violet-100 font-bold text-xs transition cursor-pointer flex items-center gap-1"
              >
                <span>Open AI Hub</span>
                <ArrowUpRight size={13} />
              </button>
              <button
                onClick={() => setShowAiModal(false)}
                className="px-4 py-1.5 rounded-sm border border-slate-200 bg-white hover:bg-slate-50 text-gray-600 font-bold text-xs transition cursor-pointer shadow-2xs"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      </CustomModal>

      {/* ── ENTERPRISE MODULES DRILL-DOWN MODAL ── */}
      {(() => {
        const modalConfig: Record<
          Exclude<typeof activeEnterpriseModal, null>,
          { title: string; subtitle: string; icon: any; route: string; routeLabel: string }
        > = {
          branch: {
            title: "Multi-Branch Network",
            subtitle: `${branchesList.length || branchesCount} branches connected · Select active terminal branch`,
            icon: <Building2 size={18} />,
            route: "/branches",
            routeLabel: "Open Branches Module",
          },
          warehouse: {
            title: "Central Warehouse & Inventory",
            subtitle: `${warehousesList.length || 1} warehouse(s) · ${products.length} active SKUs`,
            icon: <Package size={18} />,
            route: "/warehouses",
            routeLabel: "Open Warehouses",
          },
          accounting: {
            title: "Accounting & Today's Cash Flow",
            subtitle: `Collection ${fmt(todayCollection)} · Receivables ${fmt(todayDue)}`,
            icon: <Briefcase size={18} />,
            route: "/accounting",
            routeLabel: "Open Accounting Ledger",
          },
          hr: {
            title: "HR & Active Staff Directory",
            subtitle: `${employeesCount} total employee${employeesCount !== 1 ? "s" : ""}`,
            icon: <Users size={18} />,
            route: "/hrm",
            routeLabel: "Open HRM Portal",
          },
          bi: {
            title: "BI Sales vs Target Analytics",
            subtitle: "Live revenue pacing & monthly projection",
            icon: <PieChart size={18} />,
            route: "/reports",
            routeLabel: "Open BI Reports",
          },
          franchise: {
            title: "Franchise Outlets Network",
            subtitle: `${franchisesList.length} registered franchise outlet${franchisesList.length !== 1 ? "s" : ""}`,
            icon: <Network size={18} />,
            route: "/franchise",
            routeLabel: "Open Franchise Hub",
          },
        };
        const cfg = activeEnterpriseModal ? modalConfig[activeEnterpriseModal] : null;
        if (!cfg || !activeEnterpriseModal) return null;

        const outOfStockCount = products.filter((p) => Number(p.stockQty ?? 0) <= 0).length;
        const lowStockItems = products
          .filter((p) => Number(p.stockQty ?? 0) <= 5)
          .sort((a, b) => Number(a.stockQty ?? 0) - Number(b.stockQty ?? 0))
          .slice(0, 8);
        const biPct =
          biTargetData?.targetRevenue > 0
            ? Math.min(100, Math.round((Number(biTargetData.currentRevenue || 0) / Number(biTargetData.targetRevenue || 1)) * 100))
            : 0;

        return (
          <CustomModal
            open={!!activeEnterpriseModal}
            onClose={() => setActiveEnterpriseModal(null)}
            title={cfg.title}
            subtitle={cfg.subtitle}
            icon={cfg.icon}
            size="4xl"
          >
            <div className="space-y-4">
              {activeEnterpriseModal === "branch" && (
                <div className="space-y-2.5 max-h-[70vh] overflow-y-auto">
                  {branchesList.length === 0 ? (
                    <p className="text-xs text-slate-400 text-center py-6">No branches returned from server.</p>
                  ) : (
                    branchesList.map((b: any) => {
                      const isActiveBranch = tenantInfo?.branch?.id === b.id;
                      const linkedWh = Array.isArray(b.warehouses) && b.warehouses.length > 0 ? b.warehouses[0] : null;
                      return (
                        <div
                          key={b.id}
                          className={cn(
                            "flex items-center justify-between p-3 rounded-sm border transition",
                            isActiveBranch ? "border-violet-400 bg-violet-50/70" : "border-slate-200 bg-white hover:border-violet-200"
                          )}
                        >
                          <div className="min-w-0 pr-3">
                            <div className="flex items-center gap-2">
                              <span className="text-xs font-bold text-gray-700">{b.name}</span>
                              {b.code && (
                                <span className="text-[10px] font-mono bg-slate-100 px-1.5 py-0.5 rounded-sm text-slate-500">
                                  {b.code}
                                </span>
                              )}
                              {isActiveBranch && (
                                <span className="text-[9px] font-bold bg-violet-600 text-white px-2 py-0.5 rounded-full">
                                  Active in POS
                                </span>
                              )}
                            </div>
                            <div className="flex flex-wrap gap-3 text-[11px] text-slate-500 mt-1">
                              <span>Warehouses: {b._count?.warehouses ?? b.warehouses?.length ?? 0}</span>
                              <span>Users: {b._count?.userAccounts ?? 0}</span>
                              <span>Devices: {b._count?.devices ?? 0}</span>
                              {b.address && <span className="truncate max-w-[200px]">{b.address}</span>}
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              setTenantInfo({
                                branch: { id: b.id, name: b.name },
                                warehouse: linkedWh ? { id: linkedWh.id, name: linkedWh.name } : tenantInfo?.warehouse || null,
                              });
                              toast.success(`Switched POS context to ${b.name}`);
                            }}
                            disabled={isActiveBranch}
                            className={cn(
                              "px-3 py-1.5 rounded-sm text-xs font-bold shrink-0 cursor-pointer transition",
                              isActiveBranch
                                ? "bg-violet-100 text-violet-700 cursor-default"
                                : "bg-violet-600 hover:bg-violet-700 text-white"
                            )}
                          >
                            {isActiveBranch ? "Current" : "Set Active"}
                          </button>
                        </div>
                      );
                    })
                  )}
                </div>
              )}

              {activeEnterpriseModal === "warehouse" && (
                <div className="space-y-4 max-h-[72vh] overflow-y-auto pr-1">
                  <div className="grid grid-cols-3 gap-2.5">
                    <div className="p-3 rounded-sm bg-slate-50 border border-slate-200">
                      <span className="text-[10px] font-bold text-slate-400 uppercase block">Total Catalog SKUs</span>
                      <span className="text-lg font-black text-gray-700">{products.length}</span>
                    </div>
                    <div className="p-3 rounded-sm bg-amber-50 border border-amber-200">
                      <span className="text-[10px] font-bold text-amber-700 uppercase block">Low Stock (&le;5)</span>
                      <span className="text-lg font-black text-amber-700">{products.filter((p) => Number(p.stockQty ?? 0) > 0 && Number(p.stockQty ?? 0) <= 5).length}</span>
                    </div>
                    <div className="p-3 rounded-sm bg-rose-50 border border-rose-200">
                      <span className="text-[10px] font-bold text-rose-700 uppercase block">Out of Stock</span>
                      <span className="text-lg font-black text-rose-700">{outOfStockCount}</span>
                    </div>
                  </div>

                  {warehousesList.length > 0 && (
                    <div className="space-y-1.5">
                      <p className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Connected Warehouses</p>
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                        {warehousesList.map((w: any) => (
                          <div key={w.id} className="p-2.5 rounded-sm border border-slate-200 bg-white flex items-center justify-between">
                            <div className="min-w-0">
                              <p className="text-xs font-bold text-gray-700 truncate">{w.name}</p>
                              <p className="text-[10px] text-slate-400">{w.branch?.name || "Main Branch"} · {w.code}</p>
                            </div>
                            <span className="text-[10px] font-bold text-blue-700 bg-blue-50 px-2 py-0.5 rounded-sm border border-blue-200 shrink-0">
                              {w._count?.stockRows ?? 0} SKUs
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <p className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Low &amp; Zero Stock Items</p>
                      <button
                        type="button"
                        onClick={() => {
                          setActiveEnterpriseModal(null);
                          router.push("/purchasing/orders");
                        }}
                        className="text-[11px] font-bold text-violet-600 hover:underline cursor-pointer"
                      >
                        Create Purchase Order &rarr;
                      </button>
                    </div>
                    {lowStockItems.length === 0 ? (
                      <p className="text-xs text-emerald-700 bg-emerald-50 border border-emerald-200 p-3 rounded-sm">All items are well stocked (&gt;5 units).</p>
                    ) : (
                      <div className="divide-y divide-slate-100 border border-slate-200 rounded-sm bg-white">
                        {lowStockItems.map((p) => (
                          <div key={p.id} className="flex items-center justify-between px-3 py-2 text-xs">
                            <div className="min-w-0 pr-2">
                              <p className="font-bold text-gray-700 truncate">{p.name}</p>
                              <p className="text-[10px] text-slate-400 font-mono">SKU: {p.sku || "—"}</p>
                            </div>
                            <span className={cn("font-bold px-2 py-0.5 rounded-sm text-[11px] shrink-0", Number(p.stockQty ?? 0) <= 0 ? "bg-rose-100 text-rose-700" : "bg-amber-100 text-amber-800")}>
                              {Number(p.stockQty ?? 0)} {p.unit || "pcs"}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {activeEnterpriseModal === "accounting" && (
                <div className="space-y-3">
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                    <div className="p-3 rounded-sm bg-slate-50 border border-slate-200">
                      <span className="text-[10px] font-bold text-slate-400 uppercase block">Gross Sales Today</span>
                      <span className="text-base font-black text-gray-700">{fmt(todaySales)}</span>
                    </div>
                    <div className="p-3 rounded-sm bg-emerald-50 border border-emerald-200">
                      <span className="text-[10px] font-bold text-emerald-700 uppercase block">Collected / Paid</span>
                      <span className="text-base font-black text-emerald-700">{fmt(todayCollection)}</span>
                    </div>
                    <div className="p-3 rounded-sm bg-amber-50 border border-amber-200">
                      <span className="text-[10px] font-bold text-amber-700 uppercase block">Receivable / Due</span>
                      <span className="text-base font-black text-amber-700">{fmt(todayDue)}</span>
                    </div>
                    <div className="p-3 rounded-sm bg-violet-50 border border-violet-200">
                      <span className="text-[10px] font-bold text-violet-700 uppercase block">Avg Transaction</span>
                      <span className="text-base font-black text-violet-700">{fmt(avgSale)}</span>
                    </div>
                  </div>
                  <div className="flex items-center justify-between p-3 rounded-sm border border-slate-200 bg-slate-50 text-xs">
                    <div>
                      <p className="font-bold text-gray-700">Cash Register &amp; Ledger Sync</p>
                      <p className="text-[11px] text-slate-500">{todayTxCount} transactions &middot; {todayItemsSold} total items sold today</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setActiveEnterpriseModal(null);
                        router.push("/cash-register");
                      }}
                      className="px-3 py-1.5 rounded-sm bg-white border border-slate-300 hover:bg-slate-100 text-xs font-bold text-gray-700 cursor-pointer"
                    >
                      Cash Register
                    </button>
                  </div>
                </div>
              )}

              {activeEnterpriseModal === "hr" && (
                <div className="space-y-2 max-h-[52vh] overflow-y-auto">
                  {employeesList.length === 0 ? (
                    <p className="text-xs text-slate-500 text-center py-6">
                      Active system accounts: {employeesCount}. Open HRM Portal to manage staff records.
                    </p>
                  ) : (
                    employeesList.map((emp: any) => {
                      const fullName = `${emp.firstName || ""} ${emp.lastName || ""}`.trim() || emp.name || "Employee";
                      return (
                        <div key={emp.id} className="flex items-center justify-between p-3 rounded-sm border border-slate-200 bg-white">
                          <div className="min-w-0 pr-2">
                            <p className="text-xs font-bold text-gray-700 truncate">{fullName}</p>
                            <p className="text-[10.5px] text-slate-500 truncate">
                              {emp.employeeNo || "Staff"} &middot; {emp.designation?.name || emp.role || "General"} &middot; {emp.department?.name || emp.branch?.name || "Main"}
                            </p>
                          </div>
                          <span className={cn("text-[10px] font-bold px-2 py-0.5 rounded-sm shrink-0", String(emp.status || "ACTIVE").toUpperCase() === "ACTIVE" ? "bg-emerald-50 text-emerald-700 border border-emerald-200" : "bg-slate-100 text-slate-500")}>
                            {emp.status || "ACTIVE"}
                          </span>
                        </div>
                      );
                    })
                  )}
                </div>
              )}

              {activeEnterpriseModal === "bi" && (
                <div className="space-y-3">
                  <div className="p-4 rounded-sm border border-cyan-200 bg-gradient-to-br from-cyan-50/60 to-white space-y-2.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-bold text-gray-600">Monthly Target Progress</span>
                      <span className="font-black text-cyan-700">{biPct}% Achieved</span>
                    </div>
                    <div className="w-full h-2.5 bg-slate-200 rounded-full overflow-hidden">
                      <div className="h-full bg-gradient-to-r from-cyan-500 to-violet-500 transition-all" style={{ width: `${biPct}%` }} />
                    </div>
                    <div className="grid grid-cols-3 gap-2 pt-1 text-xs">
                      <div>
                        <span className="text-[10px] text-slate-400 block">Current Month Rev</span>
                        <span className="font-black text-gray-700">{fmt(Number(biTargetData?.currentRevenue || 0))}</span>
                      </div>
                      <div>
                        <span className="text-[10px] text-slate-400 block">Monthly Target</span>
                        <span className="font-black text-gray-700">{fmt(Number(biTargetData?.targetRevenue || 0))}</span>
                      </div>
                      <div>
                        <span className="text-[10px] text-slate-400 block">Projected Month-End</span>
                        <span className="font-black text-cyan-700">{fmt(Number(biTargetData?.projectedRevenue || 0))}</span>
                      </div>
                    </div>
                  </div>
                  {biTargetData?.recommendation && (
                    <div className="p-3 rounded-sm border border-slate-200 bg-slate-50 text-xs text-slate-600">
                      <span className="font-bold text-gray-700">Recommendation: </span>
                      {biTargetData.recommendation}
                    </div>
                  )}
                </div>
              )}

              {activeEnterpriseModal === "franchise" && (
                <div className="space-y-2 max-h-[52vh] overflow-y-auto">
                  {franchisesList.length === 0 ? (
                    <p className="text-xs text-slate-400 text-center py-6">No franchise outlets registered yet.</p>
                  ) : (
                    franchisesList.map((f: any) => (
                      <div key={f.id} className="flex items-center justify-between p-3 rounded-sm border border-slate-200 bg-white">
                        <div className="min-w-0 pr-2">
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-bold text-gray-700 truncate">{f.name}</span>
                            <span className="text-[10px] font-mono bg-slate-100 px-1.5 py-0.5 rounded-sm text-slate-500">{f.code}</span>
                          </div>
                          <p className="text-[10.5px] text-slate-500 mt-0.5">
                            Branches: {f._count?.branches ?? f.branches?.length ?? 0} &middot; Royalty: {Number(f.royaltyPct ?? 0)}% &middot; Balance: {fmt(Number(f.outstandingBalance ?? 0))}
                          </p>
                        </div>
                        <span className={cn("text-[10px] font-bold px-2 py-0.5 rounded-sm shrink-0", String(f.status || "ACTIVE").toUpperCase() === "ACTIVE" ? "bg-emerald-50 text-emerald-700 border border-emerald-200" : "bg-slate-100 text-slate-500")}>
                          {f.status || "ACTIVE"}
                        </span>
                      </div>
                    ))
                  )}
                </div>
              )}

              <div className="flex items-center justify-between pt-2 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => {
                    void loadData();
                    toast.info("Refreshing live system data...");
                  }}
                  className="px-3 py-1.5 rounded-sm border border-slate-200 bg-white hover:bg-slate-50 text-xs font-bold text-slate-600 flex items-center gap-1.5 cursor-pointer"
                >
                  <RefreshCw size={12} /> Refresh Data
                </button>
                <div className="flex items-center gap-2">
                  {activeEnterpriseModal === "franchise" && (
                    <button
                      type="button"
                      onClick={() => {
                        setActiveEnterpriseModal(null);
                        router.push("/franchise/pos");
                      }}
                      className="px-3 py-1.5 rounded-sm border border-violet-200 bg-violet-50 hover:bg-violet-100 text-xs font-bold text-violet-700 cursor-pointer"
                    >
                      Open Franchise POS
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      const target = cfg.route;
                      setActiveEnterpriseModal(null);
                      router.push(target);
                    }}
                    className="px-4 py-1.5 rounded-sm bg-gradient-to-r from-violet-600 to-indigo-500 hover:from-violet-700 hover:to-indigo-600 text-white text-xs font-bold flex items-center gap-1 cursor-pointer shadow-xs"
                  >
                    <span>{cfg.routeLabel}</span>
                    <ArrowUpRight size={13} />
                  </button>
                </div>
              </div>
            </div>
          </CustomModal>
        );
      })()}

      {/* Recent Orders Modal */}
      <CustomModal open={showRecentOrders} onClose={() => setShowRecentOrders(false)} title="Recent Orders" size="lg">
        <div className="max-h-[60vh] overflow-y-auto">
          {recentOrdersList.length === 0 ? (
            <div className="text-center text-slate-500 py-10">No recent orders found.</div>
          ) : (
            <table className="w-full text-sm text-left">
              <thead className="text-xs text-slate-500 bg-slate-50 sticky top-0">
                <tr>
                  <th className="px-4 py-2">Time</th>
                  <th className="px-4 py-2">Total</th>
                  <th className="px-4 py-2">Paid</th>
                  <th className="px-4 py-2">Status</th>
                </tr>
              </thead>
              <tbody>
                {recentOrdersList.map((order: any, i: number) => (
                  <tr key={i} className="border-b border-slate-100 hover:bg-slate-50">
                    <td className="px-4 py-2 font-medium">{new Date(order.createdAt).toLocaleTimeString()}</td>
                    <td className="px-4 py-2 text-gray-600 font-bold">{fmt(order.total)}</td>
                    <td className="px-4 py-2 text-emerald-600 font-semibold">{fmt(order.paidTotal)}</td>
                    <td className="px-4 py-2 text-slate-500">{order.status}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </CustomModal>

      {/* Price / Stock Check Modal */}
      <CustomModal open={showPriceCheck} onClose={() => setShowPriceCheck(false)} title="Price & Stock Check" size="sm">
        <div className="space-y-4 py-2">
          <input
            autoFocus
            type="text"
            value={priceCheckSearch}
            onChange={(e) => setPriceCheckSearch(e.target.value)}
            placeholder="Scan barcode or type name..."
            className="w-full h-12 px-4 rounded-sm border border-slate-300 text-lg focus:outline-none focus:ring-2 focus:ring-violet-400/30 focus:border-violet-400"
          />
          <div className="bg-slate-50 p-4 rounded-sm border border-slate-200 min-h-[120px] flex flex-col justify-center items-center text-center">
            {(() => {
              if (!priceCheckSearch) return <span className="text-slate-400">Waiting for input...</span>;
              const term = priceCheckSearch.toLowerCase();
              const found = products.find(p => p.barcode?.toLowerCase() === term || p.name.toLowerCase().includes(term));
              if (!found) return <span className="text-rose-500 font-medium">Product not found.</span>;
              return (
                <div className="w-full">
                  <div className="text-sm font-semibold text-slate-600 mb-1">{found.name}</div>
                  <div className="text-3xl font-extrabold text-violet-500 mb-2">{fmt(Number(found.sellingPrice))}</div>
                  <div className="text-sm font-medium text-slate-500">
                    Stock: <span className="text-emerald-600 font-bold">{found.stockQty} {found.unit}</span>
                  </div>
                </div>
              );
            })()}
          </div>
        </div>
      </CustomModal>

      {/* Calculator Modal */}
      <CustomModal open={showCalculator} onClose={() => setShowCalculator(false)} title="Calculator" size="sm">
        <div className="w-full max-w-[280px] mx-auto space-y-2">
          <div className="w-full h-14 bg-slate-100 rounded-sm px-4 flex items-center justify-end text-2xl font-bold text-gray-600 tracking-wider overflow-hidden">
            {calcInput || "0"}
          </div>
          <div className="grid grid-cols-4 gap-2">
            {["7","8","9","/","4","5","6","*","1","2","3","-","C","0","=","+"].map((btn) => (
              <button
                key={btn}
                onClick={() => {
                  if (btn === "C") setCalcInput("");
                  else if (btn === "=") {
                    try { setCalcInput(String(eval(calcInput))); } catch { setCalcInput("Error"); }
                  } else {
                    setCalcInput(prev => (prev === "Error" || prev === "0" ? btn : prev + btn));
                  }
                }}
                className={cn(
                  "h-12 rounded-sm text-lg font-bold shadow-xs active:scale-95 transition",
                  btn === "=" ? "bg-gradient-to-r from-violet-500 to-indigo-400 text-white hover:from-violet-600 hover:to-indigo-500 shadow-xs cursor-pointer" :
                  ["+","-","*","/"].includes(btn) ? "bg-slate-200 text-gray-600 hover:bg-slate-300 cursor-pointer" :
                  btn === "C" ? "bg-rose-100 text-rose-600 hover:bg-rose-200 cursor-pointer" :
                  "bg-white border border-slate-200 text-gray-600 hover:bg-slate-50 cursor-pointer"
                )}
              >
                {btn}
              </button>
            ))}
          </div>
        </div>
      </CustomModal>

      {/* Manager PIN Override Modal for RBAC Security */}
      <CustomModal
        open={showManagerPinModal}
        onClose={() => {
          setShowManagerPinModal(false);
          setManagerPinInput("");
          setManagerPinError("");
          setManagerPinAction(null);
        }}
        title="Manager PIN Authorization"
      >
        <div className="p-4 space-y-4">
          <div className="p-3 bg-amber-50 rounded-lg border border-amber-200 text-xs text-amber-800 flex items-start gap-2.5">
            <AlertTriangle size={18} className="shrink-0 text-amber-600 mt-0.5" />
            <div>
              <p className="font-bold">
                {managerPinAction?.type === "CLEAR_CART" ? "Clear Cart Authorization Required" : "High Discount Authorization Required"}
              </p>
              <p className="text-[11px] text-amber-700 mt-0.5">
                This operation is restricted by security audit rules. A Store Manager or Administrator PIN is required to proceed.
              </p>
            </div>
          </div>

          <div>
            <label className="text-xs font-bold text-slate-700 block mb-1.5">Enter Manager PIN (Default: 1234)</label>
            <input
              type="password"
              maxLength={8}
              autoFocus
              value={managerPinInput}
              onChange={(e) => {
                setManagerPinInput(e.target.value);
                setManagerPinError("");
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter") handleManagerPinSubmit();
              }}
              placeholder="••••"
              className="w-full text-center tracking-widest text-lg font-bold h-11 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-500"
            />
            {managerPinError && <p className="text-xs text-rose-600 font-semibold mt-1.5">{managerPinError}</p>}
          </div>

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={() => {
                setShowManagerPinModal(false);
                setManagerPinInput("");
                setManagerPinError("");
                setManagerPinAction(null);
              }}
              className="px-4 py-2 rounded-lg text-xs font-semibold text-slate-600 hover:bg-slate-100 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleManagerPinSubmit}
              className="px-5 py-2 rounded-lg text-xs font-bold text-white bg-sky-600 hover:bg-sky-700 shadow-sm cursor-pointer"
            >
              Authorize & Proceed
            </button>
          </div>
        </div>
      </CustomModal>
    </div>
  );
}
