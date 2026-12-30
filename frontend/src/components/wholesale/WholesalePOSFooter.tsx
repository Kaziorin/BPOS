"use client";

import {
  UserPlus,
  PauseCircle,
  History,
  FileText,
  ArrowLeftRight,
  Receipt,
  Warehouse,
  Truck,
  CreditCard,
  Percent,
  ClipboardList,
} from "lucide-react";
import { cn } from "@/lib/cn";
import { assetUrl } from "@/lib/assets";
import type { WsStats } from "./wholesale-pos-types";
import { getActiveIntlLocale, getCurrencySymbol } from "@/lib/format";

const MODULE_CARDS = [
  { id: "sales", label: "Sales Orders", sub: "B2B Orders", href: "/sales/orders", Icon: ClipboardList, cardCls: "border-sky-200 bg-sky-50/70", iconCls: "bg-sky-500 text-white" },
  { id: "warehouse", label: "Warehouse", sub: "Stock & Batches", href: "/inventory", Icon: Warehouse, cardCls: "border-blue-200 bg-blue-50/70", iconCls: "bg-blue-600 text-white" },
  { id: "credit", label: "Credit & Aging", sub: "B2B Receivables", href: "/credit", Icon: CreditCard, cardCls: "border-emerald-200 bg-emerald-50/70", iconCls: "bg-emerald-500 text-white" },
  { id: "delivery", label: "Deliveries", sub: "Dispatch & Fleet", href: "/delivery", Icon: Truck, cardCls: "border-amber-200 bg-amber-50/70", iconCls: "bg-amber-500 text-white" },
  { id: "commission", label: "Commissions", sub: "Rep Incentives", href: "/commission", Icon: Percent, cardCls: "border-cyan-200 bg-cyan-50/70", iconCls: "bg-cyan-600 text-white" },
  { id: "quotations", label: "Quotations", sub: "Price Quotes", href: "/sales/quotations", Icon: FileText, cardCls: "border-indigo-200 bg-indigo-50/70", iconCls: "bg-indigo-600 text-white" },
];

const UTILITY_ACTIONS = [
  { id: "customer", label: "Add Customer", Icon: UserPlus },
  { id: "hold", label: "Hold Order", Icon: PauseCircle },
  { id: "recent", label: "Recent Orders", Icon: History },
  { id: "quotations", label: "Quotations", Icon: FileText },
  { id: "transfer", label: "Stock Transfer", Icon: ArrowLeftRight },
  { id: "history", label: "Sales History", Icon: Receipt },
];

interface WholesalePOSFooterProps {
  warehouseName: string;
  salesRepName: string;
  salesRepId?: string;
  deliveryDate: string;
  deliveryMethod: string;
  paymentTerm: string;
  commission: number;
  stats?: WsStats;
  onUtility?: (id: string) => void;
  onHold: () => void;
  darkMode?: boolean;
}

function fmt(n: number) {
  return `${getCurrencySymbol()}${n.toLocaleString(getActiveIntlLocale(), { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export function WholesalePOSFooter({
  warehouseName,
  salesRepName,
  paymentTerm,
  stats,
  onUtility,
  onHold,
  darkMode = false,
}: WholesalePOSFooterProps) {
  return (
    <div className="shrink-0 flex flex-col md:flex-row gap-2.5 items-stretch">
      {/* Left: 2-row Module Cards + Utility Actions (matches Retail POS bottom-left) */}
      <div className="flex-1 min-w-0 flex flex-col gap-1.5">
        <div className="grid grid-cols-3 lg:grid-cols-6 gap-1.5">
          {MODULE_CARDS.map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => window.open(assetUrl(m.href), "_blank")}
              className={cn(
                "flex items-center gap-2 rounded-lg border px-2.5 py-1.5 text-left transition-all cursor-pointer hover:shadow-sm",
                darkMode
                  ? "border-slate-700 bg-slate-900/80 hover:border-brand-primary"
                  : m.cardCls,
              )}
            >
              <div className={cn("flex h-7 w-7 shrink-0 items-center justify-center rounded-md shadow-2xs", m.iconCls)}>
                <m.Icon size={14} />
              </div>
              <div className="min-w-0">
                <p className={cn("text-[11px] font-bold truncate leading-tight", darkMode ? "text-slate-100" : "text-slate-800")}>
                  {m.label}
                </p>
                <p className={cn("text-[9.5px] truncate leading-tight", darkMode ? "text-slate-400" : "text-slate-500")}>
                  {m.sub}
                </p>
              </div>
            </button>
          ))}
        </div>

        <div
          className={cn(
            "flex items-center justify-between gap-1.5 rounded-lg border px-2 py-1.5 overflow-x-auto no-scrollbar",
            darkMode ? "border-slate-700 bg-slate-900/80" : "border-slate-200 bg-white shadow-2xs",
          )}
        >
          <div className="flex items-center gap-1.5 flex-1 min-w-0">
            {UTILITY_ACTIONS.map((a) => (
              <button
                key={a.id}
                type="button"
                onClick={() => {
                  if (a.id === "hold") onHold();
                  else onUtility?.(a.id);
                }}
                className={cn(
                  "flex h-7 flex-1 min-w-[95px] items-center justify-center gap-1.5 rounded-md border px-2 text-[11px] font-semibold transition cursor-pointer",
                  darkMode
                    ? "border-slate-700 bg-slate-800 text-slate-200 hover:bg-slate-700"
                    : "border-slate-200/80 bg-slate-50/70 text-slate-700 hover:border-brand-primary/50 hover:bg-blue-50/70 hover:text-brand-primary",
                )}
              >
                <a.Icon size={12} className="text-brand-primary shrink-0" />
                <span className="truncate">{a.label}</span>
              </button>
            ))}
          </div>
          <div className={cn("hidden xl:flex items-center gap-2 pl-2 border-l text-[10px] font-semibold shrink-0", darkMode ? "border-slate-700 text-slate-400" : "border-slate-200 text-slate-500")}>
            <span>{warehouseName}</span>
            <span>·</span>
            <span>{salesRepName}</span>
            <span>·</span>
            <span className="text-brand-primary font-bold">{paymentTerm}</span>
          </div>
        </div>
      </div>

      {/* Right: Today's Summary (matches Retail POS bottom-right) */}
      <div
        className={cn(
          "w-full md:w-[380px] lg:w-[420px] xl:w-[460px] shrink-0 rounded-lg border px-3 py-2 flex flex-col justify-between",
          darkMode ? "border-slate-700 bg-slate-900/80" : "border-slate-200 bg-white shadow-2xs",
        )}
      >
        <div className="flex items-center justify-between mb-1.5">
          <span className={cn("text-[11px] font-bold flex items-center gap-1.5", darkMode ? "text-slate-200" : "text-slate-700")}>
            Today&apos;s summary
          </span>
          <span className="px-2 py-0.5 rounded-full text-[9px] font-bold bg-blue-50 text-brand-primary border border-blue-200/80">
            Live
          </span>
        </div>
        <div className="grid grid-cols-4 gap-1.5">
          {[
            { label: "Sales", value: fmt(stats?.todaysSales ?? 0), cls: "border-sky-200/80 bg-sky-50/50" },
            { label: "Orders", value: String(stats?.orders ?? 0), cls: "border-blue-200/80 bg-blue-50/50" },
            { label: "Delivery", value: String(stats?.delivery ?? 0), cls: "border-amber-200/80 bg-amber-50/50" },
            { label: "Pending", value: String(stats?.pendingOrders ?? 0), cls: "border-emerald-200/80 bg-emerald-50/50" },
          ].map((s) => (
            <div
              key={s.label}
              className={cn(
                "rounded-md border px-2 py-1 text-center",
                darkMode ? "border-slate-700 bg-slate-800/70" : s.cls,
              )}
            >
              <p className={cn("text-[9px] font-semibold", darkMode ? "text-slate-400" : "text-slate-500")}>{s.label}</p>
              <p className={cn("text-[11px] font-extrabold tabular-nums truncate", darkMode ? "text-slate-100" : "text-slate-800")}>
                {s.value}
              </p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

