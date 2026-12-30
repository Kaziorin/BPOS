"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  Search,
  ScanLine,
  FileText,
  Warehouse,
  CreditCard,
  Truck,
  Percent,
  LayoutGrid,
  Smartphone,
  Laptop,
  Headphones,
  Home,
  Shirt,
  Dumbbell,
  Filter,
  List,
  Grid2X2,
  Plus,
  Package,
  ShoppingBag,
  X,
  RotateCcw,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import type { RegisterProduct } from "@/lib/catalog";
import { cn } from "@/lib/cn";
import {
  CustomBadge,
  CustomButton,
  CustomCheckbox,
  CustomInput,
  CustomSelect,
  CustomTabs,
} from "@/components/custom";
import type { WsCategory, WsSortBy } from "./wholesale-pos-types";
import { resolveWholesaleProductImage } from "./wholesale-image-helper";
import { getActiveIntlLocale, getCurrencySymbol } from "@/lib/format";

export const WS_CATEGORIES: {
  id: WsCategory;
  label: string;
  Icon: React.ElementType;
}[] = [
  { id: "All Products", label: "All Products", Icon: LayoutGrid },
  { id: "Electronics", label: "Electronics", Icon: Headphones },
  { id: "Mobiles", label: "Mobiles", Icon: Smartphone },
  { id: "Computers", label: "Computers", Icon: Laptop },
  { id: "Accessories", label: "Accessories", Icon: Package },
  { id: "Home Appliances", label: "Home Appliances", Icon: Home },
  { id: "Fashion", label: "Fashion", Icon: Shirt },
  { id: "Sports", label: "Sports", Icon: Dumbbell },
];

const QUICK_ACTIONS = [
  { id: "sales", label: "Sales Order", Icon: FileText },
  { id: "warehouse", label: "Warehouse", Icon: Warehouse },
  { id: "credit", label: "Credit", Icon: CreditCard },
  { id: "delivery", label: "Delivery", Icon: Truck },
  { id: "commission", label: "Commission", Icon: Percent },
];

function fmt(n: number) {
  return `${getCurrencySymbol()}${n.toLocaleString(getActiveIntlLocale(), { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function stockStatus(qty?: number) {
  const q = qty ?? 0;
  if (q <= 0) return { label: "Out of Stock", tone: "red" as const, dot: "bg-rose-500" };
  if (q <= 10) return { label: "Low Stock", tone: "amber" as const, dot: "bg-amber-500" };
  return { label: "In Stock", tone: "green" as const, dot: "bg-emerald-500" };
}

interface WholesalePOSLeftPanelProps {
  search: string;
  setSearch: (v: string) => void;
  searchRef?: React.RefObject<HTMLInputElement | null>;
  category: WsCategory;
  setCategory: (c: WsCategory) => void;
  sortBy: WsSortBy;
  setSortBy: (s: WsSortBy) => void;
  lowStockOnly: boolean;
  setLowStockOnly: (v: boolean) => void;
  products: RegisterProduct[];
  cartQtyByProductId?: Record<string, number>;
  onTapProduct: (p: RegisterProduct) => void;
  warehouseName?: string;
  onQuickAction?: (id: string) => void;
  onScan?: () => void;
  onOpenFilters?: () => void;
  darkMode?: boolean;
}

export function WholesalePOSLeftPanel({
  search,
  setSearch,
  searchRef,
  category,
  setCategory,
  sortBy,
  setSortBy,
  lowStockOnly,
  setLowStockOnly,
  products,
  cartQtyByProductId = {},
  onTapProduct,
  warehouseName = "All Warehouses",
  onQuickAction,
  onScan,
  onOpenFilters,
  darkMode = false,
}: WholesalePOSLeftPanelProps) {
  const [viewMode, setViewMode] = useState<"grid" | "list">("grid");
  const [page, setPage] = useState(0);
  const pageSize = 20;

  const dynamicCategories = useMemo(() => {
    const names = Array.from(
      new Set(
        products
          .map((p) => (p.categoryName || "").trim())
          .filter(Boolean),
      ),
    ).sort((a, b) => a.localeCompare(b));
    return ["All Products", ...names];
  }, [products]);

  const filtered = useMemo(() => {
    let list = [...products];
    const q = search.trim().toLowerCase();
    if (q) {
      list = list.filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          p.sku.toLowerCase().includes(q) ||
          (p.barcode || "").toLowerCase().includes(q) ||
          (p.categoryName || "").toLowerCase().includes(q),
      );
    }
    if (category !== "All Products") {
      list = list.filter((p) => (p.categoryName || "").trim() === category);
    }
    if (lowStockOnly) {
      list = list.filter((p) => (p.stockQty ?? 0) > 0 && (p.stockQty ?? 0) <= 10);
    }
    switch (sortBy) {
      case "name-desc":
        list.sort((a, b) => b.name.localeCompare(a.name));
        break;
      case "price-asc":
        list.sort((a, b) => a.sellingPrice - b.sellingPrice);
        break;
      case "price-desc":
        list.sort((a, b) => b.sellingPrice - a.sellingPrice);
        break;
      case "stock":
        list.sort((a, b) => (b.stockQty ?? 0) - (a.stockQty ?? 0));
        break;
      default:
        list.sort((a, b) => a.name.localeCompare(b.name));
    }
    return list;
  }, [products, search, category, lowStockOnly, sortBy]);

  const pageCount = Math.max(1, Math.ceil(filtered.length / pageSize));
  const pageItems = filtered.slice(page * pageSize, page * pageSize + pageSize);

  useEffect(() => {
    setPage(0);
  }, [search, category, lowStockOnly, sortBy]);

  const categoryOptions = dynamicCategories.map((c) => ({
    value: c,
    label: c === "All Products" ? "All Categories" : c,
  }));

  const hasActiveFilters = Boolean(search.trim() || category !== "All Products" || lowStockOnly || sortBy !== "name-asc");

  const darkField =
    "!bg-slate-800 !border-slate-700 !text-slate-100 placeholder:!text-slate-500";

  return (
    <div className="flex h-full min-h-0 flex-col gap-2">
      {/* Single-line Filter, Category Dropdown, Sort & View Toggle */}
      <div className="flex items-center justify-between gap-2 overflow-x-auto no-scrollbar py-0.5">
        <div className="flex items-center gap-2 shrink-0">
          <CustomSelect
            value={category}
            onChange={(e) => setCategory(e.target.value as WsCategory)}
            options={categoryOptions}
            className={cn(
              "!h-8 !rounded-md !py-1 !text-[11px] !font-semibold transition-all",
              darkMode
                ? darkField
                : "!bg-blue-50/60 !border-blue-200 !text-blue-900 focus:!border-brand-primary",
            )}
            containerClassName="w-[205px]"
          />

          <CustomSelect
            value="all"
            onChange={() => {}}
            options={[
              {
                value: "all",
                label: warehouseName === "All Warehouses" ? "All Warehouses" : `Warehouse: ${warehouseName}`,
              },
            ]}
            className={cn(
              "!h-8 !rounded-md !py-1 !text-[11px] !font-semibold transition-all",
              darkMode ? darkField : "!bg-slate-50 !border-slate-200 !text-slate-700",
            )}
            containerClassName="w-[165px]"
          />

          <div
            className={cn(
              "inline-flex h-8 items-center rounded-md border px-2.5 transition-colors shrink-0",
              darkMode
                ? "border-slate-700 bg-slate-800"
                : lowStockOnly
                  ? "border-amber-400 bg-amber-100/80 shadow-2xs"
                  : "border-amber-200 bg-amber-50/60 hover:bg-amber-50",
            )}
          >
            <CustomCheckbox
              darkMode={darkMode}
              themeColor="amber"
              label={
                <span
                  className={cn(
                    "text-[11px] font-semibold whitespace-nowrap",
                    darkMode ? "text-amber-300" : "text-amber-800",
                  )}
                >
                  Low Stock Only
                </span>
              }
              checked={lowStockOnly}
              onChange={(e) => setLowStockOnly(e.target.checked)}
            />
          </div>

          {hasActiveFilters && (
            <button
              type="button"
              onClick={() => {
                setSearch("");
                setCategory("All Products");
                setLowStockOnly(false);
                setSortBy("name-asc");
              }}
              className={cn(
                "inline-flex h-8 items-center gap-1 rounded-md border px-2.5 text-[11px] font-semibold transition cursor-pointer shrink-0",
                darkMode
                  ? "border-slate-700 bg-slate-800 text-slate-300 hover:bg-slate-700"
                  : "border-rose-200 bg-rose-50/70 text-rose-600 hover:bg-rose-100",
              )}
            >
              <RotateCcw size={12} />
              Reset
            </button>
          )}
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <CustomSelect
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as WsSortBy)}
            options={[
              { value: "name-asc", label: "Sort: Name A-Z" },
              { value: "name-desc", label: "Sort: Name Z-A" },
              { value: "price-asc", label: "Sort: Price ↑" },
              { value: "price-desc", label: "Sort: Price ↓" },
              { value: "stock", label: "Sort: Stock" },
            ]}
            className={cn(
              "!h-8 !rounded-md !py-1 !text-[11px] !font-semibold transition-all",
              darkMode ? darkField : "!bg-white !border-slate-200 !text-slate-700",
            )}
            containerClassName="w-[140px]"
          />

          <div
            className={cn(
              "flex rounded-md border p-0.5 transition-all shrink-0",
              darkMode ? "border-slate-700 bg-slate-800" : "border-slate-200 bg-white",
            )}
          >
            <CustomButton
              type="button"
              variant={viewMode === "grid" ? "primary" : "ghost"}
              size="xs"
              darkMode={darkMode}
              onClick={() => setViewMode("grid")}
              className={cn(
                "!h-7 !w-7 !rounded !px-0 cursor-pointer",
                darkMode && viewMode !== "grid" && "!text-slate-400 hover:!bg-slate-700",
                !darkMode && viewMode !== "grid" && "!text-slate-500 hover:!bg-blue-50 hover:!text-brand-primary",
              )}
              title="Grid view"
            >
              <Grid2X2 size={13} />
            </CustomButton>
            <CustomButton
              type="button"
              variant={viewMode === "list" ? "primary" : "ghost"}
              size="xs"
              darkMode={darkMode}
              onClick={() => setViewMode("list")}
              className={cn(
                "!h-7 !w-7 !rounded !px-0 cursor-pointer",
                darkMode && viewMode !== "list" && "!text-slate-400 hover:!bg-slate-700",
                !darkMode && viewMode !== "list" && "!text-slate-500 hover:!bg-blue-50 hover:!text-brand-primary",
              )}
              title="List view"
            >
              <List size={13} />
            </CustomButton>
          </div>
        </div>
      </div>

      {/* Product grid */}
      <div className="min-h-0 flex-1 overflow-y-auto pr-1 -mr-1 no-scrollbar">
        {pageItems.length === 0 ? (
          <div
            className={cn(
              "flex h-full min-h-[220px] flex-col items-center justify-center gap-2.5 rounded-lg border border-dashed py-12 text-center transition-colors",
              darkMode ? "border-slate-800 bg-slate-900/30" : "border-slate-200 bg-slate-50/50",
            )}
          >
            <div
              className={cn(
                "flex h-14 w-14 items-center justify-center rounded-full border shadow-2xs",
                darkMode ? "bg-slate-800 border-slate-700 text-slate-400" : "bg-sky-50 border-sky-100 text-brand-primary",
              )}
            >
              <Package size={26} />
            </div>
            <div>
              <p className={cn("text-sm font-bold", darkMode ? "text-slate-300" : "text-slate-700")}>
                No products found
              </p>
              <p className={cn("text-xs mt-0.5", darkMode ? "text-slate-500" : "text-slate-400")}>
                Try adjusting your search query or filters
              </p>
            </div>
          </div>
        ) : viewMode === "grid" ? (
          <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 gap-2 pb-2">
            {pageItems.map((p, i) => (
              <ProductCard
                key={p.id}
                product={p}
                index={i}
                inCartQty={cartQtyByProductId[p.id] || 0}
                onAdd={() => onTapProduct(p)}
                darkMode={darkMode}
              />
            ))}
          </div>
        ) : (
          <div className="space-y-2 pb-2">
            {pageItems.map((p, i) => (
              <ProductListRow
                key={p.id}
                product={p}
                index={i}
                onAdd={() => onTapProduct(p)}
                darkMode={darkMode}
              />
            ))}
          </div>
        )}
      </div>

      {filtered.length > 0 && (
        <div
          className={cn(
            "flex items-center justify-between px-1 pt-2 border-t shrink-0",
            darkMode ? "border-slate-800" : "border-slate-200/80",
          )}
        >
          <span className={cn("text-xs font-semibold tabular-nums", darkMode ? "text-slate-400" : "text-slate-600")}>
            Showing {pageItems.length} of {filtered.length} products (Page {page + 1} of {pageCount})
          </span>
          <div className="flex items-center gap-1">
            <CustomButton
              type="button"
              variant="outline"
              size="xs"
              darkMode={darkMode}
              disabled={page <= 0}
              onClick={() => setPage((p) => Math.max(0, p - 1))}
              leftIcon={<ChevronLeft size={13} />}
              className="!h-7 !px-2.5 !rounded-md text-xs font-semibold cursor-pointer"
            >
              Prev
            </CustomButton>
            {(() => {
              const current = page + 1;
              const items: Array<number | "left-dots" | "right-dots"> = [];
              if (pageCount <= 7) {
                for (let i = 1; i <= pageCount; i++) items.push(i);
              } else {
                items.push(1);
                if (current > 3) items.push("left-dots");
                const start = Math.max(2, current - 1);
                const end = Math.min(pageCount - 1, current + 1);
                for (let i = start; i <= end; i++) items.push(i);
                if (current < pageCount - 2) items.push("right-dots");
                items.push(pageCount);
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
                    onClick={() => setPage(entry - 1)}
                    className={cn(
                      "min-w-7 h-7 px-1.5 rounded-md text-xs font-semibold tabular-nums transition-colors cursor-pointer flex items-center justify-center",
                      current === entry
                        ? "bg-brand-primary text-white shadow-xs"
                        : darkMode
                          ? "bg-slate-800 border border-slate-700 text-slate-300 hover:bg-slate-700"
                          : "bg-white border border-slate-200 text-slate-700 hover:bg-blue-50 hover:text-brand-primary hover:border-brand-primary/50",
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
              disabled={page >= pageCount - 1}
              onClick={() => setPage((p) => Math.min(pageCount - 1, p + 1))}
              rightIcon={<ChevronRight size={13} />}
              className="!h-7 !px-2.5 !rounded-md text-xs font-semibold cursor-pointer"
            >
              Next
            </CustomButton>
          </div>
        </div>
      )}
    </div>
  );
}

function ProductCard({
  product,
  inCartQty = 0,
  onAdd,
  darkMode = false,
}: {
  product: RegisterProduct;
  index?: number;
  inCartQty?: number;
  onAdd: () => void;
  darkMode?: boolean;
}) {
  const stock = product.stockQty !== undefined ? Number(product.stockQty) : 0;
  const outOfStock = stock <= 0;
  const resolvedImg = resolveWholesaleProductImage(product.name, product.imageUrl);

  return (
    <div
      onClick={() => !outOfStock && onAdd()}
      className={cn(
        "group relative flex flex-col border rounded-lg cursor-pointer overflow-hidden transition-all duration-150 shadow-xs",
        darkMode ? "bg-slate-800" : "bg-white",
        outOfStock
          ? "border-slate-200 opacity-55 cursor-not-allowed"
          : inCartQty > 0
            ? "border-brand-primary ring-2 ring-brand-primary/30 shadow-sm"
            : darkMode
              ? "border-slate-700 hover:border-brand-primary"
              : "border-slate-200/90 hover:border-brand-primary hover:shadow-md",
      )}
    >
      {/* Compact Product Image Stage (16:10 exact match to Retail POS) */}
      <div
        className={cn(
          "w-full aspect-[16/10] flex items-center justify-center relative overflow-hidden shrink-0 border-b",
          darkMode ? "bg-slate-900 border-slate-700" : "bg-sky-50/60 border-slate-100",
        )}
      >
        <span
          className={cn(
            "absolute top-1.5 left-1.5 text-[9px] font-bold px-1.5 py-0.5 rounded z-10 shadow-2xs tabular-nums",
            outOfStock
              ? "bg-rose-600 text-white"
              : stock <= 5
                ? "bg-amber-500 text-white"
                : "bg-emerald-600/90 text-white",
          )}
        >
          {outOfStock ? "Out" : `${stock}`}
        </span>
        {inCartQty > 0 && (
          <span className="absolute top-1.5 right-1.5 min-w-5 h-5 px-1 rounded-full bg-brand-gradient text-white flex items-center justify-center text-[10px] font-bold tabular-nums z-10 ring-2 ring-white shadow-xs">
            {inCartQty}
          </span>
        )}
        {resolvedImg ? (
          <>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={resolvedImg}
              alt={product.name}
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
              className={cn(
                "w-full h-full flex-col items-center justify-center",
                darkMode ? "bg-slate-900" : "bg-sky-50/70",
              )}
            >
              <ShoppingBag size={18} className="text-brand-primary" />
            </div>
          </>
        ) : (
          <div
            className={cn(
              "w-full h-full flex flex-col items-center justify-center",
              darkMode ? "bg-slate-900" : "bg-sky-50/70",
            )}
          >
            <ShoppingBag size={18} className="text-brand-primary" />
          </div>
        )}
      </div>

      {/* Compact Card Info */}
      <div className={cn("px-2 py-1.5 flex-1 flex flex-col justify-between", darkMode ? "bg-slate-800" : "bg-white")}>
        <p
          className={cn(
            "text-[11px] font-semibold truncate leading-tight transition-colors",
            darkMode ? "text-slate-100 group-hover:text-sky-400" : "text-slate-800 group-hover:text-brand-primary",
          )}
          title={product.name}
        >
          {product.name}
        </p>
        <span className="text-[9.5px] text-slate-400 font-mono truncate mt-0.5">
          {product.sku}
        </span>
      </div>

      {/* Compact Card Price Footer */}
      <div
        className={cn(
          "px-2 py-1.5 flex items-center justify-between gap-1 border-t",
          darkMode ? "bg-slate-900/70 border-slate-700" : "bg-sky-50/80 border-sky-100",
        )}
      >
        <span className="text-xs font-bold text-brand-primary tabular-nums truncate">
          {fmt(product.sellingPrice)}
        </span>
        {!outOfStock && (
          <CustomButton
            type="button"
            variant="primary"
            size="xs"
            onClick={(e) => {
              e.stopPropagation();
              onAdd();
            }}
            className="!w-6 !h-6 !p-0 !min-w-0 !rounded flex items-center justify-center shrink-0 cursor-pointer shadow-brand-button"
            title="Add to Order"
          >
            <Plus size={13} className="stroke-[2.5]" />
          </CustomButton>
        )}
      </div>
    </div>
  );
}

function ProductListRow({
  product,
  onAdd,
  darkMode = false,
}: {
  product: RegisterProduct;
  index?: number;
  onAdd: () => void;
  darkMode?: boolean;
}) {
  const status = stockStatus(product.stockQty);
  const disabled = (product.stockQty ?? 0) <= 0;
  const darkText = "#10213D";
  const src = resolveWholesaleProductImage(product.name, product.imageUrl);

  return (
    <div
      className={cn(
        "flex items-center gap-3 rounded-lg border px-3.5 py-2 transition-all cursor-pointer",
        darkMode
          ? "border-slate-700 bg-slate-800 hover:border-brand-primary hover:shadow-md"
          : "border-slate-200 bg-white hover:border-brand-primary hover:shadow-sm",
        disabled && "opacity-55 cursor-not-allowed",
      )}
      onClick={() => !disabled && onAdd()}
    >
      <div
        className={cn(
          "flex h-12 w-14 shrink-0 items-center justify-center overflow-hidden rounded-md border",
          darkMode ? "bg-slate-900 border-slate-700" : "bg-sky-50/60 border-slate-100",
        )}
      >
        {src ? (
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
              className="h-full w-full object-cover"
            />
            <div style={{ display: "none" }} className="h-full w-full items-center justify-center">
              <ShoppingBag size={18} className="text-brand-primary" />
            </div>
          </>
        ) : (
          <ShoppingBag size={18} className="text-brand-primary" />
        )}
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <h3
            className={cn("truncate text-[13px] font-bold", darkMode ? "text-slate-100" : "")}
            style={darkMode ? undefined : { color: darkText }}
          >
            {product.name}
          </h3>
          <CustomBadge tone={status.tone} className="!py-0.5 !text-[9px] !font-bold">
            <span className={cn("mr-1 inline-block h-1 w-1 rounded-full", status.dot)} />
            {status.label}
          </CustomBadge>
        </div>
        <p
          className={cn("text-[11px] font-mono mt-0.5", darkMode ? "text-slate-400" : "text-slate-400")}
        >
          {product.sku}
        </p>
      </div>
      <p className="text-[14px] font-extrabold tabular-nums text-brand-primary">
        {fmt(product.sellingPrice)}
      </p>
      <CustomButton
        type="button"
        variant="primary"
        size="xs"
        disabled={disabled}
        onClick={(e) => { e.stopPropagation(); onAdd(); }}
        className="!w-8 !h-8 !p-0 !min-w-0 !rounded-md flex items-center justify-center shrink-0 cursor-pointer shadow-brand-button"
        title="Add to Order"
      >
        <Plus size={15} className="stroke-[2.5]" />
      </CustomButton>
    </div>
  );
}

