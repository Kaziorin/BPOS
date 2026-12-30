"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { ReceiptModal } from "../../retail-pos/ReceiptModal";
import { UniversalInvoiceModal } from "@/components/invoices/UniversalInvoiceModal";
import type { PaymentLine, SaleResult } from "../../retail-pos/pos-types";
import { isOnline } from "@/lib/offline/db";
import { syncManager } from "@/lib/offline/sync";
import { publishCart } from "@/lib/customer-display";
import {
  fetchAllProducts,
  fetchProductsPage,
  fetchBatches,
  applyBatchStock,
  fetchRegisterContext,
  groupBatchesByProduct,
  daysUntilExpiry,
  expiryBadge,
  type RegisterProduct,
  type RegisterContext,
  type BatchRow,
} from "@/lib/catalog";
import {
  CustomModal,
  CustomButton,
  ConfirmModal,
  CustomPromptModal,
  CustomBadge,
} from "@/components/custom";
import { cn } from "@/lib/cn";
import { useBarcodeScanner, playScanErrorBeep } from "@/lib/useBarcodeScanner";

import {
  PharmacyPOSLeftPanel,
  type PharmaCat,
  type GridFilter,
  type SortBy,
} from "@/components/pharmacy/PharmacyPOSLeftPanel";
import {
  PharmacyPOSRightPanel,
  type RxCartItem,
  type PayMethod,
  PAY_METHODS,
} from "@/components/pharmacy/PharmacyPOSRightPanel";
import { PharmacyPOSFooter } from "@/components/pharmacy/PharmacyPOSFooter";
import {
  SalesHistoryPanel,
  PrescriptionModal,
  AddDoctorModal,
  LoyaltyModal,
  QuickReturnModal,
  AddCustomerModal,
  AdvancedFilterPanel,
  PosToast,
  GenericAlternativesModal,
  HardwareSettingsModal,
  PaymentCheckoutModal,
  PharmacyPOSHeldBillsModal,
  DEFAULT_HARDWARE_CONFIG,
  type HardwareConfig,
  type NotificationItem,
  type CheckoutPayMethod,
} from "@/components/pharmacy/PharmacyPOSModals";
import { getCurrencySymbol } from "@/lib/format";

// ─── Toast type ──────────────────────────────────────────────────────────────
interface ToastState {
  message: string;
  type: "success" | "error" | "info";
  key: number;
}

// ─── Advanced filter state ────────────────────────────────────────────────────
interface AdvFilter {
  minPrice: number;
  maxPrice: number;
  brand: string;
  inStockOnly: boolean;
}

export default function PharmacyPOSPage() {
  const { user } = useAuth();

  // ─── Core state ─────────────────────────────────────────────────────────
  const [ctx, setCtx] = useState<RegisterContext>({ branch: null, warehouse: null, currency: "BDT" });
  const [products, setProducts] = useState<RegisterProduct[]>([]);
  const [categoriesList, setCategoriesList] = useState<{ id: string; name: string }[]>([]);
  const [batches, setBatches] = useState<BatchRow[]>([]);
  const [customers, setCustomers] = useState<{ id: string; name: string; phone: string | null }[]>([]);
  const [customerId, setCustomerId] = useState<string>(() => {
    if (typeof window === "undefined") return "";
    try { return localStorage.getItem("bpos_pharmacy_customer") || ""; } catch { return ""; }
  });
  const [cart, setCart] = useState<RxCartItem[]>(() => {
    if (typeof window === "undefined") return [];
    try {
      const saved = localStorage.getItem("bpos_pharmacy_cart");
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });
  const [payments, setPayments] = useState<PaymentLine[]>([{ method: "CASH", amount: 0 }]);
  const [payMethod, setPayMethod] = useState<PayMethod>(() => {
    if (typeof window === "undefined") return "CASH";
    try { return (localStorage.getItem("bpos_pharmacy_pay_method") as PayMethod) || "CASH"; } catch { return "CASH"; }
  });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<SaleResult | null>(null);
  const [online, setOnline] = useState(true);
  const [note, setNote] = useState<string>(() => {
    if (typeof window === "undefined") return "";
    try { return localStorage.getItem("bpos_pharmacy_note") || ""; } catch { return ""; }
  });
  const [discountTotal, setDiscountTotal] = useState<number>(() => {
    if (typeof window === "undefined") return 0;
    try { return Number(localStorage.getItem("bpos_pharmacy_discount_total")) || 0; } catch { return 0; }
  });
  const [discountInput, setDiscountInput] = useState<string>(() => {
    if (typeof window === "undefined") return "";
    try { return localStorage.getItem("bpos_pharmacy_discount_input") || ""; } catch { return ""; }
  });
  const [discountApplied, setDiscountApplied] = useState<boolean>(() => {
    if (typeof window === "undefined") return false;
    try { return localStorage.getItem("bpos_pharmacy_discount_applied") === "true"; } catch { return false; }
  });
  const [rxMode, setRxMode] = useState<boolean>(() => {
    if (typeof window === "undefined") return true;
    try { return localStorage.getItem("bpos_rx_mode") !== "false"; } catch { return true; }
  });
  const [now, setNow] = useState(() => new Date());
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    if (typeof window === "undefined") return false;
    try { return localStorage.getItem("bpos_dark_mode") === "true"; } catch { return false; }
  });
  const [hardwareOpen, setHardwareOpen] = useState(false);
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [hardwareConfig, setHardwareConfig] = useState<HardwareConfig>(() => {
    if (typeof window === "undefined") return DEFAULT_HARDWARE_CONFIG;
    try {
      const saved = localStorage.getItem("bpos_hardware_config");
      return saved ? JSON.parse(saved) : DEFAULT_HARDWARE_CONFIG;
    } catch {
      return DEFAULT_HARDWARE_CONFIG;
    }
  });

  // ─── Notifications state ──────────────────────────────────────────────────
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);

  // ─── Search / filter ────────────────────────────────────────────────────
  const [search, setSearch] = useState("");
  const [catSearch, setCatSearch] = useState("");
  const [category, setCategory] = useState<PharmaCat>("All");
  const [gridFilter, setGridFilter] = useState<GridFilter>("All Medicines");
  const [sortBy, setSortBy] = useState<SortBy>("name-asc");
  const [advFilter, setAdvFilter] = useState<AdvFilter>({ minPrice: 0, maxPrice: Infinity, brand: "", inStockOnly: false });
  const [currentPage, setCurrentPage] = useState(1);
  const [totalProducts, setTotalProducts] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const searchRef = useRef<HTMLInputElement>(null);

  // ─── Held bills ─────────────────────────────────────────────────────────
  const [heldBills, setHeldBills] = useState<{ id: string; items: RxCartItem[]; discountTotal: number; note: string; createdAt?: number }[]>(() => {
    if (typeof window === "undefined") return [];
    try {
      const saved = localStorage.getItem("bpos_pharmacy_held_bills");
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  // ─── FEFO batch picker ────────────────────────────────────────────────────
  const [pickerFor, setPickerFor] = useState<RegisterProduct | null>(null);
  const [pickerBatch, setPickerBatch] = useState<BatchRow | null>(null);

  // ─── Modal open state ─────────────────────────────────────────────────────
  const [salesHistoryOpen, setSalesHistoryOpen] = useState(false);
  const [prescriptionOpen, setPrescriptionOpen] = useState(false);
  const [addDoctorOpen, setAddDoctorOpen] = useState(false);
  const [loyaltyOpen, setLoyaltyOpen] = useState(false);
  const [returnOpen, setReturnOpen] = useState(false);
  const [heldBillsOpen, setHeldBillsOpen] = useState(false);
  const [addCustomerOpen, setAddCustomerOpen] = useState(false);
  const [advFilterOpen, setAdvFilterOpen] = useState(false);
  const [genericsOpen, setGenericsOpen] = useState(false);

  // ─── Confirm & Prompt modal states ─────────────────────────────────────────
  const [clearCartConfirmOpen, setClearCartConfirmOpen] = useState(false);
  const [deleteHeldBillId, setDeleteHeldBillId] = useState<string | null>(null);
  const [notePromptOpen, setNotePromptOpen] = useState(false);

  // ─── Last added product (for generic alternative banner) ──────────────────
  const [lastAddedProduct, setLastAddedProduct] = useState<RegisterProduct | null>(null);

  // ─── Toast ────────────────────────────────────────────────────────────────
  const [toast, setToast] = useState<ToastState | null>(null);
  function showToast(message: string, type: "success" | "error" | "info" = "success") {
    setToast({ message, type, key: Date.now() });
  }

  // ─── Dark Mode Document Class Sync ───────────────────────────────────────
  useEffect(() => {
    if (darkMode) {
      document.documentElement.classList.add("dark");
    } else {
      document.documentElement.classList.remove("dark");
    }
  }, [darkMode]);

  // ─── Fullscreen ───────────────────────────────────────────────────────────
  const [isFullscreen, setIsFullscreen] = useState(false);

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

  // ─── Dynamic Notifications Generator ─────────────────────────────────────
  useEffect(() => {
    const list: NotificationItem[] = [];
    const lowStock = products.filter((p) => (p.stockQty ?? 0) > 0 && (p.stockQty ?? 0) <= 15);
    if (lowStock.length > 0) {
      list.push({
        id: "low-stock",
        type: "warning",
        title: "Low Stock Alert",
        body: `${lowStock[0].name} — only ${lowStock[0].stockQty} units left`,
        time: "Just now",
        read: false,
      });
    }
    const nowMs = now.getTime();
    const thirtyDaysMs = 30 * 24 * 60 * 60 * 1000;
    const expiringBatch = batches.find((b) => b.expiryDate && new Date(b.expiryDate).getTime() - nowMs <= thirtyDaysMs && Number(b.qty || 0) > 0);
    if (expiringBatch) {
      list.push({
        id: "expiry-alert",
        type: "error",
        title: "Expiry Warning",
        body: `${expiringBatch.product?.name || "Medicine"} — batch expiring within 30 days`,
        time: "Just now",
        read: false,
      });
    }
    list.push({
      id: "sync-status",
      type: "info",
      title: "Sync Status",
      body: online ? "Live backend synchronization active" : "Offline mode — sales cached locally",
      time: "10 min ago",
      read: true,
    });
    setNotifications(list);
  }, [products, online]);

  // ─── Effects ──────────────────────────────────────────────────────────────
  useEffect(() => {
    setOnline(isOnline());
    const on = () => setOnline(true);
    const off = () => setOnline(false);
    window.addEventListener("online", on);
    window.addEventListener("offline", off);
    return () => {
      window.removeEventListener("online", on);
      window.removeEventListener("offline", off);
    };
  }, []);

  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 30_000);
    return () => clearInterval(t);
  }, []);

  // ─── LocalStorage Persistence ──────────────────────────────────────────────
  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      if (cart.length > 0) {
        localStorage.setItem("bpos_pharmacy_cart", JSON.stringify(cart));
      } else {
        localStorage.removeItem("bpos_pharmacy_cart");
      }
      if (customerId) {
        localStorage.setItem("bpos_pharmacy_customer", customerId);
      } else {
        localStorage.removeItem("bpos_pharmacy_customer");
      }
      if (note) {
        localStorage.setItem("bpos_pharmacy_note", note);
      } else {
        localStorage.removeItem("bpos_pharmacy_note");
      }
      if (payMethod) {
        localStorage.setItem("bpos_pharmacy_pay_method", payMethod);
      }
      if (discountTotal > 0) {
        localStorage.setItem("bpos_pharmacy_discount_total", discountTotal.toString());
      } else {
        localStorage.removeItem("bpos_pharmacy_discount_total");
      }
      if (discountInput) {
        localStorage.setItem("bpos_pharmacy_discount_input", discountInput);
      } else {
        localStorage.removeItem("bpos_pharmacy_discount_input");
      }
      localStorage.setItem("bpos_pharmacy_discount_applied", discountApplied ? "true" : "false");
      if (heldBills.length > 0) {
        localStorage.setItem("bpos_pharmacy_held_bills", JSON.stringify(heldBills));
      } else {
        localStorage.removeItem("bpos_pharmacy_held_bills");
      }
    } catch {}
  }, [cart, customerId, note, payMethod, discountTotal, discountInput, discountApplied, heldBills]);

  const loadData = useCallback(async () => {
    try {
      const [c, prods, bts, catRes] = await Promise.all([
        fetchRegisterContext().catch((err) => {
          console.warn("Failed to fetch register context", err);
          return { branch: null, warehouse: null, currency: "BDT" };
        }),
        fetchAllProducts().catch(() => []),
        fetchBatches().catch(() => []),
        api.get<any>("/api/v1/categories").catch(() => ({ data: [] })),
      ]);
      setCtx(c);
      setBatches(bts);
      const stocked = applyBatchStock(prods, bts);
      const NON_PHARMA_PREFIXES = [
        "RET-", "WH-", "WHS-", "WHL-", "WS-", "BULK-", "FR-", "RST-", "RES-",
        "BAK-", "MFG-", "SAL-", "SLN-", "REP-", "RPR-", "LAB-", "BUR-", "TEST-",
      ];
      const NON_PHARMA_EXACT = new Set(["JEANS", "HNS", "LAY", "COKE", "WTR", "MILK", "FRT"]);
      const pharmaOnly = stocked.filter((p) => {
        const sku = String(p.sku || "").trim().toUpperCase();
        if (NON_PHARMA_EXACT.has(sku)) return false;
        if (NON_PHARMA_PREFIXES.some((pfx) => sku.startsWith(pfx))) return false;
        const text = `${sku} ${p.name || ""} ${p.categoryName || ""} ${p.genericName || ""}`.toLowerCase();
        return (
          sku.startsWith("PHM-") ||
          sku.startsWith("PH-") ||
          sku.startsWith("MED-") ||
          sku.startsWith("RX-") ||
          Boolean(p.genericName) ||
          /pharma|medicine|antibiotic|tablet|capsule|syrup|drop|ointment|cream|inhaler|vitamin|first aid|paracetamol|amox|omeprazole|insulin|bandage|antiseptic|dettol|saline|pain|fever/.test(text)
        );
      });
      const finalProducts = pharmaOnly.length > 0 ? pharmaOnly : stocked;
      setProducts(finalProducts);
      const pharmaCatNames = new Set(finalProducts.map((p) => String(p.categoryName || "").toLowerCase()).filter(Boolean));
      const rawCats = Array.isArray(catRes?.data) ? catRes.data : Array.isArray(catRes) ? catRes : [];
      setCategoriesList(
        rawCats
          .filter((ct: any) => ct && ct.id && ct.name)
          .filter((ct: any) =>
            pharmaCatNames.size === 0 ||
            pharmaCatNames.has(String(ct.name).toLowerCase())
          )
          .map((ct: any) => ({ id: String(ct.id), name: String(ct.name) }))
      );
    } catch {
      setProducts([]);
    }
    try {
      const res = await api.get<any>("/api/v1/customers?limit=500");
      const list = res.data ?? (Array.isArray(res) ? res : res?.data || []);
      let localCusts: any[] = [];
      try {
        const raw = localStorage.getItem("bpos_custom_customers");
        if (raw) localCusts = JSON.parse(raw);
      } catch {}

      const mergedMap = new Map();
      (Array.isArray(list) ? list : []).forEach((c: any) => {
        if (c && c.id) mergedMap.set(c.id, { id: c.id, name: c.name, phone: c.phone || null, address: c.address || null });
      });
      localCusts.forEach((c: any) => {
        if (c && c.id) mergedMap.set(c.id, c);
      });
      setCustomers(Array.from(mergedMap.values()));
    } catch {
      let localCusts: any[] = [];
      try {
        const raw = localStorage.getItem("bpos_custom_customers");
        if (raw) localCusts = JSON.parse(raw);
      } catch {}
      setCustomers(localCusts);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Reset to page 1 when server-side filters change
  useEffect(() => {
    setCurrentPage(1);
  }, [search, category, sortBy, gridFilter]);

  // Server-side pagination fetch (20 products per page)
  useEffect(() => {
    let cancelled = false;
    const timer = setTimeout(async () => {
      try {
        const res = await fetchProductsPage({
          page: currentPage,
          limit: 20,
          search,
          categoryId: category !== "All" ? category : "",
          vertical: "pharmacy",
          sortBy,
        });
        if (cancelled) return;
        const stocked = applyBatchStock(res.products, batches);
        setProducts(stocked);
        setTotalProducts(res.total);
        setTotalPages(res.totalPages);
      } catch {
        // fallback handled by initial loadData
      }
    }, search ? 220 : 0);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [currentPage, search, category, sortBy, batches]);

  const byProduct = useMemo(() => groupBatchesByProduct(batches), [batches]);

  // ─── Product filtering ────────────────────────────────────────────────────
  const visibleProducts = useMemo(() => {
    const term = search.trim().toLowerCase();
    const selectedCatObj = categoriesList.find((c) => c.id === category);
    const nowMs = now.getTime();
    const thirtyDaysMs = 30 * 24 * 60 * 60 * 1000;
    const expiringProductIds = new Set(
      batches
        .filter((b) => b.expiryDate && new Date(b.expiryDate).getTime() - nowMs <= thirtyDaysMs && Number(b.qty || 0) > 0)
        .map((b) => b.product?.id)
        .filter(Boolean)
    );

    let list = products.filter((p) => {
      if (category !== "All") {
        const pCatId = (p as any).categoryId;
        const matchId = pCatId && pCatId === category;
        const matchName =
          selectedCatObj &&
          (p.categoryName || "").trim().toLowerCase() === selectedCatObj.name.trim().toLowerCase();
        if (!matchId && !matchName) return false;
      }
      if (!term) return true;
      return (
        p.name.toLowerCase().includes(term) ||
        p.sku.toLowerCase().includes(term) ||
        (p.brandName && p.brandName.toLowerCase().includes(term)) ||
        (p.genericName && p.genericName.toLowerCase().includes(term)) ||
        (p.barcode && p.barcode === search.trim())
      );
    });

    // Grid filters
    if (gridFilter === "Popular") list = [...list].sort((a, b) => (b.stockQty ?? 0) - (a.stockQty ?? 0));
    else if (gridFilter === "Low Stock") list = list.filter((p) => (p.stockQty ?? 0) > 0 && (p.stockQty ?? 0) <= 15);
    else if (gridFilter === "Expiring Soon") list = list.filter((p) => expiringProductIds.has(p.id));
    else if (gridFilter === "Prescription Required") list = list.filter((p) => /rx|prescription/i.test(p.categoryName || p.name));
    else if (gridFilter === "Generic Available") list = list.filter((p) => Boolean(p.genericName));

    // Advanced filters
    if (advFilter.inStockOnly) list = list.filter((p) => (p.stockQty ?? 0) > 0);
    if (advFilter.brand) list = list.filter((p) => (p.brandName || "").toLowerCase().includes(advFilter.brand.toLowerCase()));
    if (advFilter.minPrice > 0) list = list.filter((p) => p.sellingPrice >= advFilter.minPrice);
    if (advFilter.maxPrice !== Infinity) list = list.filter((p) => p.sellingPrice <= advFilter.maxPrice);

    // Sort
    if (sortBy === "name-asc") list = [...list].sort((a, b) => a.name.localeCompare(b.name));
    else if (sortBy === "name-desc") list = [...list].sort((a, b) => b.name.localeCompare(a.name));
    else if (sortBy === "price-asc") list = [...list].sort((a, b) => a.sellingPrice - b.sellingPrice);
    else if (sortBy === "price-desc") list = [...list].sort((a, b) => b.sellingPrice - a.sellingPrice);
    else if (sortBy === "stock") list = [...list].sort((a, b) => (b.stockQty ?? 0) - (a.stockQty ?? 0));

    return list;
  }, [products, categoriesList, batches, now, search, category, gridFilter, sortBy, advFilter]);

  // ─── Generic alternatives for lastAddedProduct ────────────────────────────
  const genericAlternatives = useMemo(() => {
    if (!lastAddedProduct) return [];
    // If genericName is known, find medicines with the identical genericName
    const targetGen = (lastAddedProduct.genericName || "").toLowerCase().trim();
    if (targetGen) {
      const match = products.filter((p) =>
        p.id !== lastAddedProduct.id &&
        (p.genericName || "").toLowerCase().trim() === targetGen &&
        (p.stockQty ?? 0) > 0
      );
      if (match.length > 0) {
        return match.sort((a, b) => a.sellingPrice - b.sellingPrice);
      }
    }

    // Fallback: Extract first meaningful word(s) from the product name (the drug name)
    const baseName = lastAddedProduct.name
      .toLowerCase()
      .replace(/\d+mg|\d+ml|\d+mcg|tablet|capsule|syrup|injection|cream|ointment|drop/gi, "")
      .trim()
      .split(/\s+/)[0];
    if (!baseName || baseName.length < 3) return [];

    return products.filter((p) =>
      p.id !== lastAddedProduct.id &&
      p.name.toLowerCase().includes(baseName) &&
      (p.stockQty ?? 0) > 0
    ).sort((a, b) => a.sellingPrice - b.sellingPrice);
  }, [lastAddedProduct, products]);

  // ─── Totals ───────────────────────────────────────────────────────────────
  const subtotal = useMemo(() => cart.reduce((s, i) => s + i.qty * i.unitPrice, 0), [cart]);
  const lineDiscountSum = useMemo(() => cart.reduce((s, i) => s + i.discountAmount, 0), [cart]);
  const totalDiscount = lineDiscountSum + discountTotal;
  const afterDiscount = Math.max(subtotal - totalDiscount, 0);
  const vatAmount = +(afterDiscount * 0.15).toFixed(2);
  const total = Math.max(afterDiscount + vatAmount, 0);
  const itemCount = cart.reduce((s, i) => s + i.qty, 0);

  useEffect(() => {
    const method = PAY_METHODS.find((m) => m.id === payMethod)?.id ?? "CASH";
    setPayments([{ method, amount: total }]);
  }, [total, payMethod]);

  // ─── Publish live cart to Patient Display bridge ────────────────────────────
  useEffect(() => {
    const selectedCust = customers.find((c) => c.id === customerId);
    publishCart({
      updatedAt: Date.now(),
      lines: cart.map((i) => ({
        name: i.name,
        qty: i.qty,
        unitPrice: i.unitPrice,
        discountAmount: i.discountAmount,
        category: i.unitLabel || "Medicine",
        uom: i.batchNo ? `Batch: ${i.batchNo}` : undefined,
        sku: i.sku,
        image: i.imageUrl || undefined,
      })),
      subtotal,
      discountTotal: totalDiscount,
      taxTotal: vatAmount,
      total,
      status: result ? "PAID" : cart.length > 0 ? "ACTIVE" : "IDLE",
      customerName: selectedCust?.name || "Walk-in Patient",
      merchantName: ctx.branch?.name || "MediCare Central Pharmacy",
      cashierName: user?.name || user?.email || "Pharmacist",
      laneNo: "Rx Counter 01",
      invoiceNo: result?.saleId ? `INV-${result.saleId.slice(0, 8).toUpperCase()}` : undefined,
    });
  }, [cart, subtotal, totalDiscount, vatAmount, total, customerId, customers, result, ctx.branch?.name, user?.name, user?.email]);

  // ─── Keyboard shortcuts ────────────────────────────────────────────────────
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement || e.target instanceof HTMLSelectElement) {
        if (!["F1", "F2", "F3", "F6", "F8"].includes(e.key)) return;
      }
      if (e.key === "F1") { e.preventDefault(); void confirmSale(); }
      if (e.key === "F2" || e.key === "F3") { e.preventDefault(); searchRef.current?.focus(); }
      if (e.key === "F6") { e.preventDefault(); holdBill(); }
      if (e.key === "F8") { e.preventDefault(); if (heldBills.length > 0) setHeldBillsOpen(true); }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cart, total, submitting]);

  // ─── Cart helpers ─────────────────────────────────────────────────────────
  function calcLine(item: RxCartItem): RxCartItem {
    return { ...item, lineTotal: item.qty * item.unitPrice - item.discountAmount };
  }

  function tapProduct(p: RegisterProduct) {
    const list = byProduct.get(p.id) ?? [];
    const usable = list.filter((b) => Number(b.qty || 0) > 0);
    if (usable.length > 1) {
      setPickerFor(p);
      setPickerBatch(usable[0]);
      return;
    }
    addToCart(p, usable[0] ?? null);
    // Track for generic banner
    setLastAddedProduct(p);
  }

  useBarcodeScanner({
    enabled: hardwareConfig.barcodeScanner && !checkoutOpen && !prescriptionOpen && !pickerFor,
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
        tapProduct(match);
      } else {
        try {
          const res: any = await api.get("/products", { params: { search: code, limit: 1, vertical: "pharmacy", status: "ACTIVE" } });
          const raw = res?.data || res;
          const fetched = Array.isArray(raw) ? raw[0] : null;
          if (fetched) {
            tapProduct(fetched);
          } else {
            playScanErrorBeep();
            alert(`Medicine barcode "${code}" not found.`);
          }
        } catch {
          playScanErrorBeep();
          alert(`Medicine barcode "${code}" not found.`);
        }
      }
    },
  });

  function addToCart(p: RegisterProduct, batch: BatchRow | null) {
    setCart((prev) => {
      const idx = prev.findIndex((i) => i.productId === p.id && (i.batchNo ?? null) === (batch?.batchNo ?? null));
      if (idx >= 0) {
        const updated = [...prev];
        updated[idx] = calcLine({ ...updated[idx], qty: updated[idx].qty + 1 });
        return updated;
      }
      return [
        ...prev,
        calcLine({
          productId: p.id,
          variantId: null,
          name: p.name,
          sku: p.sku,
          qty: 1,
          unitPrice: p.sellingPrice,
          discountAmount: 0,
          lineTotal: p.sellingPrice,
          batchNo: batch?.batchNo ?? null,
          expiryDate: batch?.expiryDate ?? null,
          imageUrl: p.imageUrl,
          unitLabel: p.unit || "Unit",
          stockQty: p.stockQty ?? 50,
          genericName: p.genericName ?? null,
        }),
      ];
    });
    setSearch("");
    searchRef.current?.focus();
  }

  function onQty(idx: number, qty: number) {
    if (qty <= 0) {
      setCart((prev) => prev.filter((_, i) => i !== idx));
      return;
    }
    setCart((prev) => prev.map((item, i) => (i === idx ? calcLine({ ...item, qty }) : item)));
  }

  function onRemove(idx: number) {
    setCart((prev) => prev.filter((_, i) => i !== idx));
  }

  function handleSearchKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === "Enter" && search.trim()) {
      const match = products.find((p) => (p.barcode && p.barcode === search.trim()) || p.sku === search.trim());
      if (match) { tapProduct(match); return; }
      if (visibleProducts.length === 1) tapProduct(visibleProducts[0]);
    }
  }

  // ─── Discount ─────────────────────────────────────────────────────────────
  function applyDiscount() {
    const val = Number(discountInput) || 0;
    if (val <= 0) {
      setDiscountTotal(0);
      setDiscountApplied(false);
      return;
    }
    const discountAmt = Math.min((subtotal * val) / 100, subtotal);
    setDiscountTotal(discountAmt);
    setDiscountApplied(true);
    showToast(`${val}% discount applied — ${getCurrencySymbol()}${discountAmt.toFixed(2)} off`, "success");
  }

  useEffect(() => {
    try {
      const resumeHoldId = localStorage.getItem("bpos_resume_hold_id");
      const rawCart = localStorage.getItem("bpos_general_cart");
      if (resumeHoldId && rawCart) {
        const parsed = JSON.parse(rawCart);
        if (Array.isArray(parsed) && parsed.length > 0) {
          setCart(parsed.map((it: any) => ({
            productId: String(it.productId || it.id || ""),
            name: String(it.name || "Medicine"),
            sku: String(it.sku || ""),
            qty: Number(it.qty || 1),
            unitPrice: Number(it.unitPrice || it.price || 0),
            discountAmount: Number(it.discountAmount || 0),
            lineTotal: Number(it.lineTotal ?? Number(it.qty || 1) * Number(it.unitPrice || it.price || 0)),
          })));
          showToast("Held bill resumed", "info");
        }
        localStorage.removeItem("bpos_resume_hold_id");
        localStorage.removeItem("bpos_general_cart");
      }
    } catch {}
  }, []);

  // ─── Hold Bill ────────────────────────────────────────────────────────────
  function holdBill() {
    if (cart.length === 0) return;
    const holdId = crypto.randomUUID();
    const snapshot = [...cart];
    setHeldBills((prev) => [...prev, { id: holdId, items: snapshot, discountTotal, note, createdAt: Date.now() }]);
    api.post("/api/v1/pos/holds", {
      holdRef: `RX-${holdId.slice(0, 6).toUpperCase()}`,
      terminalMode: "PHARMACY",
      items: snapshot,
      customerId: customerId || null,
      subtotal: snapshot.reduce((acc, i) => acc + Number(i.lineTotal || 0), 0),
      total,
      notes: note || "Pharmacy Rx Hold",
    }).catch(() => {});
    setCart([]);
    setDiscountTotal(0);
    setDiscountApplied(false);
    setDiscountInput("");
    setNote("");
    showToast("Bill held successfully", "info");
  }

  function handleResumeHeldBill(id: string) {
    const index = heldBills.findIndex((b) => b.id === id);
    if (index === -1) return;
    const bill = heldBills[index];
    setCart(bill.items);
    setDiscountTotal(bill.discountTotal);
    setNote(bill.note);
    setDiscountApplied(bill.discountTotal > 0);
    setHeldBills((prev) => prev.filter((_, i) => i !== index));
    setHeldBillsOpen(false);
    showToast("Held bill resumed", "info");
  }

  function handleRemoveHeldBill(id: string) {
    setHeldBills((prev) => prev.filter((b) => b.id !== id));
    showToast("Held bill removed", "info");
  }

  // ─── Sale ─────────────────────────────────────────────────────────────────
  async function confirmSale(tenderedAmount?: number) {
    if (cart.length === 0 || submitting) return;
    setError(null);
    setSubmitting(true);
    try {
      const paidAmt = (tenderedAmount !== undefined && tenderedAmount > 0) ? tenderedAmount : total;
      const finalPayments = payments.map(p => 
        ({ ...p, amount: (tenderedAmount !== undefined && tenderedAmount > 0) ? tenderedAmount : (p.amount === 0 ? total : p.amount) })
      );

      let saleRes: SaleResult | null = null;

      if (online) {
        try {
          const res: any = await api.post("/api/v1/pos/confirm", {
            branchId: ctx.branch?.id || null,
            warehouseId: ctx.warehouse?.id || null,
            customerId: customerId || null,
            items: cart.map((i) => ({
              productId: i.productId,
              name: i.name,
              qty: i.qty,
              unitPrice: i.unitPrice,
              discountAmount: i.discountAmount,
              batchNo: i.batchNo ?? null,
            })),
            payments: finalPayments,
            discountTotal,
            note,
          });
          const apiData = res?.data ?? res;
          if (apiData && (apiData.saleId || apiData.id || apiData.invoiceNo)) {
            saleRes = {
              saleId: apiData.saleId || apiData.id,
              invoiceNo: apiData.invoiceNo,
              invoiceId: apiData.invoiceId || apiData.saleId || apiData.id,
              total: Number(apiData.total ?? total),
              paidTotal: Number(apiData.paidTotal ?? (paidAmt > total ? total : paidAmt)),
              dueTotal: Number(apiData.dueTotal ?? 0),
              tendered: Number(apiData.tenderedAmount ?? apiData.tendered ?? paidAmt),
              tenderedAmount: Number(apiData.tenderedAmount ?? apiData.tendered ?? paidAmt),
              change: Number(apiData.changeReturn ?? apiData.change ?? (paidAmt > total ? paidAmt - total : 0)),
              changeReturn: Number(apiData.changeReturn ?? apiData.change ?? (paidAmt > total ? paidAmt - total : 0)),
              taxTotal: Number(apiData.taxTotal ?? 0),
              paymentIds: apiData.paymentIds ?? [],
            } as any;
          }
        } catch (apiErr: any) {
          console.warn("Online sale confirm failed, falling back to local transaction generation", apiErr);
        }
      }

      if (!saleRes) {
        const saleId = crypto.randomUUID();
        if (ctx.branch?.id) {
          await syncManager.createOfflineTransaction({
            entityType: "SALE",
            entityId: saleId,
            branchId: ctx.branch.id,
            payload: {
              saleId,
              branchId: ctx.branch.id,
              warehouseId: ctx.warehouse?.id,
              customerId: customerId || null,
              items: cart.map((i) => ({
                productId: i.productId,
                name: i.name,
                qty: i.qty,
                unitPrice: i.unitPrice,
                discountAmount: i.discountAmount,
              })),
              payments: finalPayments,
              discountTotal,
              note,
            },
          });
        }
        saleRes = {
          saleId,
          invoiceNo: `INV-${Date.now().toString(36).toUpperCase()}`,
          invoiceId: crypto.randomUUID(),
          total,
          paidTotal: Number(paidAmt > total ? total : paidAmt),
          dueTotal: Math.max(total - paidAmt, 0),
          tendered: Number(paidAmt),
          tenderedAmount: Number(paidAmt),
          change: Math.max(paidAmt - total, 0),
          changeReturn: Math.max(paidAmt - total, 0),
          paymentIds: [],
        } as any;
      }

      setPayments(finalPayments);
      setResult(saleRes);
      // Do NOT resetSale() here; the ReceiptModal will call it when dismissed
    } catch (err: any) {
      setError(err.message || "Sale transaction failed");
    } finally {
      setSubmitting(false);
    }
  }

  function resetSale() {
    setCart([]);
    setCustomerId("");
    setDiscountTotal(0);
    setDiscountApplied(false);
    setDiscountInput("");
    setPayments([{ method: "CASH", amount: 0 }]);
    setPayMethod("CASH");
    setResult(null);
    setNote("");
    setError(null);
    try {
      localStorage.removeItem("bpos_pharmacy_cart");
      localStorage.removeItem("bpos_pharmacy_customer");
      localStorage.removeItem("bpos_pharmacy_note");
      localStorage.removeItem("bpos_pharmacy_discount_total");
      localStorage.removeItem("bpos_pharmacy_discount_input");
      localStorage.removeItem("bpos_pharmacy_discount_applied");
      localStorage.setItem("bpos_pharmacy_pay_method", "CASH");
    } catch {}
    searchRef.current?.focus();
  }

  // ─── Quick Actions (bottom 8 buttons) ────────────────────────────────────
  function handleQuickAction(actionId: string) {
    switch (actionId) {
      case "rx": setPrescriptionOpen(true); break;
      case "doctor": setAddDoctorOpen(true); break;
      case "refill": {
        if (heldBills.length > 0) setHeldBillsOpen(true);
        else showToast("No held bills to refill", "info");
        break;
      }
      case "loyalty": setLoyaltyOpen(true); break;
      case "note": setNotePromptOpen(true); break;
      case "return": setReturnOpen(true); break;
      case "sales-history": setSalesHistoryOpen(true); break;
      case "open-drawer": {
        showToast("Cash drawer opened!", "success");
        break;
      }
      // Header quick action pills
      case "scan-rx": setPrescriptionOpen(true); break;
      case "scan-barcode": searchRef.current?.focus(); break;
      case "quick-refill": {
        if (heldBills.length > 0) setHeldBillsOpen(true);
        else searchRef.current?.focus();
        break;
      }
      case "add-medicine": searchRef.current?.focus(); break;
      default: searchRef.current?.focus();
    }
  }

  // ─── Prescription attach ──────────────────────────────────────────────────
  function handleAttachPrescription(rxNo: string, doctorName: string, notes: string) {
    const rxNote = [rxNo && `Rx: ${rxNo}`, doctorName && `Dr: ${doctorName}`, notes && `Notes: ${notes}`].filter(Boolean).join(" | ");
    if (rxNote) setNote((n) => (n ? `${n} | ${rxNote}` : rxNote));
    showToast("Prescription attached to sale", "success");
  }

  // ─── Doctor save ──────────────────────────────────────────────────────────
  function handleSaveDoctor(doctor: { name: string; regNo: string; specialty: string }) {
    const doctorNote = `Dr: ${doctor.name}${doctor.regNo ? ` (${doctor.regNo})` : ""} — ${doctor.specialty}`;
    setNote((n) => (n ? `${n} | ${doctorNote}` : doctorNote));
    showToast(`Dr. ${doctor.name} added to sale`, "success");
  }

  // ─── Return ───────────────────────────────────────────────────────────────
  function handleReturn(returns: { productId: string; name: string; qty: number; unitPrice: number }[]) {
    setCart((prev) =>
      prev
        .map((item) => {
          const r = returns.find((x) => x.productId === item.productId);
          if (!r) return item;
          const newQty = item.qty - r.qty;
          if (newQty <= 0) return null;
          return calcLine({ ...item, qty: newQty });
        })
        .filter(Boolean) as RxCartItem[],
    );
    const totalRefund = returns.reduce((s, r) => s + r.qty * r.unitPrice, 0);
    showToast(`Return processed — ${getCurrencySymbol()}${totalRefund.toFixed(2)} refund`, "success");
  }

  // ─── Add Customer ─────────────────────────────────────────────────────────
  async function handleAddCustomer(customer: { id: string; name: string; phone: string | null; address?: string | null }) {
    setCustomers((prev) => [...prev, customer]);
    setCustomerId(customer.id);

    try {
      const raw = localStorage.getItem("bpos_custom_customers");
      const list = raw ? JSON.parse(raw) : [];
      localStorage.setItem("bpos_custom_customers", JSON.stringify([...list, customer]));
    } catch {}

    try {
      const res = await api.post<any>("/api/v1/customers", {
        name: customer.name,
        phone: customer.phone,
        address: customer.address,
      });
      if (res?.data?.id || res?.id) {
        const realId = res.data?.id || res.id;
        setCustomerId(realId);
        setCustomers((prev) => prev.map((c) => (c.id === customer.id ? { ...c, id: realId } : c)));
      }
    } catch (err) {
      console.warn("Could not save customer to backend API, saved locally", err);
    }

    showToast(`Customer "${customer.name}" added`, "success");
  }

  // ─── Loyalty redeem ───────────────────────────────────────────────────────
  function handleLoyaltyRedeem(points: number) {
    const discountAmt = points * 0.5;
    setDiscountTotal((prev) => prev + discountAmt);
    setDiscountApplied(true);
    showToast(`${points} loyalty points redeemed — ${getCurrencySymbol()}${discountAmt.toFixed(2)} off`, "success");
  }

  // ─── Misc ─────────────────────────────────────────────────────────────────
  const cashierName = user?.name || user?.email || "Ahmed R.";
  const timeStr = now.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  const dateStr = now.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric", weekday: "long" });

  if (result) {
    const activeCust = customers.find(c => c.id === customerId);
    return (
      <div className="mx-auto flex h-screen items-center justify-center max-w-md p-4">
        <ReceiptModal 
          result={result} 
          cart={cart} 
          payments={payments.map(p => p.amount === 0 ? { ...p, amount: total } : p)} 
          cashierName={cashierName}
          customerName={activeCust?.name || "Walk-in Retail Customer"}
          onNewSale={resetSale} 
        />
      </div>
    );
  }

  return (
    <div
      className={cn(
        "flex h-screen w-full flex-col overflow-hidden p-2 gap-2 select-none",
        darkMode
          ? "bg-gradient-to-br from-slate-950 via-[#01241e]/50 to-slate-950"
          : "bg-gradient-to-br from-[#f1f5f9] via-[#e6f7f4]/60 to-[#f1f5f9]",
      )}
      style={{ fontFamily: "var(--font-plus-jakarta), sans-serif" }}
    >
      {/* ═══ MAIN BODY ═══ */}
      <div className="flex min-h-0 flex-1 gap-2 overflow-hidden">
        {/* Left Card */}
        <div className={cn(
          "flex flex-1 min-w-0 flex-col overflow-hidden rounded-sm border shadow-2xs",
          darkMode ? "border-slate-800 bg-slate-900" : "border-slate-200 bg-white",
        )}>
          <PharmacyPOSLeftPanel
            search={search}
            setSearch={setSearch}
            searchRef={searchRef}
            category={category}
            setCategory={setCategory}
            categories={categoriesList}
            catSearch={catSearch}
            setCatSearch={setCatSearch}
            gridFilter={gridFilter}
            setGridFilter={setGridFilter}
            sortBy={sortBy}
            setSortBy={setSortBy}
            products={visibleProducts}
            currentPage={currentPage}
            totalPages={totalPages}
            totalProducts={totalProducts || visibleProducts.length}
            onPageChange={setCurrentPage}
            onTapProduct={tapProduct}
            onQuickAction={handleQuickAction}
            onCustomerClick={() => setAddCustomerOpen(true)}
            handleSearchKeyDown={handleSearchKeyDown}
            onAdvancedFilter={() => setAdvFilterOpen(true)}
            darkMode={darkMode}
            onToggleDarkMode={() => {
              setDarkMode((v) => {
                const next = !v;
                try { localStorage.setItem("bpos_dark_mode", String(next)); } catch {}
                return next;
              });
            }}
            rxMode={rxMode}
            onOpenHardwareSettings={() => setHardwareOpen(true)}
            lastAddedProduct={lastAddedProduct}
            genericAlternatives={genericAlternatives}
            onViewAlternatives={() => setGenericsOpen(true)}
            onToggleFullscreen={toggleFullscreen}
            isFullscreen={isFullscreen}
          />
        </div>

        {/* Right Card */}
        <div className={cn(
          "flex w-[395px] xl:w-[455px] 2xl:w-[480px] shrink-0 flex-col overflow-hidden rounded-sm border shadow-2xs",
          darkMode ? "border-slate-800 bg-slate-900" : "border-slate-200 bg-white",
        )}>
          <PharmacyPOSRightPanel
            rxMode={rxMode}
            setRxMode={(val) => {
              const next = typeof val === "function" ? val(rxMode) : val;
              setRxMode(next);
              try { localStorage.setItem("bpos_rx_mode", String(next)); } catch {}
              showToast(next ? "Rx Mode ON — Prescription safety active" : "Rx Mode OFF — OTC handling active", "info");
            }}
            cart={cart}
            itemCount={itemCount}
            subtotal={subtotal}
            totalDiscount={totalDiscount}
            vatAmount={vatAmount}
            total={total}
            customers={customers}
            customerId={customerId}
            setCustomerId={setCustomerId}
            discountInput={discountInput}
            setDiscountInput={setDiscountInput}
            applyDiscount={applyDiscount}
            discountApplied={discountApplied}
            note={note}
            setNote={setNote}
            payMethod={payMethod}
            setPayMethod={setPayMethod}
            onQty={onQty}
            onRemove={onRemove}
            onClearCart={() => setClearCartConfirmOpen(true)}
            holdBill={holdBill}
            onOpenCheckout={() => setCheckoutOpen(true)}
            submitting={submitting}
            error={error}
            cashierName={cashierName}
            terminalName="PC-01"
            onAddCustomer={() => setAddCustomerOpen(true)}
            notifications={notifications}
            onMarkAllReadNotifications={() => setNotifications((prev) => prev.map((n) => ({ ...n, read: true })))}
            onClearAllNotifications={() => setNotifications([])}
            onDismissNotification={(id) => setNotifications((prev) => prev.filter((n) => n.id !== id))}
            onOpenHardwareSettings={() => setHardwareOpen(true)}
            onFindGenerics={(productId) => {
              const prod = products.find((p) => p.id === productId);
              if (prod) {
                setLastAddedProduct(prod);
                setGenericsOpen(true);
              }
            }}
            darkMode={darkMode}
          />
        </div>
      </div>

      {/* ═══ FOOTER ═══ */}
      <div className={cn(
        "flex-none rounded-sm border shadow-2xs overflow-hidden",
        darkMode ? "border-slate-800 bg-slate-900" : "border-slate-200 bg-white",
      )}>
        <PharmacyPOSFooter
          timeStr={timeStr}
          dateStr={dateStr}
          cashierName={cashierName}
          terminalName="PC-01"
          online={online}
          lastBackupTime="11:30 AM"
          heldBillsCount={heldBills.length}
          onResumeHeldBill={() => setHeldBillsOpen(true)}
          onSalesHistory={() => setSalesHistoryOpen(true)}
          onOpenDrawer={() => showToast("Cash drawer opened!", "success")}
          darkMode={darkMode}
        />
      </div>

      {/* ═══ FEFO BATCH PICKER MODAL ═══ */}
      <CustomModal
        open={pickerFor !== null}
        onClose={() => setPickerFor(null)}
        title={pickerFor ? `Select batch — ${pickerFor.name}` : "Select batch"}
        subtitle="FEFO (First-Expiry-First-Out) batch selection"
        size="2xl"
        themeColor="teal"
        darkMode={darkMode}
      >
        {pickerFor && (
          <div className="space-y-3">
            <p className="rounded-sm bg-brand-50 dark:bg-teal-950/40 border border-brand-border dark:border-teal-900/60 px-3 py-2 text-xs text-brand-dark dark:text-brand-primary/60 font-semibold">
              FEFO — soonest-expiring batch is pre-selected.
            </p>
            {(byProduct.get(pickerFor.id) ?? [])
              .filter((b) => Number(b.qty || 0) > 0)
              .map((b, i) => {
                const d = daysUntilExpiry(b.expiryDate);
                const expired = d !== null && d < 0;
                const badge = expiryBadge(d);
                const selected = pickerBatch?.id === b.id;
                return (
                  <CustomButton
                    key={b.id}
                    variant={selected ? "primary" : "outline"}
                    themeColor={selected ? "teal" : undefined}
                    disabled={expired}
                    onClick={() => setPickerBatch(b)}
                    className={cn(
                      "w-full !justify-between items-center rounded-sm px-3.5 py-3 text-left transition disabled:opacity-40 h-auto",
                      selected ? "ring-1 ring-teal-200 dark:ring-teal-700" : "border-slate-100 dark:border-slate-700 hover:border-slate-200 dark:hover:border-slate-600 text-gray-600 dark:text-slate-200 bg-white dark:bg-slate-800/80"
                    )}
                  >
                    <div className="min-w-0 text-left">
                      <p className={cn("flex items-center gap-2 text-sm font-bold", selected ? "text-white" : "text-gray-600 dark:text-slate-100")}>
                        <span className="font-mono">{b.batchNo}</span>
                        {i === 0 && !expired && (
                          <CustomBadge tone="green">FEFO</CustomBadge>
                        )}
                      </p>
                      <p className={cn("mt-0.5 text-xs tabular-nums", selected ? "text-white/90" : "text-slate-400 dark:text-slate-400")}>{b.qty} units</p>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      {badge && <CustomBadge tone={expired ? "red" : d !== null && d <= 30 ? "amber" : "green"}>{badge.label}</CustomBadge>}
                    </div>
                  </CustomButton>
                );
              })}
            <div className="flex justify-end gap-2.5 pt-2 border-t border-slate-100 dark:border-slate-800">
              <CustomButton variant="danger" onClick={() => setPickerFor(null)}>Cancel</CustomButton>
              <CustomButton
                themeColor="teal"
                onClick={() => {
                  if (pickerFor && pickerBatch) {
                    addToCart(pickerFor, pickerBatch);
                    setLastAddedProduct(pickerFor);
                  }
                  setPickerFor(null);
                }}
              >
                Add selected batch
              </CustomButton>
            </div>
          </div>
        )}
      </CustomModal>

      {/* ═══ OTHER MODALS ═══ */}
      <PharmacyPOSHeldBillsModal
        open={heldBillsOpen}
        onClose={() => setHeldBillsOpen(false)}
        heldBills={heldBills}
        onResume={handleResumeHeldBill}
        onRemove={(id) => setDeleteHeldBillId(id)}
        darkMode={darkMode}
      />

      <SalesHistoryPanel open={salesHistoryOpen} onClose={() => setSalesHistoryOpen(false)} darkMode={darkMode} />

      <PrescriptionModal
        open={prescriptionOpen}
        onClose={() => setPrescriptionOpen(false)}
        onAttach={handleAttachPrescription}
        darkMode={darkMode}
      />

      <AddDoctorModal
        open={addDoctorOpen}
        onClose={() => setAddDoctorOpen(false)}
        onSave={handleSaveDoctor}
        darkMode={darkMode}
      />

      <LoyaltyModal
        open={loyaltyOpen}
        onClose={() => setLoyaltyOpen(false)}
        customerName={customers.find((c) => c.id === customerId)?.name ?? "Walk-in"}
        currentPoints={240}
        onRedeem={handleLoyaltyRedeem}
        darkMode={darkMode}
      />

      <QuickReturnModal
        open={returnOpen}
        onClose={() => setReturnOpen(false)}
        cart={cart}
        onReturn={handleReturn}
        darkMode={darkMode}
      />

      <AddCustomerModal
        open={addCustomerOpen}
        onClose={() => setAddCustomerOpen(false)}
        onSave={handleAddCustomer}
        customers={customers}
        selectedCustomerId={customerId}
        onSelectCustomer={(id) => setCustomerId(id)}
        darkMode={darkMode}
      />

      <AdvancedFilterPanel
        open={advFilterOpen}
        onClose={() => setAdvFilterOpen(false)}
        onApply={(f) => setAdvFilter(f)}
        darkMode={darkMode}
      />

      <GenericAlternativesModal
        open={genericsOpen}
        onClose={() => setGenericsOpen(false)}
        originalProduct={lastAddedProduct}
        alternatives={genericAlternatives}
        onSelectAlternative={(alt) => {
          tapProduct(alt);
          showToast(`✅ Added generic: ${alt.name}`, "success");
        }}
        darkMode={darkMode}
      />

      <HardwareSettingsModal
        open={hardwareOpen}
        onClose={() => setHardwareOpen(false)}
        config={hardwareConfig}
        onSaveConfig={(cfg) => {
          setHardwareConfig(cfg);
          try { localStorage.setItem("bpos_hardware_config", JSON.stringify(cfg)); } catch {}
          showToast("⚙️ Hardware settings saved successfully!", "success");
        }}
        darkMode={darkMode}
      />

      <PaymentCheckoutModal
        open={checkoutOpen}
        onClose={() => setCheckoutOpen(false)}
        total={total}
        subtotal={subtotal}
        totalDiscount={totalDiscount}
        vatAmount={vatAmount}
        itemCount={itemCount}
        customerName={customers.find((c) => c.id === customerId)?.name || "Walk-in"}
        cashierName={cashierName}
        payMethod={payMethod as CheckoutPayMethod}
        onChangePayMethod={(m) => setPayMethod(m as PayMethod)}
        onConfirm={(cashTendered, _printReceipt) => {
          setCheckoutOpen(false);
          void confirmSale(cashTendered);
        }}
        submitting={submitting}
        darkMode={darkMode}
      />

      {/* ═══ CONFIRM CLEAR CART MODAL ═══ */}
      <ConfirmModal
        open={clearCartConfirmOpen}
        onClose={() => setClearCartConfirmOpen(false)}
        onConfirm={() => {
          setCart([]);
          setClearCartConfirmOpen(false);
          showToast("Cart cleared", "info");
        }}
        title="Clear Pharmacy Cart"
        message="Are you sure you want to remove all medicines and reset the current cart?"
        type="DANGER"
        confirmText="Clear Cart"
        cancelText="Keep Items"
        darkMode={darkMode}
      />

      {/* ═══ CONFIRM DELETE HELD BILL MODAL ═══ */}
      <ConfirmModal
        open={deleteHeldBillId !== null}
        onClose={() => setDeleteHeldBillId(null)}
        onConfirm={() => {
          if (deleteHeldBillId) {
            handleRemoveHeldBill(deleteHeldBillId);
            setDeleteHeldBillId(null);
          }
        }}
        title="Delete Held Bill"
        message="Are you sure you want to remove this suspended transaction? This action cannot be undone."
        type="DANGER"
        confirmText="Delete"
        cancelText="Cancel"
        darkMode={darkMode}
      />

      {/* ═══ CUSTOM PROMPT MODAL FOR SALES NOTE ═══ */}
      <CustomPromptModal
        isOpen={notePromptOpen}
        onClose={() => setNotePromptOpen(false)}
        title="Dispensing Note / Instructions"
        description="Add prescription instructions, doctor remarks, or patient delivery notes"
        placeholder="e.g. 1+0+1 After meal, Dr. Karim prescription..."
        inputType="textarea"
        defaultValue={note}
        onSubmit={(val) => {
          setNote(val);
          showToast(val ? "Note updated" : "Note cleared", "info");
        }}
        darkMode={darkMode}
      />

      {/* ═══ TOAST ═══ */}
      {toast && (
        <PosToast
          key={toast.key}
          message={toast.message}
          type={toast.type}
          onClose={() => setToast(null)}
        />
      )}
    </div>
  );
}
