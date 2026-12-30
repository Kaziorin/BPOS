"use client";

import type { ReactElement, RefObject } from "react";
import { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Sun,
  Moon,
  Maximize,
  Minimize,
  TrendingUp,
  ShoppingBag,
  Truck,
  Users,
  ClipboardList,
  AlertTriangle,
  Search,
  ScanLine,
  Zap,
  ChevronDown,
  FileText,
  Warehouse,
  CreditCard,
  Percent,
  X,
  Clock,
  User,
  type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/cn";
import { CustomBadge, CustomButton, CustomStatCard } from "@/components/custom";
import { PosBrandLogo } from "@/components/pos/PosBrandLogo";
import { LanguageToggle } from "@/lib/i18n";
import type { StatTone } from "@/components/custom/CustomStatCard";
import type { WsCustomerProfile, WsStats } from "./wholesale-pos-types";
import { getActiveIntlLocale, getCurrencySymbol } from "@/lib/format";

function fmt(n: number) {
  return `${getCurrencySymbol()}${n.toLocaleString(getActiveIntlLocale(), { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

interface WholesalePOSHeaderProps {
  orderNo: string;
  customer: WsCustomerProfile;
  stats: WsStats;
  search?: string;
  setSearch?: (v: string) => void;
  searchRef?: RefObject<HTMLInputElement | null>;
  onQuickAction?: (id: string) => void;
  cashierName?: string;
  online?: boolean;
  darkMode?: boolean;
  isFullscreen?: boolean;
  onToggleDarkMode?: () => void;
  onToggleFullscreen?: () => void;
  onSelectCustomer?: () => void;
  onOpenSettings?: () => void;
}

const HEADER_QUICK_ACTIONS = [
  { id: "sales", label: "Sales Orders", Icon: FileText },
  { id: "warehouse", label: "Warehouse Inventory", Icon: Warehouse },
  { id: "credit", label: "Customer Credit", Icon: CreditCard },
  { id: "delivery", label: "Deliveries", Icon: Truck },
  { id: "commission", label: "Commissions", Icon: Percent },
];

export function WholesalePOSHeader({
  stats,
  search = "",
  setSearch,
  searchRef,
  onQuickAction,
  cashierName = "Staff",
  online = true,
  darkMode = false,
  isFullscreen = false,
  onToggleDarkMode,
  onToggleFullscreen,
  onSelectCustomer,
}: WholesalePOSHeaderProps): ReactElement {
  const [now, setNow] = useState(() => new Date());
  const [quickOpen, setQuickOpen] = useState(false);

  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(t);
  }, []);

  const timeStr = now.toLocaleTimeString(getActiveIntlLocale(), {
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  });
  const dateStr = now.toLocaleDateString(getActiveIntlLocale(), {
    weekday: "short",
    month: "short",
    day: "numeric",
  });

  const metricCards: { label: string; value: string; Icon: LucideIcon; tone: StatTone }[] = [
    { label: "Today's Sales", value: fmt(stats.todaysSales), Icon: TrendingUp, tone: "blue" },
    { label: "Orders", value: String(stats.orders), Icon: ShoppingBag, tone: "blue" },
    { label: "Delivery", value: String(stats.delivery), Icon: Truck, tone: "blue" },
    { label: "Customers", value: String(stats.customers), Icon: Users, tone: "violet" },
    { label: "Pending Orders", value: String(stats.pendingOrders), Icon: ClipboardList, tone: "amber" },
    { label: "Low Stock Alerts", value: String(stats.lowStockAlerts), Icon: AlertTriangle, tone: "red" },
  ];

  return (
    <div className="shrink-0">
      {/* ── 1. TOP HEADER BAR (Retail POS layout, Wholesale Blue theme) ── */}
      <header
        className={cn(
          "flex items-center justify-between px-4 py-2 border-b z-30 shrink-0 shadow-xs",
          darkMode ? "bg-slate-900 border-slate-800" : "bg-white border-slate-200",
        )}
      >
        {/* Left Branding & Navigation */}
        <div className="flex items-center gap-2.5 h-9 shrink-0">
          <Link
            href="/wholesale"
            title="Back to Wholesale Hub"
            className={cn(
              "w-9 h-9 rounded-sm border flex items-center justify-center shadow-xs transition-all duration-150 active:scale-95 cursor-pointer shrink-0",
              darkMode
                ? "border-slate-700 bg-slate-800 text-slate-300 hover:bg-slate-700 hover:text-white"
                : "border-slate-200 bg-white hover:bg-blue-50 hover:text-brand-primary text-gray-600",
            )}
          >
            <ArrowLeft size={17} />
          </Link>
          <PosBrandLogo
            label="Wholesale POS"
            variant={darkMode ? "white" : "blue"}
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
              type="text"
              value={search}
              onChange={(e) => setSearch?.(e.target.value)}
              placeholder="Search product or scan barcode..."
              className={cn(
                "w-full h-9 pl-9 pr-14 rounded-lg border text-xs transition-all focus:outline-none focus:ring-2 focus:ring-brand-primary/20 focus:border-brand-primary",
                darkMode
                  ? "bg-slate-800 border-slate-700 text-slate-100 placeholder-slate-500 focus:bg-slate-800"
                  : "bg-slate-50 border-slate-200 text-slate-700 placeholder-slate-400 focus:bg-white",
              )}
            />
            <div className="absolute right-2.5 flex items-center gap-1">
              {search && (
                <button
                  type="button"
                  onClick={() => setSearch?.("")}
                  className="p-1 rounded text-slate-400 hover:text-slate-600 cursor-pointer"
                  title="Clear search"
                >
                  <X size={13} />
                </button>
              )}
              <button
                type="button"
                onClick={() => searchRef?.current?.focus()}
                title="Barcode Scanner Mode"
                className="p-1 text-slate-400 hover:text-brand-primary transition-transform active:scale-90 cursor-pointer"
              >
                <ScanLine size={14} />
              </button>
            </div>
          </div>
        </div>

        {/* Right Actions & Operator */}
        <div className="flex items-center gap-2 h-9 shrink-0">
          <LanguageToggle />

          {/* Dark Mode Toggle */}
          <button
            type="button"
            onClick={onToggleDarkMode}
            title={darkMode ? "Switch to light mode" : "Switch to dark mode"}
            className={cn(
              "w-9 h-9 rounded-lg border flex items-center justify-center transition-colors active:scale-95 cursor-pointer shrink-0",
              darkMode
                ? "border-slate-700 bg-slate-800 text-amber-400 hover:bg-slate-700"
                : "border-slate-200 bg-white hover:bg-slate-50 text-slate-600",
            )}
          >
            {darkMode ? <Sun size={15} /> : <Moon size={15} />}
          </button>

          {/* Fullscreen Button */}
          {onToggleFullscreen && (
            <button
              type="button"
              onClick={onToggleFullscreen}
              title={isFullscreen ? "Exit Fullscreen (F)" : "Fullscreen (F)"}
              className={cn(
                "w-9 h-9 rounded-lg border flex items-center justify-center transition-colors active:scale-95 cursor-pointer shrink-0",
                darkMode
                  ? "border-slate-700 bg-slate-800 text-slate-200 hover:bg-slate-700"
                  : "border-slate-200 bg-white hover:bg-slate-50 text-slate-600",
              )}
            >
              {isFullscreen ? <Minimize size={16} /> : <Maximize size={16} />}
            </button>
          )}

          {/* Quick Actions CustomButton */}
          {onQuickAction && (
            <div className="relative">
              <CustomButton
                type="button"
                variant="primary"
                size="sm"
                onClick={() => setQuickOpen((v) => !v)}
                leftIcon={<Zap size={14} />}
                rightIcon={<ChevronDown size={13} />}
                className="rounded-lg !px-3.5 cursor-pointer"
              >
                Quick Actions
              </CustomButton>
              {quickOpen && (
                <>
                  <div className="fixed inset-0 z-30" onClick={() => setQuickOpen(false)} />
                  <div
                    className={cn(
                      "absolute right-0 mt-1.5 w-52 rounded-lg border shadow-xl p-1.5 z-40",
                      darkMode ? "bg-slate-900 border-slate-700" : "bg-white border-slate-200",
                    )}
                  >
                    {HEADER_QUICK_ACTIONS.map((qa) => (
                      <button
                        key={qa.id}
                        type="button"
                        onClick={() => {
                          setQuickOpen(false);
                          onQuickAction(qa.id);
                        }}
                        className={cn(
                          "w-full flex items-center gap-2 px-2.5 py-2 rounded-md text-xs font-semibold transition cursor-pointer",
                          darkMode
                            ? "text-slate-200 hover:bg-slate-800"
                            : "text-slate-700 hover:bg-blue-50 hover:text-brand-primary",
                        )}
                      >
                        <qa.Icon size={14} className="text-brand-primary" />
                        <span>{qa.label}</span>
                      </button>
                    ))}
                  </div>
                </>
              )}
            </div>
          )}

          {/* Date & Time */}
          <div
            className={cn(
              "hidden lg:flex items-center gap-2.5 h-9 px-3 rounded-lg border shadow-2xs shrink-0",
              darkMode ? "border-slate-700 bg-slate-800 text-slate-300" : "border-slate-200 bg-white text-slate-600",
            )}
          >
            <div
              className={cn(
                "w-6 h-6 rounded-md flex items-center justify-center shrink-0",
                darkMode ? "bg-slate-700 text-sky-400" : "bg-blue-50 text-brand-primary",
              )}
            >
              <Clock size={13} strokeWidth={2.3} />
            </div>
            <div className="flex flex-col leading-none gap-0.5">
              <span className={cn("font-extrabold text-[12.5px] tabular-nums tracking-tight", darkMode ? "text-slate-100" : "text-slate-900")}>
                {timeStr}
              </span>
              <span className={cn("text-[10px] font-semibold tabular-nums", darkMode ? "text-slate-400" : "text-slate-500")}>
                {dateStr}
              </span>
            </div>
          </div>

          {/* Cashier / Customer Selector */}
          <button
            type="button"
            onClick={onSelectCustomer}
            title="Select Wholesale Customer"
            className={cn(
              "flex items-center gap-2 h-9 px-3 rounded-lg border transition-colors cursor-pointer shrink-0",
              darkMode
                ? "border-slate-700 bg-slate-800 hover:bg-slate-700 text-slate-200"
                : "border-slate-200 bg-white hover:bg-slate-50 text-slate-700",
            )}
          >
            <div className="w-6 h-6 rounded-full bg-slate-900 text-white flex items-center justify-center shrink-0">
              <User size={12} />
            </div>
            <div className="flex flex-col leading-none text-left">
              <span className="text-[10px] text-slate-400 font-medium">Cashier</span>
              <span className={cn("text-xs font-semibold hidden sm:block truncate max-w-[115px]", darkMode ? "text-slate-100" : "text-slate-700")}>
                {cashierName}
              </span>
            </div>
            <ChevronDown size={11} className="text-slate-400" />
          </button>

          {/* Status Badge */}
          <div
            className={cn(
              "flex items-center gap-1.5 h-9 px-3 rounded-lg text-xs font-semibold border shrink-0",
              online
                ? "bg-emerald-50/80 text-emerald-700 border-emerald-200"
                : "bg-rose-50/80 text-rose-700 border-rose-200",
            )}
          >
            <span className={cn("w-2 h-2 rounded-full", online ? "bg-emerald-500" : "bg-rose-500")} />
            <span>{online ? "Online" : "Offline"}</span>
          </div>
        </div>
      </header>

      {/* ── 2. METRICS & INSIGHTS BAR (matching Retail POS strip) ── */}
      <div
        className={cn(
          "flex items-center gap-2.5 px-3.5 py-2 border-b shrink-0 w-full overflow-x-auto no-scrollbar",
          darkMode ? "bg-slate-900/60 border-slate-800" : "bg-slate-50/70 border-slate-200",
        )}
      >
        {metricCards.map((m, idx) => {
          const cardStyles = [
            { card: "border-sky-200 bg-sky-50/80", icon: "bg-sky-600 text-white", label: "text-sky-800/80" },
            { card: "border-blue-200 bg-blue-50/70", icon: "bg-blue-600 text-white", label: "text-blue-800/80" },
            { card: "border-amber-200 bg-amber-50/75", icon: "bg-amber-500 text-white", label: "text-amber-800/80" },
            { card: "border-emerald-200 bg-emerald-50/75", icon: "bg-emerald-600 text-white", label: "text-emerald-800/80" },
            { card: "border-cyan-200 bg-cyan-50/75", icon: "bg-cyan-600 text-white", label: "text-cyan-800/80" },
            { card: "border-rose-200 bg-rose-50/80", icon: "bg-rose-600 text-white", label: "text-rose-800/80" },
          ];
          const style = cardStyles[idx % cardStyles.length];
          const isLowStockCard = idx === 5;
          return (
            <div
              key={m.label}
              className={cn(
                "flex items-center gap-2.5 h-12 px-3 rounded-md border flex-1 min-w-[125px] shadow-2xs",
                darkMode ? "border-slate-700/80 bg-slate-900/80" : style.card,
              )}
            >
              <div
                className={cn(
                  "p-1.5 rounded-md shrink-0 shadow-xs",
                  darkMode ? "bg-slate-800 text-sky-400" : style.icon,
                )}
              >
                <m.Icon size={15} />
              </div>
              <div className="leading-tight min-w-0">
                <p className={cn("text-[11px] font-medium truncate", darkMode ? "text-slate-400" : style.label)}>
                  {m.label}
                </p>
                {isLowStockCard ? (
                  <div className="flex items-center gap-1.5">
                    <span className={cn("text-sm font-bold tabular-nums truncate", darkMode ? "text-rose-400" : "text-rose-700")}>
                      {m.value}
                    </span>
                    <span className="text-[10px] font-semibold text-rose-600 bg-rose-100 px-1.5 py-0.2 rounded">Low</span>
                  </div>
                ) : (
                  <span className={cn("text-sm font-bold tabular-nums truncate block", darkMode ? "text-slate-100" : "text-slate-900")}>
                    {m.value}
                  </span>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function Divider({ darkMode }: { darkMode?: boolean }) {
  return (
    <div
      className={cn("mx-1 hidden h-9 w-px shrink-0 sm:block", darkMode ? "bg-slate-700" : "bg-slate-200/80")}
      aria-hidden
    />
  );
}

function Metric({
  label,
  value,
  valueClass,
  darkMode,
}: {
  label: string;
  value: string;
  valueClass: string;
  darkMode?: boolean;
}) {
  return (
    <div className="hidden min-w-[108px] shrink-0 px-3 sm:block lg:px-4">
      <p className={cn("text-[10px] font-semibold leading-none", darkMode ? "text-slate-400" : "text-slate-400")}>
        {label}
      </p>
      <p className={`mt-1.5 text-[14px] font-bold leading-none tabular-nums ${valueClass}`}>{value}</p>
    </div>
  );
}
