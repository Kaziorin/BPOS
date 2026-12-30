"use client";

import React, { useMemo } from "react";
import Link from "next/link";
import {
  Search,
  ScanLine,
  Plus,
  Moon,
  LayoutGrid,
  Syringe,
  Pill,
  Sparkles,
  Droplets,
  Activity,
  Heart,
  Wind,
  Eye,
  Package,
  User,
  Flame,
  AlertTriangle,
  Clock,
  FilePlus2,
  Filter,
  RefreshCcw,
  Stethoscope,
  FileText,
  RotateCcw,
  Camera,
  Calendar,
  Leaf,
  Briefcase,
  SlidersHorizontal,
  ArrowRight,
  History,
  Archive,
  Settings,
  Maximize,
  Minimize,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import type { RegisterProduct } from "@/lib/catalog";
import { cn } from "@/lib/cn";
import { PharmacyWaveRibbons } from "./PharmacyWaveRibbons";
import { resolvePharmacyProductImage } from "./pharmacy-image-helper";
import { PosBrandLogo } from "@/components/pos/PosBrandLogo";
import { LanguageToggle } from "@/lib/i18n";
import {
  CustomBadge,
  CustomButton,
  CustomInput,
  CustomSelect,
} from "@/components/custom";
import { getCurrencySymbol } from "@/lib/format";

export type PharmaCat = string;

export interface DynamicPharmaCategory {
  id: string;
  name: string;
}

export type GridFilter =
  | "All Medicines"
  | "Popular"
  | "Low Stock"
  | "Expiring Soon"
  | "Prescription Required"
  | "Generic Available";

export type SortBy = "name-asc" | "name-desc" | "price-asc" | "price-desc" | "stock";

const CATEGORY_ICON_STYLES: { Icon: React.ElementType; iconBg: string; iconColor: string }[] = [
  { Icon: Pill, iconBg: "bg-cyan-100", iconColor: "text-cyan-700" },
  { Icon: Syringe, iconBg: "bg-purple-100", iconColor: "text-purple-600" },
  { Icon: Sparkles, iconBg: "bg-emerald-100", iconColor: "text-emerald-600" },
  { Icon: Droplets, iconBg: "bg-rose-100", iconColor: "text-rose-500" },
  { Icon: Activity, iconBg: "bg-amber-100", iconColor: "text-amber-600" },
  { Icon: Heart, iconBg: "bg-red-100", iconColor: "text-red-500" },
  { Icon: Package, iconBg: "bg-slate-100", iconColor: "text-slate-600" },
];

export const GRID_FILTERS: { id: GridFilter; label: string; Icon?: React.ElementType; tone?: string }[] = [
  { id: "All Medicines", label: "All Medicines", Icon: Pill },
  { id: "Popular", label: "Popular" },
  { id: "Low Stock", label: "Low Stock", Icon: AlertTriangle, tone: "text-amber-500" },
  { id: "Expiring Soon", label: "Expiring Soon", Icon: Calendar, tone: "text-[#ef4444]" },
  { id: "Prescription Required", label: "Prescription Required", Icon: Briefcase, tone: "text-[#9333ea]" },
  { id: "Generic Available", label: "Generic Available", Icon: Leaf, tone: "text-[#10b981]" },
];

export const BOTTOM_ACTIONS = [
  { id: "rx", label: "Prescription", sub: "Attach Rx", Icon: FilePlus2, color: "text-purple-600", bg: "bg-purple-50" },
  { id: "doctor", label: "Doctor", sub: "Add Doctor", Icon: Stethoscope, color: "text-[#00796b]", bg: "bg-brand-50" },
  { id: "refill", label: "Refill", sub: "Quick Refill", Icon: RefreshCcw, color: "text-amber-600", bg: "bg-amber-50" },
  { id: "loyalty", label: "Loyalty", sub: "Points", Icon: Heart, color: "text-rose-500", bg: "bg-rose-50" },
  { id: "note", label: "Note", sub: "Sales Note", Icon: FileText, color: "text-brand-primary", bg: "bg-brand-50" },
  { id: "return", label: "Return", sub: "Quick Return", Icon: RotateCcw, color: "text-orange-500", bg: "bg-orange-50" },
  { id: "sales-history", label: "History", sub: "Sales Log", Icon: History, color: "text-indigo-600", bg: "bg-indigo-50" },
  { id: "open-drawer", label: "Drawer", sub: "Cash Drawer", Icon: Archive, color: "text-emerald-600", bg: "bg-emerald-50" },
];

function MedCrossLogo({ size = 40 }: { size?: number }) {
  return (
    <div
      className="relative flex shrink-0 items-center justify-center rounded-sm bg-[#00897b] text-white shadow-xs"
      style={{ width: size, height: size }}
    >
      <Plus size={size * 0.58} strokeWidth={3} />
    </div>
  );
}

function ProductThumb({ product, darkMode }: { product: Pick<RegisterProduct, "name" | "imageUrl">; darkMode?: boolean }) {
  const src = resolvePharmacyProductImage(product.name, product.imageUrl);

  if (src) {
    return (
      <>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={src}
          alt={product.name}
          onError={(e) => {
            const img = e.currentTarget;
            img.style.display = "none";
            const fb = img.nextElementSibling as HTMLElement | null;
            if (fb) fb.style.display = "flex";
          }}
          className={cn(
            "w-full h-full object-cover object-center transition-transform duration-300 group-hover:scale-105",
            darkMode ? "bg-slate-800" : "bg-teal-50/40"
          )}
          loading="lazy"
        />
        <div
          style={{ display: "none" }}
          className={cn(
            "h-full w-full items-center justify-center transition",
            darkMode ? "bg-slate-800/80" : "bg-teal-50/60"
          )}
        >
          <div className={cn(
            "flex h-9 w-9 items-center justify-center rounded-md transition",
            darkMode ? "bg-slate-700/80 text-teal-400" : "bg-teal-100 text-[#00796b]"
          )}>
            <Pill size={18} />
          </div>
        </div>
      </>
    );
  }
  return (
    <div className={cn(
      "flex h-full w-full items-center justify-center transition",
      darkMode ? "bg-slate-800/80" : "bg-teal-50/60"
    )}>
      <div className={cn(
        "flex h-9 w-9 items-center justify-center rounded-md transition",
        darkMode ? "bg-slate-700/80 text-teal-400" : "bg-teal-100 text-[#00796b]"
      )}>
        <Pill size={20} />
      </div>
    </div>
  );
}

interface PharmacyPOSLeftPanelProps {
  search: string;
  setSearch: (val: string) => void;
  searchRef?: React.RefObject<HTMLInputElement | null>;
  category: PharmaCat;
  setCategory: (cat: PharmaCat) => void;
  categories?: DynamicPharmaCategory[];
  catSearch: string;
  setCatSearch: (val: string) => void;
  gridFilter: GridFilter;
  setGridFilter: (filter: GridFilter) => void;
  sortBy: SortBy;
  setSortBy: (sort: SortBy) => void;
  products: RegisterProduct[];
  currentPage?: number;
  totalPages?: number;
  totalProducts?: number;
  onPageChange?: (page: number) => void;
  onTapProduct: (p: RegisterProduct) => void;
  onQuickAction?: (actionId: string) => void;
  onCustomerClick?: () => void;
  handleSearchKeyDown?: (e: React.KeyboardEvent<HTMLInputElement>) => void;
  onAdvancedFilter?: () => void;
  darkMode?: boolean;
  onToggleDarkMode?: () => void;
  rxMode?: boolean;
  onOpenHardwareSettings?: () => void;
  /** The last product added to cart — used to find generic alternatives */
  lastAddedProduct?: RegisterProduct | null;
  /** Generic alternatives for lastAddedProduct */
  genericAlternatives?: RegisterProduct[];
  /** Called when user clicks "View Alternatives" */
  onViewAlternatives?: () => void;
  /** Fullscreen toggle */
  onToggleFullscreen?: () => void;
  isFullscreen?: boolean;
}

export function PharmacyPOSLeftPanel({
  search,
  setSearch,
  searchRef,
  category,
  setCategory,
  categories = [],
  catSearch,
  setCatSearch,
  gridFilter,
  setGridFilter,
  sortBy,
  setSortBy,
  products,
  currentPage = 1,
  totalPages = 1,
  totalProducts,
  onPageChange,
  onTapProduct,
  onQuickAction,
  onCustomerClick,
  handleSearchKeyDown,
  onAdvancedFilter,
  darkMode,
  onToggleDarkMode,
  rxMode,
  onOpenHardwareSettings,
  lastAddedProduct,
  genericAlternatives = [],
  onViewAlternatives,
  onToggleFullscreen,
  isFullscreen,
}: PharmacyPOSLeftPanelProps) {
  const visibleCategories = useMemo(() => {
    const allItem = {
      id: "All",
      label: "All",
      Icon: LayoutGrid,
      iconBg: "bg-brand-dark",
      iconColor: "text-white",
    };
    const dynamicItems = categories.map((c, idx) => {
      const style = CATEGORY_ICON_STYLES[idx % CATEGORY_ICON_STYLES.length];
      return {
        id: c.id,
        label: c.name,
        ...style,
      };
    });
    const fullList = [allItem, ...dynamicItems];
    const q = catSearch.trim().toLowerCase();
    if (!q) return fullList;
    return fullList.filter((c) => c.label.toLowerCase().includes(q));
  }, [categories, catSearch]);

  return (
    <div className={cn("flex w-full flex-col h-full overflow-hidden bg-white", darkMode && "bg-slate-900 text-slate-100")}>
      {/* ═══ LEFT PANEL HEADER (Silky Teal Wave Gradient) ═══ */}
      <header
        className="relative z-20 flex flex-none items-center gap-2.5 px-4 py-2.5 select-none text-white shadow-xs"
        style={{
          background: darkMode
            ? "linear-gradient(115deg, #022c22 0%, #004d40 28%, #00695c 55%, #0f766e 85%, #14b8a6 100%)"
            : "linear-gradient(115deg, #004D40 0%, #00695C 26%, #00796B 48%, #00897B 70%, #14B8A6 90%, #5EEAD4 100%)",
        }}
      >
        <div className="pointer-events-none absolute inset-0 overflow-hidden">
          <PharmacyWaveRibbons />
        </div>

        <div className="relative z-10 flex items-center gap-2.5 shrink-0">
          <Link href="/pharmacy" className="flex items-center gap-2.5" title="Back to Pharmacy Hub">
            <PosBrandLogo
              label="Pharmacy Rx POS"
              variant="white"
              subTextClassName="text-teal-100"
              size="sm"
            />
          </Link>
        </div>

        {/* Search Bar */}
        <div className="relative z-10 mx-1 flex-1 min-w-[200px]">
          <CustomInput
            ref={searchRef}
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={handleSearchKeyDown}
            placeholder="Search medicine by name, generic, brand or barcode..."
            leftIcon={<Search size={15} className="text-slate-400" />}
            rightIcon={<ScanLine size={15} className="text-slate-400 cursor-pointer hover:text-[#00897b]" />}
            rounded="sm"
            themeColor="teal"
            className="text-[12px] h-9 shadow-xs font-medium bg-white text-gray-600 border-white/40 placeholder:text-slate-400 focus:bg-white"
          />
        </div>

        {/* Top Action Pills */}
        <div className="relative z-10 hidden lg:flex items-center gap-1.5 shrink-0">
          {[
            {
              id: "scan-rx",
              label: "Scan Rx",
              Icon: Camera,
              iconColor: "text-violet-600 dark:text-violet-400",
            },
            {
              id: "scan-barcode",
              label: "Scan Barcode",
              Icon: ScanLine,
              iconColor: "text-sky-600 dark:text-sky-400",
            },
            {
              id: "quick-refill",
              label: "Quick Refill",
              Icon: RefreshCcw,
              iconColor: "text-amber-600 dark:text-amber-400",
            },
          ].map(({ id, label, Icon, iconColor }) => (
            <button
              key={id}
              type="button"
              onClick={() => onQuickAction?.(id)}
              className={cn(
                "inline-flex items-center gap-1.5 h-8.5 px-3 rounded-sm text-[11.5px] font-bold border transition-all duration-150 cursor-pointer select-none active:scale-95 shadow-xs",
                darkMode
                  ? "bg-slate-900/90 hover:bg-slate-800 border-slate-700 text-slate-100"
                  : "bg-white hover:bg-slate-50 border-slate-200 text-gray-600 hover:text-[#00796b]"
              )}
            >
              <Icon size={13.5} className={iconColor} strokeWidth={2.2} />
              <span>{label}</span>
            </button>
          ))}

        </div>

        {/* Vertical Divider */}
        <div className="relative z-10 h-6 w-px mx-0.5 shrink-0 hidden sm:block bg-white/30" />

        {/* Moon icon */}
        <button
          type="button"
          onClick={onToggleDarkMode}
          className={cn(
            "relative z-10 rounded-sm h-8 w-8 !p-0 flex items-center justify-center shrink-0 border transition active:scale-95 cursor-pointer shadow-xs",
            darkMode
              ? "bg-slate-900/90 hover:bg-slate-800 border-slate-700 text-yellow-300"
              : "bg-white hover:bg-slate-50 border-slate-200 text-gray-600 hover:text-[#00796b]"
          )}
          title="Toggle dark mode"
        >
          <Moon size={15} />
        </button>

        <LanguageToggle />

        {/* Fullscreen toggle */}
        <button
          type="button"
          onClick={onToggleFullscreen}
          className={cn(
            "relative z-10 rounded-sm h-8 w-8 !p-0 flex items-center justify-center shrink-0 border transition active:scale-95 cursor-pointer shadow-xs",
            darkMode
              ? "bg-slate-900/90 hover:bg-slate-800 border-slate-700 text-brand-primary/60"
              : "bg-white hover:bg-slate-50 border-slate-200 text-gray-600 hover:text-[#00796b]"
          )}
          title={isFullscreen ? "Exit Fullscreen (F)" : "Enter Fullscreen (F)"}
        >
          {isFullscreen ? <Minimize size={15} /> : <Maximize size={15} />}
        </button>
      </header>

      {/* ═══ MAIN LEFT BODY (Left Category Sidebar + Medicine Grid) ═══ */}
      <div className="flex min-h-0 flex-1 overflow-hidden">
        {/* CATEGORY SIDEBAR (Restored on Left) */}
        <aside className={cn(
          "flex w-[185px] shrink-0 flex-col border-r xl:w-[205px] transition",
          darkMode ? "border-slate-800 bg-slate-900 text-slate-100" : "border-slate-200 bg-white text-gray-600"
        )}>
          {/* Category search input */}
          <div className={cn("p-2 border-b", darkMode ? "border-slate-800" : "border-slate-100")}>
            <CustomInput
              type="text"
              value={catSearch}
              onChange={(e) => setCatSearch(e.target.value)}
              placeholder="Search category..."
              leftIcon={<Search size={13} className="text-slate-400" />}
              darkMode={darkMode}
              themeColor="teal"
              rounded="sm"
              className="text-[11px] h-8"
            />
          </div>

          {/* Categories List */}
          <div className="min-h-0 flex-1 overflow-y-auto px-2 py-2 space-y-1">
            {visibleCategories.map(({ id, label, Icon, iconBg, iconColor }) => {
              const active = category === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setCategory(id)}
                  className={cn(
                    "w-full flex items-center gap-2.5 rounded-md px-2.5 py-2 text-left text-[12px] font-bold transition-all h-auto cursor-pointer select-none",
                    active
                      ? "bg-gradient-to-r from-[#00695c] to-[#00897b] text-white shadow-xs"
                      : darkMode
                        ? "text-slate-300 hover:bg-slate-800"
                        : "text-gray-600 hover:bg-slate-100"
                  )}
                >
                  <div
                    className={cn(
                      "flex h-6 w-6 shrink-0 items-center justify-center rounded transition",
                      active
                        ? "bg-white/20 text-white"
                        : darkMode
                          ? "bg-slate-800 text-teal-400"
                          : `${iconBg} ${iconColor}`,
                    )}
                  >
                    <Icon size={13} strokeWidth={2.2} />
                  </div>
                  <span className="truncate">{label}</span>
                </button>
              );
            })}
          </div>

          {/* Bottom Customer Pill */}
          <div className="p-2 border-t mt-auto border-slate-100 dark:border-slate-800">
            <CustomButton
              variant={darkMode ? "secondary" : "outline"}
              onClick={onCustomerClick}
              className={cn(
                "!justify-start !flex-row w-full h-[54px] items-center gap-2.5 rounded-lg border px-3 py-2 text-left transition shadow-2xs",
                darkMode
                  ? "border-teal-900/60 bg-slate-800 hover:border-teal-700"
                  : "border-teal-200 bg-teal-50/70 hover:bg-teal-50"
              )}
            >
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-[#00796b] text-white shadow-xs">
                <User size={16} />
              </div>
              <div className="leading-tight min-w-0 text-left">
                <p className={cn("text-[12px] font-bold", darkMode ? "text-slate-100" : "text-slate-800")}>Customer</p>
                <p className="text-[10px] font-medium text-slate-400 truncate">Add / View Customer</p>
              </div>
            </CustomButton>
          </div>
        </aside>

        {/* PRODUCTS GRID AREA */}
        <main className={cn(
          "flex min-w-0 flex-1 flex-col overflow-hidden transition",
          darkMode ? "bg-slate-950 text-slate-100" : "bg-slate-50/50 text-gray-600"
        )}>
          {/* Grid Filter Bar */}
          <div className={cn(
            "flex flex-none items-center justify-between gap-2 border-b px-3 py-1.5 transition",
            darkMode ? "border-slate-800 bg-slate-900" : "border-slate-200 bg-white"
          )}>
            <div className="flex min-w-0 flex-1 items-center gap-1.5 overflow-x-auto no-scrollbar py-0.5">
              {GRID_FILTERS.map(({ id, label, Icon, tone }) => {
                const active = gridFilter === id;
                return (
                  <CustomButton
                    key={id}
                    size="xs"
                    variant={active ? "primary" : "secondary"}
                    themeColor={active ? "teal" : undefined}
                    onClick={() => setGridFilter(id)}
                    className={cn(
                      "rounded-md shrink-0 text-[11px] h-7.5 font-semibold gap-1 px-2.5 cursor-pointer",
                      !active && (darkMode ? "bg-slate-800 text-slate-300 hover:bg-slate-700 border-0" : "bg-slate-100 text-slate-600 hover:bg-slate-200/80 border-0")
                    )}
                  >
                    {Icon && <Icon size={12} className={active ? "text-white" : tone || (darkMode ? "text-slate-400" : "text-slate-500")} />}
                    {label}
                  </CustomButton>
                );
              })}
            </div>

            {/* Sort Dropdown & Advanced Filter */}
            <div className="flex items-center gap-1.5 shrink-0 ml-auto">
              <div className="w-[130px]">
                <CustomSelect
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as SortBy)}
                  darkMode={darkMode}
                  themeColor="teal"
                  className="text-[11px] py-1 h-7.5 rounded-md font-semibold"
                  options={[
                    { label: "Sort: Name A-Z", value: "name-asc" },
                    { label: "Sort: Name Z-A", value: "name-desc" },
                    { label: "Sort: Price ↑", value: "price-asc" },
                    { label: "Sort: Price ↓", value: "price-desc" },
                    { label: "Sort: Stock", value: "stock" },
                  ]}
                />
              </div>

              <CustomButton
                variant="outline"
                size="xs"
                themeColor="teal"
                onClick={onAdvancedFilter}
                className="h-7.5 w-7.5 !p-0 rounded-md flex items-center justify-center shrink-0 cursor-pointer"
                title="Advanced filter"
              >
                <SlidersHorizontal size={14} />
              </CustomButton>
            </div>
          </div>

          {/* Product Grid Scrollable Area */}
          <div className={cn("min-h-0 flex-1 overflow-y-auto p-3 space-y-3", products.length === 0 && "flex flex-col items-center justify-center")}>
            {products.length > 0 ? (
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6 gap-2">
                {products.map((p) => {
                  const stock = Number(p.stockQty ?? 0);
                  const outOfStock = stock <= 0;
                  const isRx = /rx|prescription|antibiotic|amox|cipro|omeprazole|esomeprazole|respiratory|cardio/i.test(
                    `${p.categoryName || ""} ${p.name}`
                  );
                  return (
                    <div
                      key={p.id}
                      onClick={() => !outOfStock && onTapProduct(p)}
                      className={cn(
                        "group relative flex flex-col border rounded-lg cursor-pointer overflow-hidden transition-all duration-150 shadow-xs select-none",
                        darkMode
                          ? "border-slate-800 bg-slate-900 text-slate-100 hover:border-teal-500"
                          : "border-slate-200/90 bg-white text-slate-800 hover:border-[#00796b] hover:shadow-md",
                        outOfStock && "opacity-55 pointer-events-none",
                      )}
                    >
                      {/* Compact 16:10 Image Stage (matching Retail & Wholesale POS) */}
                      <div className={cn(
                        "w-full aspect-[16/10] flex items-center justify-center relative overflow-hidden shrink-0 border-b",
                        darkMode ? "bg-slate-800 border-slate-700" : "bg-teal-50/50 border-slate-100",
                      )}>
                        <span
                          className={cn(
                            "absolute top-1.5 left-1.5 text-[9px] font-bold px-1.5 py-0.5 rounded z-10 shadow-2xs tabular-nums text-white",
                            outOfStock
                              ? "bg-rose-600"
                              : stock <= 5
                                ? "bg-amber-500"
                                : "bg-emerald-600/90",
                          )}
                        >
                          {outOfStock ? "Out" : `${stock}`}
                        </span>
                        {rxMode && isRx && !outOfStock && (
                          <span className="absolute top-1.5 right-1.5 z-10 rounded bg-[#00796b] px-1.5 py-0.5 text-[8.5px] font-bold uppercase tracking-wider text-white shadow-2xs ring-1 ring-white/80">
                            Rx
                          </span>
                        )}
                        <ProductThumb product={p} darkMode={darkMode} />
                      </div>

                      {/* Compact Card Info */}
                      <div className={cn("px-2 py-1.5 flex-1 flex flex-col justify-between", darkMode ? "bg-slate-900" : "bg-white")}>
                        <p
                          className={cn(
                            "text-[11px] font-semibold truncate leading-tight transition-colors",
                            darkMode ? "text-slate-100 group-hover:text-teal-400" : "text-slate-800 group-hover:text-[#00796b]"
                          )}
                          title={p.name}
                        >
                          {p.name}
                        </p>
                        <span className="text-[10.5px] font-medium text-slate-600 dark:text-slate-300 font-mono truncate mt-0.5" title={p.genericName || p.sku || ""}>
                          {p.genericName ? p.genericName : (p.sku || p.unit || "Tablet")}
                        </span>
                      </div>

                      {/* Compact Tinted Price Footer */}
                      <div className={cn(
                        "px-2 py-1.5 flex items-center justify-between gap-1 border-t",
                        darkMode ? "border-slate-800 bg-slate-900/70" : "border-teal-100 bg-teal-50/80"
                      )}>
                        <span className="text-xs font-bold text-[#00796b] dark:text-teal-400 tabular-nums truncate">
                          {getCurrencySymbol()}{p.sellingPrice.toFixed(2)}
                        </span>
                        {!outOfStock && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onTapProduct(p);
                            }}
                            className="w-6 h-6 p-0 rounded flex items-center justify-center shrink-0 bg-[#00796b] text-white shadow-xs transition-all hover:bg-[#00695c] active:scale-95 cursor-pointer"
                            title="Add to Order"
                          >
                            <Plus size={13} className="stroke-[2.5]" />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center text-slate-400 animate-in fade-in zoom-in-95 duration-300">
                <div className={cn("w-20 h-20 rounded-full flex items-center justify-center mb-4 border shadow-inner", darkMode ? "bg-slate-900 border-slate-800 text-gray-600" : "bg-slate-50 border-slate-100 text-slate-200")}>
                  <Pill size={40} />
                </div>
                <p className={cn("text-base font-bold", darkMode ? "text-slate-300" : "text-slate-600")}>No medicines found</p>
                <p className="text-xs text-slate-400 mt-1 max-w-[200px] text-center font-medium leading-relaxed uppercase tracking-wider">Try adjusting your search or category filter</p>
              </div>
            )}
          </div>

          {/* Server-Side Pagination Bar */}
          {onPageChange && (totalProducts ?? products.length) > 0 && (
            <div
              className={cn(
                "flex flex-none items-center justify-between px-3 py-1.5 border-t",
                darkMode ? "border-slate-800 bg-slate-900" : "border-slate-200 bg-white",
              )}
            >
              <span className={cn("text-xs font-semibold tabular-nums", darkMode ? "text-slate-400" : "text-slate-600")}>
                Showing {products.length} of {totalProducts ?? products.length} products (Page {currentPage} of {totalPages})
              </span>
              <div className="flex items-center gap-1">
                <CustomButton
                  type="button"
                  variant="outline"
                  size="xs"
                  darkMode={darkMode}
                  disabled={currentPage <= 1}
                  onClick={() => onPageChange(Math.max(1, currentPage - 1))}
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
                        onClick={() => onPageChange(entry)}
                        className={cn(
                          "min-w-7 h-7 px-1.5 rounded-md text-xs font-semibold tabular-nums transition-colors cursor-pointer flex items-center justify-center",
                          currentPage === entry
                            ? "bg-[#00796b] text-white shadow-xs"
                            : darkMode
                              ? "bg-slate-800 border border-slate-700 text-slate-300 hover:bg-slate-700"
                              : "bg-white border border-slate-200 text-slate-700 hover:bg-teal-50 hover:text-[#00796b] hover:border-[#00796b]/50",
                        )}
                      >
                        {entry}
                      </button>
                    ),
                  );
                })()}
                <CustomButton
                  type="button"
                  variant="outline"
                  size="xs"
                  darkMode={darkMode}
                  disabled={currentPage >= totalPages}
                  onClick={() => onPageChange(Math.min(totalPages, currentPage + 1))}
                  rightIcon={<ChevronRight size={13} />}
                  className="!h-7 !px-2.5 !rounded-md text-xs font-semibold cursor-pointer"
                >
                  Next
                </CustomButton>
              </div>
            </div>
          )}

          {/* GENERIC ALTERNATIVES BANNER (Silky Teal Wave Gradient) */}
          <div className="flex-none px-3 pb-2 pt-1">
            <div
              className="relative flex items-center justify-between gap-3 rounded-sm p-3 shadow-md select-none overflow-hidden text-white"
              style={{
                background: darkMode
                  ? "linear-gradient(115deg, #022c22 0%, #004d40 30%, #00695c 65%, #0f766e 100%)"
                  : "linear-gradient(115deg, #004D40 0%, #00695C 26%, #00796B 48%, #00897B 70%, #14B8A6 90%, #5EEAD4 100%)",
              }}
            >
              <PharmacyWaveRibbons />
              <div className="relative z-10 flex items-center gap-2.5 min-w-0">
                <div className="flex h-8.5 w-8.5 shrink-0 items-center justify-center rounded-sm bg-white/20 backdrop-blur-xs border border-white/30 text-white shadow-xs">
                  <Leaf size={16} />
                </div>
                <div className="min-w-0 text-white">
                  <div className="flex items-center gap-2">
                    <h4 className="text-[12.5px] font-bold truncate leading-snug text-white drop-shadow-xs">
                      Generic Alternative Available
                    </h4>
                    <span className="hidden sm:inline-flex items-center rounded-xs bg-white/25 px-1.5 py-0.2 text-[9px] font-bold uppercase tracking-wider text-white border border-white/30">
                      Save Cost
                    </span>
                  </div>
                  <p className="text-[11px] font-medium text-white/90/90 truncate leading-snug">
                    {lastAddedProduct && genericAlternatives.length > 0 ? (
                      <>
                        <span className="font-bold text-white underline decoration-teal-300">{lastAddedProduct.name}</span>
                        {" "}has {genericAlternatives.length} cheaper generic{genericAlternatives.length > 1 ? "s" : ""}
                      </>
                    ) : (
                      "Compare & dispense cost-effective generic substitutes"
                    )}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onViewAlternatives}
                className="relative z-10 inline-flex items-center gap-1.5 rounded-sm bg-white hover:bg-brand-50 px-3.5 py-1.5 text-[11.5px] font-bold text-[#00695c] transition-all hover:brightness-105 active:scale-95 shadow-md shrink-0 cursor-pointer"
              >
                <span>View Alternatives</span>
                <ArrowRight size={13} />
              </button>
            </div>
          </div>

          {/* Bottom Action Grid (8 Clean Icon + Title Cards) */}
          <div className={cn(
            "flex-none border-t px-3 py-2 transition",
            darkMode ? "border-slate-800 bg-slate-900" : "border-slate-200 bg-slate-50/70"
          )}>
            <div className="grid grid-cols-4 md:grid-cols-8 gap-1.5">
              {BOTTOM_ACTIONS.map(({ id, label, Icon, color, bg }) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => onQuickAction?.(id)}
                  className={cn(
                    "flex h-9 items-center justify-center gap-1.5 rounded-lg border px-2 text-center shadow-2xs transition-all group cursor-pointer select-none w-full min-w-0",
                    darkMode
                      ? "border-slate-800 bg-slate-800/90 text-slate-100 hover:border-teal-500/70 hover:bg-slate-800"
                      : "border-slate-200 bg-white text-slate-700 hover:border-[#00796b]/60 hover:bg-teal-50/50 hover:text-[#00796b]"
                  )}
                >
                  <div className={cn("flex h-6 w-6 shrink-0 items-center justify-center rounded-md transition", darkMode ? "bg-slate-700" : bg)}>
                    <Icon size={13} className={darkMode ? "text-teal-400" : color} />
                  </div>
                  <span className={cn(
                    "text-[11px] font-bold leading-none truncate",
                    darkMode ? "text-slate-100 group-hover:text-teal-400" : "text-slate-700 group-hover:text-[#00796b]"
                  )}>
                    {label}
                  </span>
                </button>
              ))}
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}
