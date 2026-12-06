"use client";

import { useState, useEffect, useCallback, useMemo, useRef } from "react";
import Link from "next/link";
import { LanguageToggle } from "@/lib/i18n";
import {
  Wrench,
  Search,
  Plus,
  Trash2,
  Receipt,
  Printer,
  ChevronLeft,
  Clock,
  CheckCircle2,
  DollarSign,
  ShieldCheck,
  Cpu,
  Smartphone,
  HardDrive,
  User,
  X,
  CreditCard,
  Banknote,
  Zap,
  Package,
  Settings2,
  AlertTriangle,
  ChevronDown,
  ChevronRight,
  Star,
  LayoutGrid,
  List,
  Sparkles,
  Monitor,
  PhoneCall,
  FileText,
  TrendingUp,
  UserPlus,
  RefreshCcw,
  ShoppingBag,
  Tag,
  CheckSquare,
  Hammer,
  Activity,
  Award,
  Maximize,
} from "lucide-react";
import { api } from "@/lib/api";
import { cn } from "@/lib/cn";
import { toast } from "react-toastify";
import { CustomModal, CustomInput, CustomButton } from "@/components/custom";
import { useBarcodeScanner, playScanErrorBeep } from "@/lib/useBarcodeScanner";
import { PosBrandLogo } from "@/components/pos/PosBrandLogo";

// ── Types ─────────────────────────────────────────────────────────────────

interface Customer {
  id: string;
  name: string;
  phone?: string;
  email?: string;
}

interface SparePart {
  id: string;
  name: string;
  sku: string;
  barcode?: string;
  sellingPrice: number;
  stockQty?: number;
  categoryName?: string;
  imageUrl?: string;
  unit?: string;
}

const mapSparePart = (p: any): SparePart => ({
  id: p.id,
  name: p.name,
  sku: p.sku || "PART",
  barcode: p.barcode || "",
  sellingPrice: Number(p.sellingPrice || 0),
  stockQty: Number(p.totalStock ?? p._count?.stockRows ?? 0),
  categoryName: p.category?.name || p.categoryName || "",
  imageUrl: (() => {
    const raw = String(p.imageUrl || p.images?.[0]?.url || "");
    const apiBase = (process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000").replace(/\/api\/?$/, "");
    return raw.startsWith("/image_storage/") || raw.startsWith("/uploads/") ? `${apiBase}${raw}` : raw;
  })(),
  unit: p.unit?.name || "pcs",
});

interface RepairLineItem {
  id: string;
  type: "PART" | "LABOR" | "OTHER";
  productId?: string;
  name: string;
  qty: number;
  unitPrice: number;
  warrantyMonths: number;
  lineTotal: number;
}

interface CompletedTicket {
  ticketId: string;
  ticketNo: string;
  invoiceNo?: string;
  deviceModel: string;
  imeiSerial: string;
  customerName: string;
  customerPhone: string;
  diagnosisProblem: string;
  technicianName: string;
  items: RepairLineItem[];
  partsTotal: number;
  laborTotal: number;
  grandTotal: number;
  date: string;
  warrantyEligible?: boolean;
  paymentMethod: string;
}

const PAYMENT_METHODS = [
  { id: "CASH", label: "Cash", icon: Banknote },
  { id: "CARD", label: "Card", icon: CreditCard },
  { id: "MOBILE", label: "Mobile", icon: Smartphone },
  { id: "BANK", label: "Bank Transfer", icon: TrendingUp },
];

const PRIORITIES = [
  { id: "LOW", label: "Low", color: "text-slate-500 bg-slate-100" },
  { id: "MEDIUM", label: "Medium", color: "text-amber-600 bg-amber-50" },
  { id: "HIGH", label: "High", color: "text-orange-600 bg-orange-50" },
  { id: "URGENT", label: "Urgent", color: "text-red-600 bg-red-50" },
];

const LABOR_PRESETS = [
  { name: "Screen Replace", price: 500, warranty: 3, icon: Smartphone, color: "text-blue-600", bg: "bg-blue-50", border: "border-blue-100" },
  { name: "Battery Replace", price: 300, warranty: 3, icon: Zap, color: "text-emerald-600", bg: "bg-emerald-50", border: "border-emerald-100" },
  { name: "IC Reballing", price: 800, warranty: 1, icon: Cpu, color: "text-violet-600", bg: "bg-violet-50", border: "border-violet-100" },
  { name: "Water Wash", price: 400, warranty: 0, icon: Activity, color: "text-cyan-600", bg: "bg-cyan-50", border: "border-cyan-100" },
  { name: "Charging Port", price: 350, warranty: 3, icon: Settings2, color: "text-amber-600", bg: "bg-amber-50", border: "border-amber-100" },
  { name: "Software Flash", price: 250, warranty: 1, icon: Monitor, color: "text-indigo-600", bg: "bg-indigo-50", border: "border-indigo-100" },
  { name: "Housing Change", price: 600, warranty: 0, icon: Hammer, color: "text-rose-600", bg: "bg-rose-50", border: "border-rose-100" },
  { name: "Diagnostic Fee", price: 200, warranty: 0, icon: Search, color: "text-slate-600", bg: "bg-slate-100", border: "border-slate-200" },
];

// ── Main Component ─────────────────────────────────────────────────────────

export default function RepairPOSPage() {
  // Data state
  const [parts, setParts] = useState<SparePart[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [technicians, setTechnicians] = useState<{ id: string; name: string }[]>([]);
  const [loadingParts, setLoadingParts] = useState(true);

  // Ticket form state
  const [customerId, setCustomerId] = useState("");
  const [customerSearch, setCustomerSearch] = useState("");
  const [showCustomerDropdown, setShowCustomerDropdown] = useState(false);
  const [deviceModel, setDeviceModel] = useState("");
  const [imeiSerial, setImeiSerial] = useState("");
  const [diagnosisProblem, setDiagnosisProblem] = useState("");
  const [technicianId, setTechnicianId] = useState("");
  const [priority, setPriority] = useState("MEDIUM");
  const [paymentMethod, setPaymentMethod] = useState<"CASH" | "CARD" | "MOBILE" | "BANK">("CASH");
  const [notes, setNotes] = useState("");

  // Cart
  const [cart, setCart] = useState<RepairLineItem[]>([]);

  // Labor adder
  const [laborName, setLaborName] = useState("");
  const [laborPrice, setLaborPrice] = useState("");
  const [laborWarranty, setLaborWarranty] = useState("1");

  // Search
  const [searchFilter, setSearchFilter] = useState("");
  const [partsViewMode, setPartsViewMode] = useState<"grid" | "list">("grid");

  // UI state
  const [submitting, setSubmitting] = useState(false);
  const [completedTicket, setCompletedTicket] = useState<CompletedTicket | null>(null);
  const [activeTab, setActiveTab] = useState<"parts" | "labor">("parts");
  const [isCustomerOpen, setCustomerOpen] = useState(false);
  const [customerModalTab, setCustomerModalTab] = useState<"view" | "add">("view");
  const [newCustomer, setNewCustomer] = useState({ name: "", phone: "", email: "", address: "" });
  const [savingCustomer, setSavingCustomer] = useState(false);

  const customerSearchRef = useRef<HTMLInputElement>(null);
  const laborNameRef = useRef<HTMLInputElement>(null);
  const [cartHydrated, setCartHydrated] = useState(false);
  const cartInitRef = useRef(false);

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
            id: String(it.id || `${it.productId || "part"}-${idx}`),
            type: (it.type === "LABOR" || it.type === "OTHER" ? it.type : "PART") as "PART" | "LABOR" | "OTHER",
            productId: it.productId || undefined,
            name: String(it.name || "Repair Item"),
            qty: Number(it.qty || 1),
            unitPrice: Number(it.unitPrice || it.price || 0),
            lineTotal: Number(it.lineTotal ?? Number(it.qty || 1) * Number(it.unitPrice || it.price || 0)),
            warrantyMonths: Number(it.warrantyMonths || 0),
          })));
          toast.success("Held items resumed");
        }
        localStorage.removeItem("bpos_resume_hold_id");
        localStorage.removeItem("bpos_general_cart");
      } else {
        const savedCart = localStorage.getItem("bpos_repair_pos_cart");
        if (savedCart) {
          const parsed = JSON.parse(savedCart);
          if (Array.isArray(parsed)) {
            setCart(parsed);
          }
        }
      }
      const savedDraft = localStorage.getItem("bpos_repair_pos_draft");
      if (savedDraft) {
        const d = JSON.parse(savedDraft);
        if (d && typeof d === "object") {
          if (typeof d.customerId === "string") setCustomerId(d.customerId);
          if (typeof d.customerSearch === "string") setCustomerSearch(d.customerSearch);
          if (typeof d.deviceModel === "string") setDeviceModel(d.deviceModel);
          if (typeof d.imeiSerial === "string") setImeiSerial(d.imeiSerial);
          if (typeof d.diagnosisProblem === "string") setDiagnosisProblem(d.diagnosisProblem);
          if (typeof d.technicianId === "string") setTechnicianId(d.technicianId);
          if (typeof d.priority === "string") setPriority(d.priority);
          if (d.paymentMethod === "CASH" || d.paymentMethod === "CARD" || d.paymentMethod === "MOBILE" || d.paymentMethod === "BANK") {
            setPaymentMethod(d.paymentMethod);
          }
          if (typeof d.notes === "string") setNotes(d.notes);
        }
      }
    } catch {}
    setCartHydrated(true);
  }, []);

  useEffect(() => {
    if (!cartHydrated) return;
    try {
      localStorage.setItem("bpos_repair_pos_cart", JSON.stringify(cart));
    } catch {}
  }, [cart, cartHydrated]);

  useEffect(() => {
    if (!cartHydrated) return;
    try {
      localStorage.setItem(
        "bpos_repair_pos_draft",
        JSON.stringify({
          customerId,
          customerSearch,
          deviceModel,
          imeiSerial,
          diagnosisProblem,
          technicianId,
          priority,
          paymentMethod,
          notes,
        })
      );
    } catch {}
  }, [
    cartHydrated,
    customerId,
    customerSearch,
    deviceModel,
    imeiSerial,
    diagnosisProblem,
    technicianId,
    priority,
    paymentMethod,
    notes,
  ]);

  // ── Load Data (Server-Side Paginated Parts) ──────────────────────────
  const [partsPage, setPartsPage] = useState(1);
  const [totalPartsCount, setTotalPartsCount] = useState(0);
  const [totalPartsPages, setTotalPartsPages] = useState(1);
  const PARTS_PAGE_SIZE = 18;

  const loadParts = useCallback(async (pageArg = partsPage, searchArg = searchFilter) => {
    setLoadingParts(true);
    try {
      const qs = new URLSearchParams({
        page: String(pageArg),
        limit: String(PARTS_PAGE_SIZE),
        status: "ACTIVE",
        vertical: "repair",
      });
      if (searchArg && searchArg.trim()) qs.set("search", searchArg.trim());
      const res: any = await api.get(`/products?${qs.toString()}`);
      const pData = res?.data?.data ?? res?.data ?? [];
      const pag = res?.data?.pagination ?? res?.pagination ?? res?.meta;
      setParts(Array.isArray(pData) ? pData.map(mapSparePart) : []);
      if (pag) {
        setTotalPartsCount(Number(pag.total ?? pData.length ?? 0));
        setTotalPartsPages(Math.max(1, Number(pag.totalPages ?? Math.ceil((pag.total ?? pData.length ?? 1) / PARTS_PAGE_SIZE))));
      } else {
        setTotalPartsCount(Array.isArray(pData) ? pData.length : 0);
        setTotalPartsPages(1);
      }
    } catch {
      // ignore
    } finally {
      setLoadingParts(false);
    }
  }, [partsPage, searchFilter]);

  const loadData = useCallback(async () => {
    try {
      const [, cusRes, techRes] = await Promise.allSettled([
        loadParts(partsPage, searchFilter),
        api.get("/customers?limit=200"),
        api.get("/v1/salon/staff"),
      ]);

      if (cusRes.status === "fulfilled") {
        const cData = ((cusRes as any).value.data as any)?.data ?? ((cusRes as any).value.data as any) ?? [];
        setCustomers(Array.isArray(cData) ? cData : []);
      }

      if (techRes.status === "fulfilled") {
        const tData = ((techRes as any).value.data as any) ?? [];
        setTechnicians(
          Array.isArray(tData)
            ? tData.map((t: any) => ({ id: t.id, name: t.name }))
            : []
        );
      }
    } catch (e) {
      console.error("Load error", e);
    } finally {
      setLoadingParts(false);
    }
  }, []);

  useEffect(() => { loadData(); }, [loadData]);

  // Fullscreen shortcut
  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen().catch(e => console.error(e));
    } else {
      if (document.exitFullscreen) document.exitFullscreen();
    }
  };

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key.toLowerCase() === 'f') {
        e.preventDefault();
        toggleFullscreen();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  // ── Computed ─────────────────────────────────────────────────────────
  const selectedCustomer = useMemo(
    () => customers.find((c) => c.id === customerId),
    [customers, customerId]
  );

  const filteredCustomers = useMemo(() => {
    const q = customerSearch.toLowerCase().trim();
    if (!q) return customers.slice(0, 20);
    return customers
      .filter((c) => c.name.toLowerCase().includes(q) || (c.phone && c.phone.includes(q)))
      .slice(0, 10);
  }, [customers, customerSearch]);

  useEffect(() => {
    setPartsPage(1);
  }, [searchFilter]);

  useEffect(() => {
    const tId = setTimeout(() => {
      loadParts(partsPage, searchFilter);
    }, 150);
    return () => clearTimeout(tId);
  }, [partsPage, searchFilter, loadParts]);

  const filteredParts = parts;
  const paginatedParts = parts;

  const partsTotal = cart.filter((i) => i.type === "PART").reduce((acc, i) => acc + i.lineTotal, 0);
  const laborTotal = cart.filter((i) => i.type !== "PART").reduce((acc, i) => acc + i.lineTotal, 0);
  const grandTotal = partsTotal + laborTotal;

  const selectedTechnician = useMemo(
    () => technicians.find((t) => t.id === technicianId),
    [technicians, technicianId]
  );

  const selectedPriority = useMemo(
    () => PRIORITIES.find((p) => p.id === priority) ?? PRIORITIES[1],
    [priority]
  );

  // ── Handlers ──────────────────────────────────────────────────────────

  const fmt = (n: number) =>
    `৳${Number(n || 0).toLocaleString("en-BD", { minimumFractionDigits: 0, maximumFractionDigits: 0 })}`;

  const cartQtyByPartId = useMemo(() => {
    const map = new Map<string, number>();
    for (const item of cart) {
      if (item.type === "PART" && item.productId) {
        map.set(item.productId, (map.get(item.productId) ?? 0) + item.qty);
      }
    }
    return map;
  }, [cart]);

  const addPart = (part: SparePart) => {
    if (part.stockQty !== undefined && part.stockQty <= 0) {
      playScanErrorBeep();
      toast.warning(`"${part.name}" is out of stock`, { autoClose: 1800, position: "bottom-right" });
      return;
    }

    const currentInCart = cartQtyByPartId.get(part.id) ?? 0;
    if (part.stockQty !== undefined && currentInCart + 1 > part.stockQty) {
      playScanErrorBeep();
      toast.warning(`Only ${part.stockQty} in stock for "${part.name}"`, {
        autoClose: 1800,
        position: "bottom-right",
      });
      return;
    }

    setCart((prev) => {
      const existing = prev.find((i) => i.productId === part.id && i.type === "PART");
      if (existing) {
        return prev.map((i) =>
          i.productId === part.id && i.type === "PART"
            ? { ...i, qty: i.qty + 1, lineTotal: (i.qty + 1) * i.unitPrice }
            : i
        );
      }
      return [
        ...prev,
        {
          id: `part-${part.id}-${Date.now()}`,
          type: "PART",
          productId: part.id,
          name: part.name,
          qty: 1,
          unitPrice: part.sellingPrice,
          warrantyMonths: 3,
          lineTotal: part.sellingPrice,
        },
      ];
    });
    toast.success(`${part.name} added`, { autoClose: 1200, position: "bottom-right" });
  };

  useBarcodeScanner({
    onScan: async (code) => {
      const trimmed = code.trim().toLowerCase();
      const match = parts.find(
        (p) =>
          (p.barcode && p.barcode.toLowerCase() === trimmed) ||
          (p.sku && p.sku.toLowerCase() === trimmed) ||
          p.id.toLowerCase() === trimmed ||
          p.name.toLowerCase() === trimmed
      );
      if (match) {
        addPart(match);
        return;
      }

      try {
        const res: any = await api.get(`/api/v1/products?search=${encodeURIComponent(code.trim())}&limit=1&vertical=repair&status=ACTIVE`);
        const p = res?.data?.data?.[0] || res?.data?.[0];
        if (p) {
          addPart(mapSparePart(p));
          return;
        }
      } catch {}

      playScanErrorBeep();
      toast.error(`No part found for barcode: ${code}`);
    },
    enabled: true,
  });

  const addLabor = (preset?: { name: string; price: number; warranty: number }) => {
    const rawName = preset ? preset.name : laborName.trim();
    const price = preset ? preset.price : parseFloat(laborPrice);
    if (!rawName || (!preset && !laborPrice.trim()) || Number.isNaN(price) || price < 0) return;

    const parsedWarranty = preset ? preset.warranty : parseInt(laborWarranty, 10);
    const months = Number.isNaN(parsedWarranty) ? 0 : Math.max(0, parsedWarranty);

    setCart((prev) => {
      const existing = prev.find(
        (i) => i.type === "LABOR" && i.name === rawName && i.unitPrice === price && i.warrantyMonths === months
      );
      if (existing) {
        return prev.map((i) =>
          i.id === existing.id ? { ...i, qty: i.qty + 1, lineTotal: (i.qty + 1) * i.unitPrice } : i
        );
      }
      return [
        ...prev,
        {
          id: `labor-${Date.now()}`,
          type: "LABOR",
          name: rawName,
          qty: 1,
          unitPrice: price,
          warrantyMonths: months,
          lineTotal: price,
        },
      ];
    });

    toast.success(`${rawName} added`, { autoClose: 1200, position: "bottom-right" });
    if (!preset) {
      setLaborName("");
      setLaborPrice("");
      setLaborWarranty("1");
      laborNameRef.current?.focus();
    }
  };

  const updateQty = (id: string, delta: number) => {
    const target = cart.find((i) => i.id === id);
    if (!target) return;

    if (delta > 0 && target.type === "PART" && target.productId) {
      const part = parts.find((p) => p.id === target.productId);
      if (part?.stockQty !== undefined && target.qty + delta > part.stockQty) {
        playScanErrorBeep();
        toast.warning(`Only ${part.stockQty} in stock for "${target.name}"`, {
          autoClose: 1800,
          position: "bottom-right",
        });
        return;
      }
    }

    setCart((prev) =>
      prev.map((i) => {
        if (i.id !== id) return i;
        const newQty = Math.max(1, i.qty + delta);
        return { ...i, qty: newQty, lineTotal: newQty * i.unitPrice };
      })
    );
  };

  const cycleWarranty = (id: string) => {
    const options = [0, 1, 3, 6, 12];
    setCart((prev) =>
      prev.map((i) => {
        if (i.id !== id) return i;
        const idx = options.indexOf(i.warrantyMonths);
        const nextMonths = options[(idx + 1) % options.length];
        return { ...i, warrantyMonths: nextMonths };
      })
    );
  };

  const removeLine = (id: string) => setCart((prev) => prev.filter((i) => i.id !== id));

  const saveNewCustomer = async () => {
    if (!newCustomer.name.trim()) return;
    setSavingCustomer(true);
    try {
      const res = await api.post("/customers", newCustomer);
      const created = ((res as any).data as any)?.data ?? ((res as any).data as any);
      if (created?.id) {
        setCustomers((prev) => [created, ...prev]);
        setCustomerId(created.id);
        setCustomerSearch(created.name);
        setCustomerOpen(false);
        setNewCustomer({ name: "", phone: "", email: "", address: "" });
        toast.success("Customer created!");
      }
    } catch {
      toast.error("Failed to create customer");
    } finally {
      setSavingCustomer(false);
    }
  };

  const handleCompleteTicket = async () => {
    if (!deviceModel.trim()) { toast.error("Please enter device model"); return; }
    if (cart.length === 0) { toast.error("Add at least one part or labor item"); return; }

    setSubmitting(true);
    try {
      // Step 1: Create the repair ticket
      const ticketRes = await api.post("/v1/repair/tickets", {
        customerId: customerId || undefined,
        deviceInfo: deviceModel,
        serialNo: imeiSerial || undefined,
        reportedProblem: diagnosisProblem || undefined,
        technicianId: technicianId || undefined,
        priority,
        notes: notes || undefined,
      });

      const ticketData = ((ticketRes as any).data as any)?.data ?? ((ticketRes as any).data as any);
      const ticketId = ticketData?.id;

      if (!ticketId) throw new Error("Failed to create ticket");

      // Step 2: Add all line items
      for (const item of cart) {
        await api.post(`/v1/repair/tickets/${ticketId}/items`, {
          lineType: item.type,
          productId: item.productId || undefined,
          name: item.name,
          qty: item.qty,
          unitPrice: item.unitPrice,
        });
      }

      // Step 3: Fast-track ticket through lifecycle to DELIVERED (finalizes sale + stock deduction)
      const statuses = ["INSPECTION", "ESTIMATE", "APPROVED", "REPAIRING", "QUALITY_CHECK", "READY", "DELIVERED"];
      let deliverData = null;
      for (const st of statuses) {
        const payload: any = { status: st };
        if (st === "DELIVERED") payload.paymentMethod = paymentMethod;
        const sRes = await api.post(`/v1/repair/tickets/${ticketId}/status`, payload);
        if (st === "DELIVERED") {
           deliverData = ((sRes as any).data as any)?.data ?? ((sRes as any).data as any);
        }
      }
      const custName = selectedCustomer?.name || "Walk-in Customer";
      const techName = selectedTechnician?.name || "Technician";

      setCompletedTicket({
        ticketId,
        ticketNo: ticketData?.ticketNo || `TKT-${new Date().getTime().toString().slice(-6)}`,
        invoiceNo: deliverData?.sale?.invoiceNo,
        deviceModel,
        imeiSerial,
        customerName: custName,
        customerPhone: selectedCustomer?.phone || "",
        diagnosisProblem,
        technicianName: techName,
        items: cart,
        partsTotal,
        laborTotal,
        grandTotal,
        date: new Date().toISOString(),
        warrantyEligible: ticketData?.warrantyEligible,
        paymentMethod,
      });

      // Reset form
      setCart([]);
      setCustomerId("");
      setCustomerSearch("");
      setDeviceModel("");
      setImeiSerial("");
      setDiagnosisProblem("");
      setNotes("");
      toast.success("Repair ticket completed & delivered!");
    } catch (err: any) {
      const msg = err?.response?.data?.message || err?.message || "Failed to complete ticket";
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  };

  // ── Render ─────────────────────────────────────────────────────────────

  return (
    <>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700;800;900&display=swap');
        
        .repair-pos * { font-family: 'Inter', sans-serif; }

        .card-3d {
          transform-style: preserve-3d;
          transition: all 0.3s cubic-bezier(0.175, 0.885, 0.32, 1.275);
        }
        .card-3d:hover {
          transform: translateY(-2px) rotateX(1deg);
          box-shadow: 0 20px 40px -12px rgba(79, 70, 229, 0.2);
        }

        .part-card {
          transition: all 0.22s cubic-bezier(0.175, 0.885, 0.32, 1.275);
          transform: translateY(0px);
        }
        .part-card:hover {
          transform: translateY(-3px);
          box-shadow: 0 12px 32px -4px rgba(79, 70, 229, 0.18);
        }
        .part-card:active {
          transform: translateY(0px) scale(0.98);
        }

        .btn-glow {
          position: relative;
          overflow: hidden;
        }
        .btn-glow::after {
          content: '';
          position: absolute;
          inset: 0;
          background: linear-gradient(135deg, rgba(255,255,255,0.2) 0%, transparent 50%);
          border-radius: inherit;
          opacity: 0;
          transition: opacity 0.2s;
        }
        .btn-glow:hover::after { opacity: 1; }

        .shimmer {
          background: linear-gradient(90deg, #f0f4ff 25%, #e8efff 50%, #f0f4ff 75%);
          background-size: 200% 100%;
          animation: shimmer 1.5s infinite;
        }
        @keyframes shimmer { 0% { background-position: -200% 0; } 100% { background-position: 200% 0; } }

        .badge-pulse {
          animation: badgePulse 2s ease-in-out infinite;
        }
        @keyframes badgePulse {
          0%, 100% { opacity: 1; }
          50% { opacity: 0.7; }
        }

        .cart-item-enter {
          animation: slideIn 0.25s ease-out;
        }
        @keyframes slideIn {
          from { opacity: 0; transform: translateX(16px); }
          to { opacity: 1; transform: translateX(0); }
        }

        .glass-card {
          background: rgba(255, 255, 255, 0.85);
          backdrop-filter: blur(12px);
          border: 1px solid rgba(226, 232, 240, 0.8);
        }

        .stat-card {
          background: linear-gradient(135deg, #ffffff 0%, #f8faff 100%);
          border: 1px solid #e2e8f0;
          transition: all 0.2s ease;
        }
        .stat-card:hover {
          border-color: #a5b4fc;
          box-shadow: 0 4px 16px rgba(99, 102, 241, 0.1);
        }

        .priority-urgent { border-left: 3px solid #ef4444; }
        .priority-high { border-left: 3px solid #f97316; }
        .priority-medium { border-left: 3px solid #f59e0b; }
        .priority-low { border-left: 3px solid #94a3b8; }

        .tab-active {
          background: linear-gradient(135deg, #4f46e5, #7c3aed);
          color: white;
          box-shadow: 0 4px 12px rgba(79, 70, 229, 0.3);
        }

        ::-webkit-scrollbar { width: 4px; height: 4px; }
        ::-webkit-scrollbar-track { background: #f1f5f9; border-radius: 10px; }
        ::-webkit-scrollbar-thumb { background: #cbd5e1; border-radius: 10px; }
        ::-webkit-scrollbar-thumb:hover { background: #94a3b8; }

        .field-label {
          font-size: 11px;
          font-weight: 700;
          color: #475569;
          text-transform: uppercase;
          letter-spacing: 0.08em;
          margin-bottom: 4px;
        }

        .mesh-bg {
          background: linear-gradient(-45deg, #e0e7ff, #f8fafc, #ede9fe, #f1f5f9);
          background-size: 400% 400%;
          animation: gradientBg 15s ease infinite;
        }
        @keyframes gradientBg {
          0% { background-position: 0% 50%; }
          50% { background-position: 100% 50%; }
          100% { background-position: 0% 50%; }
        }

        .btn-sweep {
          position: relative;
          overflow: hidden;
          transition: all 0.3s cubic-bezier(0.25, 0.8, 0.25, 1);
        }
        .btn-sweep::after {
          content: '';
          position: absolute;
          top: 0;
          left: -100%;
          width: 50%;
          height: 100%;
          background: linear-gradient(90deg, transparent, rgba(255,255,255,0.4), transparent);
          transform: skewX(-20deg);
          animation: sweep 3s infinite;
        }
        @keyframes sweep {
          0% { left: -100%; }
          20% { left: 200%; }
          100% { left: 200%; }
        }

        .glass-panel {
          background: rgba(255, 255, 255, 0.65);
          backdrop-filter: blur(20px) saturate(180%);
          -webkit-backdrop-filter: blur(20px) saturate(180%);
          border: 1px solid rgba(255, 255, 255, 0.8);
          box-shadow: 0 8px 32px 0 rgba(31, 38, 135, 0.07);
        }

        .field-input {
          width: 100%;
          border-radius: 12px;
          border: 1.5px solid rgba(226, 232, 240, 0.8);
          background: rgba(255, 255, 255, 0.8);
          padding: 8px 12px;
          font-size: 13px;
          color: #0f172a;
          outline: none;
          box-shadow: inset 0 2px 4px rgba(0,0,0,0.02);
          transition: all 0.2s cubic-bezier(0.4, 0, 0.2, 1);
        }
        .field-input:focus {
          border-color: #8b5cf6;
          background: #ffffff;
          box-shadow: inset 0 1px 2px rgba(0,0,0,0.01), 0 0 0 4px rgba(139, 92, 246, 0.15);
        }
        .field-input::placeholder { color: #94a3b8; }
        
        .card-3d {
          transition: all 0.3s cubic-bezier(0.34, 1.56, 0.64, 1);
        }
        .card-3d:hover {
          transform: translateY(-4px) scale(1.01);
          box-shadow: 0 20px 40px -15px rgba(99, 102, 241, 0.2);
          border-color: rgba(99, 102, 241, 0.3);
        }
      `}</style>

      <div className="repair-pos h-screen w-screen flex flex-col bg-slate-50 select-none overflow-hidden">

        {/* ── TOP NAV BAR ───────────────────────────────────────────────── */}
        <header className="flex-none flex items-center justify-between gap-4 px-4 py-2 bg-white border-b border-slate-200 z-20">
          <div className="flex items-center gap-3">
            <Link
              href="/repair"
              className="flex items-center gap-1.5 rounded-md px-2.5 py-1.5 bg-slate-100 hover:bg-indigo-50 text-slate-600 hover:text-indigo-600 transition-colors font-semibold text-xs"
            >
              <ChevronLeft size={15} /> Back
            </Link>

            <div className="w-px h-5 bg-slate-200" />

            <PosBrandLogo
              label="Repair POS"
              variant="blue"
              subTextClassName="text-indigo-600"
            />

            <div className="hidden sm:flex items-center gap-1.5 ml-1 px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-200/70">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
              <span className="text-[10px] font-bold text-emerald-700 uppercase tracking-wider">Live</span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {/* Priority selector */}
            <select
              value={priority}
              onChange={(e) => setPriority(e.target.value)}
              className="text-xs font-semibold rounded-md border border-slate-200 bg-slate-50 hover:bg-white focus:bg-white px-2.5 py-1.5 text-slate-700 focus:outline-none focus:border-indigo-400 cursor-pointer transition-colors"
            >
              {PRIORITIES.map((p) => (
                <option key={p.id} value={p.id}>{p.label} Priority</option>
              ))}
            </select>

            {/* Technician selector */}
            <select
              value={technicianId}
              onChange={(e) => setTechnicianId(e.target.value)}
              className="text-xs font-semibold rounded-md border border-slate-200 bg-slate-50 hover:bg-white focus:bg-white px-2.5 py-1.5 text-slate-700 focus:outline-none focus:border-indigo-400 min-w-[155px] cursor-pointer transition-colors"
            >
              <option value="">-- Select Technician --</option>
              {technicians.map((t) => (
                <option key={t.id} value={t.id}>{t.name}</option>
              ))}
            </select>

            <LanguageToggle />

            <button
              onClick={toggleFullscreen}
              className="p-1.5 rounded-md text-slate-500 hover:text-indigo-600 hover:bg-indigo-50 transition-colors"
              title="Toggle Fullscreen (F)"
            >
              <Maximize size={15} />
            </button>
            <button
              onClick={loadData}
              className="p-1.5 rounded-md text-slate-500 hover:text-indigo-600 hover:bg-indigo-50 transition-colors"
              title="Refresh"
            >
              <RefreshCcw size={15} />
            </button>
          </div>
        </header>

        {/* ── MAIN CONTENT ──────────────────────────────────────────────── */}
        <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 gap-3 p-3 overflow-hidden">

          {/* LEFT PANEL – Parts/Labor catalog */}
          <div className="lg:col-span-7 xl:col-span-8 flex flex-col gap-2.5 min-h-0">

            {/* Stats Row */}
            <div className="flex-none grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              {[
                { label: "Parts in Catalog", value: totalPartsCount || parts.length, icon: Package, color: "text-indigo-600", bg: "bg-indigo-50", border: "border-indigo-100" },
                { label: "Items in Ticket", value: cart.length, icon: ShoppingBag, color: "text-violet-600", bg: "bg-violet-50", border: "border-violet-100" },
                { label: "Parts Cost", value: fmt(partsTotal), icon: Tag, color: "text-blue-600", bg: "bg-blue-50", border: "border-blue-100" },
                { label: "Labor Charge", value: fmt(laborTotal), icon: Hammer, color: "text-emerald-600", bg: "bg-emerald-50", border: "border-emerald-100" },
              ].map((stat) => (
                <div key={stat.label} className={`bg-white border ${stat.border} rounded-lg px-3 py-2 flex items-center gap-2.5 shadow-[0_1px_2px_rgba(15,23,42,0.03)]`}>
                  <div className={`w-8 h-8 rounded-md ${stat.bg} flex items-center justify-center flex-shrink-0`}>
                    <stat.icon size={15} className={stat.color} />
                  </div>
                  <div className="min-w-0">
                    <p className="text-[10.5px] text-slate-500 font-semibold truncate">{stat.label}</p>
                    <p className={`text-sm font-extrabold ${stat.color} truncate tabular-nums`}>{stat.value}</p>
                  </div>
                </div>
              ))}
            </div>

            {/* Tab Bar */}
            <div className="flex-none flex items-center gap-1 p-1 rounded-lg bg-white border border-slate-200 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
              {(["parts", "labor"] as const).map((tab) => (
                <button
                  key={tab}
                  onClick={() => setActiveTab(tab)}
                  className={cn(
                    "flex-1 py-1.5 rounded-md text-xs font-bold transition-all duration-150 flex items-center justify-center gap-1.5 cursor-pointer",
                    activeTab === tab
                      ? "bg-indigo-600 text-white shadow-sm"
                      : "text-slate-600 hover:text-indigo-600 hover:bg-indigo-50/70"
                  )}
                >
                  {tab === "parts" ? <><Package size={13} /> Spare Parts Catalog</> : <><Cpu size={13} /> Add Labor / Service</>}
                </button>
              ))}
            </div>

            {/* Parts Panel */}
            {activeTab === "parts" && (
              <div className="flex-1 min-h-0 bg-white border border-slate-200 rounded-lg p-3.5 flex flex-col shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
                {/* Search + view toggle */}
                <div className="flex-none pb-3 mb-2 border-b border-slate-100 flex items-center gap-2">
                  <div className="relative flex-1">
                    <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                    <input
                      type="text"
                      value={searchFilter}
                      onChange={(e) => setSearchFilter(e.target.value)}
                      placeholder="Search parts by name, SKU or category..."
                      className="w-full pl-9 pr-8 py-1.5 rounded-md border border-slate-200 bg-slate-50 text-xs font-medium text-slate-700 placeholder:text-slate-400 focus:outline-none focus:border-indigo-400 focus:bg-white transition"
                    />
                    {searchFilter && (
                      <button onClick={() => setSearchFilter("")} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600">
                        <X size={13} />
                      </button>
                    )}
                  </div>
                  <div className="flex items-center gap-1 bg-slate-100 rounded-md p-0.5">
                    {(["list", "grid"] as const).map((mode) => (
                      <button
                        key={mode}
                        onClick={() => setPartsViewMode(mode)}
                        className={cn(
                          "p-1.5 rounded-md transition cursor-pointer",
                          partsViewMode === mode ? "bg-white text-indigo-600 shadow-sm" : "text-slate-400 hover:text-slate-600"
                        )}
                      >
                        {mode === "list" ? <List size={13} /> : <LayoutGrid size={13} />}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Parts list */}
                <div className="flex-1 min-h-0 overflow-y-auto py-1 pr-1">
                  {loadingParts ? (
                    <div className={cn(partsViewMode === "grid" ? "grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5 gap-2.5" : "space-y-2")}>
                      {Array.from({ length: 8 }).map((_, i) => (
                        <div key={i} className="h-36 rounded-lg shimmer col-span-1" />
                      ))}
                    </div>
                  ) : filteredParts.length === 0 ? (
                    <div className="py-16 text-center">
                      <Package size={40} className="mx-auto text-slate-300 mb-3" />
                      <p className="text-sm font-bold text-slate-500">No parts found</p>
                      <p className="text-xs text-slate-400 mt-1">Try a different search term</p>
                    </div>
                  ) : partsViewMode === "grid" ? (
                    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5 gap-2.5">
                      {paginatedParts.map((part) => {
                        const inCartQty = cartQtyByPartId.get(part.id) ?? 0;
                        const isOutOfStock = part.stockQty !== undefined && part.stockQty <= 0;
                        const isLowStock = !isOutOfStock && part.stockQty !== undefined && part.stockQty <= 5;
                        const stockLabel =
                          part.stockQty === undefined
                            ? "In stock"
                            : isOutOfStock
                            ? "Out"
                            : isLowStock
                            ? `Low · ${part.stockQty}`
                            : `${part.stockQty}`;

                        return (
                          <div
                            role="button"
                            tabIndex={isOutOfStock ? -1 : 0}
                            key={part.id}
                            onClick={() => !isOutOfStock && addPart(part)}
                            onKeyDown={(e) => {
                              if (!isOutOfStock && (e.key === "Enter" || e.key === " ")) {
                                e.preventDefault();
                                addPart(part);
                              }
                            }}
                            className={cn(
                              "group relative flex flex-col bg-white border rounded-lg overflow-hidden transition-all duration-150 shadow-xs text-left",
                              isOutOfStock
                                ? "border-slate-200 opacity-55 cursor-not-allowed"
                                : inCartQty > 0
                                ? "border-indigo-500 ring-2 ring-indigo-500/25 shadow-sm cursor-pointer"
                                : "border-slate-200/90 hover:border-indigo-400 hover:shadow-md cursor-pointer"
                            )}
                          >
                            {/* Compact Image Stage (16:10 like Retail POS) */}
                            <div className="w-full aspect-[16/10] bg-indigo-50/60 flex items-center justify-center relative overflow-hidden shrink-0 border-b border-slate-100">
                              <span className={cn(
                                "absolute top-1.5 left-1.5 text-[9.5px] font-bold px-1.5 py-0.5 rounded z-10 shadow-2xs tabular-nums",
                                isOutOfStock
                                  ? "bg-rose-600 text-white"
                                  : isLowStock
                                  ? "bg-amber-500 text-white"
                                  : "bg-emerald-600/90 text-white"
                              )}>
                                {stockLabel}
                              </span>
                              {inCartQty > 0 && (
                                <span className="absolute top-1.5 right-1.5 min-w-5 h-5 px-1 rounded-full bg-indigo-600 text-white flex items-center justify-center text-[10px] font-bold tabular-nums z-10 ring-2 ring-white shadow-xs">
                                  {inCartQty}
                                </span>
                              )}
                              {part.imageUrl ? (
                                <>
                                  <img
                                    src={part.imageUrl}
                                    alt={part.name}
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
                              <p
                                className={cn(
                                  "text-[11.5px] font-bold truncate leading-tight transition-colors",
                                  isOutOfStock ? "text-slate-500" : "text-slate-800 group-hover:text-indigo-700"
                                )}
                                title={part.name}
                              >
                                {part.name}
                              </p>
                              <div className="flex items-center justify-between gap-1 mt-0.5">
                                <span className="text-[9.5px] text-slate-400 font-mono truncate">
                                  {part.sku}
                                </span>
                                {part.categoryName && (
                                  <span className="text-[9.5px] text-indigo-600 font-semibold truncate max-w-[55%]">
                                    {part.categoryName}
                                  </span>
                                )}
                              </div>
                            </div>

                            {/* Compact Price Footer */}
                            <div className="px-2.5 py-1.5 shrink-0 flex items-center justify-between gap-1 bg-indigo-50/70 border-t border-indigo-100">
                              <span className={cn(
                                "text-xs font-extrabold tabular-nums truncate",
                                isOutOfStock ? "text-slate-400" : "text-indigo-700"
                              )}>
                                {fmt(part.sellingPrice)}
                              </span>
                              {!isOutOfStock && (
                                <span className="w-6 h-6 rounded bg-indigo-600 text-white group-hover:bg-indigo-700 flex items-center justify-center shrink-0 shadow-xs transition-colors">
                                  <Plus size={13} strokeWidth={2.5} />
                                </span>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {paginatedParts.map((part) => {
                        const inCartQty = cartQtyByPartId.get(part.id) ?? 0;
                        const isOutOfStock = part.stockQty !== undefined && part.stockQty <= 0;
                        const isLowStock = !isOutOfStock && part.stockQty !== undefined && part.stockQty <= 5;
                        const stockLabel =
                          part.stockQty === undefined
                            ? "In stock"
                            : isOutOfStock
                            ? "Out"
                            : isLowStock
                            ? `Low · ${part.stockQty}`
                            : `${part.stockQty}`;

                        return (
                          <button
                            type="button"
                            key={part.id}
                            disabled={isOutOfStock}
                            onClick={() => addPart(part)}
                            className={cn(
                              "group relative w-full text-left rounded-lg border transition-all duration-150 flex items-center p-2.5 bg-white",
                              isOutOfStock
                                ? "border-slate-200 opacity-60 cursor-not-allowed"
                                : inCartQty > 0
                                ? "border-indigo-500 ring-2 ring-indigo-500/15 shadow-sm hover:shadow-md cursor-pointer"
                                : "border-slate-200/90 hover:border-indigo-400 hover:shadow-sm cursor-pointer"
                            )}
                          >
                            <div className="w-11 h-11 rounded-md bg-indigo-50/70 border border-indigo-100 flex items-center justify-center flex-shrink-0 overflow-hidden">
                              {part.imageUrl ? (
                                <>
                                  <img
                                    src={part.imageUrl}
                                    alt={part.name}
                                    onError={(e) => {
                                      const img = e.currentTarget;
                                      img.style.display = "none";
                                      const fb = img.nextElementSibling as HTMLElement | null;
                                      if (fb) fb.style.display = "inline-flex";
                                    }}
                                    className="w-full h-full object-cover"
                                  />
                                  <span style={{ display: "none" }} className="text-indigo-500"><Package size={18} /></span>
                                </>
                              ) : (
                                <Package size={18} className="text-indigo-500" />
                              )}
                            </div>

                            <div className="ml-3 flex-1 min-w-0">
                              <div className="flex items-center justify-between gap-2">
                                <div className="flex items-center gap-2 min-w-0">
                                  <p className={cn(
                                    "text-[13px] font-bold truncate transition-colors",
                                    isOutOfStock ? "text-slate-500" : "text-slate-800 group-hover:text-indigo-700"
                                  )}>
                                    {part.name}
                                  </p>
                                  {inCartQty > 0 && (
                                    <span className="inline-flex items-center px-1.5 py-0.5 rounded-full bg-indigo-600 text-white text-[10px] font-bold tabular-nums flex-shrink-0">
                                      {inCartQty}
                                    </span>
                                  )}
                                </div>
                                <span className={cn(
                                  "text-sm font-extrabold tabular-nums flex-shrink-0",
                                  isOutOfStock ? "text-slate-400" : "text-indigo-700"
                                )}>
                                  {fmt(part.sellingPrice)}
                                </span>
                              </div>

                              <div className="flex flex-wrap items-center gap-1.5 mt-1">
                                <span className="text-[10px] text-slate-500 font-mono bg-slate-100 px-1.5 py-0.5 rounded">
                                  {part.sku}
                                </span>
                                {part.categoryName && (
                                  <span className="text-[10px] text-indigo-700 bg-indigo-50 px-1.5 py-0.5 rounded font-semibold">
                                    {part.categoryName}
                                  </span>
                                )}
                                <span className={cn(
                                  "text-[10px] font-bold px-1.5 py-0.5 rounded",
                                  isOutOfStock
                                    ? "bg-rose-50 text-rose-700"
                                    : isLowStock
                                    ? "bg-amber-50 text-amber-700"
                                    : "bg-emerald-50 text-emerald-700"
                                )}>
                                  {isOutOfStock ? "Out of Stock" : `${stockLabel} in stock`}
                                </span>
                              </div>
                            </div>

                            <span className={cn(
                              "ml-3 w-7 h-7 rounded-md flex items-center justify-center flex-shrink-0 transition-all",
                              isOutOfStock
                                ? "bg-slate-200 text-slate-400"
                                : "bg-indigo-600 text-white shadow-xs group-hover:bg-indigo-700 group-active:scale-95"
                            )}>
                              <Plus size={14} strokeWidth={2.5} />
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>

                {paginatedParts.length > 0 && (
                  <div className="flex-none flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 bg-white pt-2.5 mt-1">
                    <span className="text-xs font-semibold text-slate-500">
                      Showing {paginatedParts.length} of {totalPartsCount || parts.length} products (Page {partsPage} of {totalPartsPages})
                    </span>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        disabled={partsPage <= 1}
                        onClick={() => setPartsPage((p) => Math.max(1, p - 1))}
                        className="h-7 px-2.5 rounded-md border border-slate-200 bg-white text-xs font-bold text-slate-700 hover:bg-indigo-50 hover:text-indigo-700 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                      >
                        Prev
                      </button>
                      {Array.from({ length: totalPartsPages }, (_, i) => i + 1).map((pNum) => (
                        <button
                          key={pNum}
                          type="button"
                          onClick={() => setPartsPage(pNum)}
                          className={cn(
                            "w-7 h-7 rounded-md text-xs font-bold transition-all cursor-pointer flex items-center justify-center",
                            partsPage === pNum
                              ? "bg-indigo-600 text-white shadow-sm"
                              : "bg-white border border-slate-200 text-slate-700 hover:bg-indigo-50 hover:text-indigo-700 hover:border-indigo-300"
                          )}
                        >
                          {pNum}
                        </button>
                      ))}
                      <button
                        type="button"
                        disabled={partsPage >= totalPartsPages}
                        onClick={() => setPartsPage((p) => Math.min(totalPartsPages, p + 1))}
                        className="h-7 px-2.5 rounded-md border border-slate-200 bg-white text-xs font-bold text-slate-700 hover:bg-indigo-50 hover:text-indigo-700 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                      >
                        Next
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Labor Panel */}
            {activeTab === "labor" && (
              <div className="flex-1 flex flex-col gap-3 min-h-0">
                <div className="flex-none bg-white border border-slate-200 rounded-lg p-5 flex flex-col gap-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
                  <div className="flex items-center gap-2 mb-1">
                    <div className="w-8 h-8 rounded-md bg-gradient-to-br from-amber-400 to-orange-500 flex items-center justify-center shadow-sm shadow-amber-200">
                      <Hammer size={15} className="text-white" />
                    </div>
                    <div>
                      <h3 className="text-sm font-extrabold text-slate-700">Add Labor / Service Line</h3>
                      <p className="text-[10px] text-slate-400">E.g. IC Reballing, Water Wash, Screen Calibration</p>
                    </div>
                  </div>

                  <div className="grid grid-cols-12 gap-3">
                    <div className="col-span-12 xl:col-span-6">
                      <label className="field-label">Service / Labor Description</label>
                      <input
                        ref={laborNameRef}
                        type="text"
                        className="field-input"
                        placeholder="e.g. Screen Replacement Labor..."
                        value={laborName}
                        onChange={(e) => setLaborName(e.target.value)}
                        onKeyDown={(e) => e.key === "Enter" && addLabor()}
                      />
                    </div>
                    <div className="col-span-6 xl:col-span-3">
                      <label className="field-label">Service Charge (৳)</label>
                      <input
                        type="number"
                        className="field-input"
                        placeholder="0.00"
                        value={laborPrice}
                        onChange={(e) => setLaborPrice(e.target.value)}
                        onKeyDown={(e) => e.key === "Enter" && addLabor()}
                      />
                    </div>
                    <div className="col-span-6 xl:col-span-3">
                      <label className="field-label">Warranty (Months)</label>
                      <select
                        value={laborWarranty}
                        onChange={(e) => setLaborWarranty(e.target.value)}
                        className="field-input cursor-pointer"
                      >
                        {[0, 1, 3, 6, 12].map((m) => (
                          <option key={m} value={m}>{m === 0 ? "No Warranty" : `${m} Month${m > 1 ? "s" : ""}`}</option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => addLabor()}
                    disabled={!laborName.trim() || !laborPrice}
                    className="btn-glow w-full py-3 rounded-sm bg-gradient-to-r from-amber-500 to-orange-500 text-white text-sm font-extrabold shadow-md shadow-amber-200 disabled:opacity-40 disabled:cursor-not-allowed transition-all hover:from-amber-400 hover:to-orange-400 flex items-center justify-center gap-2"
                  >
                    <Plus size={16} /> Add Labor to Ticket
                  </button>
                </div>

                {/* Common labor presets */}
                <div className="flex-1 min-h-0 glass-panel rounded-sm p-4 flex flex-col">
                  <div className="flex-none flex items-center justify-between mb-3">
                    <div className="flex items-center gap-2">
                      <p className="text-[11px] font-extrabold text-slate-600 uppercase tracking-wider">Quick Labor Presets</p>
                      <span className="text-[10px] font-bold text-amber-700 bg-amber-50 border border-amber-200/80 rounded px-1.5 py-0.5 tabular-nums">
                        {LABOR_PRESETS.length}
                      </span>
                    </div>
                    <span className="text-[10px] font-semibold text-slate-500 bg-slate-100/80 px-2 py-0.5 rounded-md border border-slate-200/70">
                      1-Click Add
                    </span>
                  </div>
                  
                  <div className="flex-1 min-h-0 overflow-y-auto pr-1">
                    <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-2.5 content-start pb-2">
                      {LABOR_PRESETS.map((preset) => {
                        const inCartQty = cart
                          .filter((i) => i.type === "LABOR" && i.name === preset.name)
                          .reduce((sum, i) => sum + i.qty, 0);

                        return (
                          <button
                            type="button"
                            key={preset.name}
                            onClick={() => addLabor(preset)}
                            className={cn(
                              "group w-full text-left p-3.5 rounded-lg border transition-all duration-200 flex flex-col justify-between gap-2.5 hover:-translate-y-0.5 cursor-pointer",
                              inCartQty > 0
                                ? "bg-white border-amber-500 ring-2 ring-amber-500/15 shadow-sm hover:shadow-md"
                                : "bg-white border-slate-200/90 shadow-sm hover:border-amber-300 hover:shadow-md"
                            )}
                          >
                            <div className="flex items-start justify-between gap-2 w-full">
                              <div
                                className={cn(
                                  "w-9 h-9 rounded-lg border flex items-center justify-center flex-shrink-0 transition-transform duration-200 group-hover:scale-105",
                                  preset.bg,
                                  preset.border
                                )}
                              >
                                <preset.icon size={16} className={preset.color} />
                              </div>

                              {inCartQty > 0 ? (
                                <span className="inline-flex items-center px-1.5 py-0.5 rounded-md bg-amber-500 text-white text-[10px] font-bold tabular-nums shadow-sm">
                                  {inCartQty} added
                                </span>
                              ) : preset.warranty > 0 ? (
                                <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-emerald-50 text-emerald-700 border border-emerald-200/70 text-[10px] font-bold">
                                  <ShieldCheck size={10} />
                                  {preset.warranty}m
                                </span>
                              ) : (
                                <span className="inline-flex items-center px-1.5 py-0.5 rounded-md bg-slate-100 text-slate-500 text-[10px] font-semibold">
                                  Service
                                </span>
                              )}
                            </div>

                            <p className="text-[13px] font-bold text-slate-800 group-hover:text-amber-700 transition-colors leading-snug truncate w-full">
                              {preset.name}
                            </p>

                            <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100 w-full">
                              <span className="text-[14px] font-black text-slate-800 tabular-nums">
                                {fmt(preset.price)}
                              </span>
                              <span className="w-7 h-7 rounded-md bg-amber-500 text-white group-hover:bg-amber-600 shadow-sm flex items-center justify-center transition-all group-active:scale-95">
                                <Plus size={14} strokeWidth={2.75} />
                              </span>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* RIGHT PANEL – Job Ticket Builder */}
          <div className="lg:col-span-5 xl:col-span-4 flex flex-col min-h-0 bg-white border border-slate-200 rounded-lg overflow-hidden shadow-[0_1px_3px_rgba(15,23,42,0.04)]">

            {/* Customer selector */}
            <div className="flex-none p-3.5 border-b border-slate-100">
              <div className="flex items-center justify-between mb-2.5">
                <p className="text-[11px] font-extrabold text-slate-600 uppercase tracking-wider flex items-center gap-1.5">
                  <User size={12} className="text-indigo-500" /> Customer
                </p>
                <button
                  onClick={() => { setCustomerModalTab("view"); setCustomerOpen(true); }}
                  className="text-[10.5px] font-bold text-indigo-600 hover:text-indigo-700 flex items-center gap-1 px-2 py-1 bg-indigo-50 hover:bg-indigo-100 rounded-md transition-colors cursor-pointer"
                >
                  <UserPlus size={11} /> Select / Add
                </button>
              </div>

              <div className="relative">
                {selectedCustomer ? (
                  <div
                    className="flex items-center gap-3 p-2.5 rounded-lg bg-indigo-50/90 border border-indigo-200 cursor-pointer hover:border-indigo-300 transition"
                    onClick={() => { setCustomerModalTab("view"); setCustomerOpen(true); }}
                  >
                    <div className="w-8 h-8 rounded-md bg-indigo-600 text-white flex items-center justify-center font-extrabold text-sm flex-shrink-0">
                      {selectedCustomer.name.charAt(0).toUpperCase()}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-[13px] font-bold text-indigo-950 truncate">{selectedCustomer.name}</p>
                      {selectedCustomer.phone && (
                        <p className="text-[11px] text-indigo-600 font-medium">{selectedCustomer.phone}</p>
                      )}
                    </div>
                    <button
                      type="button"
                      title="Switch back to Walk-in Customer"
                      onClick={(e) => { e.stopPropagation(); setCustomerId(""); setCustomerSearch(""); }}
                      className="w-6 h-6 rounded-md text-indigo-400 hover:text-indigo-700 hover:bg-indigo-100 flex items-center justify-center transition"
                    >
                      <X size={14} />
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => { setCustomerModalTab("view"); setCustomerOpen(true); }}
                    className="w-full text-left flex items-center gap-3 p-2.5 rounded-lg bg-slate-50 border border-slate-200/90 hover:border-indigo-300 hover:bg-white transition group"
                  >
                    <div className="w-8 h-8 rounded-md bg-slate-200/80 text-slate-600 group-hover:bg-indigo-50 group-hover:text-indigo-600 flex items-center justify-center flex-shrink-0 transition">
                      <User size={15} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-1.5">
                        <p className="text-[13px] font-bold text-slate-700 truncate">Walk-in Customer</p>
                        <span className="text-[9.5px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded bg-slate-200/70 text-slate-600">
                          Default
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-400">Click to select or add customer</p>
                    </div>
                    <ChevronRight size={15} className="text-slate-400 group-hover:text-indigo-500 transition flex-shrink-0" />
                  </button>
                )}
              </div>
            </div>

            {/* Device Info */}
            <div className="flex-none p-4 border-b border-white/40 bg-white/20 space-y-3">
              <p className="text-[11px] font-extrabold text-slate-600 uppercase tracking-wider flex items-center gap-1.5">
                <Smartphone size={12} className="text-indigo-500" /> Device Information
              </p>
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="field-label">Device Model *</label>
                  <input
                    type="text"
                    className="field-input"
                    placeholder="e.g. iPhone 15 Pro, Samsung S24..."
                    value={deviceModel}
                    onChange={(e) => setDeviceModel(e.target.value)}
                  />
                </div>
                <div>
                  <label className="field-label">IMEI / Serial No.</label>
                  <input
                    type="text"
                    className="field-input font-mono"
                    placeholder="IMEI or Serial #"
                    value={imeiSerial}
                    onChange={(e) => setImeiSerial(e.target.value)}
                  />
                </div>
              </div>
              <div>
                <label className="field-label">Problem / Diagnosis</label>
                <input
                  type="text"
                  className="field-input"
                  placeholder="Describe the device problem and findings..."
                  value={diagnosisProblem}
                  onChange={(e) => setDiagnosisProblem(e.target.value)}
                />
              </div>
            </div>

            {/* Cart / Job Ticket */}
            <div className="flex-1 min-h-0 flex flex-col overflow-hidden bg-white/10">
              <div className="flex-none px-4 py-3 border-b border-white/40 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Receipt size={14} className="text-indigo-500" />
                  <span className="text-xs font-extrabold text-gray-600">Job Ticket</span>
                  {cart.length > 0 && (
                    <span className="bg-indigo-600 text-white text-[10px] font-bold rounded-full px-1.5 py-0.5">
                      {cart.length}
                    </span>
                  )}
                </div>
                {cart.length > 0 && (
                  <button
                    onClick={() => setCart([])}
                    className="text-[10px] font-bold text-red-400 hover:text-red-600 transition"
                  >
                    Clear All
                  </button>
                )}
              </div>

              <div className="flex-1 min-h-0 overflow-y-auto p-3">
                {cart.length === 0 ? (
                  <div className="h-full flex flex-col items-center justify-center text-center py-8">
                    <div className="w-16 h-16 rounded-sm bg-gradient-to-br from-slate-100 to-indigo-50 flex items-center justify-center mb-3 shadow-inner">
                      <Wrench size={28} className="text-slate-300" />
                    </div>
                    <p className="text-xs font-bold text-slate-400">No Items Added Yet</p>
                    <p className="text-[11px] text-slate-300 mt-1">Select parts from catalog or add labor charges</p>
                  </div>
                ) : (
                  <div className="space-y-2">
                    {cart.map((item) => {
                      const matchedPart =
                        item.type === "PART" && item.productId
                          ? parts.find((p) => p.id === item.productId)
                          : undefined;
                      const maxStock = matchedPart?.stockQty;
                      const atStockLimit = maxStock !== undefined && item.qty >= maxStock;

                      return (
                        <div
                          key={item.id}
                          className={cn(
                            "cart-item-enter group px-3 py-2.5 rounded-lg bg-white border border-slate-200/90 shadow-sm hover:border-indigo-200 transition-all border-l-[3px] flex items-center justify-between gap-3",
                            item.type === "PART" ? "border-l-indigo-500" : "border-l-amber-500"
                          )}
                        >
                          <div className="min-w-0 flex-1">
                            <p className="text-[13px] font-bold text-slate-800 leading-snug truncate">
                              {item.name}
                            </p>
                            <div className="flex flex-wrap items-center gap-1.5 mt-1">
                              <span
                                className={cn(
                                  "text-[9.5px] font-extrabold rounded px-1.5 py-0.5 uppercase tracking-wider",
                                  item.type === "PART"
                                    ? "bg-indigo-50 text-indigo-700 border border-indigo-100"
                                    : "bg-amber-50 text-amber-700 border border-amber-100"
                                )}
                              >
                                {item.type}
                              </span>
                              <button
                                type="button"
                                onClick={() => cycleWarranty(item.id)}
                                title="Click to cycle warranty duration"
                                className={cn(
                                  "text-[10px] font-bold rounded px-1.5 py-0.5 inline-flex items-center gap-1 border transition-colors cursor-pointer",
                                  item.warrantyMonths > 0
                                    ? "text-emerald-700 bg-emerald-50 border-emerald-200/70 hover:bg-emerald-100"
                                    : "text-slate-500 bg-slate-50 border-slate-200/70 hover:bg-slate-100"
                                )}
                              >
                                <ShieldCheck size={10} />
                                {item.warrantyMonths > 0 ? `${item.warrantyMonths}m warranty` : "No warranty"}
                              </button>
                              <span className="text-[11px] font-medium text-slate-500 tabular-nums">
                                @ {fmt(item.unitPrice)}
                              </span>
                            </div>
                          </div>

                          <div className="flex items-center gap-2.5 flex-shrink-0">
                            <div className="inline-flex items-center rounded-md border border-slate-200 bg-slate-50/80 p-0.5">
                              <button
                                type="button"
                                onClick={() => updateQty(item.id, -1)}
                                disabled={item.qty <= 1}
                                className="w-6 h-6 rounded text-slate-600 hover:bg-white hover:text-indigo-600 hover:shadow-sm disabled:opacity-35 disabled:hover:bg-transparent disabled:cursor-not-allowed flex items-center justify-center transition"
                              >
                                <span className="text-xs font-bold leading-none">−</span>
                              </button>
                              <span className="text-xs font-extrabold text-slate-800 min-w-[24px] text-center tabular-nums">
                                {item.qty}
                              </span>
                              <button
                                type="button"
                                onClick={() => updateQty(item.id, 1)}
                                disabled={atStockLimit}
                                title={atStockLimit ? `Max stock reached (${maxStock})` : "Increase quantity"}
                                className="w-6 h-6 rounded text-slate-600 hover:bg-white hover:text-indigo-600 hover:shadow-sm disabled:opacity-35 disabled:hover:bg-transparent disabled:cursor-not-allowed flex items-center justify-center transition"
                              >
                                <span className="text-xs font-bold leading-none">+</span>
                              </button>
                            </div>

                            <span className="text-[14px] font-black text-indigo-700 tabular-nums min-w-[60px] text-right">
                              {fmt(item.lineTotal)}
                            </span>

                            <button
                              type="button"
                              onClick={() => removeLine(item.id)}
                              title="Remove item"
                              className="w-6 h-6 rounded-md text-slate-400 hover:text-rose-600 hover:bg-rose-50 flex items-center justify-center transition"
                            >
                              <X size={14} />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Totals */}
              {cart.length > 0 && (
                <div className="flex-none border-t border-slate-100 px-3.5 py-2.5 space-y-2 bg-slate-50/40">
                  <div className="flex items-center justify-between gap-4 text-xs text-slate-500">
                    <span className="flex items-center gap-1"><Package size={11} /> Parts: <strong className="text-slate-700 tabular-nums">{fmt(partsTotal)}</strong></span>
                    <span className="flex items-center gap-1"><Hammer size={11} /> Labor: <strong className="text-slate-700 tabular-nums">{fmt(laborTotal)}</strong></span>
                  </div>
                  <div className="rounded-lg bg-indigo-50/80 border border-indigo-200/80 px-3 py-2 flex items-center justify-between">
                    <span className="text-xs font-bold text-indigo-900">Total payable</span>
                    <span className="text-lg font-black text-indigo-700 tabular-nums">{fmt(grandTotal)}</span>
                  </div>
                </div>
              )}
            </div>

            {/* Payment Method + Complete */}
            <div className="flex-none p-3.5 bg-white border-t border-slate-200 space-y-2.5">
              <p className="text-[11px] font-extrabold text-slate-600 uppercase tracking-wider flex items-center gap-1.5">
                <CreditCard size={12} className="text-indigo-500" /> Payment Method
              </p>
              <div className="grid grid-cols-4 gap-1.5">
                {PAYMENT_METHODS.map((pm) => (
                  <button
                    key={pm.id}
                    onClick={() => setPaymentMethod(pm.id as any)}
                    className={cn(
                      "py-2 px-2 rounded-md text-[10.5px] font-bold flex flex-col items-center gap-1 transition-all border cursor-pointer",
                      paymentMethod === pm.id
                        ? "bg-indigo-600 text-white border-indigo-600 shadow-sm"
                        : "bg-slate-50 text-slate-600 border-slate-200 hover:border-indigo-300 hover:text-indigo-600 hover:bg-white"
                    )}
                  >
                    <pm.icon size={14} />
                    {pm.label}
                  </button>
                ))}
              </div>

              <button
                onClick={handleCompleteTicket}
                disabled={cart.length === 0 || !deviceModel.trim() || submitting}
                className="w-full py-3 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-sm shadow-sm active:scale-[0.99] disabled:opacity-40 disabled:cursor-not-allowed disabled:active:scale-100 transition-all flex items-center justify-center gap-2 cursor-pointer"
              >
                {submitting ? (
                  <><div className="w-4 h-4 border-2 border-white/40 border-t-white rounded-full animate-spin" /> Processing...</>
                ) : cart.length === 0 ? (
                  <><AlertTriangle size={16} /> Add Items First</>
                ) : !deviceModel.trim() ? (
                  <><Smartphone size={16} /> Enter Device Model</>
                ) : (
                  <><CheckCircle2 size={16} /> Complete & Generate Job Card</>
                )}
              </button>
            </div>
          </div>
        </div>

        {/* ── FOOTER ────────────────────────────────────────────────────── */}
        <footer className="flex-none flex items-center justify-between px-4 py-1.5 bg-white border-t border-slate-200 z-20 text-[10px] text-slate-500 font-semibold uppercase tracking-wider">
          <div className="flex items-center gap-2">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" /> All Systems Operational
          </div>
          <div className="flex items-center gap-4">
            <span className="flex items-center gap-1"><Monitor size={12} className="text-indigo-500" /> SalePay Repair Engine</span>
            <span className="text-slate-300">|</span>
            <span className="flex items-center gap-1"><ShieldCheck size={12} className="text-emerald-500" /> Secured Connection</span>
          </div>
        </footer>
      </div>

      {/* ── CUSTOMER MODAL ──────────────────────────────────────────────── */}
      <CustomModal open={isCustomerOpen} onClose={() => setCustomerOpen(false)} title="Customer Management" size="md">
        <div className="space-y-8 p-2">
          <div className="flex items-center gap-3 bg-slate-100 p-1.5 rounded-[2rem]">
            <button
              onClick={() => setCustomerModalTab("view")}
              className={cn("flex-1 py-3 rounded-[1.5rem] text-[11px] font-black uppercase tracking-[0.2em] transition-all duration-500", customerModalTab === "view" ? "bg-white text-indigo-600 shadow-md ring-1 ring-indigo-50" : "text-slate-500 hover:text-indigo-600")}
            >
              View Customer
            </button>
            <button
              onClick={() => setCustomerModalTab("add")}
              className={cn("flex-1 py-3 rounded-[1.5rem] text-[11px] font-black uppercase tracking-[0.2em] transition-all duration-500", customerModalTab === "add" ? "bg-white text-indigo-600 shadow-md ring-1 ring-indigo-50" : "text-slate-500 hover:text-indigo-600")}
            >
              Add Customer
            </button>
          </div>

          {customerModalTab === "view" ? (
            <div className="space-y-6 animate-fade-in-up">
              <CustomInput
                placeholder="Search by name or phone..."
                leftIcon={<Search size={18} className="text-indigo-400" />}
                value={customerSearch}
                onChange={(e) => setCustomerSearch(e.target.value)}
                className="!h-14 !rounded-[1.5rem] !text-base"
              />
              <div className="max-h-96 overflow-y-auto space-y-3 pr-2 no-scrollbar">
                {(!customerSearch.trim() || "walk-in customer".includes(customerSearch.toLowerCase().trim())) && (
                  <button
                    onClick={() => { setCustomerId(""); setCustomerSearch(""); setCustomerOpen(false); }}
                    className={cn(
                      "w-full flex items-center justify-between p-5 rounded-[2rem] border transition-all duration-500 shadow-sm",
                      !customerId ? "bg-indigo-50 border-indigo-300 shadow-indigo-100" : "bg-white border-slate-50 hover:border-indigo-100 hover:shadow-xl"
                    )}
                  >
                    <div className="flex items-center gap-5">
                      <div className="w-14 h-14 rounded-sm bg-slate-100 flex items-center justify-center text-slate-600 border-2 border-white shadow-md">
                        <User size={22} />
                      </div>
                      <div className="text-left">
                        <p className="text-base font-black text-gray-600 uppercase tracking-tight">Walk-in Customer</p>
                        <p className="text-[10px] text-slate-400 font-black uppercase tracking-widest mt-1">Default Guest Checkout</p>
                      </div>
                    </div>
                    {!customerId ? <CheckCircle2 size={24} strokeWidth={3.5} className="text-indigo-600" /> : <ChevronRight size={20} className="text-slate-200" />}
                  </button>
                )}
                {filteredCustomers.length === 0 && customerSearch.trim() && !"walk-in customer".includes(customerSearch.toLowerCase().trim()) ? (
                  <div className="py-20 text-center opacity-40">
                     <User size={48} className="mx-auto mb-4 text-slate-300" />
                     <p className="text-xs font-black uppercase tracking-[0.3em] text-slate-400">No Match Found</p>
                  </div>
                ) : filteredCustomers.map((c, idx) => (
                  <button
                    key={c.id || `cust-${idx}`}
                    onClick={() => { setCustomerId(c.id); setCustomerOpen(false); }}
                    className={cn(
                      "w-full flex items-center justify-between p-5 rounded-[2rem] border transition-all duration-500 shadow-sm",
                      customerId === c.id ? "bg-indigo-50 border-indigo-300 shadow-indigo-100" : "bg-white border-slate-50 hover:border-indigo-100 hover:shadow-xl"
                    )}
                  >
                    <div className="flex items-center gap-5">
                      <div className="w-14 h-14 rounded-sm bg-indigo-50 flex items-center justify-center text-indigo-600 font-black text-lg uppercase border-2 border-white shadow-md">{c.name.charAt(0)}</div>
                      <div className="text-left">
                        <p className="text-base font-black text-gray-600 uppercase tracking-tight">{c.name}</p>
                        <p className="text-[10px] text-indigo-400 font-black uppercase tracking-widest mt-1">{c.phone || "No Phone"}</p>
                      </div>
                    </div>
                    {customerId === c.id ? <CheckCircle2 size={24} strokeWidth={3.5} className="text-indigo-600" /> : <ChevronRight size={20} className="text-slate-200" />}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="space-y-6 animate-fade-in-up">
              <div className="grid grid-cols-2 gap-5">
                <CustomInput label="Full Name" placeholder="John Doe" value={newCustomer.name} onChange={(e) => setNewCustomer(prev => ({ ...prev, name: e.target.value }))} className="!h-12 !rounded-sm" />
                <CustomInput label="Phone Number" placeholder="01XXX-XXXXXX" value={newCustomer.phone} onChange={(e) => setNewCustomer(prev => ({ ...prev, phone: e.target.value }))} className="!h-12 !rounded-sm" />
              </div>
              <CustomInput label="Email" placeholder="client@example.com" value={newCustomer.email} onChange={(e) => setNewCustomer(prev => ({ ...prev, email: e.target.value }))} className="!h-12 !rounded-sm" />
              <div className="space-y-2">
                <label className="text-[10px] font-black text-slate-400 uppercase tracking-[0.25em] px-1">Address</label>
                <textarea
                  placeholder="Street details..."
                  className="w-full h-28 p-5 rounded-[1.75rem] bg-slate-50 border border-transparent text-sm font-bold text-gray-600 outline-none focus:bg-white focus:border-indigo-400 focus:ring-8 focus:ring-indigo-50 transition-all resize-none shadow-inner"
                  value={newCustomer.address}
                  onChange={(e) => setNewCustomer(prev => ({ ...prev, address: e.target.value }))}
                />
              </div>
              <CustomButton fullWidth themeColor="indigo" size="lg" onClick={saveNewCustomer} loading={savingCustomer} className="!h-16 !rounded-[1.75rem] font-black uppercase tracking-[0.3em] shadow-2xl shadow-indigo-100 mt-4">Save Customer</CustomButton>
            </div>
          )}
        </div>
      </CustomModal>

      {/* ── COMPLETED TICKET MODAL (Monochrome) ────────────────────────── */}
      {completedTicket && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/70 backdrop-blur-md p-4">
          <div className="w-full max-w-md bg-white rounded-sm shadow-2xl overflow-hidden">
            {/* Header */}
            <div className="bg-white p-6 text-center relative overflow-hidden border-b border-slate-100">
              <div className="absolute inset-0 opacity-40">
                <div className="absolute top-2 left-4 w-24 h-24 rounded-full bg-slate-50" />
                <div className="absolute -bottom-4 right-4 w-32 h-32 rounded-full bg-slate-50" />
              </div>
              <div className="relative z-10">
                <div className="w-14 h-14 rounded-sm bg-brand-primary flex items-center justify-center mx-auto mb-3 shadow-lg shadow-brand-border/30">
                  <CheckCircle2 size={26} className="text-white" />
                </div>
                <h2 className="text-lg font-black tracking-tight text-gray-600">Ticket Completed!</h2>
                <p className="text-slate-500 text-xs mt-1 font-medium">Device delivered & payment recorded</p>
                <div className="mt-4 bg-slate-50 rounded-sm px-4 py-2 inline-block border border-slate-200 shadow-sm">
                  <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">Ticket No.</p>
                  <p className="text-base font-extrabold font-mono tracking-tight text-gray-600">{completedTicket.ticketNo}</p>
                </div>
              </div>
            </div>

            {/* Body */}
            <div className="p-5 space-y-4 max-h-[60vh] overflow-y-auto">
              {/* Device / Customer Info */}
              <div className="grid grid-cols-2 gap-3">
                <div className="bg-slate-50 border border-slate-100 rounded-sm p-3">
                  <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider mb-1">Device</p>
                  <p className="text-sm font-extrabold text-gray-600">{completedTicket.deviceModel}</p>
                  {completedTicket.imeiSerial && (
                    <p className="text-[10px] text-slate-500 font-mono mt-0.5">{completedTicket.imeiSerial}</p>
                  )}
                </div>
                <div className="bg-slate-50 border border-slate-100 rounded-sm p-3">
                  <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider mb-1">Customer</p>
                  <p className="text-sm font-extrabold text-gray-600">{completedTicket.customerName}</p>
                  {completedTicket.customerPhone && (
                    <p className="text-[10px] text-slate-500 mt-0.5">{completedTicket.customerPhone}</p>
                  )}
                </div>
              </div>

              {completedTicket.diagnosisProblem && (
                <div className="bg-slate-50 border border-slate-200 rounded-sm p-3">
                  <p className="text-[10px] text-slate-500 font-bold uppercase tracking-wider mb-1">Problem / Diagnosis</p>
                  <p className="text-xs text-gray-600 font-medium">{completedTicket.diagnosisProblem}</p>
                </div>
              )}

              {/* Line Items */}
              <div>
                <p className="text-[11px] text-slate-500 font-bold uppercase tracking-wider mb-2">Work Done</p>
                <div className="space-y-2">
                  {completedTicket.items.map((item, idx) => (
                    <div key={idx} className="flex items-center justify-between py-2 border-b border-slate-100 last:border-0">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className={cn(
                            "text-[9px] font-black uppercase tracking-wider rounded-sm px-1.5 py-0.5",
                            item.type === "PART" ? "bg-brand-primary text-white" : "bg-slate-200 text-gray-600"
                          )}>
                            {item.type}
                          </span>
                          <p className="text-xs font-bold text-gray-600">{item.name}</p>
                        </div>
                        {item.warrantyMonths > 0 && (
                          <p className="text-[10px] text-slate-500 mt-1 flex items-center gap-1 font-medium">
                            <ShieldCheck size={10} /> {item.warrantyMonths} month warranty
                          </p>
                        )}
                      </div>
                      <span className="text-sm font-black text-gray-600 tabular-nums">{fmt(item.lineTotal)}</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Totals */}
              <div className="bg-slate-50 border border-slate-200 rounded-sm p-4 space-y-2">
                <div className="flex justify-between text-xs text-slate-500">
                  <span>Parts Total</span>
                  <span className="font-bold text-gray-600 tabular-nums">{fmt(completedTicket.partsTotal)}</span>
                </div>
                <div className="flex justify-between text-xs text-slate-500">
                  <span>Labor Total</span>
                  <span className="font-bold text-gray-600 tabular-nums">{fmt(completedTicket.laborTotal)}</span>
                </div>
                <div className="flex justify-between items-center pt-3 mt-1 border-t border-slate-200">
                  <span className="text-sm font-extrabold text-gray-600">Total Paid</span>
                  <span className="text-2xl font-black text-gray-600 tabular-nums tracking-tight">{fmt(completedTicket.grandTotal)}</span>
                </div>
                <div className="flex justify-between items-center mt-1">
                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Payment Method</span>
                  <span className="text-[10px] font-black text-gray-600 bg-white rounded-sm px-2 py-0.5 border border-slate-200 shadow-sm">{completedTicket.paymentMethod}</span>
                </div>
              </div>

              {completedTicket.invoiceNo && (
                <p className="text-center text-[11px] text-slate-400">
                  Invoice No: <span className="font-bold font-mono text-gray-600">{completedTicket.invoiceNo}</span>
                </p>
              )}
            </div>

            {/* Actions */}
            <div className="p-4 border-t border-slate-100 flex gap-3 bg-slate-50">
              <button
                onClick={() => window.print()}
                className="flex-1 flex items-center justify-center gap-2 py-3.5 rounded-sm bg-white border border-slate-200 text-gray-600 text-xs font-bold hover:bg-slate-50 hover:text-gray-600 transition shadow-sm"
              >
                <Printer size={16} /> Print Job Card
              </button>
              <button
                onClick={() => setCompletedTicket(null)}
                className="flex-1 flex items-center justify-center gap-2 py-3.5 rounded-sm bg-brand-primary hover:bg-brand-dark text-white text-xs font-bold transition shadow-md"
              >
                <Plus size={16} /> New Ticket
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
