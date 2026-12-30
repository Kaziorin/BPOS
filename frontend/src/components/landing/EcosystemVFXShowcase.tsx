"use client";

import React, { useEffect, useState } from "react";
import { assetUrl } from "@/lib/assets";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import { QRCodeSVG } from "qrcode.react";
import {
  ArrowRight,
  Barcode,
  Bluetooth,
  CheckCircle2,
  ChefHat,
  Clock,
  Coffee,
  Flame,
  IceCream,
  Monitor,
  Printer,
  QrCode,
  Receipt,
  Smartphone,
  TrendingUp,
  Tv,
  UtensilsCrossed,
  Wifi,
  WifiOff,
  Wine,
  type LucideIcon,
} from "lucide-react";
import { ERP_MODULE_SUITES } from "@/components/marketing/marketing-data";
import { getCurrencySymbol } from "@/lib/format";

type SyncStage = 0 | 1 | 2;

const SYNC_STAGES: {
  id: SyncStage;
  kotStatus: "QUEUED" | "PREPARING" | "READY";
  kotProgress: number;
  customerTitle: string;
  customerSubtitle: string;
  paid: boolean;
}[] = [
  {
    id: 0,
    kotStatus: "QUEUED",
    kotProgress: 30,
    customerTitle: "Scanning items at Counter 01",
    customerSubtitle: "Scan QR to pay via bKash or Nagad",
    paid: false,
  },
  {
    id: 1,
    kotStatus: "PREPARING",
    kotProgress: 70,
    customerTitle: "Preparing in kitchen and grill",
    customerSubtitle: "Chef station active, estimated 06m",
    paid: false,
  },
  {
    id: 2,
    kotStatus: "READY",
    kotProgress: 100,
    customerTitle: "Order ready, payment confirmed",
    customerSubtitle: "Thank you for choosing SalePay",
    paid: true,
  },
];

const CUSTOMER_LINES: { name: string; qty: string; price: string; icon: LucideIcon }[] = [
  { name: "Smoked Chicken Platter", qty: "2×", price: `${getCurrencySymbol()}2,140`, icon: UtensilsCrossed },
  { name: "Beef Tehari Royal", qty: "1×", price: `${getCurrencySymbol()}550`, icon: ChefHat },
  { name: "Iced Caramel Latte", qty: "2×", price: `${getCurrencySymbol()}680`, icon: Coffee },
];

interface MobilePosSpec {
  id: string;
  title: string;
  subtitle: string;
  imageSrc: string;
  accent: string;
}

const MOBILE_POS_SCREENS: MobilePosSpec[] = [
  {
    id: "mobile-retail-pos",
    title: "Retail Mobile POS",
    subtitle: "Barcode Cart & Instant Drawer",
    imageSrc: "/pos-screens/mobile/retail.jpg",
    accent: "#0284c7",
  },
  {
    id: "mobile-restaurant-pos",
    title: "Restaurant Mobile POS",
    subtitle: "Table Orders & KOT Fire",
    imageSrc: "/pos-screens/mobile/restaurant.jpg",
    accent: "#ea580c",
  },
  {
    id: "mobile-pharmacy-pos",
    title: "Pharmacy Mobile POS",
    subtitle: "FEFO Batch & Rx Checkout",
    imageSrc: "/pos-screens/mobile/pharmacy.jpg",
    accent: "#0891b2",
  },
  {
    id: "mobile-grocery-pos",
    title: "Grocery Mobile POS",
    subtitle: "Produce Scale & Quick Cart",
    imageSrc: "/pos-screens/mobile/grocery.jpg",
    accent: "#059669",
  },
  {
    id: "mobile-wholesaler-pos",
    title: "Wholesaler Mobile POS",
    subtitle: "Carton Tiers & B2B Invoice",
    imageSrc: "/pos-screens/mobile/wholesaler.jpg",
    accent: "#2563eb",
  },
];

const MOBILE_POS_FEATURES = [
  {
    icon: Bluetooth,
    title: "Bluetooth 80mm & 58mm Print",
    desc: "Pair portable thermal printers for instant counter or field receipts.",
  },
  {
    icon: WifiOff,
    title: "Pocket Offline Queue",
    desc: "Keep billing inside basements or markets with automatic cloud sync.",
  },
  {
    icon: Barcode,
    title: "Camera & USB Barcode Scan",
    desc: "Rapid product scanning and SKU search directly from phone or tablet.",
  },
  {
    icon: Receipt,
    title: "Live Sales History & EN / বাংলা",
    desc: "Switch UI between English and বাংলা and reprint live receipts anytime.",
  },
];

function MobilePhoneFrame({
  screen,
  variant,
  onClick,
}: {
  screen: MobilePosSpec;
  variant: "center" | "side";
  onClick?: () => void;
}) {
  const isCenter = variant === "center";

  return (
    <div
      onClick={onClick}
      role={onClick ? "button" : undefined}
      tabIndex={onClick ? 0 : undefined}
      onKeyDown={
        onClick
          ? (e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                onClick();
              }
            }
          : undefined
      }
      aria-label={onClick ? `Preview ${screen.title}` : undefined}
      className={`rounded-[2rem] border-[6px] bg-slate-900 overflow-hidden transition-opacity ${
        isCenter
          ? "w-[235px] sm:w-[268px] border-slate-800 shadow-[0_28px_60px_-16px_rgba(15,23,42,0.28)]"
          : "w-[185px] lg:w-[205px] border-slate-300 opacity-80 scale-90 shadow-md hover:opacity-100 cursor-pointer"
      }`}
    >
      <div className="relative aspect-[9/20] w-full bg-white overflow-hidden">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={assetUrl(screen.imageSrc)}
          alt={`${screen.title} — ${screen.subtitle}`}
          className="h-full w-full object-cover object-top block select-none"
          loading="eager"
          decoding="async"
        />
        <div
          className="pointer-events-none absolute inset-0 ring-1 ring-inset ring-black/5"
          aria-hidden
        />
      </div>
    </div>
  );
}

type SuiteWorkspaceMeta = {
  breadcrumb: string;
  branch: string;
  statusTag: string;
  kpis: { label: string; value: string; note: string; positive?: boolean }[];
};

const SUITE_WORKSPACE_META: Record<string, SuiteWorkspaceMeta> = {
  "pos-suite": {
    breadcrumb: "Point of Sale / Counter Fleet",
    branch: "Dhaka Flagship",
    statusTag: "Shift #04 Active",
    kpis: [
      { label: "Today's Counter Sales", value: `${getCurrencySymbol()}1,02,790`, note: "+18.4% vs yesterday", positive: true },
      { label: "Completed Bills", value: "144", note: "Avg checkout 14s" },
      { label: "Offline Queue", value: "0 Pending", note: "IndexedDB synced", positive: true },
    ],
  },
  inventory: {
    breadcrumb: "Inventory / Multi-Warehouse",
    branch: "3 Locations",
    statusTag: "FEFO Active",
    kpis: [
      { label: "Stock Valuation", value: `${getCurrencySymbol()}48,60,000`, note: "Weighted avg cost" },
      { label: "Active SKUs", value: "8,420", note: "Across 3 depots" },
      { label: "Reorder Alerts", value: "14 Items", note: "Auto-PO ready" },
    ],
  },
  purchasing: {
    breadcrumb: "Purchasing / GRN & Landed Cost",
    branch: "Central Procurement",
    statusTag: "GRN #412 Posted",
    kpis: [
      { label: "Open Purchase Orders", value: "12 POs", note: "4 arriving today" },
      { label: "Monthly GRN Intake", value: `${getCurrencySymbol()}18,40,000`, note: "99.2% matched", positive: true },
      { label: "Landed Cost Variance", value: "+6.0%", note: "Freight & duty split" },
    ],
  },
  commerce: {
    breadcrumb: "Sales & CRM / B2B Credit Control",
    branch: "Wholesale Division",
    statusTag: "Limits Enforced",
    kpis: [
      { label: "Active Receivables", value: `${getCurrencySymbol()}14,20,000`, note: "42 dealer accounts" },
      { label: "EMI Collection Rate", value: "96.4%", note: "Auto-reminders on", positive: true },
      { label: "Loyalty Members", value: "6,280", note: "Gold & Silver tiers" },
    ],
  },
  accounting: {
    breadcrumb: "Accounting / Automated Journals",
    branch: "Fiscal Year 2026",
    statusTag: "Books Balanced",
    kpis: [
      { label: "Daily Net Revenue", value: `${getCurrencySymbol()}4,82,900`, note: "POS + B2B combined" },
      { label: "COGS Deducted", value: `${getCurrencySymbol()}2,94,100`, note: "Auto-posted per bill" },
      { label: "Gross Margin", value: "+39.1%", note: "Mushak VAT separated", positive: true },
    ],
  },
  analytics: {
    breadcrumb: "Analytics / Multi-Branch BI",
    branch: "All 8 Branches",
    statusTag: "Live Telemetry",
    kpis: [
      { label: "7-Day Net Revenue", value: `${getCurrencySymbol()}34,80,000`, note: "+24.8% week-on-week", positive: true },
      { label: "Avg Basket Value", value: `${getCurrencySymbol()}1,420`, note: `+${getCurrencySymbol()}115 vs last week`, positive: true },
      { label: "Connected Apps", value: "5 Native", note: "Flutter iOS & Android" },
    ],
  },
};

function SuiteLivePreviewWidget({ suiteId }: { suiteId: string }) {
  const key = SUITE_WORKSPACE_META[suiteId] ? suiteId : "pos-suite";
  const meta = SUITE_WORKSPACE_META[key];

  return (
    <div className="rounded-2xl border border-slate-200/90 bg-gradient-to-br from-[#F4F7FB] via-[#EFF4FA] to-[#E8F1FA] p-4 sm:p-6 lg:p-7">
      <div className="rounded-xl border border-slate-200/90 bg-white shadow-[0_24px_60px_-24px_rgba(15,23,42,0.18)] overflow-hidden">
        {/* Realistic Enterprise App Top Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200/80 bg-white px-4 sm:px-5 py-3">
          <div className="flex items-center gap-2 min-w-0">
            <span className="h-2.5 w-2.5 rounded-full bg-sky-600 shrink-0" />
            <span className="text-xs font-semibold text-slate-900 truncate">
              {meta.breadcrumb}
            </span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <span className="rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-medium text-slate-600">
              {meta.branch}
            </span>
            <span className="rounded-md bg-emerald-50 border border-emerald-200/80 px-2 py-0.5 text-[11px] font-semibold text-emerald-700">
              {meta.statusTag}
            </span>
          </div>
        </div>

        {/* 3-Column KPI Strip */}
        <div className="grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-slate-200/80 border-b border-slate-200/80 bg-slate-50/50">
          {meta.kpis.map((kpi) => (
            <div key={kpi.label} className="px-4 sm:px-5 py-3.5">
              <p className="text-[11px] font-medium text-slate-500">{kpi.label}</p>
              <p className="font-mono text-lg font-bold tracking-tight text-slate-950 tabular-nums mt-0.5">
                {kpi.value}
              </p>
              <p
                className={`text-[11px] mt-0.5 font-medium ${
                  kpi.positive ? "text-emerald-700" : "text-slate-500"
                }`}
              >
                {kpi.note}
              </p>
            </div>
          ))}
        </div>

        {/* Module-Specific Enterprise Screen Body */}
        <div className="p-4 sm:p-5 space-y-4">
          {key === "pos-suite" && (
            <>
              {/* Terminal Fleet Table */}
              <div className="rounded-lg border border-slate-200/80 overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200/80 bg-slate-50 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                      <th className="px-3.5 py-2 font-semibold">Terminal &amp; Vertical</th>
                      <th className="px-3 py-2 font-semibold">Cashier</th>
                      <th className="px-3 py-2 font-semibold text-right">Sales</th>
                      <th className="px-3.5 py-2 font-semibold text-right">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-xs">
                    {[
                      { code: "POS-01", vertical: "Restaurant Floor", staff: "Tariqul H.", bills: "64 bills", total: `${getCurrencySymbol()}48,250`, online: true },
                      { code: "POS-02", vertical: "Retail Checkout", staff: "Nusrat J.", bills: "42 bills", total: `${getCurrencySymbol()}31,900`, online: true },
                      { code: "POS-03", vertical: "Pharmacy Rx Desk", staff: "Mahmud R.", bills: "38 bills", total: `${getCurrencySymbol()}22,640`, online: false },
                    ].map((row) => (
                      <tr key={row.code} className="hover:bg-slate-50/70 transition-colors">
                        <td className="px-3.5 py-2.5">
                          <div className="flex items-center gap-2.5">
                            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-slate-200 bg-slate-50 text-slate-700">
                              {row.online ? <Monitor size={13} /> : <WifiOff size={13} />}
                            </span>
                            <div>
                              <p className="font-semibold text-slate-900">{row.code}</p>
                              <p className="text-[11px] text-slate-500">{row.vertical}</p>
                            </div>
                          </div>
                        </td>
                        <td className="px-3 py-2.5">
                          <p className="font-medium text-slate-800">{row.staff}</p>
                          <p className="text-[11px] text-slate-500">{row.bills}</p>
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono font-semibold tabular-nums text-slate-950 whitespace-nowrap">
                          {row.total}
                        </td>
                        <td className="px-3.5 py-2.5 text-right whitespace-nowrap">
                          <span
                            className={`inline-flex rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                              row.online
                                ? "bg-emerald-50 text-emerald-700 border border-emerald-200/80"
                                : "bg-amber-50 text-amber-700 border border-amber-200/80"
                            }`}
                          >
                            {row.online ? "Online" : "Offline"}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Split Tender & Peripherals Strip */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="rounded-lg border border-slate-200/80 bg-slate-50/60 p-3.5 space-y-2">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="font-semibold text-slate-800">Split-Tender Settlement</span>
                    <span className="font-mono text-slate-500">100% Reconciled</span>
                  </div>
                  <div className="h-2 w-full rounded-full bg-slate-200/70 overflow-hidden flex gap-0.5">
                    <div className="h-full w-[45%] bg-[#0A1628]" />
                    <div className="h-full w-[35%] bg-sky-600" />
                    <div className="h-full w-[20%] bg-emerald-500" />
                  </div>
                  <div className="flex items-center justify-between text-[10px] font-mono text-slate-600">
                    <span>Cash 45%</span>
                    <span>bKash/Nagad 35%</span>
                    <span>Card 20%</span>
                  </div>
                </div>

                <div className="rounded-lg border border-slate-200/80 bg-slate-50/60 p-3.5 flex flex-col justify-between gap-2">
                  <span className="text-[11px] font-semibold text-slate-800">
                    Connected Hardware &amp; Displays
                  </span>
                  <div className="flex flex-wrap gap-1.5 text-[10px] font-medium text-slate-700">
                    <span className="inline-flex items-center gap-1 rounded border border-slate-200 bg-white px-2 py-1">
                      <Printer size={11} className="text-sky-700" />
                      80mm Thermal
                    </span>
                    <span className="inline-flex items-center gap-1 rounded border border-slate-200 bg-white px-2 py-1">
                      <ChefHat size={11} className="text-sky-700" />
                      Kitchen KOT
                    </span>
                    <span className="inline-flex items-center gap-1 rounded border border-slate-200 bg-white px-2 py-1">
                      <Tv size={11} className="text-sky-700" />
                      Customer Screen
                    </span>
                  </div>
                </div>
              </div>
            </>
          )}

          {key === "inventory" && (
            <>
              <div className="rounded-lg border border-slate-200/80 overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200/80 bg-slate-50 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                      <th className="px-3.5 py-2 font-semibold">Warehouse Location</th>
                      <th className="px-3 py-2 font-semibold w-44">Stock Level</th>
                      <th className="px-3.5 py-2 font-semibold text-right">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-xs">
                    {[
                      { hub: "Dhaka Central Warehouse", skus: "4,820 SKUs", pct: 92, tag: "Healthy", low: false },
                      { hub: "Banani Flagship Outlet", skus: "1,490 SKUs", pct: 68, tag: "Optimal", low: false },
                      { hub: "Chattogram Regional Depot", skus: "2,110 SKUs", pct: 38, tag: "Reorder PO", low: true },
                    ].map((row) => (
                      <tr key={row.hub}>
                        <td className="px-3.5 py-2.5">
                          <p className="font-semibold text-slate-900">{row.hub}</p>
                          <p className="text-[11px] text-slate-500">{row.skus}</p>
                        </td>
                        <td className="px-3 py-2.5">
                          <div className="space-y-1">
                            <div className="flex justify-between text-[10px] font-mono text-slate-600">
                              <span>Capacity</span>
                              <span>{row.pct}%</span>
                            </div>
                            <div className="h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
                              <div
                                style={{ width: `${row.pct}%` }}
                                className={`h-full rounded-full ${row.low ? "bg-amber-500" : "bg-[#0A1628]"}`}
                              />
                            </div>
                          </div>
                        </td>
                        <td className="px-3.5 py-2.5 text-right whitespace-nowrap">
                          <span
                            className={`inline-flex rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                              row.low
                                ? "bg-amber-50 text-amber-700 border border-amber-200"
                                : "bg-emerald-50 text-emerald-700 border border-emerald-200"
                            }`}
                          >
                            {row.tag}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div className="rounded-lg border border-slate-200/80 bg-slate-50/60 p-3.5">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-slate-900">FEFO Batch #BN-204</span>
                    <span className="font-mono text-[10px] font-semibold text-sky-700 bg-sky-50 border border-sky-200 rounded px-1.5 py-0.5">
                      PICK FIRST
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-600 mt-1">
                    Napa Extend 665mg · 640 boxes · Exp Sep 2027
                  </p>
                </div>
                <div className="rounded-lg border border-slate-200/80 bg-slate-50/60 p-3.5">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-slate-900">Transfer #TR-894</span>
                    <span className="font-mono text-[10px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 rounded px-1.5 py-0.5">
                      IN TRANSIT
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-600 mt-1">
                    Central Hub → Banani Outlet · 120 units scanned
                  </p>
                </div>
              </div>
            </>
          )}

          {key === "purchasing" && (
            <>
              <div className="grid grid-cols-3 gap-2.5">
                {[
                  { step: "Step 01", title: "PO-2026-84", meta: "Approved · 480 units" },
                  { step: "Step 02", title: "GRN #412", meta: "Verified at dock" },
                  { step: "Step 03", title: "Cost Allocated", meta: `+${getCurrencySymbol()}30.00 / unit` },
                ].map((s) => (
                  <div
                    key={s.step}
                    className="rounded-lg border border-slate-200/80 bg-slate-50/70 p-3"
                  >
                    <p className="font-mono text-[10px] font-semibold uppercase text-sky-700">
                      {s.step}
                    </p>
                    <p className="text-xs font-bold text-slate-950 mt-1">{s.title}</p>
                    <p className="text-[11px] text-slate-500 mt-0.5">{s.meta}</p>
                  </div>
                ))}
              </div>

              <div className="rounded-lg border border-slate-200/80 overflow-x-auto text-xs">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200/80 bg-slate-50 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                      <th className="px-3.5 py-2 font-semibold">Landed Cost Component</th>
                      <th className="px-3 py-2 font-semibold text-right">Per Unit</th>
                      <th className="px-3.5 py-2 font-semibold text-right">Total</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    <tr>
                      <td className="px-3.5 py-2.5 font-medium text-slate-800">
                        Supplier Base Invoice (Apex Distributors)
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono text-slate-600 whitespace-nowrap">
                        {getCurrencySymbol()}500.00
                      </td>
                      <td className="px-3.5 py-2.5 text-right font-mono font-semibold text-slate-900 whitespace-nowrap">
                        {getCurrencySymbol()}2,40,000
                      </td>
                    </tr>
                    <tr>
                      <td className="px-3.5 py-2.5 font-medium text-slate-800">
                        Freight, Port Clearing &amp; Handling
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono text-slate-600 whitespace-nowrap">
                        +{getCurrencySymbol()}30.00
                      </td>
                      <td className="px-3.5 py-2.5 text-right font-mono font-semibold text-slate-900 whitespace-nowrap">
                        +{getCurrencySymbol()}14,400
                      </td>
                    </tr>
                    <tr>
                      <td className="px-3.5 py-2.5 font-medium text-slate-800">
                        Mushak 6.1 Input VAT Credit Captured
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono text-emerald-700 whitespace-nowrap">
                        15% Rebate
                      </td>
                      <td className="px-3.5 py-2.5 text-right font-mono font-semibold text-emerald-700 whitespace-nowrap">
                        {getCurrencySymbol()}36,000
                      </td>
                    </tr>
                    <tr className="bg-slate-50/90 font-bold text-slate-950">
                      <td className="px-3.5 py-2.5">Updated Weighted Stock Cost</td>
                      <td className="px-3 py-2.5 text-right font-mono whitespace-nowrap">{getCurrencySymbol()}530.00</td>
                      <td className="px-3.5 py-2.5 text-right font-mono whitespace-nowrap">{getCurrencySymbol()}2,54,400</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </>
          )}

          {key === "commerce" && (
            <>
              <div className="rounded-lg border border-slate-200/80 overflow-x-auto text-xs">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200/80 bg-slate-50 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                      <th className="px-3.5 py-2 font-semibold">B2B Dealer Account</th>
                      <th className="px-3 py-2 font-semibold w-44">Credit Utilization</th>
                      <th className="px-3.5 py-2 font-semibold text-right">Limit Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {[
                      { name: "Karim Distributors Ltd", cap: `Limit ${getCurrencySymbol()}5.0L`, pct: 37, used: `${getCurrencySymbol()}1.85L`, warn: false },
                      { name: "Padma Enterprise BD", cap: `Limit ${getCurrencySymbol()}3.5L`, pct: 84, used: `${getCurrencySymbol()}2.94L`, warn: true },
                      { name: "Sylhet Retail Mart", cap: `Limit ${getCurrencySymbol()}2.0L`, pct: 22, used: `${getCurrencySymbol()}0.44L`, warn: false },
                    ].map((dealer) => (
                      <tr key={dealer.name}>
                        <td className="px-3.5 py-2.5">
                          <p className="font-semibold text-slate-900">{dealer.name}</p>
                          <p className="text-[11px] text-slate-500">{dealer.cap}</p>
                        </td>
                        <td className="px-3 py-2.5">
                          <div className="space-y-1">
                            <div className="flex justify-between font-mono text-[10px] text-slate-600">
                              <span>{dealer.used}</span>
                              <span>{dealer.pct}%</span>
                            </div>
                            <div className="h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
                              <div
                                style={{ width: `${dealer.pct}%` }}
                                className={`h-full rounded-full ${dealer.warn ? "bg-amber-500" : "bg-[#0A1628]"}`}
                              />
                            </div>
                          </div>
                        </td>
                        <td className="px-3.5 py-2.5 text-right whitespace-nowrap">
                          <span
                            className={`inline-flex rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                              dealer.warn
                                ? "bg-amber-50 text-amber-700 border border-amber-200"
                                : "bg-emerald-50 text-emerald-700 border border-emerald-200"
                            }`}
                          >
                            {dealer.warn ? "Near Cap" : "Approved"}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div className="rounded-lg border border-slate-200/80 bg-slate-50/60 p-3.5">
                  <p className="text-[11px] font-medium text-slate-500">EMI Installment #409</p>
                  <p className="font-mono text-sm font-bold text-slate-950 mt-0.5">
                    {getCurrencySymbol()}32,500 · Due 15 May
                  </p>
                  <p className="text-[11px] text-emerald-700 mt-0.5">4 of 12 paid on schedule</p>
                </div>
                <div className="rounded-lg border border-slate-200/80 bg-slate-50/60 p-3.5">
                  <p className="text-[11px] font-medium text-slate-500">CRM Loyalty &amp; RMA</p>
                  <p className="font-mono text-sm font-bold text-slate-950 mt-0.5">
                    4,820 pts · Gold Tier
                  </p>
                  <p className="text-[11px] text-slate-600 mt-0.5">Instant credit note &amp; return sync</p>
                </div>
              </div>
            </>
          )}

          {key === "accounting" && (
            <div className="rounded-lg border border-slate-200/80 overflow-x-auto text-xs">
              <div className="flex items-center justify-between border-b border-slate-200/80 bg-slate-50 px-3.5 py-2">
                <span className="font-semibold text-slate-800">
                  Journal Voucher #JV-2026-1048
                </span>
                <span className="font-mono text-[10px] font-semibold text-emerald-700">
                  POSTED AUTOMATICALLY
                </span>
              </div>
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200/70 bg-slate-50/50 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                    <th className="px-3.5 py-1.5 font-semibold">Ledger Account</th>
                    <th className="px-3 py-1.5 font-semibold text-right">Debit ({getCurrencySymbol()})</th>
                    <th className="px-3.5 py-1.5 font-semibold text-right">Credit ({getCurrencySymbol()})</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {[
                    { acc: "1010 · Cash & Bank Settlement", dr: `${getCurrencySymbol()}4,82,900`, cr: "—" },
                    { acc: "4000 · Retail & B2B Sales Revenue", dr: "—", cr: `${getCurrencySymbol()}4,20,000` },
                    { acc: "2100 · Mushak Output VAT Payable", dr: "—", cr: `${getCurrencySymbol()}62,900` },
                    { acc: "5010 · Cost of Goods Sold (COGS)", dr: `${getCurrencySymbol()}2,94,100`, cr: "—" },
                    { acc: "1200 · Merchandise Inventory Asset", dr: "—", cr: `${getCurrencySymbol()}2,94,100` },
                  ].map((line) => (
                    <tr key={line.acc}>
                      <td className="px-3.5 py-2.5 font-medium text-slate-800">{line.acc}</td>
                      <td className="px-3 py-2.5 text-right font-mono tabular-nums text-slate-900 whitespace-nowrap">
                        {line.dr}
                      </td>
                      <td className="px-3.5 py-2.5 text-right font-mono tabular-nums text-slate-900 whitespace-nowrap">
                        {line.cr}
                      </td>
                    </tr>
                  ))}
                  <tr className="bg-slate-50/90 font-bold text-slate-950">
                    <td className="px-3.5 py-2.5">Balanced Trial Entry</td>
                    <td className="px-3 py-2.5 text-right font-mono tabular-nums whitespace-nowrap">
                      {getCurrencySymbol()}7,77,000
                    </td>
                    <td className="px-3.5 py-2.5 text-right font-mono tabular-nums whitespace-nowrap">
                      {getCurrencySymbol()}7,77,000
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          )}

          {key === "analytics" && (
            <>
              <div className="rounded-lg border border-slate-200/80 bg-slate-50/50 p-4">
                <div className="flex items-center justify-between mb-3">
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-900">
                    <TrendingUp size={14} className="text-sky-700" />
                    7-Day Consolidated Branch Revenue
                  </span>
                  <span className="font-mono text-[11px] font-semibold text-emerald-700">
                    Peak: Fri · {getCurrencySymbol()}6.4L
                  </span>
                </div>
                <div className="grid grid-cols-7 gap-2.5 items-end h-32 pt-3 border-t border-slate-200/70">
                  {[
                    { day: "Sat", amt: "3.3L", h: 52 },
                    { day: "Sun", amt: "4.1L", h: 64 },
                    { day: "Mon", amt: "3.7L", h: 58 },
                    { day: "Tue", amt: "4.7L", h: 74 },
                    { day: "Wed", amt: "5.2L", h: 82 },
                    { day: "Thu", amt: "5.8L", h: 90 },
                    { day: "Fri", amt: "6.4L", h: 100 },
                  ].map((bar, idx) => (
                    <div key={bar.day} className="flex flex-col items-center gap-1 h-full justify-end">
                      <span className="font-mono text-[9px] text-slate-500">{bar.amt}</span>
                      <div
                        style={{ height: `${bar.h}%` }}
                        className={`w-full rounded-t-sm transition-colors ${
                          idx === 6 ? "bg-[#0A1628]" : "bg-sky-200 hover:bg-sky-600"
                        }`}
                      />
                      <span className="font-mono text-[10px] font-medium text-slate-600">
                        {bar.day}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div className="rounded-lg border border-slate-200/80 bg-white p-3.5 flex items-center justify-between gap-2">
                  <div>
                    <p className="font-semibold text-slate-900">5 Native Flutter Apps</p>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      POS · Owner · Stock · Waiter · Delivery
                    </p>
                  </div>
                  <Smartphone size={16} className="text-sky-700 shrink-0" />
                </div>
                <div className="rounded-lg border border-slate-200/80 bg-white p-3.5">
                  <p className="font-semibold text-slate-900">Staff Shifts &amp; Commissions</p>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    24 clocked in · {getCurrencySymbol()}18,400 commission accrued
                  </p>
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

export function EcosystemVFXShowcase({
  showFeaturesSection = true,
  showLiveDisplays = true,
  showMobileApp = true,
}: {
  showFeaturesSection?: boolean;
  showLiveDisplays?: boolean;
  showMobileApp?: boolean;
} = {}) {
  const [syncStage, setSyncStage] = useState<SyncStage>(0);
  const [mobileIdx, setMobileIdx] = useState(1);
  const [activeSuiteId, setActiveSuiteId] = useState<string>(
    ERP_MODULE_SUITES[0]?.id ?? "pos-suite"
  );

  useEffect(() => {
    MOBILE_POS_SCREENS.forEach((screen) => {
      const img = new window.Image();
      img.src = screen.imageSrc;
    });
  }, []);

  useEffect(() => {
    const id = window.setInterval(() => {
      setSyncStage((prev) => ((prev + 1) % 3) as SyncStage);
    }, 3000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    if (!showMobileApp) return;
    const id = window.setTimeout(() => {
      setMobileIdx((prev) => (prev + 1) % MOBILE_POS_SCREENS.length);
    }, 3000);
    return () => window.clearTimeout(id);
  }, [mobileIdx, showMobileApp]);

  const stage = SYNC_STAGES[syncStage];
  const activeMobile = MOBILE_POS_SCREENS[mobileIdx];
  const activeSuiteIndex = Math.max(
    0,
    ERP_MODULE_SUITES.findIndex((suite) => suite.id === activeSuiteId)
  );
  const activeSuite = ERP_MODULE_SUITES[activeSuiteIndex] ?? ERP_MODULE_SUITES[0];

  return (
    <>
      {/* ═══════════════════════════════════════════════════════════════════ */}
      {/* 1. FULL ERP & POS COMMAND SUITE (INTERACTIVE 6-DOMAIN SHOWCASE)    */}
      {/* ═══════════════════════════════════════════════════════════════════ */}
      {showFeaturesSection && (
        <section
          id="features"
          className="bg-white py-20 sm:py-28 text-slate-900 border-b border-slate-200"
        >
          <div className="mx-auto w-full max-w-[1760px] px-4 sm:px-8 lg:px-12 space-y-10">
            {/* Editorial Section Header */}
            <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
              <div className="max-w-3xl space-y-3">
                <p className="text-xs font-semibold uppercase tracking-[0.14em] text-sky-700">
                  Full ERP &amp; POS Suite
                </p>
                <h2 className="text-3xl sm:text-4xl lg:text-[2.6rem] font-bold tracking-tight text-slate-950 leading-[1.12]">
                  Every counter tool, inventory control, and accounting ledger in one workspace
                </h2>
                <p className="text-sm sm:text-base text-slate-600 leading-relaxed max-w-2xl">
                  More than a billing screen—SalePay unifies offline POS counters, FEFO warehouse lots,
                  supplier GRNs, B2B credit &amp; EMI installments, double-entry accounting, and BI reporting.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3 shrink-0">
                <Link
                  href="/features"
                  className="inline-flex items-center gap-2 rounded-lg bg-sky-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-sky-700 transition-colors shadow-xs"
                >
                  <span>Explore All Features</span>
                  <ArrowRight size={15} />
                </Link>
                <Link
                  href="/industries"
                  className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:border-sky-300 hover:bg-sky-50 hover:text-sky-700 transition-colors"
                >
                  <span>10 Industry Counters</span>
                </Link>
              </div>
            </div>

            {/* Clean Architectural Underline Tab Bar */}
            <div className="border-b border-slate-200">
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-1">
                {ERP_MODULE_SUITES.map((suite) => {
                  const Icon = suite.icon;
                  const isSelected = suite.id === activeSuite.id;
                  return (
                    <button
                      key={suite.id}
                      type="button"
                      onClick={() => setActiveSuiteId(suite.id)}
                      className={`group relative flex items-center gap-2.5 rounded-t-lg px-3 py-3.5 text-left transition-colors cursor-pointer ${
                        isSelected
                          ? "text-sky-700 bg-sky-50/50"
                          : "text-slate-600 hover:text-sky-700 hover:bg-sky-50/80"
                      }`}
                    >
                      <Icon
                        size={16}
                        strokeWidth={isSelected ? 2 : 1.75}
                        className={`shrink-0 transition-colors ${
                          isSelected
                            ? "text-sky-700"
                            : "text-slate-400 group-hover:text-sky-600"
                        }`}
                      />
                      <span className="text-xs sm:text-[13px] font-semibold leading-snug line-clamp-2">
                        {suite.label}
                      </span>
                      {isSelected && (
                        <motion.span
                          layoutId="erp-suite-underline"
                          transition={{ type: "spring", stiffness: 500, damping: 38 }}
                          className="absolute inset-x-0 -bottom-px h-[2px] bg-sky-600"
                        />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* International Split Showcase: Left Editorial Capabilities | Right Flagship Product Screen */}
            <AnimatePresence mode="wait">
              <motion.div
                key={activeSuite.id}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.2, ease: "easeOut" }}
                className="flex flex-col lg:flex-row gap-10 xl:gap-14 items-start pt-1"
              >
                {/* Left Column: Crisp Editorial Summary + Structured 4-Item Capability List */}
                <div className="w-full lg:w-[440px] xl:w-[480px] shrink-0 space-y-6">
                  <div className="space-y-2.5">
                    <h3 className="text-2xl sm:text-[28px] font-bold tracking-tight text-slate-950 leading-tight">
                      {activeSuite.label}
                    </h3>
                    <p className="text-sm sm:text-[15px] text-slate-600 leading-relaxed">
                      {activeSuite.shortDesc}
                    </p>
                  </div>

                  <div className="divide-y divide-slate-200/80 border-y border-slate-200/80">
                    {activeSuite.highlights.map((item) => (
                      <div
                        key={item.title}
                        className="group py-4 px-2.5 -mx-2.5 rounded-lg flex items-start gap-3.5 hover:bg-sky-50/70 transition-colors"
                      >
                        <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-sky-50 text-sky-700 group-hover:bg-sky-600 group-hover:text-white transition-colors">
                          <CheckCircle2 size={14} strokeWidth={2.2} />
                        </span>
                        <div className="space-y-1 min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <h4 className="text-sm sm:text-[15px] font-semibold text-slate-950 group-hover:text-sky-800 transition-colors leading-snug">
                              {item.title}
                            </h4>
                            {item.badge && (
                              <span className="rounded bg-slate-100 group-hover:bg-sky-100 group-hover:text-sky-800 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-slate-600 transition-colors">
                                {item.badge}
                              </span>
                            )}
                          </div>
                          <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                            {item.detail}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>

                  <div className="flex flex-wrap items-center gap-4 pt-1">
                    <Link
                      href={`/features#${activeSuite.id}`}
                      className="inline-flex items-center gap-2 rounded-lg bg-sky-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-sky-700 transition-colors shadow-xs"
                    >
                      <span>Explore {activeSuite.label.split("&")[0].trim()}</span>
                      <ArrowRight size={15} />
                    </Link>
                    <Link
                      href="/pricing"
                      className="rounded-lg px-3 py-2 text-sm font-semibold text-slate-600 hover:bg-sky-50 hover:text-sky-700 transition-colors"
                    >
                      See included plans
                    </Link>
                  </div>
                </div>

                {/* Right Column: Full-Width Flagship Enterprise Workspace Preview */}
                <div style={{ flex: "1 1 0%", minWidth: 0 }} className="w-full">
                  <SuiteLivePreviewWidget suiteId={activeSuite.id} />
                </div>
              </motion.div>
            </AnimatePresence>
          </div>
        </section>
      )}

      {/* ═══════════════════════════════════════════════════════════════════ */}
      {/* 2. LIVE KOT + CUSTOMER QR DISPLAY WORKFLOW                         */}
      {/* ═══════════════════════════════════════════════════════════════════ */}
      {showLiveDisplays && (
      <section
        id="live-displays"
        className="bg-[#F8FAFC] py-20 sm:py-24 text-slate-900 border-b border-slate-200"
      >
        <div className="mx-auto w-full max-w-[1760px] px-4 sm:px-8 lg:px-12 space-y-10">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
            <div className="space-y-3 max-w-2xl">
              <p className="text-xs font-semibold uppercase tracking-wider text-sky-700">
                Synchronized Counter Hardware
              </p>
              <h2 className="text-3xl sm:text-4xl font-bold tracking-tight text-slate-900">
                Live Kitchen KOT &amp; Customer Facing Display
              </h2>
              <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
                Cashiers route tickets directly to kitchen, grill, bar, and overhead status screens
                while shoppers verify line items and pay by dynamic QR on a second monitor.
              </p>
            </div>

            {/* Interactive Step Switcher */}
            <div className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white p-1 self-start">
              {(["QUEUED", "PREPARING", "READY"] as const).map((status, idx) => (
                <button
                  key={status}
                  type="button"
                  onClick={() => setSyncStage(idx as SyncStage)}
                  className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                    syncStage === idx
                      ? "bg-sky-600 text-white"
                      : "text-slate-600 hover:bg-sky-50 hover:text-sky-700"
                  }`}
                >
                  {idx + 1}. {status.charAt(0) + status.slice(1).toLowerCase()}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
            {/* LEFT 7 COLS: Clean White KOT Kitchen Board */}
            <div className="lg:col-span-7 rounded-xl border border-slate-200 bg-white p-6 shadow-xs space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-slate-900 text-white">
                    <ChefHat size={18} strokeWidth={1.75} />
                  </div>
                  <div>
                    <h3 className="text-sm sm:text-base font-semibold text-slate-900">
                      KOT Kitchen Display System
                    </h3>
                    <p className="text-xs text-slate-500">
                      Kitchen • Grill • Bar • Dessert station routing
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 text-[11px] font-medium text-slate-600">
                  <span className="inline-flex items-center gap-1 rounded border border-slate-200 bg-slate-50 px-2 py-0.5">
                    <ChefHat size={12} /> Kitchen
                  </span>
                  <span className="inline-flex items-center gap-1 rounded border border-slate-200 bg-slate-50 px-2 py-0.5">
                    <Flame size={12} /> Grill
                  </span>
                  <span className="inline-flex items-center gap-1 rounded border border-slate-200 bg-slate-50 px-2 py-0.5">
                    <Wine size={12} /> Bar
                  </span>
                  <span className="hidden sm:inline-flex items-center gap-1 rounded border border-slate-200 bg-slate-50 px-2 py-0.5">
                    <IceCream size={12} /> Dessert
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                {(["QUEUED", "PREPARING", "READY"] as const).map((col) => {
                  const isActive = stage.kotStatus === col;
                  const pillTone =
                    col === "QUEUED"
                      ? "border-amber-200 bg-amber-50 text-amber-800"
                      : col === "PREPARING"
                      ? "border-sky-200 bg-sky-50 text-sky-800"
                      : "border-emerald-200 bg-emerald-50 text-emerald-800";

                  return (
                    <div
                      key={col}
                      className="rounded-lg border border-slate-200 bg-[#F8FAFC] p-3.5 min-h-[240px] flex flex-col justify-between gap-3"
                    >
                      <div className="flex items-center justify-between text-[11px] font-semibold">
                        <span className={`rounded border px-2 py-0.5 ${pillTone}`}>
                          {col}
                        </span>
                        <span className="font-mono text-slate-500">
                          {isActive ? "Active" : "Synced"}
                        </span>
                      </div>

                      {isActive && (
                        <motion.div
                          layoutId="autoKotTicketCardClean"
                          transition={{ type: "spring", stiffness: 280, damping: 26 }}
                          className="rounded-lg border border-slate-300 bg-white p-3.5 space-y-2.5 shadow-sm"
                        >
                          <div className="flex items-center justify-between">
                            <span className="font-mono text-xs font-bold text-slate-900">
                              #KOT-408
                            </span>
                            <span className="rounded bg-slate-100 border border-slate-200 px-2 py-0.5 text-[10px] font-semibold text-slate-700">
                              Table T-04
                            </span>
                          </div>
                          <div className="space-y-1 text-xs text-slate-700">
                            <div className="flex justify-between">
                              <span>2× Smoked Platter</span>
                              <span className="text-slate-500 font-medium">Grill</span>
                            </div>
                            <div className="flex justify-between">
                              <span>1× Beef Tehari</span>
                              <span className="text-slate-500 font-medium">Kitchen</span>
                            </div>
                            <div className="flex justify-between">
                              <span>2× Caramel Latte</span>
                              <span className="text-slate-500 font-medium">Bar</span>
                            </div>
                          </div>
                          <div className="space-y-1 pt-1">
                            <div className="h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
                              <motion.div
                                animate={{ width: `${stage.kotProgress}%` }}
                                transition={{ duration: 0.5 }}
                                className={`h-full rounded-full ${
                                  col === "READY"
                                    ? "bg-emerald-600"
                                    : col === "PREPARING"
                                    ? "bg-sky-600"
                                    : "bg-amber-500"
                                }`}
                              />
                            </div>
                            <div className="flex justify-between text-[11px] text-slate-500 tabular-nums">
                              <span className="flex items-center gap-1">
                                <Clock size={11} /> {col === "READY" ? "Ready" : "06m"}
                              </span>
                              <span className="font-semibold text-slate-700">{stage.kotProgress}%</span>
                            </div>
                          </div>
                        </motion.div>
                      )}

                      <div className="rounded-md border border-slate-200 bg-white p-2.5 text-[11px] text-slate-500">
                        <div className="flex justify-between font-semibold text-slate-700 mb-0.5">
                          <span>
                            {col === "QUEUED"
                              ? "#KOT-407 • Takeaway"
                              : col === "PREPARING"
                              ? "#KOT-406 • T-09"
                              : "#KOT-405 • T-02"}
                          </span>
                          <span>{col === "READY" ? "Served" : "Live"}</span>
                        </div>
                        <p className="truncate">
                          {col === "QUEUED"
                            ? "1× Pasta Alfredo, 2× Cold Brew"
                            : col === "PREPARING"
                            ? "3× Mutton Kacchi, 2× Firni"
                            : "2× Grilled Steak, 1× Soup"}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="flex items-center gap-2 font-semibold text-slate-800">
                  <Tv size={15} className="text-sky-700" />
                  <span>Overhead Customer Queue TV Sync</span>
                </span>
                <div className="flex items-center gap-2 font-mono text-[11px]">
                  <span className="rounded bg-amber-100 px-2.5 py-0.5 font-semibold text-amber-900">
                    Preparing: #406
                  </span>
                  <span className="rounded bg-emerald-100 border border-emerald-200 px-2.5 py-0.5 text-emerald-900 font-semibold">
                    Ready: #{stage.kotStatus === "READY" ? 408 : 405}
                  </span>
                </div>
              </div>
            </div>

            {/* RIGHT 5 COLS: Customer Facing Display */}
            <div className="lg:col-span-5 rounded-xl border border-slate-200 bg-white text-slate-800 shadow-xs overflow-hidden flex flex-col justify-between">
              <div className="bg-[#0A1628] px-5 py-3.5 text-white flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-slate-800 border border-slate-700 text-sky-400">
                    <Monitor size={17} strokeWidth={1.75} />
                  </div>
                  <div>
                    <p className="text-sm font-semibold">Customer Facing Display</p>
                    <p className="text-[11px] text-slate-400">
                      Counter #01 • Paired Browser Window
                    </p>
                  </div>
                </div>
                <span className="inline-flex items-center gap-1.5 rounded bg-slate-800 border border-slate-700 px-2.5 py-1 text-[10px] font-mono text-emerald-300">
                  <Wifi size={11} /> SYNCED
                </span>
              </div>

              <div className="p-5 space-y-4 flex-1 flex flex-col justify-between bg-white">
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs sm:text-sm font-semibold text-slate-900">
                      {stage.customerTitle}
                    </span>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold ${
                        stage.paid
                          ? "bg-emerald-100 text-emerald-800"
                          : "bg-sky-100 text-sky-800"
                      }`}
                    >
                      {stage.paid ? "PAID" : "ACTIVE"}
                    </span>
                  </div>

                  <div className="rounded-lg border border-slate-200 bg-white divide-y divide-slate-100">
                    {CUSTOMER_LINES.map((line) => {
                      const LineIcon = line.icon;
                      return (
                        <div
                          key={line.name}
                          className="px-3.5 py-2.5 flex items-center justify-between text-xs"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <div className="flex h-8 w-8 items-center justify-center rounded-md bg-slate-100 text-slate-600 shrink-0">
                              <LineIcon size={15} strokeWidth={1.75} />
                            </div>
                            <div className="min-w-0">
                              <p className="font-semibold text-slate-800 truncate">
                                {line.name}
                              </p>
                              <p className="text-[11px] text-slate-500">
                                Qty {line.qty}
                              </p>
                            </div>
                          </div>
                          <span className="font-semibold text-slate-900 tabular-nums">
                            {line.price}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>

                <AnimatePresence mode="wait">
                  {stage.paid ? (
                    <motion.div
                      key="customer-paid-clean"
                      initial={{ opacity: 0, scale: 0.96 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={{ opacity: 0, scale: 0.96 }}
                      className="rounded-lg border border-emerald-200 bg-emerald-50 p-5 text-center space-y-1.5"
                    >
                      <CheckCircle2
                        size={28}
                        className="mx-auto text-emerald-600"
                      />
                      <p className="text-base font-bold text-emerald-950 tabular-nums">
                        Payment Confirmed • {getCurrencySymbol()}3,538
                      </p>
                      <p className="text-xs text-emerald-800 font-medium">
                        {stage.customerSubtitle} • Token #408
                      </p>
                    </motion.div>
                  ) : (
                    <motion.div
                      key="customer-qr-clean"
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -6 }}
                      className="rounded-lg border border-slate-200 bg-slate-50 p-4 flex items-center justify-between gap-4"
                    >
                      <div className="space-y-1">
                        <p className="text-[11px] font-semibold text-sky-700 flex items-center gap-1">
                          <QrCode size={12} />
                          Dynamic Pay QR
                        </p>
                        <p className="text-2xl font-bold text-slate-900 tabular-nums">
                          {getCurrencySymbol()}3,538
                        </p>
                        <p className="text-[11px] text-slate-500">
                          {stage.customerSubtitle}
                        </p>
                        <div className="flex items-center gap-1.5 pt-1 text-[10px] font-semibold text-slate-700">
                          <span className="rounded bg-white border border-slate-200 px-2 py-0.5">
                            bKash
                          </span>
                          <span className="rounded bg-white border border-slate-200 px-2 py-0.5">
                            Nagad
                          </span>
                          <span className="rounded bg-white border border-slate-200 px-2 py-0.5">
                            Card
                          </span>
                        </div>
                      </div>
                      <div className="rounded-md border border-slate-200 bg-white p-2 shrink-0">
                        <QRCodeSVG
                          value="SALEPAY-KOT-408-3538"
                          size={82}
                          level="M"
                        />
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </div>
          </div>
        </div>
      </section>
      )}

      {/* ═══════════════════════════════════════════════════════════════════ */}
      {/* 3. MOBILE APP POS SCREENS (5 NATIVE FLUTTER APPS)                   */}
      {/* ═══════════════════════════════════════════════════════════════════ */}
      {showMobileApp && (
      <section
        id="mobile-app"
        className="bg-white py-20 sm:py-24 text-slate-900 border-b border-slate-200"
      >
        <div className="mx-auto w-full max-w-[1760px] px-4 sm:px-8 lg:px-12">
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-12 items-center">
            <div className="xl:col-span-5 space-y-6">
              <div className="space-y-3">
                <p className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-sky-700">
                  <Smartphone size={14} strokeWidth={1.75} />
                  <span>Native Flutter Mobile POS</span>
                </p>
                <h2 className="text-3xl sm:text-4xl font-bold tracking-tight text-slate-900 leading-tight">
                  5 Mobile POS Apps synchronized with your cloud counters
                </h2>
                <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
                  Retail, Restaurant, Pharmacy, Grocery, and Wholesaler mobile registers running on
                  Android &amp; tablets with Bluetooth 80mm thermal printing and offline sync.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {MOBILE_POS_FEATURES.map((feat) => {
                  const Icon = feat.icon;
                  return (
                    <div
                      key={feat.title}
                      className="group rounded-xl border border-slate-200 bg-[#F8FAFC] p-4 space-y-2 hover:border-sky-300 hover:bg-sky-50/60 hover:shadow-sm hover:-translate-y-0.5 transition-all"
                    >
                      <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-sky-700 group-hover:border-sky-300 group-hover:bg-sky-600 group-hover:text-white transition-colors">
                        <Icon size={17} strokeWidth={1.75} />
                      </div>
                      <h3 className="text-xs sm:text-sm font-semibold text-slate-900 group-hover:text-sky-800 transition-colors">
                        {feat.title}
                      </h3>
                      <p className="text-xs text-slate-600 leading-relaxed">
                        {feat.desc}
                      </p>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="xl:col-span-7 flex flex-col items-center justify-center space-y-5">
              {/* Continuous 3D Coverflow Mobile Carousel */}
              <div
                className="relative flex items-center justify-center w-full h-[540px] sm:h-[600px] overflow-hidden"
                style={{ perspective: "1200px" }}
              >
                {MOBILE_POS_SCREENS.map((screen, idx) => {
                  const total = MOBILE_POS_SCREENS.length;
                  let offset = (idx - mobileIdx + total) % total;
                  if (offset > Math.floor(total / 2)) offset -= total;

                  const isCenter = offset === 0;
                  const isLeft = offset === -1;
                  const isRight = offset === 1;
                  const isVisible = isCenter || isLeft || isRight;

                  const targetX = isCenter
                    ? 0
                    : isLeft
                    ? -225
                    : isRight
                    ? 225
                    : offset < 0
                    ? -380
                    : 380;

                  const targetScale = isCenter ? 1 : isVisible ? 0.78 : 0.62;
                  const targetRotateY = isCenter
                    ? 0
                    : isLeft
                    ? 14
                    : isRight
                    ? -14
                    : offset < 0
                    ? 22
                    : -22;
                  const targetOpacity = isCenter ? 1 : isVisible ? 0.78 : 0;
                  const targetZ = isCenter ? 30 : isVisible ? 20 : 10;

                  return (
                    <motion.div
                      key={screen.id}
                      initial={false}
                      animate={{
                        x: targetX,
                        scale: targetScale,
                        rotateY: targetRotateY,
                        opacity: targetOpacity,
                      }}
                      transition={{
                        type: "spring",
                        stiffness: 210,
                        damping: 26,
                        mass: 0.9,
                      }}
                      style={{
                        zIndex: targetZ,
                        pointerEvents: isVisible ? "auto" : "none",
                      }}
                      className={`absolute ${
                        !isCenter ? "hidden md:block cursor-pointer" : "block"
                      }`}
                    >
                      <MobilePhoneFrame
                        screen={screen}
                        variant="center"
                        onClick={!isCenter ? () => setMobileIdx(idx) : undefined}
                      />
                    </motion.div>
                  );
                })}
              </div>

              <div className="flex flex-col items-center gap-3">
                <AnimatePresence mode="wait">
                  <motion.div
                    key={activeMobile.id}
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    transition={{ duration: 0.2 }}
                    className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-slate-50 px-4 py-1.5 text-xs font-medium text-slate-700"
                  >
                    <span
                      className="h-2 w-2 rounded-full"
                      style={{ backgroundColor: activeMobile.accent }}
                    />
                    <span className="font-semibold text-slate-900">{activeMobile.title}</span>
                    <span className="text-slate-400">•</span>
                    <span className="text-slate-500">{activeMobile.subtitle}</span>
                  </motion.div>
                </AnimatePresence>

                <div className="flex items-center gap-2">
                  {MOBILE_POS_SCREENS.map((s, idx) => (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => setMobileIdx(idx)}
                      aria-label={s.title}
                      className={`h-2 rounded-full transition-all duration-300 cursor-pointer ${
                        idx === mobileIdx ? "w-8 bg-sky-600" : "w-2 bg-slate-300 hover:bg-slate-400"
                      }`}
                    />
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>
      )}
    </>
  );
}
