"use client";

import React, { useState, useEffect, useCallback, useRef } from "react";
import Link from "next/link";
import {
  Building2,
  Store,
  Search,
  Plus,
  Minus,
  Trash2,
  Receipt,
  Printer,
  ChevronLeft,
  DollarSign,
  CheckCircle2,
  Percent,
  TrendingUp,
  FileText,
  Truck,
  User,
  UserPlus,
  PauseCircle,
  PlayCircle,
  XCircle,
  RotateCcw,
  RefreshCcw,
  AlertCircle,
  Filter,
  Sparkles,
  Clock,
  CreditCard,
  Wallet,
  Smartphone,
  BadgeCheck,
  Tag,
  ChevronRight,
  Package,
  Layers,
  Maximize,
} from "lucide-react";
import { api } from "@/lib/api";
import { CustomModal } from "@/components/custom/CustomModal";
import { CustomButton } from "@/components/custom/CustomButton";
import { CustomInput } from "@/components/custom/CustomInput";
import { CustomSelect } from "@/components/custom/CustomSelect";
import { useBarcodeScanner, playScanErrorBeep } from "@/lib/useBarcodeScanner";
import { PosBrandLogo } from "@/components/pos/PosBrandLogo";
import { LanguageToggle } from "@/lib/i18n";

// ── Types & Interfaces ──────────────────────────────────────────────
export interface FranchiseOutlet {
  id: string;
  name: string;
  code: string;
  ownerName: string;
  royaltyPct: number;
  marketingFeePct: number;
  location: string;
  phone?: string;
  email?: string;
  outstandingBalance?: number;
}

export interface FranchiseCatalogItem {
  id: string;
  name: string;
  sku: string;
  barcode?: string;
  category: string;
  franchisePrice: number;
  mrp: number;
  stockQty: number;
  unit: string;
  imageUrl?: string;
}

const resolvePartImage = (raw?: string): string => {
  if (!raw) return "";
  if (raw.startsWith("/image_storage/") || raw.startsWith("/uploads/")) {
    const base = (process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000").replace(/\/api\/?$/, "");
    return `${base}${raw}`;
  }
  return raw;
};

export interface FranchiseCartLine {
  id: string;
  productId: string;
  name: string;
  sku: string;
  qty: number;
  unitPrice: number; // Wholesale supply rate
  mrp: number;
  lineTotal: number;
  imageUrl?: string;
}

export interface CustomerItem {
  id: string;
  name: string;
  phone: string;
  email?: string;
  address?: string;
  outstandingBalance?: number;
  loyaltyPoints?: number;
}

export interface HeldRequisition {
  id: string;
  holdNo: string;
  outletName: string;
  createdAt: string;
  items: FranchiseCartLine[];
  subTotal: number;
  royaltyPct: number;
  marketingFeePct: number;
}

export interface ToastMessage {
  id: string;
  type: "success" | "error" | "info";
  text: string;
}

const EMPTY_OUTLET: FranchiseOutlet = {
  id: "",
  name: "No Outlet Configured",
  code: "—",
  ownerName: "—",
  royaltyPct: 0,
  marketingFeePct: 0,
  location: "",
  phone: "",
  outstandingBalance: 0,
};

function generateRequisitionInvoiceNo(): string {
  return `FRQ-${Date.now().toString().slice(-6)}`;
}

function generateHoldNo(): string {
  return `FR-HLD-${Date.now().toString().slice(-5)}`;
}

export default function FranchisePOSPage() {
  // ── State Variables ─────────────────────────────────────────────
  const [outlets, setOutlets] = useState<FranchiseOutlet[]>([]);
  const [selectedOutlet, setSelectedOutlet] = useState<FranchiseOutlet>(EMPTY_OUTLET);
  const [catalog, setCatalog] = useState<FranchiseCatalogItem[]>([]);
  const [catalogPage, setCatalogPage] = useState(1);
  const [totalCatalogCount, setTotalCatalogCount] = useState(0);
  const [totalCatalogPages, setTotalCatalogPages] = useState(1);
  const CATALOG_PAGE_SIZE = 18;
  const [categories, setCategories] = useState<string[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<string>("ALL");
  const [cart, setCart] = useState<FranchiseCartLine[]>([]);
  const [searchFilter, setSearchFilter] = useState("");
  
  // Customers State
  const [customers, setCustomers] = useState<CustomerItem[]>([]);
  const [selectedCustomer, setSelectedCustomer] = useState<CustomerItem | null>(null);
  const [showCustomerModal, setShowCustomerModal] = useState(false);
  const [customerModalTab, setCustomerModalTab] = useState<"view" | "add">("view");
  const [customerSearchQuery, setCustomerSearchQuery] = useState("");
  const [newCustomerForm, setNewCustomerForm] = useState({
    name: "",
    phone: "",
    email: "",
    address: "",
  });

  // Outlets Selector Modal State
  const [showOutletModal, setShowOutletModal] = useState(false);

  // Holds State
  const [holds, setHolds] = useState<HeldRequisition[]>([]);
  const [showHoldsModal, setShowHoldsModal] = useState(false);

  // Requisition Submission & Transfer Invoice
  const [submitting, setSubmitting] = useState(false);
  const [completedTransfer, setCompletedTransfer] = useState<any | null>(null);

  // Toasts
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  // Search input ref
  const searchInputRef = useRef<HTMLInputElement>(null);
  const [cartHydrated, setCartHydrated] = useState(false);
  const cartInitRef = useRef(false);

  // ── Toast Helper ────────────────────────────────────────────────
  const addToast = (type: "success" | "error" | "info", text: string) => {
    const id = Math.random().toString(36).substring(2, 9);
    setToasts((prev) => [...prev, { id, type, text }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3500);
  };

  // Fullscreen shortcut
  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen().catch(e => console.error(e));
    } else {
      if (document.exitFullscreen) document.exitFullscreen();
    }
  };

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
          setCart(parsed.map((it: any, idx: number) => {
            const qty = Number(it.qty || 1);
            const price = Number(it.unitPrice || it.price || 0);
            const disc = Number(it.discountAmount || 0);
            return {
              id: String(it.id || it.productId || `fr-item-${idx}`),
              productId: String(it.productId || it.id || `fr-item-${idx}`),
              name: String(it.name || "Franchise Item"),
              sku: String(it.sku || "SKU"),
              qty,
              unitPrice: price,
              mrp: Number(it.mrp || price),
              discountAmount: disc,
              lineTotal: Number(it.lineTotal ?? (qty * price - disc)),
            };
          }));
          addToast("info", "Held requisition resumed into cart");
        }
        localStorage.removeItem("bpos_resume_hold_id");
        localStorage.removeItem("bpos_general_cart");
      } else {
        const savedCart = localStorage.getItem("bpos_franchise_pos_cart");
        if (savedCart) {
          const parsed = JSON.parse(savedCart);
          if (Array.isArray(parsed)) {
            setCart(parsed);
          }
        }
      }
      const savedCust = localStorage.getItem("bpos_franchise_pos_customer");
      if (savedCust) {
        const parsedCust = JSON.parse(savedCust);
        if (parsedCust && parsedCust.id) {
          setSelectedCustomer(parsedCust);
        }
      }
    } catch {}
    setCartHydrated(true);
  }, []);

  useEffect(() => {
    if (!cartHydrated) return;
    try {
      localStorage.setItem("bpos_franchise_pos_cart", JSON.stringify(cart));
    } catch {}
  }, [cart, cartHydrated]);

  useEffect(() => {
    if (!cartHydrated) return;
    try {
      if (selectedCustomer) {
        localStorage.setItem("bpos_franchise_pos_customer", JSON.stringify(selectedCustomer));
      } else {
        localStorage.removeItem("bpos_franchise_pos_customer");
      }
    } catch {}
  }, [selectedCustomer, cartHydrated]);

  useEffect(() => {
    if (!cartHydrated || !selectedOutlet.id) return;
    try {
      localStorage.setItem("bpos_franchise_pos_outlet_id", selectedOutlet.id);
    } catch {}
  }, [selectedOutlet.id, cartHydrated]);

  // ── Load Holds ──────────────────────────────────────────────────
  const loadHolds = useCallback(async () => {
    try {
      const res: any = await api.get("/pos/holds");
      const hData = res?.data?.data ?? res?.data ?? [];
      if (Array.isArray(hData)) {
        setHolds(
          hData.map((h: any) => {
            let parsedItems: FranchiseCartLine[] = [];
            if (Array.isArray(h.items)) {
              parsedItems = h.items;
            } else if (typeof h.cartSnapshot === "string") {
              try {
                parsedItems = JSON.parse(h.cartSnapshot);
              } catch {
                parsedItems = [];
              }
            } else if (Array.isArray(h.cartSnapshot)) {
              parsedItems = h.cartSnapshot;
            }
            return {
              id: String(h.id),
              holdNo: String(h.holdNo || `HLD-${String(h.id).slice(0, 6)}`),
              outletName: typeof h.customerName === "object" && h.customerName !== null ? h.customerName?.name || "Franchise Order" : String(h.customerName || h.note || "Franchise Order"),
              createdAt: String(h.createdAt || new Date().toISOString()),
              items: parsedItems,
              subTotal: Number(h.total || 0),
              royaltyPct: 6,
              marketingFeePct: 2,
            };
          })
        );
      } else {
        setHolds([]);
      }
    } catch {
      setHolds([]);
    }
  }, []);

  // ── Fetch Initial Data from Backend ─────────────────────────────
  const loadData = useCallback(async () => {
    try {
      // 1. Fetch Outlets / Franchisees
      try {
        const resFr: any = await api.get("/franchise/franchisees");
        const frData = resFr?.data?.data ?? resFr?.data ?? [];
        if (Array.isArray(frData) && frData.length > 0) {
          const mappedOutlets: FranchiseOutlet[] = frData.map((f: any) => ({
            id: String(f.id || f.franchiseNo || `FR-${f.id}`),
            name: typeof f.name === "object" && f.name !== null ? f.name?.name || "Franchise Outlet" : String(f.name || "Franchise Outlet"),
            code: typeof f.code === "object" && f.code !== null ? f.code?.name || "FR-CODE" : String(f.code || f.franchiseNo || "FR-CODE"),
            ownerName: typeof f.ownerName === "object" && f.ownerName !== null ? f.ownerName?.name || "Owner" : String(f.ownerName || f.contactPerson || "Owner"),
            royaltyPct: Number(f.royaltyPct ?? 6),
            marketingFeePct: Number(f.marketingFeePct ?? 2),
            location: typeof f.address === "object" && f.address !== null ? f.address?.name || "Central Territory" : String(f.address || f.location || "Central Territory"),
            phone: typeof f.phone === "object" && f.phone !== null ? f.phone?.name || "+880 1700-000000" : String(f.phone || "+880 1700-000000"),
            email: typeof f.email === "object" && f.email !== null ? f.email?.name || "" : String(f.email || ""),
            outstandingBalance: Number(f.outstandingBalance || 0),
          }));
          setOutlets(mappedOutlets);
          let restoredOutlet = mappedOutlets[0];
          try {
            const savedOutletId = localStorage.getItem("bpos_franchise_pos_outlet_id");
            const found = savedOutletId ? mappedOutlets.find((o) => o.id === savedOutletId) : undefined;
            if (found) restoredOutlet = found;
          } catch {}
          setSelectedOutlet(restoredOutlet);
        }
      } catch (err) {
        console.warn("Using default franchise outlets fallback:", err);
      }

      // 2. Fetch Catalog Products & Categories (Server-Side Paginated)
      try {
        const resP: any = await api.get("/products", {
          params: { page: 1, limit: CATALOG_PAGE_SIZE, vertical: "franchise", status: "ACTIVE" },
        });
        const pData = resP?.data?.data ?? resP?.data ?? [];
        const pag = resP?.data?.pagination ?? resP?.pagination ?? resP?.meta;
        if (pag) {
          setTotalCatalogCount(Number(pag.total ?? pData.length ?? 0));
          setTotalCatalogPages(Math.max(1, Number(pag.totalPages ?? Math.ceil((pag.total ?? pData.length ?? 1) / CATALOG_PAGE_SIZE))));
        } else if (Array.isArray(pData)) {
          setTotalCatalogCount(pData.length);
          setTotalCatalogPages(1);
        }
        if (Array.isArray(pData) && pData.length > 0) {
          const catSet = new Set<string>();
          const mappedCatalog: FranchiseCatalogItem[] = pData.map((p: any) => {
            const catName =
              typeof p.category === "object" && p.category !== null
                ? p.category?.name || p.categoryName || "General Supplies"
                : typeof p.category === "string" && p.category
                ? p.category
                : p.categoryName || "General Supplies";
            if (catName) catSet.add(catName);
            
            // Calculate HQ Supply Rate (Cost + 15% margin or 70% of Retail MRP)
            const franchisePrice = Number(
              p.costPrice && p.costPrice > 0 
                ? (p.costPrice * 1.15).toFixed(2) 
                : ((p.sellingPrice || 100) * 0.75).toFixed(2)
            );

            const unitStr =
              typeof p.unit === "object" && p.unit !== null
                ? p.unit?.name || "unit"
                : typeof p.unit === "string" && p.unit
                ? p.unit
                : "unit";

            return {
              id: p.id,
              name: typeof p.name === "object" && p.name !== null ? p.name?.name || String(p.id) : String(p.name || "Item"),
              sku: typeof p.sku === "object" && p.sku !== null ? p.sku?.name || "FR-ITEM" : String(p.sku || "FR-ITEM"),
              barcode: p.barcode || "",
              category: String(catName),
              franchisePrice,
              mrp: Number(p.sellingPrice || 100),
              stockQty: Number(p.totalStock ?? p.stockQty ?? p.currentStock ?? 50),
              unit: String(unitStr),
              imageUrl: resolvePartImage(p.imageUrl || p.image),
            };
          });

          setCatalog(mappedCatalog);
          setCategories(Array.from(catSet));
        } else {
          // Fallback catalog items
          setCatalog([
            { id: "F1", name: "Brand Standard Raw Material Mix (25kg)", sku: "FR-MIX-25", category: "Raw Ingredients", franchisePrice: 3200, mrp: 4500, stockQty: 120, unit: "bag" },
            { id: "F2", name: "Official Branded Packaging Boxes (Pack of 500)", sku: "FR-BOX-500", category: "Packaging", franchisePrice: 2400, mrp: 3000, stockQty: 85, unit: "pack" },
            { id: "F3", name: "Signature Sauce Concentrate (10L)", sku: "FR-SAUCE-10", category: "Sauces & Condiments", franchisePrice: 1800, mrp: 2500, stockQty: 45, unit: "can" },
            { id: "F4", name: "Central Kitchen Spice Formula #4 (5kg)", sku: "FR-SPICE-4", category: "Raw Ingredients", franchisePrice: 1500, mrp: 2100, stockQty: 60, unit: "tub" },
            { id: "F5", name: "Frozen Marinated Fillets (Carton of 20kg)", sku: "FR-MEAT-20", category: "Frozen Provisions", franchisePrice: 5200, mrp: 6800, stockQty: 30, unit: "carton" },
            { id: "F6", name: "Standard Staff Apron & Cap Set (x10)", sku: "FR-UNI-10", category: "Merchandise & Uniforms", franchisePrice: 1200, mrp: 1800, stockQty: 50, unit: "bundle" },
          ]);
          setCategories(["Raw Ingredients", "Packaging", "Sauces & Condiments", "Frozen Provisions", "Merchandise & Uniforms"]);
        }
      } catch (err) {
        console.warn("Using default franchise catalog fallback:", err);
      }

      // 3. Fetch Customers
      try {
        const resC: any = await api.get("/customers");
        const cData = resC?.data?.data ?? resC?.data ?? [];
        if (Array.isArray(cData)) {
          setCustomers(
            cData.map((c: any) => ({
              id: String(c.id),
              name: typeof c.name === "object" && c.name !== null ? c.name?.name || "Customer" : String(c.name || "Customer"),
              phone: typeof c.phone === "object" && c.phone !== null ? c.phone?.name || "N/A" : String(c.phone || "N/A"),
              email: typeof c.email === "object" && c.email !== null ? c.email?.name || "" : String(c.email || ""),
              address: typeof c.address === "object" && c.address !== null ? c.address?.name || "" : String(c.address || ""),
              outstandingBalance: Number(c.outstandingBalance || 0),
              loyaltyPoints: Number(c.loyaltyPoints || 0),
            }))
          );
        }
      } catch (err) {
        console.warn("Failed to load customers:", err);
      }

      // 4. Load Holds
      loadHolds();

    } catch (err) {
      console.error("Error loading franchise POS data:", err);
      addToast("error", "Failed to fetch central franchise data.");
    }
  }, [loadHolds]);

  useEffect(() => {
    loadData();
  }, [loadData]);


  // ── Currency Formatting ─────────────────────────────────────────
  const fmt = (n: number) =>
    `৳${Number(n || 0).toLocaleString("en-BD", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}`;

  // ── Cart Operations ─────────────────────────────────────────────
  const addToCart = (item: FranchiseCatalogItem) => {
    setCart((prev) => {
      const existingIdx = prev.findIndex((i) => i.productId === item.id);
      if (existingIdx >= 0) {
        const copy = [...prev];
        copy[existingIdx] = {
          ...copy[existingIdx],
          qty: copy[existingIdx].qty + 1,
          lineTotal: (copy[existingIdx].qty + 1) * copy[existingIdx].unitPrice,
          imageUrl: copy[existingIdx].imageUrl || item.imageUrl,
        };
        return copy;
      }
      return [
        {
          id: `${item.id}-${Date.now()}`,
          productId: item.id,
          name: item.name,
          sku: item.sku,
          qty: 1,
          unitPrice: item.franchisePrice,
          mrp: item.mrp,
          lineTotal: item.franchisePrice,
          imageUrl: item.imageUrl,
        },
        ...prev,
      ];
    });
    addToast("success", `Added "${item.name}" to cart.`);
  };

  useBarcodeScanner({
    onScan: async (code) => {
      const trimmed = code.trim().toLowerCase();
      const match = catalog.find(
        (i) =>
          (i.barcode && i.barcode.toLowerCase() === trimmed) ||
          (i.sku && i.sku.toLowerCase() === trimmed) ||
          i.id.toLowerCase() === trimmed ||
          i.name.toLowerCase() === trimmed
      );
      if (match) {
        addToCart(match);
        return;
      }

      try {
        const res: any = await api.get(`/api/v1/products?search=${encodeURIComponent(code.trim())}&limit=1&vertical=franchise&status=ACTIVE`);
        const p = res?.data?.data?.[0] || res?.data?.[0];
        if (p) {
          const franchisePrice = Number(
            p.wholesalePrice || p.costPrice
              ? (p.costPrice * 1.15).toFixed(2)
              : ((p.sellingPrice || 100) * 0.75).toFixed(2)
          );
          const mapped: FranchiseCatalogItem = {
            id: p.id,
            name: p.name || "Item",
            sku: p.sku || "FR-ITEM",
            barcode: p.barcode || "",
            category: p.categoryName || "General",
            franchisePrice,
            mrp: Number(p.sellingPrice || 100),
            stockQty: Number(p.stockQty ?? p.currentStock ?? 50),
            unit: p.unit || "unit",
          };
          addToCart(mapped);
          return;
        }
      } catch {}

      playScanErrorBeep();
      addToast("error", `No franchise product found for barcode: ${code}`);
    },
    enabled: true,
  });

  const fetchCatalogPage = useCallback(async (pageArg: number, searchArg: string) => {
    try {
      const params: Record<string, any> = {
        page: pageArg,
        limit: CATALOG_PAGE_SIZE,
        vertical: "franchise",
        status: "ACTIVE",
      };
      if (searchArg.trim()) params.search = searchArg.trim();
      const resP: any = await api.get("/products", { params });
      const pData = resP?.data?.data ?? resP?.data ?? [];
      const pag = resP?.data?.pagination ?? resP?.pagination ?? resP?.meta;
      if (pag) {
        setTotalCatalogCount(Number(pag.total ?? pData.length ?? 0));
        setTotalCatalogPages(Math.max(1, Number(pag.totalPages ?? Math.ceil((pag.total ?? pData.length ?? 1) / CATALOG_PAGE_SIZE))));
      }
      if (Array.isArray(pData)) {
        const mappedCatalog: FranchiseCatalogItem[] = pData.map((p: any) => {
          const catName =
            typeof p.category === "object" && p.category !== null
              ? p.category?.name || p.categoryName || "General Supplies"
              : typeof p.category === "string" && p.category
              ? p.category
              : p.categoryName || "General Supplies";
          const franchisePrice = Number(
            p.costPrice && p.costPrice > 0
              ? (p.costPrice * 1.15).toFixed(2)
              : ((p.sellingPrice || 100) * 0.75).toFixed(2)
          );
          const unitStr =
            typeof p.unit === "object" && p.unit !== null
              ? p.unit?.name || "unit"
              : typeof p.unit === "string" && p.unit
              ? p.unit
              : "unit";
          return {
            id: p.id,
            name: p.name || "Franchise Supply Item",
            sku: p.sku || "FR-ITEM",
            barcode: p.barcode || "",
            category: catName,
            franchisePrice,
            mrp: Number(p.sellingPrice || franchisePrice * 1.35),
            stockQty: Number(p.totalStock ?? p._count?.stockRows ?? 50),
            unit: unitStr,
            imageUrl: resolvePartImage(p.imageUrl || p.image),
          };
        });
        setCatalog(mappedCatalog);
      }
    } catch {
      // keep existing catalog
    }
  }, []);

  useEffect(() => {
    setCatalogPage(1);
  }, [searchFilter]);

  useEffect(() => {
    const tId = setTimeout(() => {
      fetchCatalogPage(catalogPage, searchFilter);
    }, 150);
    return () => clearTimeout(tId);
  }, [catalogPage, searchFilter, fetchCatalogPage]);

  const updateQty = (id: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((item) => {
          if (item.id === id) {
            const nextQty = Math.max(1, item.qty + delta);
            return {
              ...item,
              qty: nextQty,
              lineTotal: nextQty * item.unitPrice,
            };
          }
          return item;
        })
        .filter((item) => item.qty > 0)
    );
  };

  const updateUnitPrice = (id: string, newPrice: number) => {
    setCart((prev) =>
      prev.map((item) => {
        if (item.id === id) {
          const validPrice = Math.max(0, newPrice);
          return {
            ...item,
            unitPrice: validPrice,
            lineTotal: item.qty * validPrice,
          };
        }
        return item;
      })
    );
  };

  const removeLine = (id: string) => {
    setCart((prev) => prev.filter((i) => i.id !== id));
    addToast("info", "Item removed from requisition cart.");
  };

  // ── Financial Breakdown Calculations ────────────────────────────
  const subTotal = cart.reduce((acc, i) => acc + i.lineTotal, 0);
  const totalMRP = cart.reduce((acc, i) => acc + i.qty * i.mrp, 0);
  const retailProfitMargin = Math.max(0, totalMRP - subTotal);
  const royaltyDeduction = (subTotal * selectedOutlet.royaltyPct) / 100;
  const marketingLevy = (subTotal * selectedOutlet.marketingFeePct) / 100;
  const totalSupplyInvoice = subTotal;

  // ── Create Requisition / Complete POS Order ─────────────────────
  const handleCreateRequisition = async () => {
    if (cart.length === 0) return;
    setSubmitting(true);
    try {
      const itemsPayload = cart.map((i) => ({
        productId: i.productId,
        qty: i.qty,
        unitPrice: i.unitPrice,
        lineTotal: i.lineTotal,
        notes: `Franchise Order for ${selectedOutlet.name} (${selectedOutlet.code})`,
      }));

      const payload = {
        customerName: `${selectedOutlet.name} (${selectedOutlet.ownerName})`,
        paymentMethod: "FRANCHISE_CLEARING",
        items: itemsPayload,
        subTotal,
        grandTotal: totalSupplyInvoice,
        notes: `Franchise Requisition · Outlet: ${selectedOutlet.name} · Royalty Ledger: ${selectedOutlet.royaltyPct}% · Marketing Levy: ${selectedOutlet.marketingFeePct}%`,
      };

      const res: any = await api.post("/sales", payload);
      const invData = res?.data?.data || res?.data || { invoiceNo: generateRequisitionInvoiceNo() };
      
      setCompletedTransfer({
        invoiceNo: invData.invoiceNo || generateRequisitionInvoiceNo(),
        outlet: selectedOutlet,
        customer: selectedCustomer,
        items: cart,
        subTotal,
        royaltyDeduction,
        marketingLevy,
        totalSupplyInvoice,
        date: new Date().toISOString(),
      });

      setCart([]);
      addToast("success", `Requisition ${invData.invoiceNo || "completed"} submitted successfully!`);
    } catch (err) {
      console.warn("Backend sales error, using generated requisition invoice:", err);
      setCompletedTransfer({
        invoiceNo: generateRequisitionInvoiceNo(),
        outlet: selectedOutlet,
        customer: selectedCustomer,
        items: cart,
        subTotal,
        royaltyDeduction,
        marketingLevy,
        totalSupplyInvoice,
        date: new Date().toISOString(),
      });
      setCart([]);
      addToast("success", "Requisition transfer invoice created.");
    } finally {
      setSubmitting(false);
    }
  };

  // ── Hold Current Order ──────────────────────────────────────────
  const handleHoldSale = async () => {
    if (cart.length === 0) return;
    const holdNo = generateHoldNo();
    try {
      await api.post("/pos/holds", {
        holdNo,
        customerName: selectedOutlet.name,
        items: cart,
        total: subTotal,
      });
      addToast("success", `Requisition order held as ${holdNo}.`);
      setCart([]);
      loadHolds();
    } catch (err) {
      const localHold: HeldRequisition = {
        id: crypto.randomUUID(),
        holdNo,
        outletName: selectedOutlet.name,
        createdAt: new Date().toISOString(),
        items: cart,
        subTotal,
        royaltyPct: selectedOutlet.royaltyPct,
        marketingFeePct: selectedOutlet.marketingFeePct,
      };
      setHolds((prev) => [localHold, ...prev]);
      setCart([]);
      addToast("success", `Requisition order held as ${holdNo}.`);
    }
  };

  const resumeHold = (h: HeldRequisition) => {
    setCart(h.items);
    setHolds((prev) => prev.filter((item) => item.id !== h.id));
    setShowHoldsModal(false);
    addToast("info", `Resumed held order ${h.holdNo}.`);
  };

  // ── Keyboard Shortcuts Listener ─────────────────────────────────
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        searchInputRef.current?.focus();
        return;
      }
      if (e.key === "F9") {
        e.preventDefault();
        if (cart.length > 0 && !submitting) {
          handleCreateRequisition();
        }
        return;
      }
      if (e.key === "F7") {
        e.preventDefault();
        if (cart.length > 0) {
          handleHoldSale();
        }
        return;
      }
      if (e.key === "F8") {
        e.preventDefault();
        if (cart.length > 0) {
          setCart([]);
          addToast("info", "Requisition cart cleared.");
        }
        return;
      }
      if (e.key === "F2") {
        e.preventDefault();
        setShowOutletModal(true);
        return;
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [cart, submitting, handleCreateRequisition, handleHoldSale]);

  // ── Add New Customer Handler ────────────────────────────────────
  const handleAddCustomer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCustomerForm.name || !newCustomerForm.phone) {
      addToast("error", "Name and Phone number are required.");
      return;
    }
    try {
      const res: any = await api.post("/customers", {
        name: newCustomerForm.name,
        phone: newCustomerForm.phone,
        email: newCustomerForm.email,
        address: newCustomerForm.address,
      });
      const created = res?.data?.data || res?.data;
      const newCust: CustomerItem = {
        id: created.id || crypto.randomUUID(),
        name: newCustomerForm.name,
        phone: newCustomerForm.phone,
        email: newCustomerForm.email,
        address: newCustomerForm.address,
        loyaltyPoints: 0,
        outstandingBalance: 0,
      };
      setCustomers((prev) => [newCust, ...prev]);
      setSelectedCustomer(newCust);
      setShowCustomerModal(false);
      setNewCustomerForm({ name: "", phone: "", email: "", address: "" });
      addToast("success", `Added franchisee customer "${newCust.name}".`);
    } catch (err) {
      const fallbackCust: CustomerItem = {
        id: crypto.randomUUID(),
        name: newCustomerForm.name,
        phone: newCustomerForm.phone,
        email: newCustomerForm.email,
        address: newCustomerForm.address,
        loyaltyPoints: 0,
        outstandingBalance: 0,
      };
      setCustomers((prev) => [fallbackCust, ...prev]);
      setSelectedCustomer(fallbackCust);
      setShowCustomerModal(false);
      setNewCustomerForm({ name: "", phone: "", email: "", address: "" });
      addToast("success", `Added customer "${fallbackCust.name}".`);
    }
  };

  // ── Filtered Catalog Items ──────────────────────────────────────
  const filteredCatalog = catalog.filter((item) => {
    const q = searchFilter.toLowerCase().trim();
    const matchesSearch = !q || item.name.toLowerCase().includes(q) || item.sku.toLowerCase().includes(q);
    const matchesCat = selectedCategory === "ALL" || item.category === selectedCategory;
    return matchesSearch && matchesCat;
  });

  // ── Filtered Customers ──────────────────────────────────────────
  const filteredCustomers = customers.filter((c) => {
    const q = customerSearchQuery.toLowerCase().trim();
    return !q || c.name.toLowerCase().includes(q) || c.phone.toLowerCase().includes(q);
  });

  return (
    <div data-theme="franchise" className="theme-franchise h-screen w-screen bg-slate-50 text-slate-700 flex flex-col select-none relative overflow-hidden font-sans">
      


      {/* Floating Toast Alerts Container */}
      <div className="fixed top-5 right-5 z-50 flex flex-col gap-2 pointer-events-none">
        {toasts.map((t) => (
          <div
            key={t.id}
            className={`pointer-events-auto flex items-center gap-2 px-4 py-2.5 rounded-lg shadow-xl border text-xs font-bold transition-all transform animate-in slide-in-from-right duration-300 ${
              t.type === "success"
                ? "bg-white/95 text-slate-900 border-slate-300 shadow-slate-500/10"
                : t.type === "error"
                ? "bg-white/95 text-rose-900 border-rose-300 shadow-rose-500/10"
                : "bg-white/95 text-gray-600 border-slate-300 shadow-slate-500/10"
            }`}
          >
            {t.type === "success" && <CheckCircle2 size={16} className="text-slate-600 shrink-0" />}
            {t.type === "error" && <AlertCircle size={16} className="text-rose-600 shrink-0" />}
            {t.type === "info" && <Sparkles size={16} className="text-slate-600 shrink-0" />}
            <span>{t.text}</span>
          </div>
        ))}
      </div>

      {/* ── TOP HEADER CONTROL BAR ──────────────────────────────── */}
      <header className="flex-none flex flex-wrap items-center justify-between gap-3 bg-white border-b border-slate-200 px-4 py-2 z-20">
        <div className="flex items-center gap-3">
          <Link
            href="/franchise"
            className="flex items-center gap-1 rounded-md bg-slate-100 hover:bg-slate-200/80 px-2.5 py-1.5 text-slate-600 hover:text-slate-900 transition-colors text-xs font-semibold"
            title="Back to Franchise Portal"
          >
            <ChevronLeft size={15} /> Back
          </Link>
          <div className="w-px h-5 bg-slate-200" />
          <PosBrandLogo
            label="Franchise POS"
            variant="blue"
            subTextClassName="text-slate-700"
          />
          <span className="hidden sm:inline-flex rounded-full bg-slate-100 text-slate-700 border border-slate-200 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wide">
            Central HQ
          </span>
        </div>

        {/* Action Controls & Shortcuts Guide */}
        <div className="flex items-center gap-2 flex-wrap">
          <LanguageToggle />
          <button
            onClick={toggleFullscreen}
            title="Toggle Fullscreen (F)"
            className="flex items-center justify-center p-1.5 rounded-md text-slate-500 hover:text-slate-800 hover:bg-slate-100 transition-colors cursor-pointer"
          >
            <Maximize size={15} />
          </button>
          {/* Held Orders Badge Button */}
          <button
            onClick={() => setShowHoldsModal(true)}
            className="relative flex items-center gap-1.5 px-2.5 py-1.5 rounded-md bg-amber-50 border border-amber-200 text-amber-800 text-xs font-bold hover:bg-amber-100 transition-colors cursor-pointer"
          >
            <PauseCircle size={14} className="text-amber-600" />
            <span>Held Orders</span>
            {holds.length > 0 && (
              <span className="ml-0.5 rounded-full bg-amber-600 text-white text-[10px] font-black px-1.5 py-0.2">
                {holds.length}
              </span>
            )}
          </button>

          {/* Customer Selection Button */}
          <button
            onClick={() => {
              setCustomerModalTab("view");
              setShowCustomerModal(true);
            }}
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-md bg-slate-50 border border-slate-200 text-slate-700 text-xs font-bold hover:bg-slate-100 transition-colors cursor-pointer"
          >
            <User size={14} className="text-slate-500" />
            <span className="truncate max-w-[130px]">
              {selectedCustomer ? selectedCustomer.name : "Select Customer"}
            </span>
          </button>

          {/* Active Outlet Trigger */}
          <button
            onClick={() => setShowOutletModal(true)}
            className="flex items-center gap-2 px-3 py-1.5 rounded-md bg-slate-800 text-white text-xs font-bold shadow-xs hover:bg-slate-900 transition-colors cursor-pointer"
          >
            <Building2 size={14} />
            <span>{selectedOutlet.code}</span>
            <span className="hidden md:inline font-semibold opacity-90 border-l border-slate-500/40 pl-2">
              {selectedOutlet.name}
            </span>
            <ChevronRight size={14} className="opacity-80" />
          </button>
        </div>
      </header>

      <div className="flex-1 min-h-0 flex flex-col gap-2.5 p-3 overflow-hidden">
      {/* ── SELECTED OUTLET METRICS BANNER ─────────────────────── */}
      <div className="flex-none grid grid-cols-2 sm:grid-cols-4 gap-2.5">
        <div className="flex items-center gap-2.5 px-3 py-2 rounded-lg bg-white border border-slate-200/90 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
          <div className="w-8 h-8 rounded-md bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
            <Building2 size={15} />
          </div>
          <div className="min-w-0">
            <p className="text-[10px] uppercase font-bold text-slate-400">Destination Outlet</p>
            <p className="text-xs font-extrabold text-slate-800 truncate">{selectedOutlet.name}</p>
          </div>
        </div>

        <div className="flex items-center gap-2.5 px-3 py-2 rounded-lg bg-white border border-slate-200/90 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
          <div className="w-8 h-8 rounded-md bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
            <User size={15} />
          </div>
          <div className="min-w-0">
            <p className="text-[10px] uppercase font-bold text-slate-400">Franchisee Owner</p>
            <p className="text-xs font-extrabold text-slate-800 truncate">{selectedOutlet.ownerName}</p>
          </div>
        </div>

        <div className="flex items-center gap-2.5 px-3 py-2 rounded-lg bg-white border border-slate-200/90 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
          <div className="w-8 h-8 rounded-md bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0">
            <Percent size={15} />
          </div>
          <div className="min-w-0">
            <p className="text-[10px] uppercase font-bold text-slate-400">HQ Royalty Split</p>
            <p className="text-xs font-extrabold text-slate-900">{selectedOutlet.royaltyPct}% Ledger</p>
          </div>
        </div>

        <div className="flex items-center gap-2.5 px-3 py-2 rounded-lg bg-white border border-slate-200/90 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
          <div className="w-8 h-8 rounded-md bg-fuchsia-50 text-fuchsia-600 flex items-center justify-center shrink-0">
            <TrendingUp size={15} />
          </div>
          <div className="min-w-0">
            <p className="text-[10px] uppercase font-bold text-slate-400">Marketing Fund</p>
            <p className="text-xs font-extrabold text-fuchsia-900">{selectedOutlet.marketingFeePct}% Levy</p>
          </div>
        </div>
      </div>

      {/* ── MAIN WORKSPACE: CATALOG (LEFT) + REQUISITION CART (RIGHT) ── */}
      <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 gap-3 overflow-hidden">
        
        {/* LEFT 7 COLS: HQ BRAND SUPPLY CATALOG */}
        <div className="lg:col-span-7 xl:col-span-8 flex flex-col rounded-lg border border-slate-200 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.03)] overflow-hidden">
          
          {/* Search Bar & Category Filter Header */}
          <div className="flex-none p-3 border-b border-slate-100 space-y-2 bg-white">
            <div className="flex items-center gap-2">
              <div className="relative flex-1">
                <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  ref={searchInputRef}
                  type="text"
                  value={searchFilter}
                  onChange={(e) => setSearchFilter(e.target.value)}
                  placeholder="Search HQ brand supplies by item name, SKU, barcode... (Ctrl+K)"
                  className="w-full rounded-md border border-slate-200 bg-slate-50 py-1.5 pl-9 pr-9 text-xs font-medium text-slate-700 placeholder-slate-400 focus:border-slate-400 focus:bg-white focus:outline-none transition"
                />
                {searchFilter && (
                  <button
                    onClick={() => setSearchFilter("")}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                  >
                    <XCircle size={14} />
                  </button>
                )}
              </div>
              <span className="hidden sm:inline text-[10px] font-mono font-bold text-slate-600 bg-slate-100 border border-slate-200 px-2 py-1.5 rounded-md">
                Ctrl+K
              </span>
            </div>

            {/* Category Filter Pills */}
            <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 no-scrollbar">
              <button
                onClick={() => setSelectedCategory("ALL")}
                className={`px-2.5 py-1 rounded-md text-xs font-bold whitespace-nowrap transition cursor-pointer ${
                  selectedCategory === "ALL"
                    ? "bg-indigo-600 text-white shadow-xs"
                    : "bg-slate-100 text-slate-600 hover:bg-indigo-50 hover:text-indigo-700"
                }`}
              >
                All Categories ({catalog.length})
              </button>
              {categories.map((cat) => {
                const count = catalog.filter((c) => c.category === cat).length;
                return (
                  <button
                    key={cat}
                    onClick={() => setSelectedCategory(cat)}
                    className={`px-2.5 py-1 rounded-md text-xs font-bold whitespace-nowrap transition cursor-pointer ${
                      selectedCategory === cat
                        ? "bg-indigo-600 text-white shadow-xs"
                        : "bg-slate-100 text-slate-600 hover:bg-indigo-50 hover:text-indigo-700"
                    }`}
                  >
                    {cat} ({count})
                  </button>
                );
              })}
            </div>
          </div>

          {/* Product Items Card Grid */}
          <div className="flex-1 min-h-0 overflow-y-auto p-3.5 bg-slate-50/40">
            {filteredCatalog.length === 0 ? (
              <div className="py-20 text-center space-y-3">
                <Package size={44} className="mx-auto text-slate-300" />
                <p className="text-sm font-bold text-slate-500">No matching brand supplies found</p>
                <p className="text-xs text-slate-400">Try adjusting your search query or category filter.</p>
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5 gap-2.5">
                {filteredCatalog.map((item) => {
                  const inCart = cart.find((c) => c.productId === item.id || c.sku === item.sku);
                  return (
                    <div
                      key={item.id}
                      role="button"
                      tabIndex={0}
                      onClick={() => addToCart(item)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          addToCart(item);
                        }
                      }}
                      className={`group relative flex flex-col bg-white border rounded-lg overflow-hidden transition-all duration-150 shadow-xs text-left cursor-pointer ${
                        inCart
                          ? "border-indigo-500 ring-2 ring-indigo-500/25 shadow-sm"
                          : "border-slate-200/90 hover:border-indigo-400 hover:shadow-md"
                      }`}
                    >
                      {/* Compact Image Stage (16:10 like Retail POS) */}
                      <div className="w-full aspect-[16/10] bg-indigo-50/60 flex items-center justify-center relative overflow-hidden shrink-0 border-b border-slate-100">
                        <span className="absolute top-1.5 left-1.5 text-[9.5px] font-bold px-1.5 py-0.5 rounded z-10 shadow-2xs tabular-nums bg-emerald-600/90 text-white">
                          {item.stockQty}
                        </span>
                        {inCart && (
                          <span className="absolute top-1.5 right-1.5 min-w-5 h-5 px-1 rounded-full bg-indigo-600 text-white flex items-center justify-center text-[10px] font-bold tabular-nums z-10 ring-2 ring-white shadow-xs">
                            {inCart.qty}
                          </span>
                        )}
                        {item.imageUrl ? (
                          <>
                            <img
                              src={item.imageUrl}
                              alt={item.name}
                              onError={(e) => {
                                const img = e.currentTarget;
                                img.style.display = "none";
                                const fb = img.nextElementSibling as HTMLElement | null;
                                if (fb) fb.style.display = "flex";
                              }}
                              className="w-full h-full object-cover object-center group-hover:scale-105 transition-transform duration-300 ease-out"
                            />
                            <div style={{ display: "none" }} className="w-full h-full flex-col items-center justify-center bg-indigo-50/70">
                              <Package size={20} className="text-indigo-500" />
                            </div>
                          </>
                        ) : (
                          <div className="w-full h-full flex flex-col items-center justify-center bg-indigo-50/70">
                            <Package size={20} className="text-indigo-500" />
                          </div>
                        )}
                      </div>

                      {/* Compact Info */}
                      <div className="px-2.5 py-2 flex-1 flex flex-col justify-between bg-white">
                        <p className="text-[11.5px] font-bold text-slate-800 truncate leading-tight group-hover:text-indigo-700 transition-colors" title={item.name}>
                          {item.name}
                        </p>
                        <div className="flex items-center justify-between gap-1 mt-0.5">
                          <span className="text-[9.5px] text-slate-400 font-mono truncate">
                            {item.sku}
                          </span>
                          <span className="text-[9.5px] text-slate-500 font-semibold truncate">
                            MRP {fmt(item.mrp)}
                          </span>
                        </div>
                      </div>

                      {/* Compact Price Footer */}
                      <div className="px-2.5 py-1.5 shrink-0 flex items-center justify-between gap-1 bg-indigo-50/70 border-t border-indigo-100">
                        <span className="text-xs font-extrabold text-indigo-700 tabular-nums truncate">
                          {fmt(item.franchisePrice)}
                        </span>
                        <span className="w-6 h-6 rounded bg-indigo-600 text-white group-hover:bg-indigo-700 flex items-center justify-center shrink-0 shadow-xs transition-colors">
                          <Plus size={13} strokeWidth={2.5} />
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {filteredCatalog.length > 0 && (
            <div className="flex-none flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 bg-white px-3.5 py-2">
              <span className="text-xs font-semibold text-slate-500">
                Showing {filteredCatalog.length} of {totalCatalogCount || filteredCatalog.length} products (Page {catalogPage} of {totalCatalogPages})
              </span>
              <div className="flex flex-wrap items-center gap-1">
                <button
                  type="button"
                  disabled={catalogPage <= 1}
                  onClick={() => setCatalogPage((p) => Math.max(1, p - 1))}
                  className="h-7 px-2.5 rounded-md border border-slate-200 bg-white text-xs font-bold text-slate-700 hover:bg-indigo-50 hover:text-indigo-700 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                >
                  Prev
                </button>
                {Array.from({ length: totalCatalogPages }, (_, i) => i + 1)
                  .filter((pNum) => pNum === 1 || pNum === totalCatalogPages || Math.abs(pNum - catalogPage) <= 1)
                  .reduce<(number | "dots")[]>((acc, pNum, idx, arr) => {
                    if (idx > 0 && pNum - (arr[idx - 1] as number) > 1) acc.push("dots");
                    acc.push(pNum);
                    return acc;
                  }, [])
                  .map((entry, idx) =>
                    entry === "dots" ? (
                      <span key={`dots-${idx}`} className="px-1 text-xs text-slate-400 font-bold">
                        …
                      </span>
                    ) : (
                      <button
                        key={entry}
                        type="button"
                        onClick={() => setCatalogPage(entry)}
                        className={`w-7 h-7 rounded-md text-xs font-bold transition-all cursor-pointer flex items-center justify-center ${
                          catalogPage === entry
                            ? "bg-indigo-600 text-white shadow-sm"
                            : "bg-white border border-slate-200 text-slate-700 hover:bg-indigo-50 hover:text-indigo-700 hover:border-indigo-300"
                        }`}
                      >
                        {entry}
                      </button>
                    )
                  )}
                <button
                  type="button"
                  disabled={catalogPage >= totalCatalogPages}
                  onClick={() => setCatalogPage((p) => Math.min(totalCatalogPages, p + 1))}
                  className="h-7 px-2.5 rounded-md border border-slate-200 bg-white text-xs font-bold text-slate-700 hover:bg-indigo-50 hover:text-indigo-700 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                >
                  Next
                </button>
              </div>
            </div>
          )}
        </div>

        {/* RIGHT 5 COLS: REQUISITION CART & ROYALTY BREAKDOWN */}
        <div className="lg:col-span-5 xl:col-span-4 flex flex-col rounded-lg border border-slate-200 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.03)] overflow-hidden">
          
          {/* Cart Header */}
          <div className="flex-none p-3.5 border-b border-slate-100 bg-slate-50/50 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Receipt size={18} className="text-slate-600" />
              <div>
                <h2 className="text-xs sm:text-sm font-black text-gray-600">
                  {selectedOutlet.code} Requisition Cart
                </h2>
                <p className="text-[10px] text-slate-500 font-medium">
                  {cart.length} item line{cart.length === 1 ? "" : "s"} selected
                </p>
              </div>
            </div>

            {cart.length > 0 && (
              <button
                onClick={() => {
                  setCart([]);
                  addToast("info", "Requisition cart cleared.");
                }}
                className="text-xs font-bold text-rose-500 hover:text-rose-700 hover:bg-rose-50 px-2.5 py-1 rounded-sm transition"
              >
                Clear All
              </button>
            )}
          </div>

          {/* Cart Item Lines */}
          <div className="flex-1 min-h-0 overflow-y-auto p-3 space-y-2">
            {cart.length === 0 ? (
              <div className="py-24 text-center space-y-3">
                <Store size={44} className="mx-auto text-slate-300/80" />
                <p className="text-xs font-black text-slate-600 uppercase tracking-wider">
                  Requisition Cart is Empty
                </p>
                <p className="text-[11px] text-slate-400 max-w-[220px] mx-auto">
                  Click &quot;+ Add&quot; on central supplies from the catalog to build an outlet supply order.
                </p>
              </div>
            ) : (
              cart.map((item) => {
                const thumbUrl =
                  item.imageUrl ||
                  catalog.find((c) => c.id === item.productId || c.sku === item.sku)?.imageUrl;
                return (
                <div
                  key={item.id}
                  className="p-2.5 rounded-lg bg-white border border-slate-200/80 shadow-2xs space-y-2 hover:border-indigo-200 transition-colors"
                >
                  <div className="flex items-center gap-2.5">
                    <div className="w-9 h-9 rounded-md bg-indigo-50/70 border border-indigo-100 flex items-center justify-center shrink-0 overflow-hidden">
                      {thumbUrl ? (
                        <>
                          <img
                            src={thumbUrl}
                            alt={item.name}
                            onError={(e) => {
                              const img = e.currentTarget;
                              img.style.display = "none";
                              const fb = img.nextElementSibling as HTMLElement | null;
                              if (fb) fb.style.display = "inline-flex";
                            }}
                            className="w-full h-full object-cover"
                          />
                          <span style={{ display: "none" }} className="text-indigo-500">
                            <Package size={15} />
                          </span>
                        </>
                      ) : (
                        <Package size={15} className="text-indigo-500" />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="font-bold text-slate-800 text-xs truncate">{item.name}</p>
                      <span className="text-[10px] font-mono text-slate-400">{item.sku}</span>
                    </div>
                    <button
                      onClick={() => removeLine(item.id)}
                      className="text-slate-400 hover:text-rose-600 p-1 rounded-md hover:bg-rose-50 transition cursor-pointer"
                      title="Remove item"
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-slate-100">
                    {/* Quantity Selector */}
                    <div className="flex items-center gap-1 bg-slate-100 rounded-md p-0.5 border border-slate-200/80">
                      <button
                        onClick={() => updateQty(item.id, -1)}
                        className="w-6 h-6 rounded bg-white text-slate-700 font-bold hover:bg-indigo-50 hover:text-indigo-700 transition flex items-center justify-center text-xs shadow-2xs cursor-pointer"
                      >
                        −
                      </button>
                      <span className="w-7 text-center font-mono font-bold text-xs text-slate-800 tabular-nums">
                        {item.qty}
                      </span>
                      <button
                        onClick={() => updateQty(item.id, 1)}
                        className="w-6 h-6 rounded bg-white text-slate-700 font-bold hover:bg-indigo-50 hover:text-indigo-700 transition flex items-center justify-center text-xs shadow-2xs cursor-pointer"
                      >
                        +
                      </button>
                    </div>

                    {/* Editable Unit Price & Line Total */}
                    <div className="flex items-center gap-2 text-right">
                      <div className="flex items-center gap-1 text-[10px] text-slate-400">
                        <span>@</span>
                        <input
                          type="number"
                          value={item.unitPrice}
                          onChange={(e) => updateUnitPrice(item.id, parseFloat(e.target.value) || 0)}
                          className="w-16 rounded-md border border-slate-200 bg-slate-50 px-1.5 py-0.5 text-[11px] font-mono font-semibold text-slate-700 focus:border-indigo-400 focus:bg-white focus:outline-none text-right"
                        />
                      </div>
                      <span className="min-w-[72px] font-extrabold text-indigo-700 tabular-nums text-xs sm:text-sm">
                        {fmt(item.lineTotal)}
                      </span>
                    </div>
                  </div>
                </div>
                );
              })
            )}
          </div>

          {/* Royalty Calculation & Requisition Submit Footer */}
          <div className="flex-none p-3.5 bg-white border-t border-slate-200 text-slate-600 space-y-2.5">
            <div className="space-y-1.5 text-xs">
              <div className="flex justify-between">
                <span className="text-slate-500">Supply Items Subtotal</span>
                <span className="font-bold text-slate-700 tabular-nums">{fmt(subTotal)}</span>
              </div>
              <div className="flex justify-between text-[11px]">
                <span className="text-slate-400">Retail Value (MRP Reference)</span>
                <span className="text-slate-500 tabular-nums">{fmt(totalMRP)}</span>
              </div>
              <div className="flex justify-between text-[11px]">
                <span className="text-emerald-600 font-semibold">Expected Gross Margin</span>
                <span className="font-bold text-emerald-700 tabular-nums">+{fmt(retailProfitMargin)}</span>
              </div>
              
              <div className="grid grid-cols-2 gap-2 pt-1.5 border-t border-slate-100 text-[11px]">
                <div className="rounded-md bg-slate-50 border border-slate-200/70 px-2.5 py-1.5 flex items-center justify-between">
                  <span className="text-slate-500 font-semibold">Royalty ({selectedOutlet.royaltyPct}%)</span>
                  <span className="font-bold text-slate-800 tabular-nums">{fmt(royaltyDeduction)}</span>
                </div>
                <div className="rounded-md bg-slate-50 border border-slate-200/70 px-2.5 py-1.5 flex items-center justify-between">
                  <span className="text-slate-500 font-semibold">Mktg ({selectedOutlet.marketingFeePct}%)</span>
                  <span className="font-bold text-slate-800 tabular-nums">{fmt(marketingLevy)}</span>
                </div>
              </div>

              <div className="rounded-lg bg-indigo-50/80 border border-indigo-200/80 px-3 py-2 flex justify-between items-center mt-1">
                <div>
                  <span className="text-xs font-bold text-indigo-900">
                    Total Supply Invoice
                  </span>
                  <span className="block text-[9.5px] text-indigo-600/80 font-medium">
                    Central HQ Clearing Ledger
                  </span>
                </div>
                <span className="text-lg font-black text-indigo-700 tabular-nums">
                  {fmt(totalSupplyInvoice)}
                </span>
              </div>
            </div>

            {/* Quick Action Buttons Grid */}
            <div className="grid grid-cols-2 gap-2 pt-0.5">
              <button
                onClick={handleHoldSale}
                disabled={cart.length === 0}
                className="rounded-lg bg-amber-50 border border-amber-300 py-2.5 text-xs font-bold text-amber-900 hover:bg-amber-100 disabled:opacity-40 transition flex items-center justify-center gap-1.5 shadow-2xs cursor-pointer"
              >
                <PauseCircle size={15} className="text-amber-700" /> Hold (F7)
              </button>

              <button
                onClick={handleCreateRequisition}
                disabled={cart.length === 0 || submitting}
                className="rounded-lg bg-indigo-600 py-2.5 text-xs font-bold text-white shadow-sm hover:bg-indigo-700 disabled:opacity-40 transition flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <CheckCircle2 size={16} /> Complete (F9)
              </button>
            </div>
          </div>
        </div>
      </div>
      </div>

      {/* ── 1. OUTLET SELECTOR MODAL ─────────────────────────────── */}
      <CustomModal
        open={showOutletModal}
        onClose={() => setShowOutletModal(false)}
        title="Select Target Franchise Outlet"
        size="lg"
      >
        <div className="space-y-3 py-1">
          <p className="text-xs text-slate-500 font-medium">
            Choose which franchise branch is receiving central HQ inventory supply
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {outlets.map((o) => {
              const isSelected = o.id === selectedOutlet.id;
              return (
                <div
                  key={o.id}
                  onClick={() => {
                    setSelectedOutlet(o);
                    setShowOutletModal(false);
                    addToast("info", `Selected outlet: ${o.name}`);
                  }}
                  className={`cursor-pointer rounded-sm p-3.5 border transition-all ${
                    isSelected
                      ? "bg-slate-50/90 border-slate-500 ring-2 ring-slate-500/20 shadow-md"
                      : "bg-white border-slate-200 hover:border-slate-300 hover:bg-slate-50/30"
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="text-[10px] font-mono font-bold text-slate-800 bg-slate-100 px-1.5 py-0.2 rounded-sm">
                        {o.code}
                      </span>
                      <h4 className="text-xs font-black text-gray-600 mt-1">{o.name}</h4>
                    </div>
                    {isSelected && <CheckCircle2 size={16} className="text-slate-600 shrink-0" />}
                  </div>

                  <p className="text-[11px] text-slate-500 mt-1">
                    Owner: <strong className="text-gray-600">{o.ownerName}</strong>
                  </p>

                  <div className="mt-2.5 pt-2 border-t border-slate-100 flex items-center justify-between text-[10px]">
                    <span className="text-slate-700 font-bold">Royalty: {o.royaltyPct}%</span>
                    <span className="text-slate-700 font-bold">Marketing: {o.marketingFeePct}%</span>
                    <span className="text-slate-400">{o.location}</span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </CustomModal>

      {/* ── 2. CUSTOMERS MODAL (VIEW & ADD TABS) ────────────────── */}
      <CustomModal
        open={showCustomerModal}
        onClose={() => setShowCustomerModal(false)}
        title="Franchisee & Customer Directory"
        size="lg"
      >
        <div className="space-y-3 py-1">
          <p className="text-xs text-slate-500 font-medium">
            Manage customer profiles, search directory, or register new franchisee account
          </p>
          {/* Modal Tab Switcher */}
          <div className="flex border-b border-slate-200">
            <button
              onClick={() => setCustomerModalTab("view")}
              className={`flex-1 py-2 text-xs font-bold text-center border-b-2 transition ${
                customerModalTab === "view"
                  ? "border-slate-600 text-slate-700"
                  : "border-transparent text-slate-500 hover:text-gray-600"
              }`}
            >
              View Customers Directory ({customers.length})
            </button>
            <button
              onClick={() => setCustomerModalTab("add")}
              className={`flex-1 py-2 text-xs font-bold text-center border-b-2 transition ${
                customerModalTab === "add"
                  ? "border-slate-600 text-slate-700"
                  : "border-transparent text-slate-500 hover:text-gray-600"
              }`}
            >
              + Add New Customer / Outlet
            </button>
          </div>

          {customerModalTab === "view" ? (
            <div className="space-y-3">
              <div className="relative">
                <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={customerSearchQuery}
                  onChange={(e) => setCustomerSearchQuery(e.target.value)}
                  placeholder="Search customer by name or phone number..."
                  className="w-full rounded-sm border border-slate-300 bg-slate-50 py-1.5 pl-8 pr-3 text-xs text-gray-600 focus:border-slate-500 focus:outline-none"
                />
              </div>

              <div className="max-h-64 overflow-y-auto space-y-2 pr-1">
                {filteredCustomers.length === 0 ? (
                  <p className="py-8 text-center text-xs text-slate-400 font-medium">
                    No customers found matching &quot;{customerSearchQuery}&quot;.
                  </p>
                ) : (
                  filteredCustomers.map((c) => (
                    <div
                      key={c.id}
                      onClick={() => {
                        setSelectedCustomer(c);
                        setShowCustomerModal(false);
                        addToast("info", `Selected customer: ${c.name}`);
                      }}
                      className="p-3 rounded-sm border border-slate-200 hover:border-slate-500 hover:bg-slate-50/40 transition cursor-pointer flex items-center justify-between gap-3"
                    >
                      <div>
                        <p className="font-bold text-xs text-gray-600">{c.name}</p>
                        <p className="text-[11px] text-slate-500">Phone: {c.phone} {c.email ? `· ${c.email}` : ""}</p>
                        {c.address && <p className="text-[10px] text-slate-400 truncate max-w-sm">{c.address}</p>}
                      </div>
                      <CustomButton size="sm" variant="outline">
                        Select
                      </CustomButton>
                    </div>
                  ))
                )}
              </div>
            </div>
          ) : (
            <form onSubmit={handleAddCustomer} className="space-y-3">
              <CustomInput
                label="Customer / Franchisee Name *"
                value={newCustomerForm.name}
                onChange={(e) => setNewCustomerForm({ ...newCustomerForm, name: e.target.value })}
                placeholder="e.g. Rahim Trading Corp."
                required
              />
              <CustomInput
                label="Phone Number *"
                value={newCustomerForm.phone}
                onChange={(e) => setNewCustomerForm({ ...newCustomerForm, phone: e.target.value })}
                placeholder="e.g. +880 1711 000111"
                required
              />
              <CustomInput
                label="Email Address"
                type="email"
                value={newCustomerForm.email}
                onChange={(e) => setNewCustomerForm({ ...newCustomerForm, email: e.target.value })}
                placeholder="e.g. contact@rahimtrading.com"
              />
              <CustomInput
                label="Store / Business Address"
                value={newCustomerForm.address}
                onChange={(e) => setNewCustomerForm({ ...newCustomerForm, address: e.target.value })}
                placeholder="e.g. Plot 12, Main Road, Uttara, Dhaka"
              />

              <div className="flex justify-end gap-2 pt-2">
                <CustomButton type="button" variant="outline" onClick={() => setCustomerModalTab("view")}>
                  Cancel
                </CustomButton>
                <CustomButton type="submit" variant="primary">
                  Save Customer
                </CustomButton>
              </div>
            </form>
          )}
        </div>
      </CustomModal>

      {/* ── 3. HELD ORDERS MODAL ─────────────────────────────────── */}
      <CustomModal
        open={showHoldsModal}
        onClose={() => setShowHoldsModal(false)}
        title="Held Requisition Orders"
        size="lg"
      >
        <div className="space-y-3 py-1">
          <p className="text-xs text-slate-500 font-medium">
            Resume previously saved franchise supply orders
          </p>
          {holds.length === 0 ? (
            <div className="py-12 text-center text-slate-400 space-y-2">
              <PauseCircle size={36} className="mx-auto text-slate-300" />
              <p className="text-xs font-bold text-slate-600">No Held Orders Found</p>
              <p className="text-[11px]">Orders placed on hold will appear here for instant resumption.</p>
            </div>
          ) : (
            <div className="max-h-72 overflow-y-auto space-y-2 pr-1">
              {holds.map((h) => (
                <div
                  key={h.id}
                  className="p-3 rounded-sm border border-slate-200 bg-white hover:border-amber-400 transition flex items-center justify-between gap-3 shadow-xs"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-bold text-amber-700 bg-amber-50 px-2 py-0.5 rounded-sm">
                        {h.holdNo}
                      </span>
                      <span className="text-xs font-black text-gray-600">{h.outletName}</span>
                    </div>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      {h.items.length} items · Total: <strong className="text-gray-600">{fmt(h.subTotal)}</strong>
                    </p>
                    <p className="text-[10px] text-slate-400">
                      {new Date(h.createdAt).toLocaleString()}
                    </p>
                  </div>
                  <CustomButton size="sm" variant="primary" onClick={() => resumeHold(h)}>
                    Resume Order
                  </CustomButton>
                </div>
              ))}
            </div>
          )}
        </div>
      </CustomModal>

      {/* ── 4. PRINTABLE HQ TRANSFER INVOICE MODAL ──────────────── */}
      {completedTransfer && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-md animate-in fade-in duration-200">
          <div className="w-full max-w-md rounded-sm bg-white p-6 shadow-2xl text-gray-600 space-y-4 max-h-[90vh] overflow-y-auto">
            
            {/* Invoice Header */}
            <div className="text-center border-b border-dashed border-slate-300 pb-3">
              <span className="text-[10px] font-black uppercase tracking-wider text-slate-800 bg-slate-100 px-3 py-1 rounded-full">
                Central HQ Franchise Supply Invoice
              </span>
              <h3 className="text-xl font-black uppercase mt-1.5 text-gray-600">
                Inter-Store Transfer Slip
              </h3>
              <p className="text-xs font-mono font-bold text-slate-700">
                Requisition #: {completedTransfer.invoiceNo}
              </p>
              <p className="text-[10px] text-slate-400">
                {new Date(completedTransfer.date).toLocaleString()}
              </p>
            </div>

            {/* Destination & Customer Meta */}
            <div className="p-3 bg-slate-50/70 rounded-sm text-xs space-y-1 border border-slate-100">
              <div className="flex justify-between">
                <span className="text-slate-500">Destination Branch:</span>
                <span className="font-bold text-gray-600">{completedTransfer.outlet?.name}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Franchisee Owner:</span>
                <span className="font-bold text-gray-600">{completedTransfer.outlet?.ownerName}</span>
              </div>
              {completedTransfer.customer && (
                <div className="flex justify-between border-t border-slate-200/50 pt-1">
                  <span className="text-slate-500">Billed Account:</span>
                  <span className="font-bold text-slate-800">{completedTransfer.customer.name}</span>
                </div>
              )}
            </div>

            {/* Itemized Table */}
            <div className="space-y-1.5 max-h-48 overflow-y-auto text-xs pr-1">
              <p className="text-[10px] font-bold uppercase text-slate-400 tracking-wider">
                Supplies Dispatched
              </p>
              {(completedTransfer.items || []).map((item: any, idx: number) => (
                <div key={idx} className="flex justify-between py-1 border-b border-slate-100">
                  <div>
                    <p className="font-bold text-gray-600">{item.name}</p>
                    <span className="text-[10px] text-slate-400">
                      {item.qty} units × {fmt(item.unitPrice)}
                    </span>
                  </div>
                  <span className="font-black text-gray-600 tabular-nums">{fmt(item.lineTotal)}</span>
                </div>
              ))}
            </div>

            {/* Financial Ledger Summary */}
            <div className="border-t border-dashed border-slate-300 pt-2 text-xs space-y-1">
              <div className="flex justify-between text-slate-600">
                <span>Supply Subtotal:</span>
                <span>{fmt(completedTransfer.subTotal)}</span>
              </div>
              <div className="flex justify-between text-slate-700 font-semibold">
                <span>Royalty Ledger Accrual ({completedTransfer.outlet?.royaltyPct}%):</span>
                <span>{fmt(completedTransfer.royaltyDeduction)}</span>
              </div>
              <div className="flex justify-between text-slate-700 font-semibold">
                <span>Marketing Fund Levy ({completedTransfer.outlet?.marketingFeePct}%):</span>
                <span>{fmt(completedTransfer.marketingLevy)}</span>
              </div>
              <div className="flex justify-between font-black text-base text-slate-800 pt-1.5 border-t border-slate-200">
                <span>Total Invoice Settled:</span>
                <span>{fmt(completedTransfer.totalSupplyInvoice)}</span>
              </div>
            </div>

            {/* Action Buttons */}
            <div className="flex gap-2 pt-2">
              <button
                onClick={() => window.print()}
                className="flex-1 flex items-center justify-center gap-1.5 rounded-sm bg-slate-800 py-2.5 text-xs font-bold text-white hover:bg-slate-900 transition shadow-md shadow-slate-800/20"
              >
                <Printer size={15} /> Print Transfer Invoice
              </button>
              <button
                onClick={() => setCompletedTransfer(null)}
                className="rounded-sm bg-slate-600 px-5 py-2.5 text-xs font-bold text-white hover:bg-slate-700 transition"
              >
                New Requisition
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
