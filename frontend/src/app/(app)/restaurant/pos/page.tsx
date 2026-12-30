"use client";

import { useState, useEffect, useCallback, useMemo } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { LanguageToggle } from "@/lib/i18n";
import { assetUrl } from "@/lib/assets";
import {
  Utensils,
  UtensilsCrossed,
  ChefHat,
  Search,
  Plus,
  Minus,
  Trash2,
  Printer,
  ChevronLeft,
  ChevronRight,
  ArrowUpDown,
  Users,
  LayoutGrid,
  List,
  Flame,
  QrCode,
  Bell,
  PauseCircle,
  RotateCcw,
  Split,
  ArrowRightLeft,
  Star,
  Leaf,
  Tag,
  Percent,
  Gift,
  FileText,
  ShoppingBag,
  X,
  Coffee,
  RefreshCw,
  Clock,
  Sparkles,
  Info,
  Play,
  Square,
  Edit3,
  SlidersHorizontal,
  Building2,
  Armchair,
  CheckCircle2,
  ArrowLeft,
  ClipboardList,
  Calendar,
  Banknote,
  CreditCard,
  Smartphone,
  Receipt,
  Wallet,
  MoreVertical,
  Monitor,
  Cpu,
  Save,
  Tv,
  Maximize,
  Minimize,
} from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import { api, TENANT_STORAGE_KEY } from "@/lib/api";
import { toast } from "react-toastify";
import { ConfirmModal, CustomModal, CustomPromptModal, CustomInput, CustomButton, CustomTabs, type TabItem } from "@/components/custom";
import { getCategoryIcon } from "@/lib/categoryIcons";
import { publishRestaurantCart } from "@/lib/customer-display";
import { useBarcodeScanner, playScanErrorBeep } from "@/lib/useBarcodeScanner";
import { PosBrandLogo } from "@/components/pos/PosBrandLogo";
import { getActiveIntlLocale, getCurrencySymbol } from "@/lib/format";

interface TableOption {
  id: string;
  tableNo: string;
  capacity: number;
  status: "AVAILABLE" | "OCCUPIED" | "RESERVED" | "BILLING";
  currentBill?: number;
  guestCount?: number;
  floorId?: string;
  floorName?: string;
}

interface FloorOption {
  id: string;
  name: string;
  sortOrder?: number;
}

export interface PortionSizeOption {
  id: string;
  name: string;
  price: number;
  isDefault?: boolean;
  isEnabled?: boolean;
}

interface MenuItem {
  id: string;
  name: string;
  category: string;
  sellingPrice: number;
  image: string;
  sku?: string;
  barcode?: string;
  stockQty?: number;
  isPopular?: boolean;
  isVeg?: boolean;
  isKitchenProduct?: boolean;
  timeSlotIds?: string[];
  allTimeSlots?: boolean;
  hasAddons?: boolean;
  portionSizes?: PortionSizeOption[];
  addons?: { name: string; price: number }[];
  description?: string;
  taxRate?: number;
  taxMethod?: string;
}

interface CartModifier {
  label: string;
  value: string;
}

interface RestaurantCartItem {
  id: string;
  productId: string;
  name: string;
  qty: number;
  unitPrice: number;
  image?: string;
  stockQty?: number;
  modifiers?: CartModifier[];
  extras?: { label: string; price: number }[];
  notes?: string;
  specialInstructions?: string;
  addons?: any[];
  isKitchenProduct?: boolean;
  kotStatus: "PENDING" | "SENT_TO_KITCHEN" | "PREPARING" | "SERVED" | "READY_TO_SERVE";
  taxRate?: number;
  taxMethod?: string;
}

interface StaffOption {
  id: string;
  name: string;
  role?: string;
  shift?: string;
  avatarColor?: string;
}

function mapApiProductToMenuItem(p: any): MenuItem {
  let catName = "Main Course";
  if (typeof p.category === "string" && p.category.trim()) {
    catName = p.category;
  } else if (p.category && typeof p.category === "object") {
    catName = p.category.name || p.category.label || "Main Course";
  } else if (p.categoryName) {
    catName = String(p.categoryName);
  }

  let isKitchen = true;
  let timeSlotIds: string[] = [];
  let allTimeSlots = true;
  let portionSizes: PortionSizeOption[] = [];
  let addons: { name: string; price: number }[] = [];
  let taxRate: number = 0;
  let taxMethod: string = "Exclusive";

  if (p.taxRate !== undefined && p.taxRate !== null && p.taxRate !== "") {
    taxRate = Number(p.taxRate) || 0;
  }

  try {
    const rawAttrs =
      typeof p.attributes === "string"
        ? JSON.parse(p.attributes)
        : p.attributes || {};
    const restAttrs = rawAttrs.restaurant || rawAttrs;
    if (restAttrs?.isKitchenProduct !== undefined) {
      isKitchen = Boolean(restAttrs.isKitchenProduct);
    }
    if (Array.isArray(restAttrs?.timeSlotIds)) {
      timeSlotIds = restAttrs.timeSlotIds;
    }
    if (restAttrs?.allTimeSlots !== undefined) {
      allTimeSlots = Boolean(restAttrs.allTimeSlots);
    } else if (timeSlotIds.length > 0) {
      allTimeSlots = false;
    }
    if (Array.isArray(restAttrs?.portionSizes)) {
      portionSizes = restAttrs.portionSizes
        .filter((s: any) => s.isEnabled !== false && s.price !== undefined && s.price !== "")
        .map((s: any) => ({
          id: String(s.id || s.name),
          name: String(s.name),
          price: Number(s.price || 0),
          isDefault: Boolean(s.isDefault),
          isEnabled: true,
        }));
    }

    if (Array.isArray(restAttrs?.addons)) {
      addons = restAttrs.addons.map((a: any) => ({
        name: String(a.name),
        price: Number(a.price || 0),
      }));
    }

    if (rawAttrs?.taxMethod) {
      taxMethod = rawAttrs.taxMethod;
    }
    if (rawAttrs?.taxRate !== undefined && !taxRate) {
      taxRate = Number(rawAttrs.taxRate) || 0;
    }
  } catch (e) { }

  const rawStock = p.totalStock !== undefined ? p.totalStock : (p.stockQty !== undefined ? p.stockQty : p.stock);
  const stockQty = rawStock !== undefined && rawStock !== null ? Math.max(0, Number(rawStock)) : undefined;

  return {
    id: String(p.id || p._id),
    name: p.name || "Untitled Item",
    category: catName,
    sellingPrice: Number(p.sellingPrice || p.price || 0),
    image: assetUrl(p.imageUrl || p.image || ""),
    stockQty,
    isPopular: Boolean(p.isPopular),
    isVeg: Boolean(p.isVeg),
    isKitchenProduct: isKitchen,
    timeSlotIds,
    allTimeSlots,
    hasAddons:
      typeof p.hasAddons === "boolean"
        ? p.hasAddons
        : portionSizes.length > 0 || addons.length > 0 || !["beverages", "drinks", "water"].includes(catName.toLowerCase()),
    portionSizes,
    addons,
    description: p.description || "",
    taxRate,
    taxMethod,
    sku: p.sku || "",
    barcode: p.barcode || "",
  };
}

const DEFAULT_PRESET_SLOTS = [
  { id: "shift-breakfast", name: "Breakfast / Morning", startTime: "07:00", endTime: "11:30", color: "#f59e0b", description: "Morning breakfast, tea & coffee", isActive: true },
  { id: "shift-lunch", name: "Lunch Shift", startTime: "12:00", endTime: "16:00", color: "#0d9488", description: "Lunch meals, biryani, thali & combos", isActive: true },
  { id: "shift-snacks", name: "Evening Snacks", startTime: "16:00", endTime: "19:00", color: "#6366f1", description: "Tea, street snacks, quick bites & fries", isActive: true },
  { id: "shift-dinner", name: "Dinner Shift", startTime: "19:00", endTime: "23:30", color: "#ec4899", description: "Dinner menu, steaks, grills & platters", isActive: true },
  { id: "shift-latenight", name: "Late Night Express", startTime: "23:30", endTime: "04:00", color: "#8b5cf6", description: "Late night cravings & takeaway", isActive: true },
];

function computeActiveShiftsFromClock(slots: any[], overrides: Record<string, any> = {}) {
  const now = new Date();
  const nowStr = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;

  return slots.filter((s) => {
    const ov = overrides[s.id];
    if (ov) {
      if (ov.action === "FORCE_ACTIVE") return true;
      if (ov.action === "FORCE_INACTIVE") return false;
      if (ov.untilTime) {
        const st = s.startTime;
        const et = ov.untilTime;
        if (st <= et) return nowStr >= st && nowStr <= et;
        return nowStr >= st || nowStr <= et;
      }
    }
    const st = s.startTime || "00:00";
    const et = s.endTime || "23:59";
    if (st <= et) return nowStr >= st && nowStr <= et;
    return nowStr >= st || nowStr <= et;
  });
}

interface CategorySidebarItem {
  id: string;
  label: string;
  icon?: any;
  subcategories?: { id: string; label: string }[];
}

const DEFAULT_CATEGORIES: CategorySidebarItem[] = [
  { id: "All Items", label: "All Items", icon: Utensils },
  { id: "Popular", label: "Popular", icon: Flame },
];

const fmt = (amount: number) =>
  `${getCurrencySymbol()}${(amount || 0).toLocaleString(getActiveIntlLocale(), { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`;

const getCategoryName = (cat: any): string => {
  if (typeof cat === "string") return cat;
  if (cat && typeof cat === "object") return cat.name || cat.label || "";
  return String(cat || "");
};

export default function RestaurantPOSPage() {
  const router = useRouter();
  const [storeName, setStoreName] = useState<string>("SalePay Restaurant");
  const [branchName, setBranchName] = useState<string>("Main Branch");
  const [branchAddress, setBranchAddress] = useState<string>("Dhaka, Bangladesh");
  const [tables, setTables] = useState<TableOption[]>([]);
  const [floors, setFloors] = useState<FloorOption[]>([]);
  const [selectedTable, setSelectedTable] = useState<TableOption | null>(null);
  const [guestCount, setGuestCount] = useState<number>(1);
  const [waiterName, setWaiterName] = useState<string>("");
  const [orderType, setOrderType] = useState<"DINE_IN" | "TAKEAWAY" | "DELIVERY">("DINE_IN");
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");

  const [products, setProducts] = useState<MenuItem[]>([]);
  const [categories, setCategories] = useState<CategorySidebarItem[]>(DEFAULT_CATEGORIES);
  const [cart, setCart] = useState<RestaurantCartItem[]>(() => {
    if (typeof window !== "undefined") {
      try {
        const cached = localStorage.getItem("bpos_restaurant_cart");
        if (cached) {
          const parsed = JSON.parse(cached);
          if (Array.isArray(parsed)) return parsed as RestaurantCartItem[];
        }
      } catch (_) { }
    }
    return [];
  });

  const [selectedCategory, setSelectedCategory] = useState("All Items");
  const [searchFilter, setSearchFilter] = useState("");
  const [searchResults, setSearchResults] = useState<MenuItem[] | null>(null);
  const [searching, setSearching] = useState(false);
  const [viewMode, setViewMode] = useState<"grid" | "list">("grid");
  const [sortBy, setSortBy] = useState<string>("");
  const [currentPage, setCurrentPage] = useState(1);
  const [totalProducts, setTotalProducts] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [rawIngredientIds, setRawIngredientIds] = useState<Set<string>>(new Set());
  const ITEMS_PER_PAGE = 20;
  const [orderNote, setOrderNote] = useState("");
  const [discountPercent, setDiscountPercent] = useState(0);
  const [loading, setLoading] = useState(false);

  // Modals & Dialogs
  const [showSelectTableModal, setShowSelectTableModal] = useState(false);
  const [showSelectStaffModal, setShowSelectStaffModal] = useState(false);
  const [activeSectionTab, setActiveSectionTab] = useState<string>("ALL");
  const [activeStatusFilter, setActiveStatusFilter] = useState<"ALL" | "AVAILABLE" | "OCCUPIED" | "RESERVED">("ALL");
  const [staffList, setStaffList] = useState<StaffOption[]>([]);
  const [activeKotId, setActiveKotId] = useState<string | null>(null);
  const [showHoldModal, setShowHoldModal] = useState(false);
  const [showTransferModal, setShowTransferModal] = useState(false);
  const [targetTransferTableId, setTargetTransferTableId] = useState<string>("");
  const [transferringTable, setTransferringTable] = useState(false);
  const [showClearConfirm, setShowClearConfirm] = useState(false);
  const [showSplitModal, setShowSplitModal] = useState(false);
  const [splitCount, setSplitCount] = useState<number>(2);
  const [showCustomItemModal, setShowCustomItemModal] = useState(false);
  const [customName, setCustomName] = useState("");
  const [customPrice, setCustomPrice] = useState(250);
  const [heldOrders, setHeldOrders] = useState<any[]>(() => {
    if (typeof window !== "undefined") {
      try {
        const cached = localStorage.getItem("bpos_restaurant_held_orders");
        if (cached) {
          const parsed = JSON.parse(cached);
          if (Array.isArray(parsed)) return parsed;
        }
      } catch (_) { }
    }
    return [];
  });

  useEffect(() => {
    if (typeof window !== "undefined") {
      try {
        localStorage.setItem("bpos_restaurant_held_orders", JSON.stringify(heldOrders));
      } catch (_) { }
    }
  }, [heldOrders]);
  const [showActiveOrdersModal, setShowActiveOrdersModal] = useState(false);
  const [activeKots, setActiveKots] = useState<any[]>([]);
  const [loadingActiveKots, setLoadingActiveKots] = useState(false);
  const [completedBill, setCompletedBill] = useState<any | null>(null);
  const [showShiftDetailsModal, setShowShiftDetailsModal] = useState(false);
  const [showCheckoutModal, setShowCheckoutModal] = useState(false);
  const [checkoutPayMethod, setCheckoutPayMethod] = useState<"CASH" | "CARD" | "MFS" | "DUE">("CASH");
  const [cashTenderedInput, setCashTenderedInput] = useState("0");
  const [serviceChargePercent, setServiceChargePercent] = useState<number>(0);
  const [submittingCheckout, setSubmittingCheckout] = useState(false);
  const [showThreeDotMenu, setShowThreeDotMenu] = useState(false);
  const [showHardwareModal, setShowHardwareModal] = useState(false);
  const [showSystemInfoModal, setShowSystemInfoModal] = useState(false);
  const [hwThermalPrinter, setHwThermalPrinter] = useState(false);
  const [hwKDS, setHwKDS] = useState(false);
  const [hwCashDrawer, setHwCashDrawer] = useState(false);
  const [hwBarcodeScanner, setHwBarcodeScanner] = useState(true);
  const [hwKitchenPrinter, setHwKitchenPrinter] = useState(false);
  const [hwCardTerminal, setHwCardTerminal] = useState(false);
  const [hwCustomerDisplay, setHwCustomerDisplay] = useState(false);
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
    let active = true;
    api
      .get<any>("/pos/settings")
      .then((res) => {
        if (!active) return;
        const d = res?.data ?? res ?? {};
        if (d.serviceChargePercent !== undefined && d.serviceChargePercent !== null) {
          setServiceChargePercent(Number(d.serviceChargePercent) || 0);
        }
      })
      .catch((err) => console.warn("Failed to load POS settings in restaurant POS:", err));
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const handleFullscreenChange = () => {
      setIsFullscreen(!!document.fullscreenElement);
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isTyping =
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable);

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

  const handleOpenCheckoutModal = () => {
    if (cart.length === 0) return;
    setCashTenderedInput("0");
    setShowCheckoutModal(true);
  };

  const [promptModalState, setPromptModalState] = useState<{
    isOpen: boolean;
    title: string;
    description?: string;
    placeholder?: string;
    defaultValue?: string;
    inputType?: "text" | "number" | "textarea";
    onSubmit?: (val: string) => void;
  }>({
    isOpen: false,
    title: "",
  });

  const [dbCategories, setDbCategories] = useState<any[]>([]);

  // Add-ons Modal State
  const [selectedProductForAddons, setSelectedProductForAddons] = useState<MenuItem | null>(null);
  const [editingCartItem, setEditingCartItem] = useState<RestaurantCartItem | null>(null);
  const [selectedSize, setSelectedSize] = useState<{ label: string; price: number }>({ label: "Regular", price: 0 });
  const [selectedSpice, setSelectedSpice] = useState<string>("Medium");
  const [selectedExtras, setSelectedExtras] = useState<{ label: string; price: number }[]>([]);
  const [itemNote, setItemNote] = useState<string>("");

  // Time Slots / Meal Shifts State (Always active with automatic live clock matching)
  const [timeSlotFilterEnabled, setTimeSlotFilterEnabled] = useState<boolean>(true);
  const [restaurantPosShiftVisible, setRestaurantPosShiftVisible] = useState<boolean>(true);
  const [timeSlots, setTimeSlots] = useState<any[]>(DEFAULT_PRESET_SLOTS);
  const [todayOverrides, setTodayOverrides] = useState<Record<string, any>>({});
  const initialActive = computeActiveShiftsFromClock(DEFAULT_PRESET_SLOTS);
  const [activeSlots, setActiveSlots] = useState<any[]>(initialActive.length > 0 ? initialActive : [DEFAULT_PRESET_SLOTS[1]]);
  const [activeSlot, setActiveSlot] = useState<any | null>(initialActive[0] || DEFAULT_PRESET_SLOTS[1]);
  const [activeSlotIds, setActiveSlotIds] = useState<string[]>(
    initialActive.length > 0 ? initialActive.map((s) => s.id) : [DEFAULT_PRESET_SLOTS[1].id]
  );
  const [overrideLoading, setOverrideLoading] = useState(false);

  // Dynamic Shift Override Handler for Today's Demand
  const handleShiftOverride = async (slotId: string, action: string) => {
    setOverrideLoading(true);
    try {
      await api.post("/v1/restaurant/time-slots/override", { slotId, action });
      await loadData();
      if (action === "START_NOW") toast.success("Shift started & active for today's menu!");
      else if (action === "END_EARLY") toast.info("Shift ended early for today.");
      else if (action === "EXTEND_1H") toast.success("Shift extended by +1 Hour today!");
      else if (action === "EXTEND_30M") toast.success("Shift extended by +30 Mins today!");
      else if (action === "RESET" || action === "RESET_ALL") toast.info("Reverted to standard scheduled hours.");
    } catch (err: any) {
      console.error("Shift override error:", err);
      toast.error(err?.response?.data?.message || err?.message || "Failed to update shift for today.");
    } finally {
      setOverrideLoading(false);
    }
  };

  // Load tenant/store info & real DB data
  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      let loadedProducts: MenuItem[] = [];

      // 1. Fetch products for this tenant (restaurant vertical, page 1)
      try {
        const [resProd, resRecipes]: [any, any] = await Promise.all([
          api.get("/products", { params: { page: 1, limit: ITEMS_PER_PAGE, vertical: "restaurant", status: "ACTIVE" } }),
          api.get("/v1/restaurant/recipes").catch(() => ({ data: [] })),
        ]);
        const pData = (resProd?.data as any)?.data ?? resProd?.data ?? resProd ?? [];
        const pag = (resProd?.data as any)?.pagination ?? resProd?.pagination;
        const recipeList = (resRecipes?.data as any)?.data ?? resRecipes?.data ?? resRecipes ?? [];
        
        // Collect product IDs that are raw ingredients in recipes
        const ingIds = new Set<string>();
        if (Array.isArray(recipeList)) {
          recipeList.forEach((r: any) => {
            if (r.ingredientProductId) ingIds.add(String(r.ingredientProductId));
          });
        }
        setRawIngredientIds(ingIds);

        if (Array.isArray(pData) && pData.length > 0) {
          // Strictly exclude inactive items, raw materials, ingredients, or items used in recipes
          const sellableProducts = pData.filter((p: any) => {
            if (p.status && String(p.status).toUpperCase() === "INACTIVE") return false;
            
            // Check product type
            const pType = String(p.productType || "").toLowerCase().trim();
            if (
              pType.includes("raw") ||
              pType.includes("material") ||
              pType.includes("ingredient") ||
              pType.includes("raw_material") ||
              pType.includes("rawmaterial")
            ) {
              return false;
            }

            // Check category name for raw materials / ingredients
            const catName = String(p.categoryName || p.category || "").toLowerCase();
            if (
              catName.includes("raw material") ||
              catName.includes("ingredient") ||
              catName.includes("raw_material")
            ) {
              return false;
            }

            // Exclude if explicitly marked as ingredient in recipes
            if (p.id && ingIds.has(String(p.id))) {
              return false;
            }

            return true;
          });

          loadedProducts = sellableProducts.map((p: any) => mapApiProductToMenuItem(p));
          setProducts(loadedProducts);
          setTotalProducts(pag?.total ?? loadedProducts.length);
          setTotalPages(pag?.totalPages ?? 1);
          setCart((prev) =>
            prev.map((cItem) => {
              const matched = loadedProducts.find((p) => p.id === cItem.productId);
              if (matched) {
                return {
                  ...cItem,
                  taxRate: matched.taxRate !== undefined ? matched.taxRate : cItem.taxRate,
                  taxMethod: matched.taxMethod || cItem.taxMethod,
                };
              }
              return cItem;
            })
          );
        } else {
          setProducts([]);
          setTotalProducts(0);
          setTotalPages(1);
          loadedProducts = [];
        }
      } catch (errProd) {
        setProducts([]);
        setTotalProducts(0);
        setTotalPages(1);
        loadedProducts = [];
      }

      // 1b. Fetch tenant/store info for bill header
      try {
        const resTenant: any = await api.get("/api/v1/tenant");
        const tData = (resTenant?.data as any)?.data ?? resTenant?.data ?? resTenant ?? {};
        if (tData?.tenant?.name) setStoreName(tData.tenant.name);
        if (tData?.branches?.[0]?.name) setBranchName(tData.branches[0].name);
        if (tData?.branches?.[0]?.address) setBranchAddress(tData.branches[0].address);
      } catch (_) { }

      // 1c. Fetch staff/employees from HRM if available
      try {
        const empRes: any = await api.get("/hrm/employees?status=ACTIVE&limit=50").catch(() => null);
        const empData = (empRes?.data as any)?.data ?? empRes?.data ?? empRes ?? [];
        if (Array.isArray(empData) && empData.length > 0) {
          const COLORS = [
            "bg-orange-100 text-orange-700",
            "bg-amber-100 text-amber-700",
            "bg-blue-100 text-blue-700",
            "bg-emerald-100 text-emerald-700",
            "bg-purple-100 text-purple-700",
            "bg-rose-100 text-rose-700",
          ];
          const mappedStaff = empData.map((e: any, idx: number) => {
            const desName = typeof e.designation === "object" ? e.designation?.name : (e.designation || e.designationName || e.role || "Waiter");
            const fullName = e.name || e.fullName || `${e.firstName || ""} ${e.lastName || ""}`.trim() || `Staff ${idx + 1}`;
            return {
              id: String(e.id || idx),
              name: fullName,
              role: desName,
              shift: e.shift || "Active",
              avatarColor: COLORS[idx % COLORS.length],
            };
          });
          setStaffList(mappedStaff);
        } else {
          // Use current logged-in user identity as an option in staffList (without auto-assigning)
          const curUser = typeof window !== "undefined" ? JSON.parse(localStorage.getItem("modernpos_user") || "{}") : {};
          if (curUser?.name) {
            setStaffList([{ id: curUser.id || "current-user", name: curUser.name, role: curUser.role || "Cashier", shift: "Active", avatarColor: "bg-orange-100 text-orange-700" }]);
          }
        }
      } catch (_) { }

      // 2. Fetch created categories for current tenant & business
      const catRes: any = await api.get("/v1/products/categories", {
        params: { businessType: "RESTAURANT", status: "ACTIVE" },
      }).catch(() => null);
      const dbCategoriesList: any[] = (catRes?.data as any)?.data ?? catRes?.data ?? catRes ?? [];
      if (Array.isArray(dbCategoriesList)) {
        setDbCategories(dbCategoriesList);
      }

      let dynamicCats: CategorySidebarItem[] = [
        { id: "All Items", label: "All Items", icon: Utensils },
        { id: "Popular", label: "Popular", icon: Flame },
      ];

      if (Array.isArray(dbCategoriesList) && dbCategoriesList.length > 0) {
        const RESTAURANT_CAT_KEYWORDS = [
          "biryani", "burger", "pizza", "pasta", "grill", "bbq", "curry", "curries",
          "salad", "sandwich", "soup", "starter", "side", "dessert", "beverage",
          "drink", "restaurant", "food", "cake", "pastry", "bakery", "cookie",
          "snack", "bread", "savory", "rice", "noodle", "coffee", "tea",
        ];
        const loadedCatNames = new Set(
          loadedProducts.map((p) => getCategoryName(p.category).toLowerCase()).filter(Boolean)
        );
        const isRestaurantCategory = (catName: string) => {
          const lower = catName.toLowerCase();
          if (lower.includes("raw material") || lower.includes("ingredient") || lower.includes("processing")) return false;
          if (loadedCatNames.has(lower)) return true;
          return RESTAURANT_CAT_KEYWORDS.some((kw) => lower.includes(kw));
        };

        const mainCatMap: Record<string, CategorySidebarItem> = {};
        const subCatMap: Record<string, { id: string; label: string }[]> = {};

        // First pass: separate main categories & subcategories (restaurant-relevant only)
        dbCategoriesList.forEach((cat: any) => {
          const name = cat.name || cat.label || cat.title;
          if (!name || !isRestaurantCategory(name)) return;

          if (cat.parentId) {
            const pId = String(cat.parentId);
            if (!subCatMap[pId]) subCatMap[pId] = [];
            if (!subCatMap[pId].some((s) => s.id.toLowerCase() === name.toLowerCase())) {
              subCatMap[pId].push({ id: name, label: name });
            }
          } else {
            if (!mainCatMap[String(cat.id)]) {
              mainCatMap[String(cat.id)] = {
                id: name,
                label: name,
                icon: getCategoryIcon(cat.icon, name),
                subcategories: [],
              };
            }
          }
        });

        // Attach subcategories to main categories
        dbCategoriesList.forEach((cat: any) => {
          if (!cat.parentId && mainCatMap[String(cat.id)]) {
            mainCatMap[String(cat.id)].subcategories = subCatMap[String(cat.id)] || [];
          }
        });

        Object.values(mainCatMap).forEach((mCat) => {
          if (!dynamicCats.some((c) => c.id.toLowerCase() === mCat.id.toLowerCase())) {
            dynamicCats.push(mCat);
          }
        });
      }

      // Collect categories present in actual tenant products
      loadedProducts.forEach((p) => {
        const pCatName = getCategoryName(p.category);
        if (
          pCatName &&
          pCatName !== "All Items" &&
          pCatName !== "Popular" &&
          !dynamicCats.some((c) => c.id.toLowerCase() === pCatName.toLowerCase())
        ) {
          dynamicCats.push({
            id: pCatName,
            label: pCatName,
            icon: getCategoryIcon(null, pCatName),
            subcategories: [],
          });
        }
      });

      setCategories(dynamicCats);

      // 3. Load Time Slots and Settings
      try {
        const [resSlots, resSettings, resPosShiftSettings] = await Promise.allSettled([
          api.get("/v1/restaurant/time-slots"),
          api.get("/v1/restaurant/time-slots/settings"),
          api.get("/v1/restaurant/pos-shift/settings"),
        ]);

        let isFilterOn = false;
        if (typeof window !== "undefined") {
          const cached = localStorage.getItem("bpos_restaurant_time_slot_filter");
          if (cached !== null) isFilterOn = cached === "true";
        }

        if (resSettings.status === "fulfilled") {
          const sData = (resSettings.value as any)?.data ?? resSettings.value ?? {};
          if (sData?.timeSlotFilterEnabled !== undefined) {
            isFilterOn = Boolean(sData.timeSlotFilterEnabled);
          }
        }

        if (resPosShiftSettings.status === "fulfilled") {
          const shiftSetting =
            (resPosShiftSettings.value as any)?.data ?? resPosShiftSettings.value ?? {};
          if (shiftSetting?.restaurantPosShiftVisible !== undefined) {
            setRestaurantPosShiftVisible(Boolean(shiftSetting.restaurantPosShiftVisible));
          }
        }

        if (resSlots.status === "fulfilled") {
          const slData = (resSlots.value as any)?.data ?? resSlots.value ?? {};
          if (slData?.timeSlotFilterEnabled !== undefined) {
            isFilterOn = Boolean(slData.timeSlotFilterEnabled);
          }
          const slotsList = Array.isArray(slData.slots)
            ? slData.slots
            : Array.isArray(slData)
              ? slData
              : [];
          if (slotsList.length > 0) {
            setTimeSlots(slotsList);
          }

          const curActiveSlots = Array.isArray(slData.activeSlots)
            ? slData.activeSlots
            : slData.activeSlot
              ? [slData.activeSlot]
              : [];
          if (curActiveSlots.length > 0) {
            setActiveSlots(curActiveSlots);
            setActiveSlot(slData.activeSlot || curActiveSlots[0] || null);
          }

          const curActiveIds = Array.isArray(slData.activeSlotIds)
            ? slData.activeSlotIds
            : curActiveSlots.map((s: any) => s.id);
          if (curActiveIds.length > 0) {
            setActiveSlotIds(curActiveIds);
          }
          setTodayOverrides(slData.todayOverrides || {});
        }

        setTimeSlotFilterEnabled(isFilterOn);
        if (typeof window !== "undefined") {
          localStorage.setItem("bpos_restaurant_time_slot_filter", String(isFilterOn));
        }
      } catch (e) {
        console.error("Failed to load time slots in POS:", e);
      }

      // 4. Load Floors & Tables
      try {
        const [resFloors, resTables]: any[] = await Promise.all([
          api.get("/v1/restaurant/floors").catch(() => null),
          api.get("/v1/restaurant/tables").catch(() => null),
        ]);

        const fData = resFloors?.data?.data ?? resFloors?.data ?? resFloors ?? [];
        const loadedFloors: FloorOption[] = Array.isArray(fData)
          ? fData.map((f: any, i: number) => ({
              id: String(f.id),
              name: f.name || `Section ${i + 1}`,
              sortOrder: f.sortOrder !== undefined && f.sortOrder !== null ? Number(f.sortOrder) : i,
            }))
          : [];
        setFloors(loadedFloors);

        const tData = resTables?.data?.data ?? resTables?.data ?? resTables ?? [];
        if (Array.isArray(tData) && tData.length > 0) {
          const mappedTables: TableOption[] = tData.map((t: any) => ({
            id: String(t.id),
            tableNo: t.tableNo || t.name || `Table ${String(t.id).slice(0, 4)}`,
            capacity: Number(t.capacity || 4),
            status: t.status || "AVAILABLE",
            currentBill: t.currentBill ? Number(t.currentBill) : undefined,
            guestCount: t.guestCount ? Number(t.guestCount) : undefined,
            floorId: t.floorId ? String(t.floorId) : (t.floor?.id ? String(t.floor.id) : undefined),
            floorName: t.floorName || t.floor?.name || undefined,
          }));
          setTables(mappedTables);
          setSelectedTable((prev) => {
            return prev && mappedTables.some((t) => t.id === prev.id) ? prev : null;
          });
        } else {
          setTables([]);
          setSelectedTable(null);
        }
      } catch (errTables) {
        setTables([]);
        setSelectedTable(null);
      }
    } catch (err) {
      console.error("Failed to load restaurant POS data:", err);
      setCategories(DEFAULT_CATEGORIES);
      setTables([]);
      setSelectedTable(null);
      setProducts([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();

    const handleStorageChange = () => {
      if (typeof window !== "undefined") {
        const cached = localStorage.getItem("bpos_restaurant_time_slot_filter");
        if (cached !== null) {
          setTimeSlotFilterEnabled(cached === "true");
        }
      }
    };
    window.addEventListener("storage", handleStorageChange);
    return () => window.removeEventListener("storage", handleStorageChange);
  }, [loadData]);

  // ── Persist the live order across page reloads ──
  // (cart, selected table & guest count survive refresh so a half-built
  //  order is never lost; completing/clearing the order clears the save too)
  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      localStorage.setItem("bpos_restaurant_cart", JSON.stringify(cart));
    } catch (_) { }
  }, [cart]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      if (selectedTable) {
        localStorage.setItem("bpos_restaurant_selected_table_id", selectedTable.id);
      } else {
        localStorage.removeItem("bpos_restaurant_selected_table_id");
      }
      localStorage.setItem("bpos_restaurant_guest_count", String(guestCount));
    } catch (_) { }
  }, [selectedTable, guestCount]);

  // ── Customer-facing display: sync live cart to Customer Display in real-time ──
  useEffect(() => {
    if (typeof window === "undefined") return;
    const rawSub = cart.reduce((acc, i) => acc + i.qty * i.unitPrice, 0);
    const discAmt = (rawSub * discountPercent) / 100;
    const sTotal = Math.max(0, rawSub - discAmt);
    
    let estTax = 0;
    let estExclusiveTax = 0;
    let estInclusiveTax = 0;
    let totalTaxableGross = 0;
    let weightedTaxRateSum = 0;

    cart.forEach((item) => {
      const rate = Number(item.taxRate) || 0;
      if (rate <= 0) return;
      const lineGross = item.qty * item.unitPrice;
      const lineDisc = rawSub > 0 ? (lineGross / rawSub) * discAmt : 0;
      const lineNet = Math.max(0, lineGross - lineDisc);
      totalTaxableGross += lineNet;
      weightedTaxRateSum += rate * lineNet;
      if (item.taxMethod === "Inclusive") {
        const inc = (lineNet * rate) / (100 + rate);
        estTax += inc;
        estInclusiveTax += inc;
      } else {
        const t = (lineNet * rate) / 100;
        estTax += t;
        estExclusiveTax += t;
      }
    });

    const effServPct = orderType === "DINE_IN" ? serviceChargePercent : 0;
    const estService = (sTotal * effServPct) / 100;
    const estTotal = sTotal + estExclusiveTax + estService;
    const roundedEstInclusiveTax = Math.round(estInclusiveTax * 100) / 100;
    const estTaxableBase = Math.max(0, sTotal - roundedEstInclusiveTax);

    publishRestaurantCart({
      updatedAt: Date.now(),
      source: "RESTAURANT",
      lines: cart.map((i) => ({
        name: i.name,
        qty: i.qty,
        unitPrice: i.unitPrice,
        discountAmount: 0,
        sku: i.id || i.productId,
        image: i.image,
        category:
          i.modifiers && i.modifiers.length > 0
            ? i.modifiers.map((m) => `${m.label}: ${m.value}`).join(" • ")
            : undefined,
        notes: [
          ...(i.extras || []).map((e) => `+${e.label}`),
          ...(i.notes ? [i.notes] : []),
        ].join(", ") || undefined,
      })),
      subtotal: rawSub,
      taxableBase: estTaxableBase,
      inclusiveTax: roundedEstInclusiveTax,
      discountTotal: discAmt,
      taxTotal: estTax,
      serviceCharge: estService,
      total: estTotal,
      status: cart.length > 0 ? "ACTIVE" : "IDLE",
      customerName: customerName || undefined,
      customerTier: "Guest",
      merchantName: storeName || "SalePay Restaurant",
      cashierName: waiterName || "Staff",
      tableNo:
        selectedTable?.tableNo ||
        (orderType === "TAKEAWAY"
          ? "Takeaway"
          : orderType === "DELIVERY"
            ? "Delivery"
            : undefined),
      orderType,
      guestCount,
    });
  }, [
    cart,
    discountPercent,
    selectedTable,
    orderType,
    customerName,
    customerPhone,
    guestCount,
    waiterName,
    storeName,
  ]);

  // ── Header search: query the API so the search works across ALL restaurant products ──
  // Reset to page 1 when server-side filters or sort change
  useEffect(() => {
    setCurrentPage(1);
  }, [searchFilter, selectedCategory, sortBy]);

  // Server-side paginated product fetch (with search, category, vertical="restaurant", and sortBy)
  useEffect(() => {
    const q = searchFilter.trim();
    const matchedCat =
      selectedCategory !== "All Items" && selectedCategory !== "Popular"
        ? dbCategories.find(
            (c: any) =>
              String(c.name || c.label || c.title || "").toLowerCase() ===
              selectedCategory.toLowerCase()
          )
        : null;

    let cancelled = false;
    if (q) setSearching(true);
    const timer = setTimeout(async () => {
      try {
        const res: any = await api.get("/products", {
          params: {
            page: currentPage,
            limit: ITEMS_PER_PAGE,
            search: q || undefined,
            categoryId: matchedCat?.id || undefined,
            vertical: "restaurant",
            status: "ACTIVE",
            sortBy: sortBy || undefined,
          },
        });
        if (cancelled) return;
        const pData = (res?.data as any)?.data ?? res?.data ?? res ?? [];
        const pag = (res?.data as any)?.pagination ?? res?.pagination;
        const sellable = Array.isArray(pData)
          ? pData.filter((p: any) => {
              if (p.status && String(p.status).toUpperCase() === "INACTIVE") return false;
              const pType = String(p.productType || "").toLowerCase().trim();
              if (
                pType.includes("raw") ||
                pType.includes("material") ||
                pType.includes("ingredient") ||
                pType.includes("raw_material") ||
                pType.includes("rawmaterial")
              ) {
                return false;
              }
              const catName = String(p.categoryName || p.category || "").toLowerCase();
              if (
                catName.includes("raw material") ||
                catName.includes("ingredient") ||
                catName.includes("raw_material")
              ) {
                return false;
              }
              if (p.id && rawIngredientIds.has(String(p.id))) return false;
              return true;
            })
          : [];
        const mapped = sellable.map((p: any) => mapApiProductToMenuItem(p));
        setProducts(mapped);
        setSearchResults(null);
        setTotalProducts(pag?.total ?? mapped.length);
        setTotalPages(pag?.totalPages ?? 1);
      } catch {
        if (!cancelled) {
          setProducts([]);
          setTotalProducts(0);
          setTotalPages(1);
        }
      } finally {
        if (!cancelled) setSearching(false);
      }
    }, q ? 250 : 0);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [currentPage, searchFilter, selectedCategory, sortBy, dbCategories, rawIngredientIds]);

  // ── Select Section & Table modal helpers ──
  const sectionTabs: TabItem[] = useMemo(() => {
    const items: TabItem[] = [
      {
        id: "ALL",
        label: "All Sections",
        icon: <LayoutGrid size={14} />,
        badge: tables.length,
      },
    ];
    floors.forEach((f) => {
      const fCount = tables.filter((t) => t.floorId === f.id).length;
      items.push({
        id: f.id,
        label: f.name,
        icon: <Building2 size={14} />,
        badge: fCount,
      });
    });
    return items;
  }, [floors, tables]);

  const tableModalTables = useMemo(() => {
    let filtered = activeSectionTab === "ALL" ? tables : tables.filter((t) => t.floorId === activeSectionTab);
    if (activeStatusFilter !== "ALL") {
      if (activeStatusFilter === "OCCUPIED") {
        filtered = filtered.filter((t) => t.status === "OCCUPIED" || t.status === "BILLING");
      } else {
        filtered = filtered.filter((t) => t.status === activeStatusFilter);
      }
    }
    return filtered;
  }, [tables, activeSectionTab, activeStatusFilter]);



  const SPICE_OPTIONS = [
    { label: "Mild", icon: "🟢" },
    { label: "Medium", icon: "🟡" },
    { label: "Spicy", icon: "🌶️" },
    { label: "Extra Spicy", icon: "🔥" },
  ];

  const EXTRA_TOPPINGS: { label: string; price: number; image?: string }[] = [
    { label: "Extra Cheese", price: 30, image: "" },
    { label: "Extra Patty / Meat", price: 50, image: "" },
    { label: "Mushroom & Olives", price: 40, image: "" },
    { label: "French Fries Combo", price: 60, image: "" },
    { label: "Cold Drinks Combo", price: 50, image: "" },
    { label: "Garlic Toast Combo", price: 45, image: "" },
  ];

  const handleOpenAddonModal = (product: MenuItem) => {
    setSelectedProductForAddons(product);
    setEditingCartItem(null);

    if (product.portionSizes && product.portionSizes.length > 0) {
      const def = product.portionSizes.find((s) => s.isDefault) || product.portionSizes[0];
      setSelectedSize({ label: def.name, price: def.price });
    } else {
      setSelectedSize({ label: "Standard", price: product.sellingPrice });
    }
    setSelectedSpice("Medium");
    setSelectedExtras([]);
    setItemNote("");
  };

  const handleEditCartItemAddons = (cartItem: RestaurantCartItem) => {
    const prod = products.find((p) => p.id === cartItem.productId) || {
      id: cartItem.productId,
      name: cartItem.name,
      category: "General",
      sellingPrice: cartItem.unitPrice,
      image: cartItem.image || "",
    };
    setSelectedProductForAddons(prod);
    setEditingCartItem(cartItem);
    setItemNote(cartItem.notes || "");
    setSelectedSpice("Medium");
    setSelectedExtras([]);

    if (prod.portionSizes && prod.portionSizes.length > 0) {
      const def = prod.portionSizes.find((s) => s.isDefault) || prod.portionSizes[0];
      setSelectedSize({ label: def.name, price: def.price });
    } else {
      setSelectedSize({ label: "Standard", price: prod.sellingPrice });
    }
  };

  const toggleExtraTopping = (topping: { label: string; price: number; image?: string }) => {
    setSelectedExtras((prev) =>
      prev.some((e) => e.label === topping.label)
        ? prev.filter((e) => e.label !== topping.label)
        : [...prev, topping]
    );
  };

  const handleConfirmAddons = () => {
    if (!selectedProductForAddons) return;

    const hasSizes = Boolean(selectedProductForAddons.portionSizes && selectedProductForAddons.portionSizes.length > 0);
    const sizeBasePrice = hasSizes ? selectedSize.price : selectedProductForAddons.sellingPrice;
    const extraTotal = selectedExtras.reduce((sum, e) => sum + e.price, 0);
    const finalUnitPrice = sizeBasePrice + extraTotal;

    const modifiersList: CartModifier[] = [
      ...(hasSizes ? [{ label: "Size", value: `${selectedSize.label} (${fmt(selectedSize.price)})` }] : []),
      { label: "Spice", value: selectedSpice },
      ...selectedExtras.map((e) => ({ label: "Extra", value: `${e.label} (+${fmt(e.price)})` })),
    ];

    if (editingCartItem) {
      setCart((prev) =>
        prev.map((i) =>
          i.id === editingCartItem.id
            ? {
              ...i,
              unitPrice: finalUnitPrice,
              modifiers: modifiersList,
              notes: itemNote,
              taxRate: selectedProductForAddons.taxRate ?? 0,
              taxMethod: selectedProductForAddons.taxMethod || "Exclusive",
            }
            : i
        )
      );
      toast.success(`Updated add-ons for ${editingCartItem.name}`);
    } else {
      const maxStock = selectedProductForAddons.stockQty;
      if (maxStock !== undefined && maxStock <= 0) {
        toast.error(`"${selectedProductForAddons.name}" is Out of Stock! Cannot add to order.`);
        setSelectedProductForAddons(null);
        setEditingCartItem(null);
        return;
      }
      const existing = cart.find((i) => i.productId === selectedProductForAddons.id);
      const currentQty = existing ? existing.qty : 0;
      if (maxStock !== undefined && currentQty + 1 > maxStock) {
        toast.warning(`Cannot add more "${selectedProductForAddons.name}". Only ${maxStock} available in stock!`);
        setSelectedProductForAddons(null);
        setEditingCartItem(null);
        return;
      }

      const isKitchen = selectedProductForAddons.isKitchenProduct ?? true;
      setCart((prev) => [
        ...prev,
        {
          id: `${selectedProductForAddons.id}-${Date.now()}`,
          productId: selectedProductForAddons.id,
          name: selectedProductForAddons.name,
          image: selectedProductForAddons.image || "",
          qty: 1,
          unitPrice: finalUnitPrice,
          stockQty: selectedProductForAddons.stockQty,
          modifiers: modifiersList,
          notes: itemNote,
          isKitchenProduct: isKitchen,
          kotStatus: isKitchen ? "PENDING" : "READY_TO_SERVE",
          taxRate: selectedProductForAddons.taxRate ?? 0,
          taxMethod: selectedProductForAddons.taxMethod || "Exclusive",
        },
      ]);
      reserveSelectedTable();
      toast.success(`Added ${selectedProductForAddons.name} with add-ons to order`);
    }

    setSelectedProductForAddons(null);
    setEditingCartItem(null);
  };

  const formatDaysOfWeek = (days: any) => {
    if (!days || days === "ALL") return "Everyday";
    if (Array.isArray(days)) return days.join(", ");
    if (typeof days === "string") {
      try {
        const parsed = JSON.parse(days);
        if (Array.isArray(parsed)) return parsed.join(", ");
      } catch (e) { }
      return days;
    }
    return String(days);
  };

  // ── Booking flow: adding the first item hard-locks the table server-side ──
  // so another POS terminal cannot take this table until the bill is paid
  // or the order is cleared. (Idempotent: only pushes a PATCH while AVAILABLE.)
  const reserveSelectedTable = () => {
    if (!selectedTable) return;
    const cur = tables.find((t) => t.id === selectedTable.id);
    if (cur && (cur.status === "AVAILABLE" || !cur.status)) {
      setTables((prev) =>
        prev.map((t) => (t.id === selectedTable.id ? { ...t, status: "RESERVED" as const } : t))
      );
      api
        .patch(`/v1/restaurant/tables/${selectedTable.id}/status`, { status: "RESERVED" })
        .catch(() => { });
    }
  };

  const addToCart = (item: MenuItem) => {
    const isKitchen = item.isKitchenProduct ?? true;
    const maxStock = item.stockQty;

    // Out of stock guard
    if (maxStock !== undefined && maxStock <= 0) {
      toast.error(`"${item.name}" is Out of Stock! Cannot add to order.`);
      return;
    }

    const existing = cart.find((i) => i.productId === item.id);
    const currentQty = existing ? existing.qty : 0;
    if (maxStock !== undefined && currentQty + 1 > maxStock) {
      toast.warning(`Cannot add more "${item.name}". Only ${maxStock} available in stock!`);
      return;
    }

    setCart((prev) => {
      const existingIdx = prev.findIndex((i) => i.productId === item.id);
      if (existingIdx >= 0) {
        const copy = [...prev];
        copy[existingIdx].qty += 1;
        return copy;
      }
      return [
        ...prev,
        {
          id: `${item.id}-${Date.now()}`,
          productId: item.id,
          name: item.name,
          image: item.image || "",
          qty: 1,
          unitPrice: item.sellingPrice,
          stockQty: item.stockQty,
          taxRate: item.taxRate ?? 0,
          taxMethod: item.taxMethod || "Exclusive",
          isKitchenProduct: isKitchen,
          kotStatus: isKitchen ? "PENDING" : "READY_TO_SERVE",
        },
      ];
    });
    reserveSelectedTable();
    toast.success(`Added ${item.name} to order`);
  };

  const updateQty = (id: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((item) => {
          if (item.id === id) {
            const newQty = item.qty + delta;
            if (delta > 0 && item.stockQty !== undefined && newQty > item.stockQty) {
              toast.warning(`Stock limit reached for "${item.name}". Available stock: ${item.stockQty}`);
              return item;
            }
            return { ...item, qty: newQty };
          }
          return item;
        })
        .filter((item) => item.qty > 0)
    );
  };

  const removeCartItem = (id: string) => {
    setCart((prev) => prev.filter((i) => i.id !== id));
  };

  const handleAddCustomItem = (e: React.FormEvent) => {
    e.preventDefault();
    if (!customName || customPrice <= 0) return;
    const newItem: MenuItem = {
      id: `custom-${Date.now()}`,
      name: customName,
      category: "Add-ons",
      sellingPrice: customPrice,
      image: "https://images.unsplash.com/photo-1546069901-ba9599a7e63c?w=400&q=80",
    };
    setProducts((prev) => [newItem, ...prev]);
    addToCart(newItem);
    setShowCustomItemModal(false);
    setCustomName("");
    setCustomPrice(250);
  };

  useBarcodeScanner({
    enabled: hwBarcodeScanner && !showCheckoutModal && !showSelectTableModal && !showSelectStaffModal && !showCustomItemModal,
    onScan: async (code) => {
      const norm = code.trim().toLowerCase();
      const match = products.find(
        (p) =>
          p.barcode?.trim().toLowerCase() === norm ||
          p.sku?.trim().toLowerCase() === norm ||
          p.id?.trim().toLowerCase() === norm
      );
      if (match) {
        addToCart(match);
      } else {
        try {
          const res: any = await api.get("/products", { params: { search: code, limit: 1, vertical: "restaurant", status: "ACTIVE" } });
          const pData = res?.data || res;
          const raw = Array.isArray(pData) ? pData[0] : null;
          if (raw) {
            const mapped = mapApiProductToMenuItem(raw);
            addToCart(mapped);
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

  useEffect(() => {
    try {
      const resumeHoldId = localStorage.getItem("bpos_resume_hold_id");
      const rawCart = localStorage.getItem("bpos_general_cart");
      if (resumeHoldId && rawCart) {
        const parsed = JSON.parse(rawCart);
        if (Array.isArray(parsed) && parsed.length > 0) {
          setCart(parsed.map((it: any, idx: number) => ({
            id: String(it.id || `${it.productId || "item"}-${idx}`),
            productId: String(it.productId || it.id || ""),
            name: String(it.name || "Menu Item"),
            sku: String(it.sku || ""),
            qty: Number(it.qty || 1),
            unitPrice: Number(it.unitPrice || it.price || 0),
            lineTotal: Number(it.lineTotal ?? Number(it.qty || 1) * Number(it.unitPrice || it.price || 0)),
            kotStatus: (it.kotStatus || "PENDING") as RestaurantCartItem["kotStatus"],
          })));
          toast.success("Held order resumed");
        }
        localStorage.removeItem("bpos_resume_hold_id");
        localStorage.removeItem("bpos_general_cart");
      }
    } catch {}
  }, []);

  const handleHoldOrder = () => {
    if (cart.length === 0) return;
    const holdId = `HOLD-${new Date().getTime().toString().slice(-4)}`;
    const snapshot = [...cart];

    setHeldOrders((prev) => [
      ...prev,
      {
        id: holdId,
        table: selectedTable,
        guestCount,
        waiterName,
        kotId: activeKotId || null,
        cart: snapshot,
        time: new Date().toLocaleTimeString(),
      },
    ]);
    api.post("/api/v1/pos/holds", {
      holdRef: holdId,
      terminalMode: "RESTAURANT",
      items: snapshot.map((i: any) => ({
        productId: i.productId || i.id,
        name: i.name,
        qty: i.qty,
        unitPrice: i.unitPrice,
        lineTotal: i.lineTotal ?? Number(i.unitPrice || 0) * Number(i.qty || 1),
      })),
      subtotal: snapshot.reduce((acc: number, i: any) => acc + Number(i.lineTotal ?? Number(i.unitPrice || 0) * Number(i.qty || 1)), 0),
      total: snapshot.reduce((acc: number, i: any) => acc + Number(i.lineTotal ?? Number(i.unitPrice || 0) * Number(i.qty || 1)), 0),
      notes: `Table ${selectedTable?.tableNo || "N/A"}`,
    }).catch(() => {});
    setCart([]);
    setActiveKotId(null);
    toast.info(`Order for Table ${selectedTable?.tableNo || "N/A"} held as draft!`);
  };

  const handleRecallOrder = (heldOrder: any) => {
    if (heldOrder.table) setSelectedTable(heldOrder.table);
    setGuestCount(heldOrder.guestCount);
    setWaiterName(heldOrder.waiterName);
    setCart(heldOrder.cart);
    if (heldOrder.kotId) setActiveKotId(heldOrder.kotId);
    setHeldOrders((prev) => prev.filter((o) => o.id !== heldOrder.id));
    setShowHoldModal(false);
    toast.success(`Recalled order ${heldOrder.id}!`);
  };

  const [placingOrder, setPlacingOrder] = useState(false);

  const sendKotToKitchen = async () => {
    if (cart.length === 0) return null;
    const kitchenItems = cart.filter((item) => item.isKitchenProduct !== false);
    if (kitchenItems.length === 0) {
      toast.info("All items in cart are ready-to-serve (No kitchen KOT needed)");
      // Mark all items as sent so checkout can proceed
      setCart((prev) =>
        prev.map((item) => ({ ...item, kotStatus: "SENT_TO_KITCHEN" }))
      );
      return "NO_KITCHEN_NEEDED";
    }

    try {
      setPlacingOrder(true);
      const payload = {
        tableId: selectedTable?.id || null,
        orderType: orderType ? orderType.toUpperCase().replace("-", "_") : "DINE_IN",
        station: "KITCHEN",
        notes: orderNote
          ? `${orderNote} | Table: ${selectedTable?.tableNo || "N/A"} | Waiter: ${waiterName || "Staff"}`
          : `Table: ${selectedTable?.tableNo || "N/A"} | Waiter: ${waiterName || "Staff"}`,
        items: kitchenItems.map((item) => ({
          productId: item.productId || item.id,
          name: item.name,
          qty: item.qty,
          notes: item.notes || item.specialInstructions || "",
          modifiers: item.modifiers || item.addons || [],
        })),
      };

      const res: any = await api.post("/api/v1/restaurant/kot", payload);
      const resData = res?.data?.data || res?.data || res;
      const createdKotId = resData?.kotId || null;
      if (createdKotId) {
        setActiveKotId(createdKotId);
      }

      setCart((prev) =>
        prev.map((item) => ({ ...item, kotStatus: "SENT_TO_KITCHEN" }))
      );
      setOrderNote("");
      toast.success(
        `Order placed & KOT sent (${kitchenItems.length} items) to Kitchen for Table ${selectedTable?.tableNo || "N/A"}!`
      );
      return createdKotId;
    } catch (err: any) {
      console.error("Failed to send KOT:", err);
      toast.error(err?.response?.data?.message || err?.message || "Failed to send KOT to kitchen");
      return null;
    } finally {
      setPlacingOrder(false);
    }
  };

  const fetchActiveKots = async () => {
    try {
      setLoadingActiveKots(true);
      const res: any = await api.get("/api/v1/restaurant/kot");
      const list = res?.data?.data || res?.data || (Array.isArray(res) ? res : []);
      // Filter active non-served, non-cancelled KOTs
      const running = Array.isArray(list)
        ? list.filter((k: any) => k.status !== "SERVED" && k.status !== "CANCELLED")
        : [];
      setActiveKots(running);
    } catch (err: any) {
      console.warn("Failed to fetch active KOTs:", err);
    } finally {
      setLoadingActiveKots(false);
    }
  };

  const handleCancelActiveKot = async (kot: any) => {
    // Validation: queued / new orders can be cancelled, preparing or ready orders CANNOT be cancelled!
    const st = (kot.status || "").toUpperCase();
    if (st === "PREPARING" || st === "READY") {
      toast.error("Cannot cancel! Chef has already started preparing / cooking this order.");
      return;
    }

    try {
      await api.patch(`/api/v1/restaurant/kot/${kot.id}/status`, { status: "CANCELLED" });
      toast.success(`KOT #${kot.kotNo || kot.id.slice(-4)} cancelled successfully`);
      setActiveKots((prev) => prev.filter((k) => k.id !== kot.id));
      if (activeKotId === kot.id) {
        setActiveKotId(null);
      }
    } catch (err: any) {
      toast.error(err?.response?.data?.message || err?.message || "Failed to cancel KOT");
    }
  };

  const handleRecallActiveKotToCart = (kot: any) => {
    // If table matches, select it
    if (kot.tableId) {
      const tbl = tables.find((t) => t.id === kot.tableId);
      if (tbl) setSelectedTable(tbl);
    }
    if (kot.waiterName) {
      setWaiterName(kot.waiterName);
    }
    setActiveKotId(kot.id);

    // Reconstruct cart items from KOT items
    if (Array.isArray(kot.items) && kot.items.length > 0) {
      const recalledItems: RestaurantCartItem[] = kot.items.map((it: any) => {
        const prod = products.find((p) => p.id === it.productId);
        const unitPrice = prod?.sellingPrice || 100;
        return {
          id: it.productId || `item-${Date.now()}-${Math.random()}`,
          name: it.name || prod?.name || "Ordered Item",
          unitPrice: unitPrice,
          qty: it.qty || 1,
          isKitchenProduct: true,
          kotStatus: "SENT_TO_KITCHEN",
          notes: it.notes || "",
          modifiers: it.modifiers || [],
          image: prod?.image || "",
          taxRate: prod?.taxRate || 0,
          taxMethod: prod?.taxMethod || "Exclusive",
        };
      });
      setCart(recalledItems);
    }
    setShowActiveOrdersModal(false);
    toast.success(`Active KOT #${kot.kotNo || kot.id.slice(-4)} loaded into Cart for Checkout!`);
  };

  const rawSubtotal = cart.reduce((acc, i) => acc + i.qty * i.unitPrice, 0);
  const discountAmount = (rawSubtotal * discountPercent) / 100;
  const subTotal = Math.max(0, rawSubtotal - discountAmount);

  // Per-item tax calculation based on each product's configured taxRate
  let estimateTax = 0;
  let estimateExclusiveTax = 0;
  let estimateInclusiveTax = 0;
  let totalTaxableGross = 0;
  let weightedTaxRateSum = 0;

  cart.forEach((item) => {
    const rate = Number(item.taxRate) || 0;
    if (rate <= 0) return;
    const lineGross = item.qty * item.unitPrice;
    const lineDiscount = rawSubtotal > 0 ? (lineGross / rawSubtotal) * discountAmount : 0;
    const lineNet = Math.max(0, lineGross - lineDiscount);
    totalTaxableGross += lineNet;
    weightedTaxRateSum += rate * lineNet;
    if (item.taxMethod === "Inclusive") {
      const inc = (lineNet * rate) / (100 + rate);
      estimateTax += inc;
      estimateInclusiveTax += inc;
    } else {
      const t = (lineNet * rate) / 100;
      estimateTax += t;
      estimateExclusiveTax += t;
    }
  });

  // Nominal configured tax percentage across taxable items (e.g. 5% instead of 4.8%)
  const nominalTaxPercent = totalTaxableGross > 0 ? weightedTaxRateSum / totalTaxableGross : 0;

  // Round inclusive tax to 2 decimal places so taxableBase + tax = total with zero rounding errors
  const roundedInclusiveTax = Math.round(estimateInclusiveTax * 100) / 100;
  const roundedExclusiveTax = Math.round(estimateExclusiveTax * 100) / 100;
  const taxableBase = Math.max(0, subTotal - roundedInclusiveTax);

  // Service charge:
  // Dine-in applies service charge (default 0%), Takeaway/Delivery defaults to 0%
  const effectiveServicePercent = orderType === "DINE_IN" ? serviceChargePercent : 0;
  const estimateService = Math.round(((subTotal * effectiveServicePercent) / 100) * 100) / 100;
  // If items have inclusive tax, that tax is already included in subTotal. Only add exclusive tax:
  const estimateGrandTotal = Math.round((subTotal + roundedExclusiveTax + estimateService) * 100) / 100;

  const handlePlaceOrder = async (payMethod: string = "CASH", tenderedAmount?: number) => {
    if (cart.length === 0 || submittingCheckout) return;

    // Pre-flight check: ensure no items in cart exceed available stock or are out of stock
    for (const item of cart) {
      if (item.stockQty !== undefined) {
        if (item.stockQty <= 0) {
          toast.error(`"${item.name}" is Out of Stock! (Available: 0, Ordered: ${item.qty}). Please remove it to proceed.`);
          return;
        }
        if (item.qty > item.stockQty) {
          toast.warning(`Cannot order ${item.qty} of "${item.name}". Only ${item.stockQty} available in stock! Please adjust quantity.`);
          return;
        }
      }
    }

    setSubmittingCheckout(true);
    try {
      // Auto-send KOT to kitchen if there are unsent kitchen products
      const unsentKitchenItems = cart.filter(
        (item) => item.isKitchenProduct !== false && item.kotStatus !== "SENT_TO_KITCHEN"
      );
      if (unsentKitchenItems.length > 0) {
        await sendKotToKitchen();
      }

      const finalTendered =
        payMethod === "CASH" && tenderedAmount !== undefined && tenderedAmount > 0
          ? tenderedAmount
          : estimateGrandTotal;

      const normalizedMethod =
        payMethod === "MFS" ? "BKASH" :
        payMethod === "DUE" ? "CREDIT" :
        payMethod;

      // Build payload for the backend POS confirm endpoint
      // Let the backend calculate tax and totals (server-side tax rules)
      const payload = {
        items: cart.map((i) => ({
          productId: i.productId,
          variantId: null,
          name: i.name,
          qty: i.qty,
          unitPrice: i.unitPrice,
          discountAmount: 0,
          lineTotal: i.qty * i.unitPrice,
        })),
        payments: [{ method: normalizedMethod, amount: finalTendered }],
        discountTotal: discountAmount,
        serviceCharge: estimateService,
        taxTotal: roundedExclusiveTax,
        source: "RESTAURANT",
        customerName: customerName || undefined,
        customerPhone: customerPhone || undefined,
        note: `Restaurant | Table: ${selectedTable?.tableNo || "N/A"} | ${orderType} | Waiter: ${waiterName}`,
      };

      // Call backend to save the sale and deduct inventory
      const res: any = await api.post("/api/v1/pos/confirm", payload);
      const saleResult = res?.data ?? res ?? {};
      const invNo = saleResult.invoiceNo || `REST-${Math.floor(100000 + Math.random() * 900000)}`;

      const billData = {
        invoiceNo: invNo,
        table: selectedTable,
        guestCount,
        waiterName,
        orderType,
        customerName: customerName || "",
        customerPhone: customerPhone || "",
        items: cart,
        rawSubtotal,
        discountAmount,
        discountPercent,
        subTotal: saleResult.subtotal || subTotal,
        taxableBase: taxableBase,
        inclusiveTax: roundedInclusiveTax,
        taxAmount: saleResult.taxTotal !== undefined ? saleResult.taxTotal : estimateTax,
        taxRatePercent: nominalTaxPercent,
        serviceCharge: saleResult.serviceCharge !== undefined ? saleResult.serviceCharge : estimateService,
        serviceChargePercent: effectiveServicePercent,
        grandTotal: saleResult.total || estimateGrandTotal,
        tenderedAmount: finalTendered,
        changeAmount: Math.max(finalTendered - (saleResult.total || estimateGrandTotal), 0),
        payMethod,
        date: new Date().toISOString(),
      };

      setCompletedBill(billData);
      setShowCheckoutModal(false);

      // Publish paid status to Customer Display
      publishRestaurantCart({
        updatedAt: Date.now(),
        source: "RESTAURANT",
        invoiceNo: invNo,
        lines: cart.map((i) => ({
          name: i.name,
          qty: i.qty,
          unitPrice: i.unitPrice,
          discountAmount: 0,
          sku: i.id || i.productId,
          image: i.image,
        })),
        subtotal: rawSubtotal,
        taxableBase: taxableBase,
        inclusiveTax: roundedInclusiveTax,
        discountTotal: discountAmount,
        taxTotal: saleResult.taxTotal || estimateTax,
        serviceCharge: saleResult.serviceCharge || estimateService,
        total: saleResult.total || estimateGrandTotal,
        paidTotal: saleResult.total || estimateGrandTotal,
        status: "PAID",
        customerName: customerName || undefined,
        merchantName: storeName || "SalePay Restaurant",
        cashierName: waiterName,
        tableNo: selectedTable?.tableNo || (orderType === "TAKEAWAY" ? "Takeaway" : orderType === "DELIVERY" ? "Delivery" : undefined),
        orderType,
        guestCount,
      });

      setCart([]);
      setDiscountPercent(0);
      setCustomerName("");
      setCustomerPhone("");
      toast.success(`Order #${invNo} placed & synced to system!`);

      // ── Booking flow: the table becomes free again once the bill is paid ──
      if (selectedTable) {
        const finishedTableId = selectedTable.id;
        setTables((prev) =>
          prev.map((x) => (x.id === finishedTableId ? { ...x, status: "AVAILABLE" as const } : x))
        );
        try {
          await api.patch(`/v1/restaurant/tables/${finishedTableId}/status`, { status: "AVAILABLE" });
        } catch { }
        setSelectedTable(null);
      }
      setActiveKotId(null);

      // Reload product list to reflect updated stock
      loadData();
    } catch (err: any) {
      console.error("Restaurant POS order error:", err);
      const errorMsg =
        err?.response?.data?.error ||
        err?.response?.data?.message ||
        err?.message ||
        "Failed to place order. Please try again.";
      toast.error(errorMsg);
    } finally {
      setSubmittingCheckout(false);
    }
  };

  const getCategoryName = (cat: any): string => {
    if (typeof cat === "string") return cat;
    if (cat && typeof cat === "object") return cat.name || cat.label || "";
    return String(cat || "");
  };

  const isItemCustomizable = (item: MenuItem): boolean => {
    if (typeof item.hasAddons === "boolean") return item.hasAddons;
    const cat = getCategoryName(item.category).toLowerCase();
    return !["beverages", "drinks", "water", "soft drinks"].includes(cat);
  };

  const handleProductAction = (item: MenuItem) => {
    if (isItemCustomizable(item)) {
      handleOpenAddonModal(item);
    } else {
      addToCart(item);
    }
  };

  const searchQ = searchFilter.toLowerCase().trim();
  const isSearching = searchQ.length > 0;
  // While searching, use the API-backed results (all restaurant products);
  // otherwise browse the base catalog with the sidebar category selection.
  const sourceProducts = isSearching && searchResults !== null ? searchResults : products;

  const filteredProducts = sourceProducts.filter((p) => {
    // 1. Shift filtering if enabled (supports single or multi-shift concurrent active shifts!)
    //    Skipped during an explicit search so any restaurant product can be found.
    if (!isSearching && timeSlotFilterEnabled && activeSlotIds.length > 0) {
      const inAnyActiveShift =
        p.allTimeSlots ||
        (Array.isArray(p.timeSlotIds) &&
          p.timeSlotIds.some((id) => activeSlotIds.includes(id)));
      if (!inAnyActiveShift) return false;
    }

    const pCat = getCategoryName(p.category);
    // 2. Search runs across ALL categories; the sidebar filter applies only while browsing.
    const matchesCategory = isSearching
      ? true
      : selectedCategory === "All Items"
        ? true
        : selectedCategory === "Popular"
          ? p.isPopular
          : pCat.toLowerCase() === selectedCategory.toLowerCase();
    const matchesSearch =
      !searchQ ||
      p.name.toLowerCase().includes(searchQ) ||
      pCat.toLowerCase().includes(searchQ) ||
      (p.barcode && p.barcode.toLowerCase().includes(searchQ)) ||
      (p.sku && p.sku.toLowerCase().includes(searchQ));
    return matchesCategory && matchesSearch;
  });

  return (
    <div className="h-screen w-screen flex flex-col bg-slate-100 text-gray-600 font-sans select-none overflow-hidden">
      {/* ══════════════ 1. TOP ORANGE HEADER BAR ══════════════ */}
      <header className="flex-none flex items-center justify-between gap-4 px-4 py-2.5 bg-gradient-to-r from-orange-600 via-orange-500 to-amber-500 text-white shadow-sm z-20">
        <div className="flex items-center gap-3 shrink-0">
          <Link
            href="/restaurant"
            className="flex items-center justify-center p-2 rounded-sm bg-white/10 hover:bg-white/20 text-white transition"
            title="Back to Restaurant Dashboard"
          >
            <ChevronLeft size={18} />
          </Link>
          <PosBrandLogo
            label="Restaurant POS"
            variant="white"
            subTextClassName="text-orange-100"
          />
        </div>

        <div className="flex-1 flex items-center gap-3 min-w-0 max-w-4xl">
          <div className="relative flex-1 min-w-[240px]">
            <Search
              size={15}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-orange-100 pointer-events-none"
            />
            <input
              type="text"
              value={searchFilter}
              onChange={(e) => setSearchFilter(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && searchFilter.trim()) {
                  const q = searchFilter.trim().toLowerCase();
                  const match = sourceProducts.find(
                    (p) =>
                      p.barcode?.trim().toLowerCase() === q ||
                      p.sku?.trim().toLowerCase() === q ||
                      p.name.toLowerCase() === q ||
                      p.id.toLowerCase() === q
                  );
                  if (match) {
                    addToCart(match);
                    setSearchFilter("");
                  }
                }
              }}
              placeholder="Search food & drinks or scan barcode/SKU..."
              className="w-full rounded-sm bg-white/15 border border-white/25 py-2 pl-9 pr-8 text-xs font-medium text-white placeholder-orange-100/80 focus:bg-white focus:text-gray-600 focus:placeholder-gray-400 focus:outline-none transition"
            />
            {searching && (
              <RefreshCw
                size={13}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-white animate-spin"
              />
            )}
          </div>

          <div className="flex items-center gap-1 bg-white/20 p-1 rounded-sm shadow-inner shrink-0">
            <button
              onClick={() => setOrderType("DINE_IN")}
              className={`flex items-center gap-1.5 px-3 py-1 rounded-sm text-xs font-bold transition-all cursor-pointer ${orderType === "DINE_IN"
                ? "bg-white text-orange-600 shadow-xs"
                : "text-white hover:bg-white/10"
                }`}
            >
              <Utensils size={13} /> Dine In
            </button>
            <button
              onClick={() => setOrderType("TAKEAWAY")}
              className={`flex items-center gap-1.5 px-3 py-1 rounded-sm text-xs font-bold transition-all cursor-pointer ${orderType === "TAKEAWAY"
                ? "bg-white text-orange-600 shadow-xs"
                : "text-white hover:bg-white/10"
                }`}
            >
              <ShoppingBag size={13} /> Take Away
            </button>
            <button
              onClick={() => setOrderType("DELIVERY")}
              className={`flex items-center gap-1.5 px-3 py-1 rounded-sm text-xs font-bold transition-all cursor-pointer ${orderType === "DELIVERY"
                ? "bg-white text-orange-600 shadow-xs"
                : "text-white hover:bg-white/10"
                }`}
            >
              <Flame size={13} /> Delivery
            </button>
          </div>
        </div>

        <div className="flex items-center gap-2 sm:gap-3 shrink-0">
          <button
            onClick={loadData}
            title="Refresh Data"
            className="flex h-8 w-8 items-center justify-center rounded-sm bg-white/15 hover:bg-white/20 text-white transition"
          >
            <RefreshCw size={16} className={loading ? "animate-spin" : ""} />
          </button>
          <button className="flex h-8 w-8 items-center justify-center rounded-sm bg-white/15 hover:bg-white/20 text-white transition">
            <QrCode size={16} />
          </button>
          <button className="relative flex h-8 w-8 items-center justify-center rounded-sm bg-white/15 hover:bg-white/20 text-white transition">
            <Bell size={16} />
            <span className="absolute right-1 top-1 flex h-3.5 w-3.5 items-center justify-center rounded-full bg-rose-500 text-[9px] font-black text-white">
              3
            </span>
          </button>
          <LanguageToggle />
          <button
            onClick={toggleFullscreen}
            title={isFullscreen ? "Exit Fullscreen (F)" : "Enter Fullscreen (F)"}
            className="flex h-8 w-8 items-center justify-center rounded-sm bg-white/15 hover:bg-white/20 text-white transition cursor-pointer"
          >
            {isFullscreen ? <Minimize size={16} /> : <Maximize size={16} />}
          </button>

          {/* 3-Dot Options Menu */}
          <div className="relative">
            <button
              onClick={() => setShowThreeDotMenu((prev) => !prev)}
              className="flex h-8 w-8 items-center justify-center rounded-sm bg-white/15 hover:bg-white/25 text-white transition cursor-pointer"
              title="More Options"
            >
              <MoreVertical size={18} />
            </button>

            {/* Dropdown Menu */}
            {showThreeDotMenu && (
              <>
                <div
                  className="fixed inset-0 z-30"
                  onClick={() => setShowThreeDotMenu(false)}
                />
                <div className="absolute right-0 top-10 z-40 w-56 rounded-sm bg-white p-1.5 shadow-2xl border border-slate-100 text-gray-600 animate-in fade-in zoom-in-95 duration-150">
                  <button
                    onClick={() => {
                      setShowThreeDotMenu(false);
                      setShowHoldModal(true);
                    }}
                    className="w-full flex items-center gap-3 px-3 py-2.5 rounded-sm text-xs font-bold hover:bg-orange-50 hover:text-orange-600 transition cursor-pointer text-left"
                  >
                    <PauseCircle size={17} className="text-orange-500 shrink-0" />
                    <span>Held Orders</span>
                  </button>

                  <button
                    onClick={() => {
                      setShowThreeDotMenu(false);
                      setShowShiftDetailsModal(true);
                    }}
                    className="w-full flex items-center gap-3 px-3 py-2.5 rounded-sm text-xs font-bold hover:bg-orange-50 hover:text-orange-600 transition cursor-pointer text-left"
                  >
                    <FileText size={17} className="text-orange-500 shrink-0" />
                    <span>Shift Report</span>
                  </button>

                  <div className="my-1 border-t border-slate-100" />

                  <button
                    onClick={() => {
                      setShowThreeDotMenu(false);
                      setShowHardwareModal(true);
                    }}
                    className="w-full flex items-center gap-3 px-3 py-2.5 rounded-sm text-xs font-bold hover:bg-orange-50 hover:text-orange-600 transition cursor-pointer text-left"
                  >
                    <SlidersHorizontal size={17} className="text-orange-500 shrink-0" />
                    <span>Hardware Settings</span>
                  </button>

                  <button
                    onClick={() => {
                      setShowThreeDotMenu(false);
                      setShowSystemInfoModal(true);
                    }}
                    className="w-full flex items-center gap-3 px-3 py-2.5 rounded-sm text-xs font-bold hover:bg-orange-50 hover:text-orange-600 transition cursor-pointer text-left"
                  >
                    <Info size={17} className="text-orange-500 shrink-0" />
                    <span>System Info</span>
                  </button>

                  <button
                    onClick={() => {
                      setShowThreeDotMenu(false);
                      toggleFullscreen();
                    }}
                    className="w-full flex items-center gap-3 px-3 py-2.5 rounded-sm text-xs font-bold hover:bg-orange-50 hover:text-orange-600 transition cursor-pointer text-left"
                  >
                    {isFullscreen ? (
                      <Minimize size={17} className="text-orange-500 shrink-0" />
                    ) : (
                      <Maximize size={17} className="text-orange-500 shrink-0" />
                    )}
                    <span>{isFullscreen ? "Exit Fullscreen (F)" : "Fullscreen Mode (F)"}</span>
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      </header>

      {/* ══════════════ 2. SUB-HEADER CONTROLS BAR ══════════════ */}
      <div className="flex-none flex flex-wrap items-center justify-between gap-2 px-4 py-2 bg-white border-b border-slate-200 shadow-2xs z-10">
        <div className="flex flex-wrap items-center gap-3 text-gray-600">
          <div className="flex items-center gap-1">
            <button
              onClick={() => setShowSelectTableModal(true)}
              className="flex items-center gap-2 bg-slate-50 border border-slate-200 rounded-sm px-3 py-1.5 hover:bg-orange-50 hover:border-orange-300 transition cursor-pointer"
              title="Select Section and Table"
            >
              <LayoutGrid size={15} className="text-orange-600" />
              <span className="text-xs font-medium text-gray-500">Section:</span>
              <span className="text-xs font-bold text-gray-600">
                {selectedTable ? `${selectedTable.floorName || "Main Dining"} • ${selectedTable.tableNo}` : "Select Table (Optional)"}
              </span>
              {selectedTable && (
                <span className="text-[10px] bg-orange-100 text-orange-700 font-semibold px-1.5 py-0.5 rounded-sm">
                  {selectedTable.capacity} Seats
                </span>
              )}
            </button>
            {selectedTable && (
              <button
                onClick={() => {
                  const previous = selectedTable;
                  setTables((prev) =>
                    prev.map((x) => (x.id === previous.id ? { ...x, status: "AVAILABLE" as const } : x))
                  );
                  api.patch(`/v1/restaurant/tables/${previous.id}/status`, { status: "AVAILABLE" }).catch(() => { });
                  setSelectedTable(null);
                  toast.info("Table deselected (Order without table)");
                }}
                className="flex items-center justify-center h-[31px] px-2 rounded-sm border border-slate-200 bg-white text-slate-400 hover:text-rose-600 hover:border-rose-300 hover:bg-rose-50 transition cursor-pointer"
                title="Remove table selection (Counter / Takeaway)"
              >
                <X size={15} />
              </button>
            )}
          </div>

          <div className="flex items-center gap-2 bg-slate-50 border border-slate-200 rounded-sm px-3 py-1.5">
            <Users size={15} className="text-gray-500" />
            <span className="text-xs font-medium text-gray-500">Guests:</span>
            <button
              onClick={() => setGuestCount((g) => Math.max(1, g - 1))}
              disabled={guestCount <= 1}
              className={`flex h-5 w-5 items-center justify-center rounded-sm border font-bold ${guestCount <= 1
                ? "bg-slate-100 border-slate-200 text-slate-300 cursor-not-allowed"
                : "bg-white border-slate-200 text-gray-600 hover:bg-slate-100 cursor-pointer"
                }`}
            >
              <Minus size={11} />
            </button>
            <span className="text-xs font-bold text-gray-600 min-w-4 text-center">
              {guestCount}
            </span>
            <button
              onClick={() => setGuestCount((g) => g + 1)}
              className="flex h-5 w-5 items-center justify-center rounded-sm bg-white border border-slate-200 text-gray-600 font-bold hover:bg-slate-100 cursor-pointer"
            >
              <Plus size={11} />
            </button>
          </div>

          {/* Waiter / Staff Button */}
          <button
            onClick={() => setShowSelectStaffModal(true)}
            className="flex items-center gap-2 bg-slate-50 border border-slate-200 rounded-sm px-3 py-1.5 hover:bg-orange-50 hover:border-orange-300 transition cursor-pointer"
            title="Assign or change staff/waiter"
          >
            <ChefHat size={15} className="text-orange-600" />
            <span className="text-xs font-medium text-gray-500">Staff:</span>
            <span className="text-xs font-bold text-gray-600 flex items-center gap-1.5">
              {waiterName || "Assign Staff"}
              <span className="text-[10px] text-orange-600 bg-orange-50 border border-orange-200 px-1.5 py-0.5 rounded-sm font-semibold">
                Change
              </span>
            </span>
          </button>

          {/* ── MEAL SHIFT BADGE / DIALOG TRIGGER (ALWAYS DISPLAYED NEXT TO WAITER) ── */}
          {restaurantPosShiftVisible && (
            <button
              type="button"
              onClick={() => setShowShiftDetailsModal(true)}
              className="flex items-center gap-2 bg-gradient-to-r from-amber-50/95 to-orange-50/85 hover:from-amber-100 hover:to-orange-100/90 border border-amber-300 hover:border-amber-400 rounded-sm px-3 py-1.5 shadow-2xs transition-all duration-150 cursor-pointer text-left"
              title="Click to view & manage today's Meal Shifts / Demand Overlaps"
            >
              <Clock size={15} className="text-amber-600 shrink-0" />
              <span className="text-xs font-bold text-amber-900 shrink-0">Shift:</span>
              <span className="text-xs font-black text-amber-950 flex items-center gap-1.5 min-w-0">
                {activeSlots.length === 0 ? (
                  <span className="text-slate-600 font-bold flex items-center gap-1">
                    <span>General / All-Day Menu</span>
                  </span>
                ) : activeSlots.length === 1 ? (
                  <span className="flex items-center gap-1.5">
                    <span className="font-black text-gray-600">{activeSlots[0].name}</span>
                    <span className="text-[11px] font-extrabold text-amber-800 font-mono">
                      ({activeSlots[0].startTime} – {activeSlots[0].endTime})
                    </span>
                    <span className="inline-flex items-center gap-1 px-1.5 py-0.2 rounded-full text-[9px] font-black bg-emerald-100 text-emerald-800 border border-emerald-300">
                      <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
                      LIVE
                    </span>
                  </span>
                ) : (
                  <span className="flex items-center gap-1.5 text-orange-900 font-black">
                    <span>🔥 {activeSlots.map((s) => s.name).join(" + ")}</span>
                    <span className="text-[10px] bg-orange-100 border border-orange-300 px-1.5 py-0.2 rounded-full font-extrabold text-orange-800">
                      {activeSlots.length} Active
                    </span>
                  </span>
                )}
              </span>
              <span className="flex h-4 w-4 items-center justify-center rounded-full bg-amber-200/80 text-amber-900 text-[10px] ml-1 shrink-0 font-bold">
                <Info size={11} />
              </span>
            </button>
          )}
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={handleHoldOrder}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-sm border border-orange-200 bg-orange-50 text-orange-600 text-xs font-bold hover:bg-orange-100 transition cursor-pointer"
          >
            <PauseCircle size={14} /> Hold
          </button>
          <button
            onClick={() => setShowHoldModal(true)}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-sm border border-amber-200 bg-amber-50 text-amber-800 text-xs font-bold hover:bg-amber-100 transition cursor-pointer"
          >
            <RotateCcw size={14} /> Recall ({heldOrders.length})
          </button>
          <button
            onClick={() => {
              fetchActiveKots();
              setShowActiveOrdersModal(true);
            }}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-sm border border-amber-300 bg-amber-50 text-amber-800 text-xs font-bold hover:bg-amber-100 transition cursor-pointer shadow-2xs"
          >
            <UtensilsCrossed size={14} className="text-amber-600" /> Active Orders
          </button>
          <button
            onClick={() => {
              if (cart.length === 0) {
                toast.warning("Cart is empty. Add items to split bill!");
                return;
              }
              setShowSplitModal(true);
            }}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-sm border border-blue-200 bg-blue-50 text-blue-700 text-xs font-bold hover:bg-blue-100 transition cursor-pointer"
          >
            <Split size={14} /> Split
          </button>
          <button
            onClick={() => {
              if (!selectedTable) {
                toast.warning("Please select a source table first to transfer!");
                return;
              }
              setShowTransferModal(true);
            }}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-sm border border-emerald-200 bg-emerald-50 text-emerald-700 text-xs font-bold hover:bg-emerald-100 transition cursor-pointer"
          >
            <ArrowRightLeft size={14} /> Transfer
          </button>
          <button
            onClick={() => {
              if (cart.length === 0) {
                toast.info("Cart is already empty");
                return;
              }
              setCart([]);
              toast.info("Cart items cleared");
            }}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-sm border border-rose-200 bg-rose-50 text-rose-700 text-xs font-bold hover:bg-rose-100 transition cursor-pointer"
            title="Clear all items from cart"
          >
            <Trash2 size={14} /> Clear Cart
          </button>
        </div>
      </div>

      {/* ══════════════ 3. MAIN POS WORKSPACE ══════════════ */}
      <div className="flex-1 min-h-0 flex gap-3 p-3 overflow-hidden">
        {/* ── LEFT CATEGORY SIDEBAR ── */}
        <aside className="w-56 sm:w-64 flex-none flex flex-col justify-between rounded-sm bg-white border border-slate-200 p-2.5 shadow-2xs overflow-hidden">
          <div className="space-y-1.5 overflow-y-auto pr-1 custom-scrollbar">
            {categories.map((cat) => {
              const Icon = cat.icon;
              const isSelected = selectedCategory === cat.id;
              const hasSubcats = cat.subcategories && cat.subcategories.length > 0;
              const count = products.filter((p) => {
                if (cat.id === "All Items") return true;
                if (cat.id === "Popular") return p.isPopular;
                const pCat = getCategoryName(p.category);
                return pCat.toLowerCase() === cat.id.toLowerCase();
              }).length;

              return (
                <div key={cat.id} className="space-y-1">
                  {/* Main Category Button */}
                  <button
                    onClick={() => setSelectedCategory(cat.id)}
                    className={`w-full flex items-center justify-between gap-2.5 px-3 py-2.5 rounded-sm text-xs font-bold text-left transition-all duration-150 cursor-pointer ${isSelected
                      ? "bg-gradient-to-r from-orange-600 to-amber-500 text-white shadow-md shadow-orange-500/20 border border-orange-600"
                      : "bg-white text-gray-600 border border-slate-100 hover:bg-orange-50/80 hover:text-orange-600 hover:border-orange-200"
                      }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      {Icon && (
                        <div
                          className={`flex h-7 w-7 items-center justify-center rounded-sm shrink-0 transition ${isSelected
                            ? "bg-white/20 text-white"
                            : "bg-orange-50 text-orange-600 border border-orange-100"
                            }`}
                        >
                          <Icon size={15} />
                        </div>
                      )}
                      <span className="truncate">{cat.label}</span>
                    </div>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-black shrink-0 ${isSelected
                        ? "bg-white/25 text-white"
                        : "bg-slate-100 text-gray-500"
                        }`}
                    >
                      {count}
                    </span>
                  </button>
                </div>
              );
            })}
          </div>

          <div className="pt-2 border-t border-slate-100">
            <button
              onClick={() => setShowCustomItemModal(true)}
              className="w-full flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-sm border border-dashed border-orange-400 bg-orange-50/70 text-orange-700 text-xs font-bold hover:bg-orange-100 transition cursor-pointer"
            >
              <ChefHat size={16} className="text-orange-600" /> Custom Item
            </button>
          </div>
        </aside>

        {/* ── CENTER MENU ITEMS GRID ── */}
        <main className="flex-1 flex flex-col rounded-sm bg-white border border-slate-200 shadow-2xs overflow-hidden">
          {/* ── ACTIVE SHIFT BANNER (DISPLAYED WHEN SHIFT FILTER IS ON) ── */}
          {restaurantPosShiftVisible && timeSlotFilterEnabled && (
            <div className="flex-none p-2.5 px-3 bg-gradient-to-r from-amber-500/15 via-orange-500/10 to-amber-500/5 border-b border-amber-300/80 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="flex h-7 w-7 items-center justify-center rounded-sm bg-amber-500 text-white shadow-xs shrink-0">
                  <Clock size={15} />
                </div>
                <div className="flex items-center gap-2 flex-wrap min-w-0">
                  <span className="text-[11px] font-black capitalize tracking-wider text-amber-900 shrink-0">
                    POS Shift:
                  </span>
                  {activeSlots.length === 0 ? (
                    <span className="text-xs text-gray-600 font-bold flex items-center gap-1.5">
                      <span>No shift active for current hour (Showing full menu)</span>
                    </span>
                  ) : activeSlots.length === 1 ? (
                    <span className="flex items-center gap-1.5 text-xs">
                      <span className="font-extrabold text-gray-600">{activeSlots[0].name}</span>
                      <span className="text-[11px] font-bold text-amber-800 font-mono">
                        ({activeSlots[0].startTime} – {activeSlots[0].endTime})
                      </span>
                      <span className="inline-flex items-center gap-1 px-2 py-0.2 rounded-full text-[10px] font-black bg-emerald-100 text-emerald-800 border border-emerald-300">
                        <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
                        ACTIVE
                      </span>
                    </span>
                  ) : (
                    <span className="flex items-center gap-1.5 text-xs text-orange-900 font-black">
                      <span>🔥 {activeSlots.map((s) => s.name).join(" + ")}</span>
                      <span className="text-[10px] bg-orange-100 border border-orange-300 px-1.5 py-0.2 rounded-full font-extrabold text-orange-800">
                        {activeSlots.length} Active Concurrently
                      </span>
                    </span>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setShowShiftDetailsModal(true)}
                  className="px-2.5 py-1 rounded-sm bg-white border border-amber-300 hover:bg-amber-100 text-amber-900 text-xs font-bold transition shadow-2xs flex items-center gap-1.5 cursor-pointer"
                  title="Click to view & manage shifts or start early/extend demand"
                >
                  <Clock size={13} className="text-amber-600" />
                  <span>Shift Schedule &amp; Demand</span>
                </button>
              </div>
            </div>
          )}

          <div className="flex-none p-3 border-b border-slate-100 flex items-center justify-between gap-2 bg-slate-50/50">
            <h2 className="text-xs font-bold text-gray-600 tracking-tight flex items-center gap-2">
              <span className="h-2.5 w-2.5 rounded-full bg-orange-500 shadow-xs shadow-orange-500/50" />
              {selectedCategory} ({totalProducts || filteredProducts.length})
            </h2>
            <div className="flex items-center gap-2">
              <div className="flex items-center gap-1 bg-white border border-slate-200 rounded-sm px-2 py-1 shadow-2xs">
                <ArrowUpDown size={13} className="text-gray-400 shrink-0" />
                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value)}
                  aria-label="Sort products"
                  className="bg-transparent text-xs font-semibold text-gray-700 focus:outline-none cursor-pointer pr-1"
                >
                  <option value="">Sort: Default</option>
                  <option value="name-asc">Name: A → Z</option>
                  <option value="name-desc">Name: Z → A</option>
                  <option value="price-asc">Price: Low → High</option>
                  <option value="price-desc">Price: High → Low</option>
                </select>
              </div>
              <div className="flex items-center gap-1 bg-slate-200/70 p-0.5 rounded-sm">
                <button
                  onClick={() => setViewMode("grid")}
                  className={`p-1 rounded-sm text-xs font-bold transition ${viewMode === "grid"
                    ? "bg-white text-orange-600 shadow-2xs"
                    : "text-gray-500 hover:text-gray-600"
                    }`}
                >
                  <LayoutGrid size={14} />
                </button>
                <button
                  onClick={() => setViewMode("list")}
                  className={`p-1 rounded-sm text-xs font-bold transition ${viewMode === "list"
                    ? "bg-white text-orange-600 shadow-2xs"
                    : "text-gray-500 hover:text-gray-600"
                    }`}
                >
                  <List size={14} />
                </button>
              </div>
            </div>
          </div>

          <div className="flex-1 min-h-0 overflow-y-auto p-3">
            {loading ? (
              <div className="py-20 text-center text-gray-400 space-y-2">
                <RefreshCw size={24} className="mx-auto animate-spin text-orange-500" />
                <p className="text-xs font-medium">Loading food products...</p>
              </div>
            ) : filteredProducts.length === 0 ? (
              <div className="py-20 text-center text-gray-400 space-y-2">
                <ShoppingBag size={32} className="mx-auto text-gray-300" />
                <p className="text-xs font-bold text-gray-600">No products found</p>
                <p className="text-[11px] text-gray-400">
                  Try selecting another category or add items from Products module.
                </p>
              </div>
            ) : (
              <div
                className={
                  viewMode === "grid"
                    ? "grid grid-cols-2 sm:grid-cols-3 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-4 2xl:grid-cols-5 gap-3.5 pb-16"
                    : "space-y-2.5 pb-16"
                }
              >
                {filteredProducts.map((item) => (
                  <div
                    key={item.id}
                    onClick={() => handleProductAction(item)}
                    className={`group relative flex rounded-sm border border-gray-200 bg-white shadow-sm hover:border-orange-500 hover:shadow-lg hover:shadow-orange-500/10 hover:-translate-y-0.5 transition-all duration-200 cursor-pointer overflow-hidden ${viewMode === "list"
                      ? "flex-row items-center p-2.5 gap-3"
                      : "flex-col justify-between"
                      }`}
                  >
                    {/* Dish Image / Placeholder Container (Flush on top, left, right in Grid View) */}
                    <div
                      className={`relative overflow-hidden bg-gradient-to-br from-amber-50/50 to-orange-50/30 flex items-center justify-center shrink-0 ${viewMode === "list"
                        ? "h-16 w-16 rounded-sm"
                        : "h-28 sm:h-30 w-full border-b border-gray-100"
                        }`}
                    >
                      {item.image ? (
                        <>
                          <img
                            src={assetUrl(item.image)}
                            alt={item.name}
                            onError={(e) => {
                              const img = e.currentTarget;
                              img.style.display = "none";
                              const fb = img.nextElementSibling as HTMLElement | null;
                              if (fb) fb.style.display = "flex";
                            }}
                            className="h-full w-full object-cover group-hover:scale-105 transition-transform duration-300"
                          />
                          <div style={{ display: "none" }} className="items-center justify-center text-slate-400 bg-slate-100 h-full w-full">
                            <Utensils size={28} className="text-slate-400 opacity-60" />
                          </div>
                        </>
                      ) : (
                        <div className="flex items-center justify-center text-slate-400 bg-slate-100 h-full w-full">
                          <Utensils size={28} className="text-slate-400 opacity-60" />
                        </div>
                      )}

                      {/* Real Badges & Custom Addons Badge */}
                      <div className="absolute left-2 top-2 flex flex-wrap items-center gap-1 z-10">
                        {isItemCustomizable(item) && (
                          <span
                            className="flex items-center gap-1 px-2 py-0.5 rounded-full bg-gradient-to-r from-orange-500 to-amber-500 text-white text-[9px] font-black shadow-xs tracking-wider capitalize"
                            title="Custom Add-ons Available"
                          >
                            <SlidersHorizontal size={9} strokeWidth={3} /> Custom
                          </span>
                        )}
                        {item.stockQty !== undefined && (
                          <span
                            className={`flex items-center gap-1 px-1.5 py-0.5 rounded-full text-[9px] font-black shadow-xs ${
                              item.stockQty <= 0
                                ? "bg-rose-600 text-white animate-pulse"
                                : item.stockQty <= 5
                                ? "bg-amber-500 text-white"
                                : "bg-slate-800/80 text-white"
                            }`}
                            title={`Stock: ${item.stockQty}`}
                          >
                            {item.stockQty <= 0 ? "Out of Stock" : `Stock: ${item.stockQty}`}
                          </span>
                        )}
                        {item.isPopular && (
                          <span
                            className="flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-rose-500 text-white text-[9px] font-black shadow-xs"
                            title="Popular Item"
                          >
                            <Star size={10} fill="white" /> Popular
                          </span>
                        )}
                        {item.isVeg && (
                          <span
                            className="flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-emerald-600 text-white text-[9px] font-black shadow-xs"
                            title="Vegetarian"
                          >
                            <Leaf size={10} fill="white" /> Veg
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Title & Price (inline, one line) & Right Add Button Row */}
                    <div
                      className={`flex items-center justify-between gap-2 ${viewMode === "list" ? "flex-1 min-w-0" : "p-3 w-full flex-1 min-w-0"
                        }`}
                    >
                      <div className="flex-1 min-w-0 flex items-center gap-1.5">
                        <h3 className="font-bold text-xs sm:text-sm text-gray-600 truncate group-hover:text-orange-600 transition min-w-0 flex-1">
                          {item.name}
                        </h3>
                        <span className="font-black text-xs sm:text-sm text-orange-600 tabular-nums shrink-0 whitespace-nowrap">
                          {fmt(item.sellingPrice)}
                        </span>
                      </div>

                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          if (item.stockQty !== undefined && item.stockQty <= 0) {
                            toast.error(`"${item.name}" is Out of Stock!`);
                            return;
                          }
                          handleProductAction(item);
                        }}
                        disabled={item.stockQty !== undefined && item.stockQty <= 0}
                        className={`flex h-8 w-8 items-center justify-center rounded-sm text-white shadow-xs transition shrink-0 ${
                          item.stockQty !== undefined && item.stockQty <= 0
                            ? "bg-slate-300 text-slate-500 cursor-not-allowed opacity-50"
                            : "bg-gradient-to-r from-orange-600 to-amber-500 hover:from-orange-700 hover:to-amber-600 cursor-pointer"
                        }`}
                        title={
                          item.stockQty !== undefined && item.stockQty <= 0
                            ? "Out of Stock"
                            : isItemCustomizable(item)
                            ? "Customize Add-ons & Add"
                            : "Add to Order"
                        }
                      >
                        <Plus size={16} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {totalPages > 1 && (
            <div className="flex-none px-3 py-2 border-t border-slate-100 bg-white flex items-center justify-between gap-2 text-xs">
              <span className="text-gray-500 font-medium">
                Page <strong className="text-gray-800">{currentPage}</strong> of{" "}
                <strong className="text-gray-800">{totalPages}</strong> ({totalProducts} items)
              </span>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  disabled={currentPage <= 1}
                  onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                  className="flex items-center gap-0.5 px-2 py-1 rounded-sm border border-slate-200 bg-white text-gray-700 font-semibold hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition"
                >
                  <ChevronLeft size={13} /> Prev
                </button>
                {Array.from({ length: totalPages }, (_, i) => i + 1)
                  .filter((p) => p === 1 || p === totalPages || Math.abs(p - currentPage) <= 1)
                  .map((p, idx, arr) => (
                    <span key={p} className="flex items-center gap-1">
                      {idx > 0 && arr[idx - 1] !== p - 1 && (
                        <span className="px-1 text-gray-400">...</span>
                      )}
                      <button
                        type="button"
                        onClick={() => setCurrentPage(p)}
                        className={`min-w-[26px] h-[26px] px-1.5 rounded-sm font-bold transition cursor-pointer ${
                          p === currentPage
                            ? "bg-orange-600 text-white shadow-2xs"
                            : "border border-slate-200 bg-white text-gray-700 hover:bg-slate-50"
                        }`}
                      >
                        {p}
                      </button>
                    </span>
                  ))}
                <button
                  type="button"
                  disabled={currentPage >= totalPages}
                  onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                  className="flex items-center gap-0.5 px-2 py-1 rounded-sm border border-slate-200 bg-white text-gray-700 font-semibold hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition"
                >
                  Next <ChevronRight size={13} />
                </button>
              </div>
            </div>
          )}

          {/* Bottom Toolbar Row under Menu */}
          <div className="flex-none p-2.5 border-t border-slate-200 bg-slate-50/70 grid grid-cols-4 sm:grid-cols-8 gap-2">
            <button
              onClick={() => {
                setPromptModalState({
                  isOpen: true,
                  title: "Apply Coupon Code",
                  placeholder: "e.g. SAVE10",
                  inputType: "text",
                  onSubmit: (code) => {
                    if (code) toast.success(`Coupon "${code}" applied!`);
                  },
                });
              }}
              className="flex items-center justify-center gap-1.5 px-2 py-1.5 rounded-sm bg-white border border-slate-200 text-xs font-bold text-gray-600 hover:bg-slate-100 transition cursor-pointer"
            >
              <Tag size={13} className="text-orange-600" /> Coupon
            </button>

            <button
              onClick={() => {
                setPromptModalState({
                  isOpen: true,
                  title: "Enter Discount Percentage (%)",
                  placeholder: "10",
                  defaultValue: String(discountPercent || 10),
                  inputType: "number",
                  onSubmit: (pct) => {
                    if (pct) setDiscountPercent(Number(pct));
                  },
                });
              }}
              className="flex items-center justify-center gap-1.5 px-2 py-1.5 rounded-sm bg-white border border-slate-200 text-xs font-bold text-gray-600 hover:bg-slate-100 transition cursor-pointer"
            >
              <Percent size={13} className="text-orange-600" /> Discount
            </button>

            <button
              onClick={() => {
                setPromptModalState({
                  isOpen: true,
                  title: "Enter Service Charge (%)",
                  placeholder: "0",
                  defaultValue: String(serviceChargePercent || 0),
                  inputType: "number",
                  onSubmit: (pct) => {
                    if (pct !== undefined && pct !== "") setServiceChargePercent(Math.max(0, Number(pct)));
                  },
                });
              }}
              className="flex items-center justify-center gap-1.5 px-2 py-1.5 rounded-sm bg-white border border-slate-200 text-xs font-bold text-gray-600 hover:bg-slate-100 transition cursor-pointer"
            >
              <Receipt size={13} className="text-orange-600" /> Service ({serviceChargePercent}%)
            </button>

            <button
              onClick={() => toast.info("Promo Campaign applied")}
              className="flex items-center justify-center gap-1.5 px-2 py-1.5 rounded-sm bg-white border border-slate-200 text-xs font-bold text-gray-600 hover:bg-slate-100 transition cursor-pointer"
            >
              <Gift size={13} className="text-orange-600" /> Promo
            </button>

            <button
              onClick={() => {
                setPromptModalState({
                  isOpen: true,
                  title: "Add Order Note",
                  placeholder: "Enter special order notes...",
                  defaultValue: orderNote,
                  inputType: "textarea",
                  onSubmit: (n) => {
                    setOrderNote(n);
                  },
                });
              }}
              className="flex items-center justify-center gap-1.5 px-2 py-1.5 rounded-sm bg-white border border-slate-200 text-xs font-bold text-gray-600 hover:bg-slate-100 transition cursor-pointer"
            >
              <FileText size={13} className="text-orange-600" /> Note
            </button>

            <button
              onClick={() => router.push("/sales/orders")}
              className="flex items-center justify-center gap-1.5 px-2 py-1.5 rounded-sm bg-white border border-slate-200 text-xs font-bold text-gray-600 hover:bg-slate-100 transition cursor-pointer"
            >
              <ClipboardList size={13} className="text-orange-600" /> Order
            </button>

            <button
              onClick={() => window.open(assetUrl("/restaurant/kitchen"), "_blank")}
              className="flex items-center justify-center gap-1.5 px-2 py-1.5 rounded-sm bg-white border border-slate-200 text-xs font-bold text-gray-600 hover:bg-slate-100 transition cursor-pointer"
            >
              <Flame size={13} className="text-orange-600" /> Kitchen
            </button>

            <button
              onClick={() => router.push("/restaurant?tab=floors")}
              className="flex items-center justify-center gap-1.5 px-2 py-1.5 rounded-sm bg-white border border-slate-200 text-xs font-bold text-gray-600 hover:bg-slate-100 transition cursor-pointer"
            >
              <Calendar size={13} className="text-orange-600" /> Reservation
            </button>

            <button
              onClick={() => window.print()}
              className="flex items-center justify-center gap-1.5 px-2 py-1.5 rounded-sm bg-white border border-slate-200 text-xs font-bold text-gray-600 hover:bg-slate-100 transition cursor-pointer"
            >
              <Printer size={13} className="text-orange-600" /> Print
            </button>
          </div>
        </main>

        {/* ── RIGHT ORDER SUMMARY PANEL ── */}
        <aside className="w-80 sm:w-96 flex-none flex flex-col rounded-sm bg-white border border-slate-200 shadow-md overflow-hidden">
          {/* ── HEADER ── */}
          <div className="flex-none px-4 py-3.5 border-b border-orange-100 bg-gradient-to-br from-orange-500 via-amber-500 to-orange-400">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-sm bg-white/20 backdrop-blur-sm text-white shadow-inner">
                  <FileText size={15} />
                </span>
                <div className="min-w-0">
                  <h2 className="text-xs font-black uppercase tracking-widest text-white/90 leading-tight">Order Summary</h2>
                  <p className="text-[10px] font-semibold text-orange-100 truncate leading-tight mt-0.5">
                    {selectedTable ? `${selectedTable.tableNo} · ${guestCount} Guest${guestCount === 1 ? "" : "s"}` : "No table selected"}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <span className="rounded-full bg-white text-orange-600 px-2.5 py-0.5 text-[10px] font-black shadow-sm">
                  {cart.length} {cart.length === 1 ? "Item" : "Items"}
                </span>
              </div>
            </div>
          </div>

          {/* ── Cart Items ── */}
          <div className="flex-1 min-h-0 overflow-y-auto p-3 pb-8 space-y-2.5 bg-gradient-to-b from-slate-50/80 to-white custom-scrollbar">
            {cart.length === 0 ? (
              <div className="rounded-sm border border-dashed border-orange-200 bg-orange-50/30 py-16 text-center text-gray-400 space-y-3">
                <div className="mx-auto h-14 w-14 rounded-full bg-orange-100 flex items-center justify-center">
                  <ShoppingBag size={26} className="text-orange-300" />
                </div>
                <p className="text-sm font-bold text-gray-500">Cart is empty</p>
                <p className="text-[11px] text-gray-400 max-w-[230px] mx-auto leading-relaxed">
                  Pick a section table, then tap food items to build this order.
                </p>
              </div>
            ) : (
              cart.map((item) => (
                <div key={item.id} className="rounded-sm border border-slate-200 bg-white shadow-sm hover:shadow-md transition-all duration-150 overflow-hidden">
                  <div className="p-3.5">
                    <div className="flex items-center gap-3">
                      {/* Product Image / Placeholder */}
                      <div className="relative shrink-0">
                        {item.image ? (
                          <img
                            src={assetUrl(item.image)}
                            alt={item.name}
                            loading="lazy"
                            className="h-12 w-12 rounded-sm border border-orange-200 object-cover"
                          />
                        ) : (
                          <div className="flex h-12 w-12 items-center justify-center rounded-sm border border-orange-200 bg-gradient-to-br from-orange-100 to-amber-100">
                            <ChefHat size={22} className="text-orange-500" />
                          </div>
                        )}
                        {item.isKitchenProduct === false && (
                          <span className="absolute -bottom-1 -right-1 flex h-4.5 w-4.5 items-center justify-center rounded-full bg-emerald-500 text-white" title="Ready-to-serve item">
                            <span className="text-[7px] font-black leading-none">✓</span>
                          </span>
                        )}
                      </div>

                      {/* Content */}
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-1.5">
                          <h4 className="text-sm font-bold text-gray-600 truncate min-w-0 flex-1">{item.name}</h4>
                          <span className="text-sm font-black text-gray-600 whitespace-nowrap tabular-nums shrink-0">
                            {fmt((item.qty * item.unitPrice) + (item.extras?.reduce((s, e) => s + e.price, 0) || 0))}
                          </span>
                        </div>

                        {/* Size / Spice / Options */}
                        {item.modifiers && item.modifiers.length > 0 && (
                          <div className="flex flex-wrap gap-1 mt-1.5">
                            {item.modifiers.map((mod, mIdx) => (
                              <span
                                key={mIdx}
                                className={`inline-flex items-center gap-1 rounded-sm px-2 py-0.5 text-[10px] font-semibold whitespace-nowrap ${mod.label === "Size"
                                  ? "bg-orange-100 border border-orange-300 text-orange-800"
                                  : mod.label === "Spice"
                                    ? "bg-rose-50 border border-rose-200 text-rose-600"
                                    : "bg-amber-50 border border-amber-200 text-amber-700"
                                  }`}
                              >
                                <span className="font-black">{mod.label}:</span> {mod.value.replace(/ \(.*?\)$/, "")}
                              </span>
                            ))}
                          </div>
                        )}{/* Extras/Add-ons */}
                        {item.extras && item.extras.length > 0 && (
                          <div className="flex flex-wrap gap-1 mt-1">
                            {item.extras.map((ext, eIdx) => (
                              <span
                                key={eIdx}
                                className="inline-flex items-center gap-1 rounded-sm bg-amber-50 border border-amber-200 px-2 py-0.5 text-[10px] font-semibold text-amber-700 whitespace-nowrap"
                              >
                                +{ext.label} <span className="font-black">{fmt(ext.price)}</span>
                              </span>
                            ))}
                          </div>
                        )}

                        {/* KOT status / notes */}
                        <div className="flex flex-wrap items-center gap-1.5 mt-1.5">
                          {item.isKitchenProduct === false ? (
                            <span className="inline-flex items-center gap-0.5 rounded-sm bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-800 whitespace-nowrap">
                              ⚡ Ready Item
                            </span>
                          ) : (
                            <span
                              className={`inline-flex items-center gap-0.5 rounded-sm px-2 py-0.5 text-[10px] font-bold whitespace-nowrap ${item.kotStatus === "SENT_TO_KITCHEN"
                                ? "bg-amber-100 text-amber-800"
                                : "bg-slate-100 text-gray-600"
                                }`}
                            >
                              🍳 {item.kotStatus === "SENT_TO_KITCHEN" ? "KOT Sent" : "KOT Pending"}
                            </span>
                          )}
                          <button
                            onClick={() => handleEditCartItemAddons(item)}
                            className="inline-flex items-center gap-0.5 text-[10px] font-bold text-orange-500 hover:text-orange-600 transition cursor-pointer whitespace-nowrap"
                          >
                            <Edit3 size={10} /> Edit
                          </button>
                        </div>

                        {item.notes && (
                          <p className="mt-1 text-[10px] text-orange-600 italic truncate">
                            &quot;{item.notes}&quot;
                          </p>
                        )}

                        {/* qty stepper + remove */}
                        <div className="mt-2 flex items-center justify-between">
                          <div className="flex items-center gap-1.5">
                            <button
                              onClick={() => updateQty(item.id, -1)}
                              className="flex h-7 w-7 items-center justify-center rounded-sm border border-slate-200 bg-white text-gray-600 font-bold hover:bg-orange-50 hover:text-orange-600 hover:border-orange-200 transition cursor-pointer"
                            >
                              <Minus size={12} />
                            </button>
                            <span className="w-7 text-center text-sm font-black text-gray-600 tabular-nums">
                              {item.qty}
                            </span>
                            <button
                              onClick={() => updateQty(item.id, 1)}
                              className="flex h-7 w-7 items-center justify-center rounded-sm bg-gradient-to-br from-orange-500 to-amber-500 text-white font-bold shadow-sm hover:from-orange-600 hover:to-amber-600 transition cursor-pointer"
                            >
                              <Plus size={12} />
                            </button>
                          </div>
                          <button
                            onClick={() => removeCartItem(item.id)}
                            className="inline-flex items-center gap-1 rounded-sm border border-rose-200 bg-rose-50 px-2 py-1.5 text-[10px] font-bold text-rose-500 hover:bg-rose-100 hover:text-rose-600 transition cursor-pointer"
                          >
                            <Trash2 size={12} /> Remove
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>

          {/* ── Order Note ── */}
          <div className="px-3 py-2.5 border-t border-slate-100 bg-slate-50/50">
            <div className="relative">
              <input
                type="text"
                value={orderNote}
                onChange={(e) => setOrderNote(e.target.value)}
                placeholder="Add Order Note..."
                className="w-full rounded-sm border border-slate-200 bg-white py-1.5 pl-3 pr-8 text-xs font-medium text-gray-600 focus:border-orange-400 focus:ring-2 focus:ring-orange-100 focus:outline-none transition"
              />
              <FileText size={13} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400" />
            </div>
          </div>

          {/* ── Summary + Actions ── */}
          <div className="flex-none p-4 bg-gradient-to-b from-slate-50 to-slate-100 border-t border-slate-200 space-y-3">
            <div className="space-y-1.5 text-xs text-gray-600">
              {estimateInclusiveTax > 0 ? (
                <>
                  <div className="flex justify-between">
                    <span className="text-gray-500">Base Price</span>
                    <span className="font-bold text-gray-600">{fmt(subTotal)}</span>
                  </div>

                  {discountPercent > 0 && (
                    <div className="flex justify-between text-emerald-600">
                      <span>Discount ({discountPercent}%)</span>
                      <span className="font-bold">−{fmt(discountAmount)}</span>
                    </div>
                  )}

                  <div className="flex justify-between text-gray-500">
                    <span>
                      VAT / Tax {nominalTaxPercent > 0 ? `(${Number(nominalTaxPercent.toFixed(1))}%)` : ""}{" "}
                      <span className="text-[10px] text-gray-400 font-semibold">(Incl.)</span>
                    </span>
                    <span className="font-medium text-gray-600">{fmt(estimateTax)}</span>
                  </div>
                </>
              ) : (
                <>
                  <div className="flex justify-between">
                    <span className="text-gray-500">Base Price</span>
                    <span className="font-bold text-gray-600">{fmt(subTotal)}</span>
                  </div>

                  {discountPercent > 0 && (
                    <div className="flex justify-between text-emerald-600">
                      <span>Discount ({discountPercent}%)</span>
                      <span className="font-bold">−{fmt(discountAmount)}</span>
                    </div>
                  )}

                  <div className="flex justify-between text-gray-500">
                    <span>
                      + VAT / Tax {nominalTaxPercent > 0 ? `(${Number(nominalTaxPercent.toFixed(1))}%)` : ""}
                    </span>
                    <span className="font-medium text-gray-600">+{fmt(estimateTax)}</span>
                  </div>
                </>
              )}

              <div className="flex justify-between text-gray-500">
                <button
                  type="button"
                  onClick={() => {
                    setPromptModalState({
                      isOpen: true,
                      title: "Enter Service Charge (%)",
                      placeholder: "0",
                      defaultValue: String(serviceChargePercent || 0),
                      inputType: "number",
                      onSubmit: (pct) => {
                        if (pct !== undefined && pct !== "") setServiceChargePercent(Math.max(0, Number(pct)));
                      },
                    });
                  }}
                  className="hover:underline flex items-center gap-1 text-left cursor-pointer text-gray-500 hover:text-orange-600 transition"
                  title="Click to change Service Charge %"
                >
                  <span>
                    + Service Charge {effectiveServicePercent > 0 ? `(${effectiveServicePercent}%)` : "(0%)"}
                  </span>
                  <Edit3 size={11} className="text-gray-400" />
                </button>
                <span className="font-medium">{estimateService > 0 ? `+${fmt(estimateService)}` : fmt(estimateService)}</span>
              </div>

              <div className="flex justify-between items-center pt-2 mt-1 border-t border-dashed border-slate-300">
                <span className="text-xs font-bold text-gray-600">
                  Total Payable
                </span>
                <span className="text-2xl font-black text-orange-600 tabular-nums tracking-tight">
                  {fmt(estimateGrandTotal)}
                </span>
              </div>
            </div>

            <div className="space-y-2 pt-1">
              {cart.length > 0 && cart.some((i) => i.isKitchenProduct !== false && i.kotStatus !== "SENT_TO_KITCHEN") ? (
                <button
                  type="button"
                  onClick={sendKotToKitchen}
                  disabled={placingOrder}
                  className="w-full flex items-center justify-between px-4 py-3.5 rounded-sm bg-gradient-to-r from-orange-500 via-amber-500 to-orange-500 text-white font-bold text-xs hover:from-orange-600 hover:via-amber-600 hover:to-orange-600 transition cursor-pointer shadow-md shadow-orange-500/25 disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  <span className="flex items-center gap-2">
                    <Flame size={16} />
                    {placingOrder ? "Placing Order..." : "Place Order"}
                  </span>
                  <div className="flex items-center gap-1.5 bg-white/20 rounded-sm px-2.5 py-1">
                    <span className="tabular-nums font-black text-sm">{fmt(estimateGrandTotal)}</span>
                    <ChevronLeft size={14} className="rotate-180" />
                  </div>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleOpenCheckoutModal}
                  disabled={cart.length === 0}
                  className="w-full flex items-center justify-between px-4 py-3.5 rounded-sm bg-gradient-to-r from-orange-500 via-amber-500 to-orange-500 text-white font-bold text-xs hover:from-orange-600 hover:via-amber-600 hover:to-orange-600 transition cursor-pointer shadow-md shadow-orange-500/25 disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  <span className="flex items-center gap-2">
                    <ShoppingBag size={16} /> Checkout
                  </span>
                  <div className="flex items-center gap-1.5 bg-white/20 rounded-sm px-2.5 py-1">
                    <span className="tabular-nums font-black text-sm">{fmt(estimateGrandTotal)}</span>
                    <ChevronLeft size={14} className="rotate-180" />
                  </div>
                </button>
              )}
            </div>
          </div>
        </aside>
      </div>

      {/* Custom Item Modal */}
      <CustomModal
        open={showCustomItemModal}
        onClose={() => setShowCustomItemModal(false)}
        title="Add Custom Item"
        size="sm"
      >
        <form onSubmit={handleAddCustomItem} className="space-y-4">
          <div className="flex items-center gap-3 bg-orange-50 p-4 rounded-sm border border-orange-100 mb-2">
            <ChefHat className="text-orange-600" size={20} />
            <p className="text-xs font-bold text-orange-800 capitalize tracking-wider">Quick Menu Entry</p>
          </div>

          <CustomInput
            label="Item Name"
            required
            value={customName}
            onChange={(e) => setCustomName(e.target.value)}
            placeholder="e.g. Special Chef Salad"
          />

          <CustomInput
            label={`Price (${getCurrencySymbol()})`}
            type="number"
            required
            min="1"
            value={customPrice}
            onChange={(e) => setCustomPrice(Number(e.target.value))}
          />

          <div className="flex justify-end gap-2 pt-2">
            <CustomButton
              type="button"
              variant="outline"
              onClick={() => setShowCustomItemModal(false)}
            >
              Cancel
            </CustomButton>
            <CustomButton
              type="submit"
              themeColor="orange"
            >
              Add Item
            </CustomButton>
          </div>
        </form>
      </CustomModal>

      <CustomModal
        open={showHoldModal}
        onClose={() => setShowHoldModal(false)}
        title="Recall Held Orders"
        subtitle="View and recall drafted/held orders back to POS cart with full item breakdown"
        size="3xl"
        maxWidth="max-w-4xl"
      >
        <div className="space-y-4 max-h-[580px] overflow-y-auto pr-1 custom-scrollbar">
          {heldOrders.length === 0 ? (
            <div className="py-16 text-center text-gray-400">
              <RotateCcw size={48} className="mx-auto mb-3 opacity-25 text-orange-400" />
              <p className="text-base font-bold text-gray-700">No Held Orders Found</p>
              <p className="text-xs text-gray-400 mt-1">Orders placed on hold will appear here with full product details.</p>
            </div>
          ) : (
            heldOrders.map((h) => {
              const holdTotal = Array.isArray(h.cart)
                ? h.cart.reduce((sum: number, it: any) => sum + (Number(it.unitPrice) || 0) * (Number(it.qty) || 1), 0)
                : 0;

              return (
                <div
                  key={h.id}
                  className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm hover:shadow-md hover:border-orange-200 transition-all space-y-3"
                >
                  <div className="flex items-center justify-between border-b border-slate-100 pb-3 flex-wrap gap-2">
                    <div className="flex items-center gap-2.5">
                      <span className="text-xs font-black text-gray-800 font-mono bg-slate-100 px-2.5 py-1 rounded-md">
                        #{h.id}
                      </span>
                      <span className="text-xs font-black px-2.5 py-1 rounded-md bg-orange-100 text-orange-800 border border-orange-200">
                        {h.table?.tableNo ? `Table ${h.table.tableNo}` : "Takeaway / Quick Order"}
                      </span>
                      {h.guestCount && (
                        <span className="text-[11px] font-semibold text-slate-500">
                          Guests: <span className="text-slate-700 font-bold">{h.guestCount}</span>
                        </span>
                      )}
                      {h.waiterName && (
                        <span className="text-[11px] font-semibold text-slate-500">
                          Staff: <span className="text-slate-700 font-bold">{h.waiterName}</span>
                        </span>
                      )}
                      <span className="text-[10px] text-slate-400 font-mono">
                        {h.time}
                      </span>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={async () => {
                          if (h.kotId) {
                            try {
                              await api.patch(`/v1/restaurant/kot/${h.kotId}/status`, { status: "CANCELLED" });
                            } catch (e) {
                              console.warn("Failed to cancel KOT:", e);
                            }
                          }
                          if (h.table) {
                            setTables((prev) =>
                              prev.map((x) => (x.id === h.table.id ? { ...x, status: "AVAILABLE" as const } : x))
                            );
                            api.patch(`/v1/restaurant/tables/${h.table.id}/status`, { status: "AVAILABLE" }).catch(() => { });
                          }
                          setHeldOrders((prev) => prev.filter((o) => o.id !== h.id));
                          toast.info(`Held order #${h.id} discarded`);
                        }}
                        className="px-3 py-1.5 rounded-md border border-rose-200 bg-rose-50 text-rose-600 text-xs font-bold hover:bg-rose-100 hover:text-rose-700 transition cursor-pointer flex items-center gap-1.5"
                        title="Discard this held order"
                      >
                        <Trash2 size={13} /> Discard
                      </button>

                      <CustomButton
                        size="sm"
                        themeColor="orange"
                        onClick={() => handleRecallOrder(h)}
                      >
                        <RotateCcw size={14} className="mr-1" /> Recall to Cart
                      </CustomButton>
                    </div>
                  </div>

                  {/* Product Cards with Images & Details */}
                  {Array.isArray(h.cart) && h.cart.length > 0 && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5 pt-1">
                      {h.cart.map((it: any, idx: number) => {
                        const prod = products.find((p) => p.id === (it.productId || it.id));
                        const imgSrc = it.image || prod?.image || "";
                        const itemPrice = Number(it.unitPrice) || prod?.sellingPrice || 0;

                        return (
                          <div
                            key={idx}
                            className="flex items-center gap-2.5 p-2 rounded-md bg-slate-50 border border-slate-100"
                          >
                            {imgSrc ? (
                              <img
                                src={assetUrl(imgSrc)}
                                alt={it.name || "Item"}
                                className="h-10 w-10 rounded-md object-cover border border-slate-200 shrink-0"
                              />
                            ) : (
                              <div className="h-10 w-10 rounded-md bg-orange-100 border border-orange-200 flex items-center justify-center text-orange-600 shrink-0">
                                <Utensils size={16} />
                              </div>
                            )}
                            <div className="min-w-0 flex-1">
                              <p className="text-xs font-bold text-gray-800 truncate">
                                {it.name || "Item"}
                              </p>
                              <div className="flex items-center justify-between text-[11px] text-gray-500 mt-0.5">
                                <span className="font-semibold text-orange-600">
                                  Qty: {it.qty}
                                </span>
                                {itemPrice > 0 && (
                                  <span className="font-mono text-gray-700">
                                    {fmt(itemPrice * (Number(it.qty) || 1))}
                                  </span>
                                )}
                              </div>
                              {it.notes && (
                                <p className="text-[10px] text-amber-600 italic truncate mt-0.5">
                                  &quot;{it.notes}&quot;
                                </p>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {/* Footer note & ticket total */}
                  <div className="flex items-center justify-between pt-2 border-t border-dashed border-slate-200 text-xs text-gray-500">
                    <div>
                      <span className="text-slate-500 text-[11px] font-medium">
                        {h.cart.length} item{h.cart.length === 1 ? "" : "s"} in draft
                      </span>
                    </div>
                    {holdTotal > 0 && (
                      <div className="flex items-center gap-1.5 font-bold text-gray-800">
                        <span>Total Est:</span>
                        <span className="text-orange-600 font-black font-mono text-sm">{fmt(holdTotal)}</span>
                      </div>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      </CustomModal>

      {/* ── Active Running KOT Orders Modal ── */}
      {/* ── Active Running Orders Modal ── */}
      <CustomModal
        open={showActiveOrdersModal}
        onClose={() => setShowActiveOrdersModal(false)}
        title="Active Orders"
        subtitle="View and manage running kitchen orders, recall them to cart for payment or cancel queued tickets."
        size="3xl"
        maxWidth="max-w-4xl"
      >
        <div className="space-y-4 max-h-[580px] overflow-y-auto pr-1 custom-scrollbar">
          {loadingActiveKots ? (
            <div className="py-16 text-center text-gray-400">
              <RotateCcw className="animate-spin mx-auto mb-3 text-orange-500" size={28} />
              <p className="text-sm font-bold text-gray-600">Loading active orders...</p>
            </div>
          ) : activeKots.length === 0 ? (
            <div className="py-16 text-center text-gray-400">
              <UtensilsCrossed size={48} className="mx-auto mb-3 opacity-25 text-orange-400" />
              <p className="text-base font-bold text-gray-700">No Active Orders</p>
              <p className="text-xs text-gray-400 mt-1">Orders sent to kitchen will appear here until checkout.</p>
            </div>
          ) : (
            activeKots.map((k) => {
              const status = (k.status || "NEW").toUpperCase();
              const isQueued = status === "NEW" || status === "QUEUED" || status === "ACCEPTED";
              const isPreparing = status === "PREPARING";
              const isReady = status === "READY";

              // Calculate total amount for this ticket
              const ticketTotal = Array.isArray(k.items)
                ? k.items.reduce((sum: number, it: any) => {
                    const prod = products.find((p) => p.id === it.productId);
                    const price = prod?.sellingPrice || 0;
                    return sum + price * (Number(it.qty) || 1);
                  }, 0)
                : 0;

              return (
                <div
                  key={k.id}
                  className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm hover:shadow-md hover:border-orange-200 transition-all space-y-3"
                >
                  <div className="flex items-center justify-between border-b border-slate-100 pb-3 flex-wrap gap-2">
                    <div className="flex items-center gap-2.5">
                      <span className="text-xs font-black text-gray-800 font-mono bg-slate-100 px-2.5 py-1 rounded-md">
                        #{k.kotNo || k.id.slice(-5)}
                      </span>
                      <span className="text-xs font-black px-2.5 py-1 rounded-md bg-orange-100 text-orange-800 border border-orange-200">
                        {k.tableNo ? `Table ${k.tableNo}` : "Takeaway / Quick Order"}
                      </span>
                      {k.waiterName && (
                        <span className="text-[11px] font-semibold text-slate-500">
                          Waiter: <span className="text-slate-700 font-bold">{k.waiterName}</span>
                        </span>
                      )}
                      <span
                        className={`text-[10px] font-black px-2.5 py-0.5 rounded-full uppercase tracking-wider ${
                          isQueued
                            ? "bg-amber-100 text-amber-800 border border-amber-200"
                            : isPreparing
                            ? "bg-blue-100 text-blue-800 border border-blue-200 animate-pulse"
                            : isReady
                            ? "bg-emerald-100 text-emerald-800 border border-emerald-200"
                            : "bg-slate-100 text-slate-700"
                        }`}
                      >
                        {status === "NEW" || status === "ACCEPTED" ? "QUEUED" : status}
                      </span>
                    </div>

                    <div className="flex items-center gap-2">
                      {isQueued ? (
                        <button
                          type="button"
                          onClick={() => handleCancelActiveKot(k)}
                          className="px-3 py-1.5 rounded-md border border-rose-200 bg-rose-50 text-rose-600 text-xs font-bold hover:bg-rose-100 hover:text-rose-700 transition cursor-pointer flex items-center gap-1.5"
                          title="Cancel Order (Allowed in Queued state)"
                        >
                          <Trash2 size={13} /> Cancel Order
                        </button>
                      ) : (
                        <span
                          className="px-2.5 py-1.5 rounded-md bg-slate-100 text-slate-400 text-[11px] font-bold border border-slate-200 cursor-not-allowed"
                          title="Cannot cancel: Chef already started cooking!"
                        >
                          Cannot Cancel ({status})
                        </span>
                      )}

                      <CustomButton
                        size="sm"
                        themeColor="orange"
                        onClick={() => handleRecallActiveKotToCart(k)}
                      >
                        <ShoppingBag size={14} className="mr-1" /> Recall to Cart
                      </CustomButton>
                    </div>
                  </div>

                  {/* Items with product thumbnail photos */}
                  {Array.isArray(k.items) && k.items.length > 0 && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5 pt-1">
                      {k.items.map((it: any, idx: number) => {
                        const prod = products.find((p) => p.id === it.productId);
                        const imgSrc = prod?.image || "";
                        const itemPrice = prod?.sellingPrice || 0;

                        return (
                          <div
                            key={idx}
                            className="flex items-center gap-2.5 p-2 rounded-md bg-slate-50 border border-slate-100"
                          >
                            {imgSrc ? (
                              <img
                                src={assetUrl(imgSrc)}
                                alt={it.name || "Item"}
                                className="h-10 w-10 rounded-md object-cover border border-slate-200 shrink-0"
                              />
                            ) : (
                              <div className="h-10 w-10 rounded-md bg-orange-100 border border-orange-200 flex items-center justify-center text-orange-600 shrink-0">
                                <Utensils size={16} />
                              </div>
                            )}
                            <div className="min-w-0 flex-1">
                              <p className="text-xs font-bold text-gray-800 truncate">
                                {it.name || prod?.name || "Item"}
                              </p>
                              <div className="flex items-center justify-between text-[11px] text-gray-500 mt-0.5">
                                <span className="font-semibold text-orange-600">
                                  Qty: {it.qty}
                                </span>
                                {itemPrice > 0 && (
                                  <span className="font-mono text-gray-700">
                                    {fmt(itemPrice * (Number(it.qty) || 1))}
                                  </span>
                                )}
                              </div>
                              {it.notes && (
                                <p className="text-[10px] text-amber-600 italic truncate mt-0.5">
                                  &quot;{it.notes}&quot;
                                </p>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {/* Footer note & ticket total */}
                  <div className="flex items-center justify-between pt-2 border-t border-dashed border-slate-200 text-xs text-gray-500">
                    <div>
                      {k.notes && (
                        <span className="italic text-slate-500 text-[11px]">Note: {k.notes}</span>
                      )}
                    </div>
                    {ticketTotal > 0 && (
                      <div className="flex items-center gap-1.5 font-bold text-gray-800">
                        <span>Total Est:</span>
                        <span className="text-orange-600 font-black font-mono text-sm">{fmt(ticketTotal)}</span>
                      </div>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      </CustomModal>

      <CustomModal
        open={!!completedBill}
        onClose={() => setCompletedBill(null)}
        title=""
        size="lg"
        maxWidth="max-w-xl"
        footer={
          <div className="grid grid-cols-2 gap-3 w-full no-print">
            <CustomButton
              fullWidth
              variant="outline"
              onClick={() => setCompletedBill(null)}
            >
              Close
            </CustomButton>
            <CustomButton
              fullWidth
              themeColor="orange"
              onClick={() => window.print()}
              leftIcon={<Printer size={16} />}
            >
              Print Now
            </CustomButton>
          </div>
        }
      >
        {/* ── Custom Orange Header ── */}
        <div className="bg-gradient-to-r from-orange-500 to-amber-500 -mx-6 -mt-5 mb-5 px-6 py-4 flex items-center justify-between rounded-t-sm shadow-sm">
          <div className="flex items-center gap-2.5">
            <FileText size={20} className="text-white" />
            <h2 className="text-lg font-bold text-white tracking-wide">Bill Print / Receipt</h2>
          </div>
          <span className="text-xs font-bold bg-white/20 text-white px-2.5 py-1 rounded-sm">
            #{completedBill?.invoiceNo || "N/A"}
          </span>
        </div>

        {/* ── Printable Receipt (wrapped for CSS print) ── */}
        <div id="restaurant-receipt" className="bg-white rounded-sm border border-slate-200 p-5 space-y-4 shadow-2xs">

          {/* Store Name */}
          <div className="text-center space-y-1">
            <h3 className="text-xl font-bold text-gray-600">{storeName}</h3>
            <p className="text-sm text-slate-500">{branchName}{branchAddress ? `, ${branchAddress}` : ""}</p>
          </div>

          {/* Dashed Separator */}
          <div className="border-t-2 border-dashed border-slate-300" />

          {/* Table / Waiter / Date */}
          <div className="space-y-1.5 text-sm">
            <div className="flex justify-between">
              <span className="text-slate-500">Table</span>
              <span className="font-semibold text-gray-600">{completedBill?.table?.tableNo || "N/A"}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Waiter</span>
              <span className="font-semibold text-gray-600">{completedBill?.waiterName || "N/A"}</span>
            </div>
            {completedBill?.customerName && (
              <div className="flex justify-between">
                <span className="text-slate-500">Customer</span>
                <span className="font-semibold text-gray-600">{completedBill.customerName}</span>
              </div>
            )}
            {completedBill?.customerPhone && (
              <div className="flex justify-between">
                <span className="text-slate-500">Phone</span>
                <span className="font-semibold text-gray-600">{completedBill.customerPhone}</span>
              </div>
            )}
            <div className="flex justify-between">
              <span className="text-slate-500">Date</span>
              <span className="font-semibold text-gray-600">
                {completedBill && new Date(completedBill.date).toLocaleString(getActiveIntlLocale(), {
                  year: "numeric", month: "2-digit", day: "2-digit",
                  hour: "2-digit", minute: "2-digit", hour12: false,
                })}
              </span>
            </div>
          </div>

          {/* Dashed Separator */}
          <div className="border-t-2 border-dashed border-slate-300" />

          {/* Items Table Header */}
          <div className="grid grid-cols-12 gap-2 text-xs font-bold text-slate-500 uppercase tracking-wide">
            <div className="col-span-6">Item</div>
            <div className="col-span-2 text-center">Qty</div>
            <div className="col-span-4 text-right">Price</div>
          </div>

          {/* Items */}
          <div className="space-y-3">
            {(completedBill?.items || []).map((item: any, idx: number) => (
              <div key={idx} className="text-sm">
                <div className="grid grid-cols-12 gap-2 items-start">
                  <div className="col-span-6 font-semibold text-gray-600 capitalize">
                    {item.name}
                    {item.qty > 1 && (
                      <span className="block text-[11px] font-normal text-slate-400">@ {fmt(item.unitPrice)} each</span>
                    )}
                  </div>
                  <div className="col-span-2 text-center text-slate-600 font-medium">{item.qty}</div>
                  <div className="col-span-4 text-right font-semibold text-gray-600">{fmt(item.qty * item.unitPrice)}</div>
                </div>
                {/* Modifiers */}
                {item.modifiers && item.modifiers.length > 0 && (
                  <p className="text-xs text-slate-400 mt-0.5 pl-0">
                    {item.modifiers.map((m: any) => m.value || m.label).join(", ")}
                  </p>
                )}
                {item.extras && item.extras.length > 0 && (
                  <p className="text-xs text-slate-400 mt-0.5 pl-0">
                    {item.extras.map((e: any) => e.label).join(", ")}
                  </p>
                )}
                {item.notes && (
                  <p className="text-xs italic text-orange-500 mt-0.5 pl-0">&quot;{item.notes}&quot;</p>
                )}
              </div>
            ))}
          </div>

          {/* Dashed Separator */}
          <div className="border-t-2 border-dashed border-slate-300" />

          {/* Financial Summary */}
          <div className="space-y-2 text-sm">
            {(completedBill?.inclusiveTax ?? 0) > 0 ? (
              <>
                <div className="flex justify-between text-slate-500">
                  <span>Base Price</span>
                  <span>{fmt(completedBill?.subTotal || 0)}</span>
                </div>
                {(completedBill?.discountAmount ?? 0) > 0 && (
                  <div className="flex justify-between text-emerald-600">
                    <span>Discount {completedBill?.discountPercent ? `(${completedBill.discountPercent}%)` : ""}</span>
                    <span>−{fmt(completedBill.discountAmount)}</span>
                  </div>
                )}
                <div className="flex justify-between text-slate-500">
                  <span>
                    VAT / Tax {completedBill?.taxRatePercent !== undefined && completedBill.taxRatePercent > 0
                      ? `(${Number(completedBill.taxRatePercent.toFixed(1))}%)`
                      : (completedBill?.taxAmount || 0) > 0 && (completedBill?.subTotal || 0) > 0
                        ? `(${Number(((completedBill.taxAmount / completedBill.subTotal) * 100).toFixed(1))}%)`
                        : ""}{" "}
                    <span className="text-xs text-slate-400 font-semibold">(Included)</span>
                  </span>
                  <span>{fmt(completedBill?.taxAmount || 0)}</span>
                </div>
              </>
            ) : (
              <>
                <div className="flex justify-between text-slate-500">
                  <span>Base Price</span>
                  <span>{fmt(completedBill?.rawSubtotal || completedBill?.subTotal || 0)}</span>
                </div>
                {(completedBill?.discountAmount ?? 0) > 0 && (
                  <div className="flex justify-between text-emerald-600">
                    <span>Discount {completedBill?.discountPercent ? `(${completedBill.discountPercent}%)` : ""}</span>
                    <span>−{fmt(completedBill.discountAmount)}</span>
                  </div>
                )}
                <div className="flex justify-between text-slate-500">
                  <span>
                    + VAT / Tax {completedBill?.taxRatePercent !== undefined && completedBill.taxRatePercent > 0
                      ? `(${Number(completedBill.taxRatePercent.toFixed(1))}%)`
                      : (completedBill?.taxAmount || 0) > 0 && (completedBill?.subTotal || 0) > 0
                        ? `(${Number(((completedBill.taxAmount / completedBill.subTotal) * 100).toFixed(1))}%)`
                        : ""}
                  </span>
                  <span>+{fmt(completedBill?.taxAmount || 0)}</span>
                </div>
              </>
            )}

            {(completedBill?.serviceCharge ?? 0) > 0 && (
              <div className="flex justify-between text-slate-500">
                <span>
                  + Service Charge {completedBill?.serviceChargePercent !== undefined && completedBill.serviceChargePercent > 0
                    ? `(${Number(completedBill.serviceChargePercent.toFixed(1))}%)`
                    : ""}
                </span>
                <span>+{fmt(completedBill?.serviceCharge || 0)}</span>
              </div>
            )}
            <div className="flex justify-between font-bold text-base text-orange-600 pt-2 border-t border-orange-200">
              <span>Total Payable</span>
              <span>{fmt(completedBill?.grandTotal || 0)}</span>
            </div>

            {/* Payment & Return Amount (Change) Breakdown */}
            <div className="pt-2 mt-2 border-t border-dashed border-slate-300 space-y-1.5 text-xs">
              <div className="flex justify-between text-slate-600 font-medium">
                <span>Payment Method</span>
                <span className="font-bold text-gray-600 uppercase">{completedBill?.payMethod || "CASH"}</span>
              </div>
              <div className="flex justify-between text-slate-600 font-medium">
                <span>Paid / Tendered</span>
                <span className="font-bold text-gray-600">{fmt(completedBill?.tenderedAmount || completedBill?.grandTotal || 0)}</span>
              </div>
              {(completedBill?.changeAmount ?? 0) >= 0 && (
                <div className="flex justify-between text-emerald-700 font-bold bg-emerald-50/80 px-2.5 py-1.5 rounded-sm border border-emerald-200 mt-1">
                  <span>Return Amount (Change)</span>
                  <span className="text-sm font-black tabular-nums">{fmt(completedBill?.changeAmount || 0)}</span>
                </div>
              )}
            </div>
          </div>

          {/* QR Code */}
          <div className="flex justify-center py-2">
            <div className="p-2 bg-white rounded-sm border border-slate-200">
              <QRCodeSVG value={completedBill?.invoiceNo || "N/A"} size={80} level="M" />
            </div>
          </div>

          {/* Thank You */}
          <p className="text-center text-sm italic text-slate-400">Thank you for visiting!</p>
        </div>

      </CustomModal>

      {/* ── RESTAURANT PAYMENT CHECKOUT MODAL ── */}
      <CustomModal
        open={showCheckoutModal}
        onClose={() => !submittingCheckout && setShowCheckoutModal(false)}
        title=""
        size="lg"
        maxWidth="max-w-xl"
      >
        {/* ── Orange Header ── */}
        <div className="bg-gradient-to-r from-orange-500 via-amber-500 to-orange-600 -mx-6 -mt-5 mb-4 px-6 py-4 flex items-center justify-between rounded-t-sm shadow-md">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-sm bg-white/20 backdrop-blur-md text-white shadow-inner">
              <ShoppingBag size={22} />
            </div>
            <div>
              <h2 className="text-lg font-black text-white tracking-wide">Checkout & Payment</h2>
              <p className="text-xs font-semibold text-orange-100">
                {cart.length} item{cart.length !== 1 ? "s" : ""} · {selectedTable ? selectedTable.tableNo : "Takeaway"} · Staff: {waiterName}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => !submittingCheckout && setShowCheckoutModal(false)}
            className="rounded-sm p-1.5 text-white/80 hover:bg-white/20 hover:text-white transition cursor-pointer"
          >
            <X size={20} />
          </button>
        </div>

        {/* ── Total Due Strip ── */}
        <div className="rounded-sm border border-orange-200 bg-gradient-to-br from-orange-50 to-amber-50/50 px-5 py-4">
          <div className="flex items-center justify-between">
            <span className="text-xs sm:text-sm font-bold text-gray-600">
              Total Payable
            </span>
            <span className="text-2xl sm:text-3xl font-black tabular-nums text-orange-600 leading-none">
              {fmt(estimateGrandTotal)}
            </span>
          </div>
        </div>

        {/* ── Payment Options ── */}
        <div className="space-y-4 pt-3">
          <div>
            <label className="block text-[11px] font-bold text-gray-500 mb-2">
              Payment Method
            </label>
            <div className="grid grid-cols-4 gap-2">
              {[
                { id: "CASH", label: "Cash", icon: Banknote },
                { id: "CARD", label: "Card / POS", icon: CreditCard },
                { id: "MFS", label: "Mobile Banking", icon: Smartphone },
                { id: "DUE", label: "Table Due", icon: Receipt },
              ].map(({ id, label, icon: Icon }) => {
                const active = checkoutPayMethod === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setCheckoutPayMethod(id as any)}
                    className={`flex flex-col items-center justify-center gap-1.5 rounded-sm border-2 py-3.5 px-2 text-center transition cursor-pointer ${active
                        ? "border-orange-500 bg-orange-500 text-white shadow-md shadow-orange-500/20 scale-[1.02]"
                        : "border-slate-200 bg-white text-gray-600 hover:border-orange-300 hover:bg-orange-50/50"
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
                <label className="text-[11px] font-bold text-gray-500">
                  Cash Tendered ({getCurrencySymbol()})
                </label>
                <button
                  type="button"
                  onClick={() =>
                    setCashTenderedInput(
                      estimateGrandTotal % 1 === 0
                        ? estimateGrandTotal.toFixed(0)
                        : estimateGrandTotal.toFixed(2)
                    )
                  }
                  className="px-2.5 py-1 text-xs font-bold text-orange-600 bg-orange-50 hover:bg-orange-100 rounded-sm border border-orange-200 transition cursor-pointer"
                >
                  Exact ({fmt(estimateGrandTotal)})
                </button>
              </div>

              <div className="relative">
                <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-lg font-black text-gray-400">{getCurrencySymbol()}</span>
                <input
                  type="number"
                  min="0"
                  step="any"
                  value={cashTenderedInput}
                  onChange={(e) => setCashTenderedInput(e.target.value)}
                  onFocus={(e) => {
                    if (e.target.value === "0") setCashTenderedInput("");
                  }}
                  onBlur={(e) => {
                    if (!e.target.value) setCashTenderedInput("0");
                  }}
                  placeholder="0"
                  className="w-full rounded-sm border border-slate-300 bg-white py-2.5 pl-9 pr-4 text-2xl font-black text-right tabular-nums text-gray-600 focus:border-orange-500 focus:ring-2 focus:ring-orange-200 focus:outline-none transition"
                />
              </div>

              {/* Presets */}
              <div className="grid grid-cols-4 gap-2 pt-1">
                {[50, 100, 500, 1000].map((denom) => (
                  <button
                    key={denom}
                    type="button"
                    onClick={() => {
                      const cur = parseFloat(cashTenderedInput) || 0;
                      const next = Math.round((cur + denom) * 100) / 100;
                      setCashTenderedInput(next % 1 === 0 ? next.toFixed(0) : next.toFixed(2));
                    }}
                    className="rounded-sm border border-slate-200 bg-white py-1.5 text-xs font-bold text-gray-600 hover:bg-orange-50 hover:border-orange-300 transition cursor-pointer"
                  >
                    +{getCurrencySymbol()}{denom}
                  </button>
                ))}
              </div>

              {/* Return Change calculation */}
              {(parseFloat(cashTenderedInput) || 0) >= estimateGrandTotal ? (
                <div className="flex items-center justify-between rounded-sm bg-emerald-50 border border-emerald-200 p-3 text-emerald-800">
                  <span className="text-xs font-bold">Change to Return</span>
                  <span className="text-lg font-black tabular-nums">
                    {fmt(Math.max((parseFloat(cashTenderedInput) || 0) - estimateGrandTotal, 0))}
                  </span>
                </div>
              ) : (parseFloat(cashTenderedInput) || 0) > 0 ? (
                <div className="flex items-center justify-between rounded-sm bg-amber-50 border border-amber-200 p-3 text-amber-800">
                  <span className="text-xs font-bold">Remaining Due</span>
                  <span className="text-lg font-black tabular-nums">
                    {fmt(estimateGrandTotal - (parseFloat(cashTenderedInput) || 0))}
                  </span>
                </div>
              ) : null}
            </div>
          )}

          {/* ── ACTION BUTTON ── */}
          <div className="pt-2">
            <button
              type="button"
              disabled={
                submittingCheckout ||
                (checkoutPayMethod === "CASH" &&
                  (parseFloat(cashTenderedInput) || 0) < estimateGrandTotal)
              }
              onClick={() => {
                const tendered = parseFloat(cashTenderedInput) || estimateGrandTotal;
                handlePlaceOrder(checkoutPayMethod, tendered);
              }}
              className="w-full flex items-center justify-center gap-2 py-3.5 px-4 rounded-sm bg-gradient-to-r from-orange-500 via-amber-500 to-orange-600 text-white font-black text-sm shadow-lg shadow-orange-500/25 hover:from-orange-600 hover:to-amber-600 transition cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {submittingCheckout ? (
                <>
                  <RefreshCw size={18} className="animate-spin" /> Processing Order...
                </>
              ) : checkoutPayMethod === "CASH" && (parseFloat(cashTenderedInput) || 0) < estimateGrandTotal ? (
                <>
                  <Banknote size={18} /> Enter Tendered Cash ({fmt(estimateGrandTotal)})
                </>
              ) : (
                <>
                  <CheckCircle2 size={18} /> Complete Sale ({fmt(estimateGrandTotal)})
                </>
              )}
            </button>
          </div>
        </div>
      </CustomModal>

      {/* ── HARDWARE SETTINGS MODAL ── */}
      <CustomModal
        open={showHardwareModal}
        onClose={() => setShowHardwareModal(false)}
        title=""
        size="md"
      >
        <div className="flex items-center gap-3 -mx-6 -mt-5 mb-4 px-6 py-4 bg-orange-50/70 border-b border-orange-100 rounded-t-sm">
          <div className="flex h-10 w-10 items-center justify-center rounded-sm bg-orange-100 text-orange-600">
            <SlidersHorizontal size={20} />
          </div>
          <h2 className="text-base font-black text-gray-600">Hardware Settings</h2>
        </div>

        <div className="divide-y divide-slate-100 py-1">
          {/* 1. Thermal Receipt Printer */}
          <div className="flex items-center justify-between py-3">
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-sm bg-slate-100 text-slate-500">
                <Printer size={18} />
              </div>
              <div>
                <p className="text-xs font-bold text-gray-600 flex items-center gap-1.5">
                  🖨️ Thermal Receipt Printer
                </p>
                <p className="text-[11px] font-semibold text-slate-400">
                  • {hwThermalPrinter ? "Enabled" : "Disabled"}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setHwThermalPrinter((v) => !v)}
              className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                hwThermalPrinter ? "bg-orange-500" : "bg-slate-300"
              }`}
            >
              <span
                className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-md ring-0 transition duration-200 ease-in-out ${
                  hwThermalPrinter ? "translate-x-5" : "translate-x-0"
                }`}
              />
            </button>
          </div>

          {/* 2. Kitchen Display System (KDS) */}
          <div className="flex items-center justify-between py-3">
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-sm bg-slate-100 text-slate-500">
                <Monitor size={18} />
              </div>
              <div>
                <p className="text-xs font-bold text-gray-600 flex items-center gap-1.5">
                  🖥️ Kitchen Display System (KDS)
                </p>
                <p className="text-[11px] font-semibold text-slate-400">
                  • {hwKDS ? "Enabled" : "Disabled"}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setHwKDS((v) => !v)}
              className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                hwKDS ? "bg-orange-500" : "bg-slate-300"
              }`}
            >
              <span
                className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-md ring-0 transition duration-200 ease-in-out ${
                  hwKDS ? "translate-x-5" : "translate-x-0"
                }`}
              />
            </button>
          </div>

          {/* 3. Cash Drawer */}
          <div className="flex items-center justify-between py-3">
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-sm bg-slate-100 text-slate-500">
                <Banknote size={18} />
              </div>
              <div>
                <p className="text-xs font-bold text-gray-600 flex items-center gap-1.5">
                  💵 Cash Drawer
                </p>
                <p className="text-[11px] font-semibold text-slate-400">
                  • {hwCashDrawer ? "Enabled" : "Disabled"}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setHwCashDrawer((v) => !v)}
              className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                hwCashDrawer ? "bg-orange-500" : "bg-slate-300"
              }`}
            >
              <span
                className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-md ring-0 transition duration-200 ease-in-out ${
                  hwCashDrawer ? "translate-x-5" : "translate-x-0"
                }`}
              />
            </button>
          </div>

          {/* 4. Barcode Scanner */}
          <div className="flex items-center justify-between py-3">
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-sm bg-slate-100 text-slate-500">
                <Search size={18} />
              </div>
              <div>
                <p className="text-xs font-bold text-gray-600 flex items-center gap-1.5">
                  🔍 Barcode Scanner
                </p>
                <p className="text-[11px] font-semibold text-slate-400">
                  • {hwBarcodeScanner ? "Enabled" : "Disabled"}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setHwBarcodeScanner((v) => !v)}
              className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                hwBarcodeScanner ? "bg-orange-500" : "bg-slate-300"
              }`}
            >
              <span
                className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-md ring-0 transition duration-200 ease-in-out ${
                  hwBarcodeScanner ? "translate-x-5" : "translate-x-0"
                }`}
              />
            </button>
          </div>

          {/* 5. Kitchen Printer */}
          <div className="flex items-center justify-between py-3">
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-sm bg-slate-100 text-slate-500">
                <ChefHat size={18} />
              </div>
              <div>
                <p className="text-xs font-bold text-gray-600 flex items-center gap-1.5">
                  🍳 Kitchen Printer
                </p>
                <p className="text-[11px] font-semibold text-slate-400">
                  • {hwKitchenPrinter ? "Enabled" : "Disabled"}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setHwKitchenPrinter((v) => !v)}
              className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                hwKitchenPrinter ? "bg-orange-500" : "bg-slate-300"
              }`}
            >
              <span
                className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-md ring-0 transition duration-200 ease-in-out ${
                  hwKitchenPrinter ? "translate-x-5" : "translate-x-0"
                }`}
              />
            </button>
          </div>

          {/* 6. Card Terminal */}
          <div className="flex items-center justify-between py-3">
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-sm bg-slate-100 text-slate-500">
                <CreditCard size={18} />
              </div>
              <div>
                <p className="text-xs font-bold text-gray-600 flex items-center gap-1.5">
                  💳 Card Terminal
                </p>
                <p className="text-[11px] font-semibold text-slate-400">
                  • {hwCardTerminal ? "Enabled" : "Disabled"}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setHwCardTerminal((v) => !v)}
              className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                hwCardTerminal ? "bg-orange-500" : "bg-slate-300"
              }`}
            >
              <span
                className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-md ring-0 transition duration-200 ease-in-out ${
                  hwCardTerminal ? "translate-x-5" : "translate-x-0"
                }`}
              />
            </button>
          </div>

          {/* 7. Customer Display */}
          <div className="flex items-center justify-between py-3">
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-sm bg-slate-100 text-slate-500">
                <Tv size={18} />
              </div>
              <div>
                <p className="text-xs font-bold text-gray-600 flex items-center gap-1.5">
                  📺 Customer Display
                </p>
                <p className="text-[11px] font-semibold text-slate-400">
                  • {hwCustomerDisplay ? "Enabled" : "Disabled"}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setHwCustomerDisplay((v) => !v)}
              className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                hwCustomerDisplay ? "bg-orange-500" : "bg-slate-300"
              }`}
            >
              <span
                className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-md ring-0 transition duration-200 ease-in-out ${
                  hwCustomerDisplay ? "translate-x-5" : "translate-x-0"
                }`}
              />
            </button>
          </div>
        </div>

        {/* Info Alert Box (Matching Screenshot) */}
        <div className="mt-3 rounded-sm bg-orange-50 border border-orange-200 p-3.5 flex items-start gap-3 text-orange-800">
          <Info size={18} className="text-orange-600 shrink-0 mt-0.5" />
          <p className="text-[11.5px] leading-relaxed font-semibold">
            Full hardware activation requires SDK/driver integration. UI is ready — connect ESC/POS, Bluetooth or USB packages in the backend to activate.
          </p>
        </div>

        {/* Action Buttons */}
        <div className="pt-4 mt-2 border-t border-slate-100 flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={() => setShowHardwareModal(false)}
            className="px-4 py-2 rounded-sm text-xs font-bold text-orange-600 hover:bg-orange-50 transition cursor-pointer"
          >
            Close
          </button>
          <button
            type="button"
            onClick={() => {
              toast.success("Hardware settings saved!");
              setShowHardwareModal(false);
            }}
            className="flex items-center gap-2 px-5 py-2.5 rounded-sm bg-orange-500 text-white text-xs font-bold shadow-md shadow-orange-500/20 hover:bg-orange-600 transition cursor-pointer"
          >
            <Save size={15} /> Save Settings
          </button>
        </div>
      </CustomModal>

      {/* ── SYSTEM INFO MODAL ── */}
      <CustomModal
        open={showSystemInfoModal}
        onClose={() => setShowSystemInfoModal(false)}
        title=""
        size="md"
      >
        <div className="bg-gradient-to-r from-orange-500 via-amber-500 to-orange-600 -mx-6 -mt-5 mb-4 px-6 py-4 flex items-center justify-between rounded-t-sm shadow-md">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-sm bg-white/20 text-white">
              <Info size={20} />
            </div>
            <div>
              <h2 className="text-base font-black text-white">System Information</h2>
              <p className="text-xs text-orange-100">POS Software Version & Server Details</p>
            </div>
          </div>
          <button
            onClick={() => setShowSystemInfoModal(false)}
            className="rounded-sm p-1 text-white/80 hover:bg-white/20 transition cursor-pointer"
          >
            <X size={18} />
          </button>
        </div>

        <div className="space-y-2.5 py-1 text-xs">
          <div className="flex justify-between py-1.5 border-b border-slate-100 text-slate-600">
            <span>Product Name</span>
            <span className="font-bold text-gray-600">SalePay Enterprise POS</span>
          </div>
          <div className="flex justify-between py-1.5 border-b border-slate-100 text-slate-600">
            <span>Version</span>
            <span className="font-bold text-orange-600">v2.4 (Restaurant Edition)</span>
          </div>
          <div className="flex justify-between py-1.5 border-b border-slate-100 text-slate-600">
            <span>Branch Name</span>
            <span className="font-bold text-gray-600">{branchName} ({branchAddress})</span>
          </div>
          <div className="flex justify-between py-1.5 border-b border-slate-100 text-slate-600">
            <span>API Server</span>
            <span className="font-bold text-emerald-600">Connected (Port 4000)</span>
          </div>
          <div className="flex justify-between py-1.5 border-b border-slate-100 text-slate-600">
            <span>Terminal ID</span>
            <span className="font-bold text-gray-600">Terminal 01</span>
          </div>
          <div className="flex justify-between py-1.5 text-slate-600">
            <span>Local Time</span>
            <span className="font-bold text-gray-600">{new Date().toLocaleTimeString()}</span>
          </div>
        </div>

        <div className="pt-4 border-t border-slate-100 flex justify-end">
          <CustomButton themeColor="orange" onClick={() => setShowSystemInfoModal(false)}>
            Close Info
          </CustomButton>
        </div>
      </CustomModal>

      {/* Confirm Clear Modal */}
      <ConfirmModal
        isOpen={showClearConfirm}
        onClose={() => setShowClearConfirm(false)}
        onConfirm={async () => {
          setCart([]);
          // Cancel active KOT ticket so the kitchen doesn't waste food
          if (activeKotId) {
            try {
              await api.patch(`/v1/restaurant/kot/${activeKotId}/status`, { status: "CANCELLED" });
            } catch (e) {
              console.warn("Failed to cancel KOT:", e);
            }
            setActiveKotId(null);
          }
          // ── Booking flow: clearing the order frees the table too ──
          if (selectedTable) {
            const clearedTableId = selectedTable.id;
            setTables((prev) =>
              prev.map((x) => (x.id === clearedTableId ? { ...x, status: "AVAILABLE" as const } : x))
            );
            api.patch(`/v1/restaurant/tables/${clearedTableId}/status`, { status: "AVAILABLE" }).catch(() => { });
          }
          setShowClearConfirm(false);
          toast.info("Order cleared & Kitchen Ticket cancelled successfully");
        }}
        type="DANGER"
        title="Clear / Cancel Current Order?"
        message="Are you sure you want to cancel this order? If sent to the kitchen, the KOT ticket will also be cancelled."
        confirmText="Cancel Order"
        cancelText="Keep Order"
      />

      {/* ══════════════ SECTION & TABLE SELECTION MODAL ══════════════ */}
      <CustomModal
        open={showSelectTableModal}
        onClose={() => setShowSelectTableModal(false)}
        title="Select Section & Dining Table"
        size="5xl"
      >
        <div className="space-y-5">
          <div className="flex flex-col gap-3">
            <div>
              <h4 className="text-sm font-bold text-gray-600">Choose Section &amp; Dining Table</h4>
              <p className="text-xs text-gray-500">Select a section tab, then filter by status</p>
            </div>

            {/* CustomTabs for Dining Sections */}
            <CustomTabs
              tabs={sectionTabs}
              activeTab={activeSectionTab}
              onChange={(tabId) => setActiveSectionTab(tabId)}
              themeColor="orange"
              variant="solid"
              wrap={true}
              className="bg-slate-50 border-slate-200 p-2"
            />

            {/* Status Filter: All / Free / Busy / Reserved */}
            <div className="flex items-center gap-2">
              {([
                { id: "ALL" as const, label: "All", dot: "bg-slate-400" },
                { id: "AVAILABLE" as const, label: "Free", dot: "bg-emerald-500" },
                { id: "OCCUPIED" as const, label: "Busy", dot: "bg-amber-500" },
                { id: "RESERVED" as const, label: "Reserved", dot: "bg-purple-500" },
              ]).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setActiveStatusFilter(f.id)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-sm text-xs font-bold transition cursor-pointer border ${activeStatusFilter === f.id
                    ? "bg-slate-800 text-white border-slate-800"
                    : "bg-white text-gray-600 border-slate-200 hover:bg-slate-50"
                    }`}
                >
                  <span className={`h-2 w-2 rounded-full ${activeStatusFilter === f.id ? "bg-white" : f.dot}`} />
                  {f.label}
                </button>
              ))}
            </div>
          </div>

          {/* Grid of Tables belonging to activeSectionTab */}
          <div className="custom-scrollbar max-h-[60vh] min-h-[260px] overflow-y-auto p-1">
            {tableModalTables.length === 0 ? (
              <div className="py-12 text-center border border-dashed border-slate-200 rounded-sm bg-slate-50/50">
                <Armchair size={38} className="mx-auto text-slate-300 mb-2" />
                <p className="text-xs font-bold text-slate-500">No tables found in this section</p>
                <p className="text-[11px] text-slate-400 mt-0.5">Try selecting &quot;All Sections&quot; or another tab above</p>
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3">
                {tableModalTables.map((t) => {
                  const isSelected = selectedTable?.id === t.id;
                  const isReserved = t.status === "RESERVED";
                  const isBusy = t.status === "OCCUPIED" || t.status === "BILLING";
                  const isAvailable = t.status === "AVAILABLE";

                  // Color scheme per status
                  const color = isSelected
                    ? { chair: "bg-orange-400 border-orange-400", table: "border-orange-400 bg-orange-50", text: "text-orange-600", badge: "bg-orange-100 text-orange-700", card: "border-orange-400 bg-white shadow-md shadow-orange-100" }
                    : isBusy
                      ? { chair: "bg-amber-300 border-amber-300", table: "border-amber-300 bg-amber-50/60", text: "text-amber-600", badge: "bg-amber-100 text-amber-700", card: "border-amber-200 bg-white" }
                      : isReserved
                        ? { chair: "bg-purple-300 border-purple-300", table: "border-purple-300 bg-purple-50/60", text: "text-purple-600", badge: "bg-purple-100 text-purple-700", card: "border-purple-200 bg-white" }
                        : { chair: "bg-blue-300 border-blue-300", table: "border-blue-200 bg-blue-50/30", text: "text-blue-500", badge: "bg-emerald-100 text-emerald-700", card: "border-slate-200 bg-white hover:border-blue-300 hover:shadow-md" };

                  const cap = t.capacity || 4;
                  // Distribute chairs: top/bottom rows, sides
                  const topCount = Math.min(Math.ceil(cap / 2), 4);
                  const bottomCount = Math.min(Math.floor(cap / 2), 4);
                  const remaining = Math.max(0, cap - topCount - bottomCount);
                  const leftCount = Math.floor(remaining / 2);
                  const rightCount = remaining - leftCount;

                  const ChairDot = ({ className }: { className: string }) => (
                    <div className={`rounded-sm border-2 border-dashed ${color.chair} opacity-80 ${className}`} />
                  );

                  return (
                    <button
                      key={t.id}
                      disabled={!isAvailable && !isSelected}
                      onClick={() => {
                        if (!isAvailable && !isSelected) return;
                        const previous = selectedTable;
                        if (previous && previous.id !== t.id) {
                          setTables((prev) =>
                            prev.map((x) => (x.id === previous.id ? { ...x, status: "AVAILABLE" as const } : x))
                          );
                          api.patch(`/v1/restaurant/tables/${previous.id}/status`, { status: "AVAILABLE" }).catch(() => { });
                        }
                        setTables((prev) =>
                          prev.map((x) => (x.id === t.id ? { ...x, status: "RESERVED" as const } : x))
                        );
                        api.patch(`/v1/restaurant/tables/${t.id}/status`, { status: "RESERVED" }).catch(() => { });
                        setSelectedTable(t);
                        setShowSelectTableModal(false);
                        toast.success(`Table ${t.tableNo} (${t.floorName || "Section"}) selected!`);
                      }}
                      className={`flex flex-col items-center p-3 rounded-sm border-2 text-left transition-all duration-200 cursor-pointer select-none ${!isAvailable && !isSelected ? "opacity-70 cursor-not-allowed" : ""} ${color.card}`}
                    >
                      {/* Visual Table Layout */}
                      <div className="w-full flex flex-col items-center gap-1 py-1">
                        {/* Top chairs */}
                        {topCount > 0 && (
                          <div className="flex items-center justify-center gap-1.5">
                            {Array.from({ length: topCount }).map((_, i) => (
                              <ChairDot key={`top-${i}`} className="h-2 w-5 rounded-t-sm" />
                            ))}
                          </div>
                        )}

                        {/* Middle row: side chairs + table */}
                        <div className="flex items-center justify-center gap-1.5 w-full">
                          {/* Left chairs */}
                          {leftCount > 0 && (
                            <div className="flex flex-col gap-1.5">
                              {Array.from({ length: leftCount }).map((_, i) => (
                                <ChairDot key={`left-${i}`} className="h-5 w-2 rounded-l-sm" />
                              ))}
                            </div>
                          )}

                          {/* The Table Surface */}
                          <div className={`flex-1 border-2 border-dashed rounded-sm flex items-center justify-center ${color.table}`}
                            style={{ minWidth: 40, minHeight: cap > 6 ? 36 : 30, maxWidth: 80 }}
                          >
                            <span className={`text-[9px] font-black tracking-widest uppercase ${color.text} opacity-60`}>
                              {cap}p
                            </span>
                          </div>

                          {/* Right chairs */}
                          {rightCount > 0 && (
                            <div className="flex flex-col gap-1.5">
                              {Array.from({ length: rightCount }).map((_, i) => (
                                <ChairDot key={`right-${i}`} className="h-5 w-2 rounded-r-sm" />
                              ))}
                            </div>
                          )}
                        </div>

                        {/* Bottom chairs */}
                        {bottomCount > 0 && (
                          <div className="flex items-center justify-center gap-1.5">
                            {Array.from({ length: bottomCount }).map((_, i) => (
                              <ChairDot key={`bot-${i}`} className="h-2 w-5 rounded-b-sm" />
                            ))}
                          </div>
                        )}
                      </div>

                      {/* Table name */}
                      <p className={`text-[11px] font-black mt-1.5 text-center leading-tight ${isSelected ? "text-orange-600" : isBusy ? "text-amber-700" : isReserved ? "text-purple-700" : "text-gray-600"}`}>
                        {t.tableNo}
                      </p>

                      {/* Status badge for busy/reserved */}
                      {(isBusy || isReserved) && !isSelected && (
                        <span className={`mt-1 inline-flex items-center gap-1 px-1.5 py-0.5 rounded-sm text-[9px] font-black uppercase ${color.badge}`}>
                          <span className={`h-1.5 w-1.5 rounded-full ${isBusy ? "bg-amber-500" : "bg-purple-500"}`} />
                          {isBusy ? `${getCurrencySymbol()}${t.currentBill ? t.currentBill.toLocaleString() : "Busy"}` : "Reserved"}
                        </span>
                      )}
                      {isSelected && (
                        <span className="mt-1 inline-flex items-center gap-1 px-1.5 py-0.5 rounded-sm text-[9px] font-black uppercase bg-orange-100 text-orange-700">
                          <span className="h-1.5 w-1.5 rounded-full bg-orange-500" />
                          Selected
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>

            )}
          </div>

          {/* Modal Footer */}
          <div className="flex items-center justify-between border-t border-slate-100 pt-3">
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold text-gray-400">Selected:</span>
              {selectedTable ? (
                <div className="flex items-center gap-2">
                  <span className="px-2.5 py-1 rounded-sm bg-orange-50 text-orange-700 border border-orange-200 text-xs font-bold flex items-center gap-1.5">
                    <Armchair size={13} className="text-orange-600" />
                    {selectedTable.tableNo} ({selectedTable.floorName || "Section"})
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      if (selectedTable) {
                        const previous = selectedTable;
                        setTables((prev) =>
                          prev.map((x) => (x.id === previous.id ? { ...x, status: "AVAILABLE" as const } : x))
                        );
                        api.patch(`/v1/restaurant/tables/${previous.id}/status`, { status: "AVAILABLE" }).catch(() => { });
                      }
                      setSelectedTable(null);
                      toast.info("Table deselected (Order without table)");
                    }}
                    className="flex items-center gap-1 px-2.5 py-1 rounded-sm border border-rose-200 bg-rose-50 text-xs font-bold text-rose-600 hover:bg-rose-100 hover:border-rose-300 transition cursor-pointer"
                  >
                    <X size={13} /> Clear Table
                  </button>
                </div>
              ) : (
                <span className="text-xs text-slate-400 italic">None selected (Direct counter/takeaway order)</span>
              )}
            </div>
            <div className="flex items-center gap-2">
              {selectedTable && (
                <button
                  type="button"
                  onClick={() => {
                    const previous = selectedTable;
                    setTables((prev) =>
                      prev.map((x) => (x.id === previous.id ? { ...x, status: "AVAILABLE" as const } : x))
                    );
                    api.patch(`/v1/restaurant/tables/${previous.id}/status`, { status: "AVAILABLE" }).catch(() => { });
                    setSelectedTable(null);
                    setShowSelectTableModal(false);
                    toast.info("Continuing without table");
                  }}
                  className="px-3 py-1.5 rounded-sm border border-slate-200 text-slate-600 hover:bg-slate-50 text-xs font-bold transition cursor-pointer"
                >
                  Order Without Table
                </button>
              )}
              <button
                type="button"
                onClick={() => setShowSelectTableModal(false)}
                className="px-4 py-1.5 rounded-sm bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold transition cursor-pointer"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      </CustomModal>

      {/* ══════════════ SPLIT BILL MODAL ══════════════ */}
      <CustomModal
        open={showSplitModal}
        onClose={() => setShowSplitModal(false)}
        title="Split Bill"
        subtitle="Divide bill equally among guests or customers"
        size="lg"
      >
        <div className="space-y-4">
          <div className="p-3 bg-blue-50 rounded-sm border border-blue-200 text-blue-900 text-xs">
            <div className="flex items-center justify-between font-bold">
              <span className="flex items-center gap-1.5">
                <Split size={14} className="text-blue-600" />
                Total Bill to Split:
              </span>
              <span className="text-base text-blue-700 font-black font-mono">
                {fmt(estimateGrandTotal)}
              </span>
            </div>
            <p className="text-[11px] text-blue-600 mt-1">
              Select how many ways to split the bill. Each portion can be settled independently.
            </p>
          </div>

          <div>
            <label className="block text-xs font-bold text-gray-700 mb-2">Number of Ways to Split:</label>
            <div className="flex flex-wrap items-center gap-2 mb-2">
              {[2, 3, 4, 5, 6].map((num) => (
                <button
                  key={num}
                  type="button"
                  onClick={() => setSplitCount(num)}
                  className={`flex-1 min-w-[70px] py-1.5 rounded-sm border text-xs font-black transition cursor-pointer ${
                    splitCount === num
                      ? "bg-blue-600 border-blue-600 text-white shadow-xs"
                      : "bg-white border-slate-200 text-slate-700 hover:border-blue-300 hover:bg-blue-50"
                  }`}
                >
                  {num} Ways
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2 bg-slate-50 border border-slate-200 rounded-sm p-2">
              <span className="text-xs font-bold text-slate-600">Custom Ways:</span>
              <input
                type="number"
                min={2}
                max={50}
                value={splitCount}
                onChange={(e) => {
                  const val = parseInt(e.target.value, 10);
                  if (!isNaN(val) && val >= 1) {
                    setSplitCount(Math.min(50, Math.max(1, val)));
                  }
                }}
                className="w-24 rounded-sm border border-slate-300 bg-white px-2 py-1 text-xs font-black text-gray-800 text-center focus:border-blue-500 focus:outline-none"
              />
              <span className="text-xs text-slate-500">(Type any number of ways, e.g. 7, 8, 10, 20)</span>
            </div>
          </div>

          {/* Single clean Per-Person summary display */}
          <div className="p-4 rounded-lg bg-gradient-to-br from-orange-50 to-amber-50 border border-orange-200 text-center space-y-1">
            <p className="text-xs font-bold uppercase tracking-wider text-orange-700">Per Person Payable</p>
            <p className="text-3xl font-black text-orange-900 font-mono tracking-tight">
              {fmt(estimateGrandTotal / Math.max(1, splitCount))}
            </p>
            <p className="text-xs text-orange-600 font-medium">
              Total {fmt(estimateGrandTotal)} ÷ {splitCount} {splitCount === 1 ? "Person" : "Persons"}
            </p>
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
            <CustomButton
              type="button"
              variant="outline"
              onClick={() => setShowSplitModal(false)}
            >
              Cancel
            </CustomButton>
            <CustomButton
              themeColor="blue"
              onClick={() => {
                setShowSplitModal(false);
                setShowCheckoutModal(true);
                toast.success(`Bill split for ${splitCount} persons: ${fmt(estimateGrandTotal / Math.max(1, splitCount))} per person`);
              }}
            >
              Proceed to Pay ({fmt(estimateGrandTotal / Math.max(1, splitCount))} / Person)
            </CustomButton>
          </div>
        </div>
      </CustomModal>

      {/* ══════════════ TRANSFER TABLE MODAL ══════════════ */}
      <CustomModal
        open={showTransferModal}
        onClose={() => {
          setShowTransferModal(false);
          setTargetTransferTableId("");
        }}
        title="Transfer Table Order"
        size="md"
      >
        <div className="space-y-4">
          <div className="p-3 bg-amber-50 rounded-sm border border-amber-200 text-amber-900 text-xs">
            <p className="font-bold flex items-center gap-1.5">
              <ArrowRightLeft size={14} className="text-amber-600" />
              Transfer Order from Table: <span className="underline font-black">{selectedTable?.tableNo || "N/A"}</span>
            </p>
            <p className="text-[11px] text-amber-700 mt-1">
              Select an available destination table. All active KOT tickets and items will be transferred automatically.
            </p>
          </div>

          <div>
            <label className="block text-xs font-bold text-gray-600 mb-1.5">Select Destination Table *</label>
            <select
              value={targetTransferTableId}
              onChange={(e) => setTargetTransferTableId(e.target.value)}
              className="w-full rounded-sm border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-gray-700 focus:border-orange-500 focus:outline-none"
            >
              <option value="">-- Choose destination table --</option>
              {tables
                .filter((t) => t.id !== selectedTable?.id && t.status === "AVAILABLE")
                .map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.tableNo} ({t.floorName || "Section"}) — {t.capacity} Seats
                  </option>
                ))}
            </select>
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
            <CustomButton
              type="button"
              variant="outline"
              onClick={() => {
                setShowTransferModal(false);
                setTargetTransferTableId("");
              }}
            >
              Cancel
            </CustomButton>
            <CustomButton
              themeColor="orange"
              disabled={!targetTransferTableId || transferringTable}
              onClick={async () => {
                if (!selectedTable || !targetTransferTableId) return;
                setTransferringTable(true);
                try {
                  const targetTbl = tables.find((t) => t.id === targetTransferTableId);
                  await api.post("/api/v1/restaurant/tables/transfer", {
                    fromTableId: selectedTable.id,
                    toTableId: targetTransferTableId,
                  });

                  // Update frontend table states
                  setTables((prev) =>
                    prev.map((t) => {
                      if (t.id === selectedTable.id) return { ...t, status: "AVAILABLE" as const };
                      if (t.id === targetTransferTableId) return { ...t, status: "OCCUPIED" as const };
                      return t;
                    })
                  );

                  if (targetTbl) {
                    setSelectedTable({ ...targetTbl, status: "OCCUPIED" as const });
                  }
                  setShowTransferModal(false);
                  setTargetTransferTableId("");
                  toast.success(`Successfully transferred order to Table ${targetTbl?.tableNo || targetTransferTableId}!`);
                } catch (err: any) {
                  console.error("Failed to transfer table:", err);
                  toast.error(err?.response?.data?.message || err?.message || "Failed to transfer table");
                } finally {
                  setTransferringTable(false);
                }
              }}
            >
              {transferringTable ? "Transferring..." : "Confirm Transfer"}
            </CustomButton>
          </div>
        </div>
      </CustomModal>

      {/* ══════════════ DEDICATED STAFF SELECTION MODAL ══════════════ */}
      <CustomModal
        open={showSelectStaffModal}
        onClose={() => setShowSelectStaffModal(false)}
        title="Select Staff / Server"
        size="5xl"
      >
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h4 className="text-sm font-bold text-gray-600">Assign Waiter or Captain</h4>
              <p className="text-xs text-gray-400">Choose the staff member responsible for serving this table / order</p>
            </div>
            {waiterName && (
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold text-orange-600 bg-orange-50 px-2.5 py-1 rounded-full border border-orange-200">
                  Assigned: {waiterName}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setWaiterName("");
                    setShowSelectStaffModal(false);
                    toast.info("Staff unassigned");
                  }}
                  className="text-xs font-bold text-rose-600 hover:text-rose-700 bg-rose-50 border border-rose-200 px-2 py-1 rounded-sm cursor-pointer"
                >
                  Clear Staff
                </button>
              </div>
            )}
          </div>

          {/* Staff Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
            {staffList.map((staff) => {
              const isStaffActive = waiterName.toLowerCase() === staff.name.toLowerCase();

              return (
                <button
                  key={staff.id}
                  type="button"
                  onClick={() => {
                    setWaiterName(staff.name);
                    setShowSelectStaffModal(false);
                    toast.success(`${staff.name} assigned as staff!`);
                  }}
                  className={`flex items-center gap-3 p-3 rounded-sm border text-left transition duration-150 cursor-pointer ${isStaffActive
                    ? "border-orange-500 bg-orange-600 text-white shadow-sm"
                    : "border-slate-200 bg-white hover:border-orange-300 hover:bg-orange-50/60 hover:shadow-sm"
                    }`}
                >
                  <div
                    className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-sm font-black text-sm shadow-2xs ${isStaffActive
                      ? "bg-white/20 text-white"
                      : staff.avatarColor || "bg-orange-100 text-orange-700"
                      }`}
                  >
                    {staff.name.charAt(0).toUpperCase()}
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between">
                      <h5 className={`font-black text-sm ${isStaffActive ? "text-white" : "text-gray-600"}`}>{staff.name}</h5>
                      {isStaffActive && <CheckCircle2 size={15} className="text-white shrink-0" />}
                    </div>
                    <p className={`text-[11px] font-medium ${isStaffActive ? "text-orange-100" : "text-gray-500"}`}>
                      {staff.role || "Waiter"}
                    </p>
                    {staff.shift && (
                      <span className={`inline-block mt-0.5 text-[9px] font-bold px-1.5 py-0.5 rounded-sm ${isStaffActive ? "bg-white/15 text-orange-100" : "bg-slate-100 text-slate-600"
                        }`}>
                        {staff.shift}
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </CustomModal>

      {/* ══════════════ MEAL SHIFT DETAILS MODAL ══════════════ */}
      <CustomModal
        open={restaurantPosShiftVisible && showShiftDetailsModal}
        onClose={() => setShowShiftDetailsModal(false)}
        title="Restaurant Meal Shifts Schedule"
        size="5xl"
      >
        <div className="space-y-5">
          {/* Active Shifts Overview Banner */}
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 p-4 rounded-sm bg-gradient-to-r from-amber-500/15 via-orange-500/10 to-amber-500/5 border border-amber-300/80 shadow-2xs">
            <div className="flex items-center gap-3.5">
              <div className="flex h-12 w-12 items-center justify-center rounded-sm bg-gradient-to-br from-amber-500 to-orange-600 text-white shadow-md shadow-orange-500/20">
                <Clock size={24} />
              </div>
              <div>
                <div className="text-[11px] font-extrabold text-amber-900 capitalize tracking-wider flex items-center gap-1.5">
                  <Sparkles size={13} className="text-amber-600" />
                  <span>Today's Real-time Active Shifts &amp; Demand Overlaps</span>
                </div>
                <div className="text-base sm:text-lg font-black text-gray-600 flex items-center gap-2.5 flex-wrap mt-0.5">
                  {activeSlots.length === 0 ? (
                    <span className="text-gray-600">No Shifts Active (Full Menu Catalog Available)</span>
                  ) : activeSlots.length === 1 ? (
                    <>
                      <span>{activeSlots[0].name}</span>
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-black bg-emerald-100 text-emerald-800 border border-emerald-300 shadow-2xs">
                        <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
                        ACTIVE NOW ({activeSlots[0].startTime} – {activeSlots[0].endTime})
                      </span>
                    </>
                  ) : (
                    <span className="flex items-center gap-2 text-orange-800 font-black flex-wrap">
                      <span>🔥 {activeSlots.map((s) => s.name).join(" + ")}</span>
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-black bg-orange-100 text-orange-900 border border-orange-300 shadow-2xs">
                        <span className="h-2 w-2 rounded-full bg-orange-500 animate-ping" />
                        {activeSlots.length} Shifts Running Simultaneously
                      </span>
                    </span>
                  )}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-3 text-xs flex-wrap self-end sm:self-center">
              {Object.keys(todayOverrides).length > 0 && (
                <button
                  type="button"
                  disabled={overrideLoading}
                  onClick={() => handleShiftOverride("all", "RESET_ALL")}
                  className="px-3 py-1.5 rounded-sm border border-amber-300 bg-white text-amber-900 text-xs font-bold hover:bg-amber-100/70 transition flex items-center gap-1.5 shadow-2xs cursor-pointer"
                >
                  <RotateCcw size={13} className={overrideLoading ? "animate-spin text-amber-600" : "text-amber-600"} />
                  <span>Reset All to Schedule</span>
                </button>
              )}
              <div className="bg-white/90 border border-amber-200/90 rounded-sm px-3.5 py-1.5 text-center">
                <div className="text-gray-500 text-[10px] font-medium">POS Filtering</div>
                <div className="font-black text-emerald-700 text-xs">
                  {timeSlotFilterEnabled ? "● Auto-Filter ON" : "○ Filter OFF"}
                </div>
              </div>
            </div>
          </div>

          {/* Shifts 3-Column Grid Design */}
          <div className="max-h-[490px] overflow-y-auto pr-1 custom-scrollbar">
            {timeSlots.length === 0 ? (
              <div className="py-16 text-center text-gray-400 space-y-3">
                <Clock size={40} className="mx-auto text-gray-300" />
                <p className="text-sm font-bold text-gray-600">No meal shifts configured yet</p>
                <p className="text-xs text-gray-400 max-w-sm mx-auto">
                  Configure your restaurant meal shifts in the Restaurant Dashboard settings tab.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {timeSlots.map((slot) => {
                  const isCurActive = Boolean(slot.isCurrentlyActive ?? activeSlotIds.includes(slot.id));
                  const override = todayOverrides[slot.id];
                  const slotColor = slot.color || "#f59e0b";

                  return (
                    <div
                      key={slot.id}
                      className={`relative flex flex-col justify-between p-4 rounded-sm border transition-all duration-200 ${isCurActive
                        ? "bg-gradient-to-b from-amber-50/95 via-orange-50/40 to-white border-amber-400 shadow-md shadow-amber-500/10 ring-2 ring-amber-400/80"
                        : "bg-white border-slate-200 hover:border-slate-300 hover:shadow-2xs"
                        }`}
                    >
                      {/* Top Header: Shift Name + Live Status */}
                      <div>
                        <div className="flex items-center justify-between gap-2 mb-2">
                          <div className="flex items-center gap-2 min-w-0">
                            <span
                              className="h-3.5 w-3.5 rounded-full shrink-0 shadow-2xs ring-2 ring-white"
                              style={{ backgroundColor: slotColor }}
                            />
                            <h3 className="text-sm font-black text-gray-600 truncate">
                              {slot.name}
                            </h3>
                          </div>

                          {override?.action === "FORCE_ACTIVE" ? (
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-black capitalize tracking-wider bg-orange-100 text-orange-900 border border-orange-300 shrink-0 flex items-center gap-1">
                              <span className="h-1.5 w-1.5 rounded-full bg-orange-500 animate-ping" />
                              Started Early Today
                            </span>
                          ) : override?.action === "EXTEND_1H" || override?.action === "EXTEND_30M" ? (
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-black capitalize tracking-wider bg-blue-100 text-blue-900 border border-blue-300 shrink-0 flex items-center gap-1">
                              <span className="h-1.5 w-1.5 rounded-full bg-blue-500 animate-pulse" />
                              Extended Today
                            </span>
                          ) : override?.action === "FORCE_INACTIVE" ? (
                            <span className="px-2 py-0.5 rounded-sm text-[10px] font-bold capitalize bg-slate-100 text-slate-600 shrink-0">
                              Ended Early Today
                            </span>
                          ) : isCurActive ? (
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-black capitalize tracking-wider bg-emerald-100 text-emerald-800 border border-emerald-300 shrink-0 flex items-center gap-1">
                              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
                              Active (Scheduled)
                            </span>
                          ) : (
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-600 shrink-0">
                              Scheduled
                            </span>
                          )}
                        </div>

                        {/* Scheduled Master Time */}
                        <div className="my-2 p-2.5 rounded-sm bg-slate-50 border border-slate-100 flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <Clock size={15} className="text-amber-600" />
                            <span className="text-xs font-black text-gray-600 font-mono tracking-tight">
                              {slot.startTime} – {slot.endTime}
                            </span>
                          </div>
                          <span className="text-[10px] font-bold text-gray-500 bg-white px-2 py-0.5 rounded-sm border border-slate-200">
                            Master Schedule
                          </span>
                        </div>

                        {/* Days / Description / Override details */}
                        <div className="space-y-1 mt-1 text-[11px] text-gray-600">
                          <div className="flex items-center gap-1.5">
                            <span>📅</span>
                            <span className="truncate font-medium">{formatDaysOfWeek(slot.daysOfWeek)}</span>
                          </div>
                          {override?.untilTime && (
                            <div className="text-blue-700 font-bold bg-blue-50/80 px-2 py-0.5 rounded-sm border border-blue-200 text-[10px]">
                              ⏳ Active Until {override.untilTime} ({override.extendedBy})
                            </div>
                          )}
                          {slot.description && !override && (
                            <p className="text-gray-500 line-clamp-1 italic text-[11px]">
                              {slot.description}
                            </p>
                          )}
                        </div>
                      </div>

                      {/* Demand Management Actions Bar */}
                      <div className="mt-3 pt-2.5 border-t border-slate-100 space-y-2">
                        <div className="text-[10px] font-extrabold capitalize tracking-wider text-gray-400">
                          Today's Demand Controls
                        </div>

                        <div className="flex items-center gap-1.5 flex-wrap">
                          {isCurActive ? (
                            <>
                              {/* Active actions: End Early, Extend +1h, Extend +30m */}
                              <button
                                type="button"
                                disabled={overrideLoading}
                                onClick={() => handleShiftOverride(slot.id, "END_EARLY")}
                                className="px-2 py-1 rounded-sm text-[10px] font-bold bg-rose-50 text-rose-700 hover:bg-rose-100 border border-rose-200 transition flex items-center gap-1 cursor-pointer"
                                title="End this shift right now for today"
                              >
                                <Square size={10} className="fill-rose-700" /> End Early
                              </button>

                              <button
                                type="button"
                                disabled={overrideLoading}
                                onClick={() => handleShiftOverride(slot.id, "EXTEND_1H")}
                                className="px-2 py-1 rounded-sm text-[10px] font-bold bg-blue-50 text-blue-700 hover:bg-blue-100 border border-blue-200 transition flex items-center gap-1 cursor-pointer"
                                title="Extend shift closing time by 1 hour"
                              >
                                ⏳ +1h Late
                              </button>

                              <button
                                type="button"
                                disabled={overrideLoading}
                                onClick={() => handleShiftOverride(slot.id, "EXTEND_30M")}
                                className="px-2 py-1 rounded-sm text-[10px] font-bold bg-orange-50 text-orange-700 hover:bg-orange-100 border border-orange-200 transition flex items-center gap-1 cursor-pointer"
                                title="Extend shift closing time by 30 mins"
                              >
                                ⏳ +30m
                              </button>
                            </>
                          ) : (
                            <>
                              {/* Inactive actions: Start / Collate Now */}
                              <button
                                type="button"
                                disabled={overrideLoading}
                                onClick={() => handleShiftOverride(slot.id, "START_NOW")}
                                className="w-full px-2.5 py-1.5 rounded-sm text-[11px] font-bold bg-emerald-600 text-white hover:bg-emerald-700 shadow-xs transition flex items-center justify-center gap-1.5 cursor-pointer"
                                title="Start this shift early or collate alongside other active shifts"
                              >
                                <Play size={11} className="fill-white" /> Start / Collate Shift Now
                              </button>
                            </>
                          )}

                          {override && (
                            <button
                              type="button"
                              disabled={overrideLoading}
                              onClick={() => handleShiftOverride(slot.id, "RESET")}
                              className="px-2 py-1 rounded-sm text-[10px] font-bold text-gray-500 hover:text-gray-600 hover:bg-slate-100 transition flex items-center gap-1 cursor-pointer ml-auto"
                              title="Revert back to standard schedule"
                            >
                              <RotateCcw size={10} /> Revert
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Footer Actions */}
          <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-3 border-t border-slate-100">
            <Link
              href="/restaurant"
              className="text-xs font-bold text-orange-600 hover:text-orange-700 underline flex items-center gap-1"
              onClick={() => setShowShiftDetailsModal(false)}
            >
              <span>Configure Master Meal Shifts &amp; Rules in Restaurant Dashboard</span>
              <span>&rarr;</span>
            </Link>

            <CustomButton
              themeColor="orange"
              size="lg"
              onClick={() => setShowShiftDetailsModal(false)}
            >
              Done
            </CustomButton>
          </div>
        </div>
      </CustomModal>

      {/* ══════════════ ADD-ONS & MODIFIERS MODAL (WIDER 3XL WITH IMAGES) ══════════════ */}
      <CustomModal
        open={!!selectedProductForAddons}
        onClose={() => {
          setSelectedProductForAddons(null);
          setEditingCartItem(null);
        }}
        title={
          editingCartItem
            ? `Edit Customize & Add-ons: ${selectedProductForAddons?.name}`
            : `Customize & Add-ons: ${selectedProductForAddons?.name}`
        }
        size="3xl"
      >
        {selectedProductForAddons && (
          <div className="space-y-5 p-1">
            {/* Dish Header Banner Card */}
            <div className="flex items-center gap-4 bg-gradient-to-r from-orange-50 via-amber-50/60 to-orange-50 p-3.5 rounded-sm border border-orange-100 shadow-sm">
              {selectedProductForAddons.image ? (
                <img
                  src={assetUrl(selectedProductForAddons.image)}
                  alt={selectedProductForAddons.name}
                  className="h-20 w-20 rounded-sm object-cover border border-orange-200 shadow-2xs shrink-0"
                />
              ) : (
                <div className="h-20 w-20 rounded-sm bg-slate-100 border border-slate-200 flex items-center justify-center text-slate-400 shrink-0">
                  <Utensils size={28} className="opacity-60" />
                </div>
              )}
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <h3 className="font-black text-base text-gray-600 truncate">
                    {selectedProductForAddons.name}
                  </h3>
                  <span className="px-2 py-0.5 rounded-sm bg-orange-600 text-white text-[10px] font-black capitalize tracking-wider">
                    {typeof selectedProductForAddons.category === "object" && selectedProductForAddons.category !== null
                      ? (selectedProductForAddons.category as any).name || ""
                      : String(selectedProductForAddons.category || "")}
                  </span>
                </div>
                <p className="text-xs text-gray-500 line-clamp-1 mt-0.5">
                  {selectedProductForAddons.description || "Select your portion size, spice level & extra add-ons below."}
                </p>
                <div className="mt-1.5 flex items-center gap-2">
                  <span className="text-xs font-bold text-gray-500">Base Price:</span>
                  <span className="font-black text-sm text-orange-600">
                    {fmt(selectedProductForAddons.sellingPrice)}
                  </span>
                </div>
              </div>
            </div>

            {/* 1. Portion Size Selection (Only shown if configured for this product) */}
            {selectedProductForAddons.portionSizes && selectedProductForAddons.portionSizes.length > 0 && (
              <div>
                <label className="block text-xs font-black text-gray-600 capitalize tracking-wider mb-2 flex items-center gap-1.5">
                  <span className="flex h-5 w-5 items-center justify-center rounded-sm bg-orange-100 text-orange-700 text-[10px]">
                    1
                  </span>
                  Portion Size Options
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  {selectedProductForAddons.portionSizes.map((s) => {
                    const isSelected = selectedSize.label === s.name;
                    return (
                      <button
                        type="button"
                        key={s.id || s.name}
                        onClick={() => setSelectedSize({ label: s.name, price: s.price })}
                        className={`flex items-center justify-between gap-2 p-3 rounded-sm border-2 transition cursor-pointer select-none ${isSelected
                          ? "bg-orange-50 border-orange-500 text-orange-950 font-bold shadow-sm"
                          : "bg-white border-slate-200 text-gray-600 hover:border-orange-300 hover:shadow-xs font-medium"
                          }`}
                      >
                        <div className="flex items-center gap-1.5 text-left min-w-0 flex-1">
                          <span className="text-xs font-bold truncate">{s.name}</span>
                          <span className="text-[11px] text-orange-600 font-extrabold shrink-0 whitespace-nowrap">
                            {fmt(s.price)}
                          </span>
                        </div>
                        <div
                          className={`h-4 w-4 rounded-full border-2 flex items-center justify-center shrink-0 ${isSelected ? "border-orange-600 bg-orange-600 text-white" : "border-slate-300"
                            }`}
                        >
                          {isSelected && <span className="h-1.5 w-1.5 rounded-full bg-white" />}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* 2. Spice Level Selection */}
            <div>
              <label className="block text-xs font-black text-gray-600 capitalize tracking-wider mb-2 flex items-center gap-1.5">
                <span className="flex h-5 w-5 items-center justify-center rounded-sm bg-rose-100 text-rose-700 text-[10px]">
                  2
                </span>
                Spice Level
              </label>
              <div className="grid grid-cols-4 gap-2.5">
                {SPICE_OPTIONS.map((spice) => {
                  const isSelected = selectedSpice === spice.label;
                  return (
                    <button
                      type="button"
                      key={spice.label}
                      onClick={() => setSelectedSpice(spice.label)}
                      className={`flex items-center justify-center gap-1.5 p-2.5 rounded-sm border-2 text-xs font-bold transition cursor-pointer ${isSelected
                        ? "bg-rose-50 border-rose-500 text-rose-800 shadow-sm"
                        : "bg-white border-slate-200 text-gray-600 hover:border-rose-300 hover:shadow-xs"
                        }`}
                    >
                      <span>{spice.icon}</span>
                      <span>{spice.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 3. Extra Add-ons & Toppings (No Images - Title & Price Only) */}
            <div>
              <label className="block text-xs font-black text-gray-600 capitalize tracking-wider mb-2 flex items-center gap-1.5">
                <span className="flex h-5 w-5 items-center justify-center rounded-sm bg-amber-100 text-amber-800 text-[10px]">
                  3
                </span>
                Extra Add-ons & Toppings (Select Any)
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5">
                {((selectedProductForAddons.addons && selectedProductForAddons.addons.length > 0)
                  ? selectedProductForAddons.addons.map((a) => ({ label: a.name, price: a.price }))
                  : EXTRA_TOPPINGS
                ).map((top) => {
                  const isChecked = selectedExtras.some((e) => e.label === top.label);
                  return (
                    <label
                      key={top.label}
                      onClick={() => toggleExtraTopping(top)}
                      className={`flex items-center gap-3 p-3 rounded-sm border-2 transition cursor-pointer select-none ${isChecked
                        ? "bg-amber-50/90 border-amber-500 text-amber-950 shadow-sm font-bold"
                        : "bg-white border-slate-200 text-gray-600 hover:border-amber-300 hover:shadow-xs font-medium"
                        }`}
                    >
                      <input
                        type="checkbox"
                        checked={isChecked}
                        onChange={() => { }}
                        className="h-4 w-4 rounded-sm border-slate-300 text-amber-600 focus:ring-amber-500 accent-amber-600 cursor-pointer shrink-0"
                      />

                      <div className="flex-1 min-w-0 flex items-center gap-1.5">
                        <h5 className="text-xs font-bold text-gray-600 truncate">{top.label}</h5>
                        <span
                          className={`text-[11px] font-black shrink-0 whitespace-nowrap ${isChecked ? "text-amber-700" : "text-gray-500"
                            }`}
                        >
                          + {fmt(top.price)}
                        </span>
                      </div>
                    </label>
                  );
                })}
              </div>
            </div>

            {/* 4. Special Cooking Instructions */}
            <div>
              <label className="block text-xs font-black text-gray-600 capitalize tracking-wider mb-1.5 flex items-center gap-1.5">
                <span className="flex h-5 w-5 items-center justify-center rounded-sm bg-slate-100 text-gray-600 text-[10px]">
                  4
                </span>
                Cooking Instructions / Note
              </label>
              <input
                type="text"
                value={itemNote}
                onChange={(e) => setItemNote(e.target.value)}
                placeholder="e.g. Less oil, extra sauce on side, no onions..."
                className="w-full rounded-sm border border-slate-200 bg-white p-2.5 text-xs text-gray-600 focus:border-orange-500 focus:outline-none"
              />
            </div>

            {/* Modal Footer with Live Item Price Calculation */}
            <div className="pt-3 border-t border-slate-200 flex items-center justify-between">
              <div>
                <span className="text-[10px] text-gray-500 capitalize font-bold tracking-wider block">
                  Customized Item Total
                </span>
                <span className="font-black text-xl text-orange-600 tabular-nums">
                  {fmt(
                    (selectedProductForAddons.portionSizes && selectedProductForAddons.portionSizes.length > 0
                      ? selectedSize.price
                      : selectedProductForAddons.sellingPrice) +
                    selectedExtras.reduce((sum, e) => sum + e.price, 0)
                  )}
                </span>
              </div>

              <div className="flex items-center gap-2">
                <CustomButton
                  variant="outline"
                  onClick={() => {
                    setSelectedProductForAddons(null);
                    setEditingCartItem(null);
                  }}
                >
                  Cancel
                </CustomButton>
                <CustomButton
                  themeColor="orange"
                  onClick={handleConfirmAddons}
                >
                  {editingCartItem ? "Update Item Add-ons" : "Add to Order"}
                </CustomButton>
              </div>
            </div>
          </div>
        )}
      </CustomModal>

      {/* Reusable Custom Prompt Modal */}
      <CustomPromptModal
        isOpen={promptModalState.isOpen}
        onClose={() => setPromptModalState((prev) => ({ ...prev, isOpen: false }))}
        onSubmit={(val) => {
          if (promptModalState.onSubmit) promptModalState.onSubmit(val);
        }}
        title={promptModalState.title}
        description={promptModalState.description}
        placeholder={promptModalState.placeholder}
        defaultValue={promptModalState.defaultValue}
        inputType={promptModalState.inputType}
      />
    </div>
  );
}
