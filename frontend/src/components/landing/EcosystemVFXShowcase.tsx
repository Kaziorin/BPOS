"use client";

import React, { useEffect, useState } from "react";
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
  Tv,
  UtensilsCrossed,
  Wifi,
  WifiOff,
  Wine,
  type LucideIcon,
} from "lucide-react";
import { ERP_MODULE_SUITES } from "@/components/marketing/marketing-data";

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
  { name: "Smoked Chicken Platter", qty: "2×", price: "৳2,140", icon: UtensilsCrossed },
  { name: "Beef Tehari Royal", qty: "1×", price: "৳550", icon: ChefHat },
  { name: "Iced Caramel Latte", qty: "2×", price: "৳680", icon: Coffee },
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
          src={screen.imageSrc}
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
  const [mobileIdx, setMobileIdx] = useState(0);
  const [mobilePaused, setMobilePaused] = useState(false);
  const [activeSuiteId, setActiveSuiteId] = useState<string>(
    ERP_MODULE_SUITES[0]?.id ?? "pos"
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
    if (mobilePaused) return;
    const id = window.setInterval(() => {
      setMobileIdx((prev) => (prev + 1) % MOBILE_POS_SCREENS.length);
    }, 3300);
    return () => window.clearInterval(id);
  }, [mobilePaused]);

  const stage = SYNC_STAGES[syncStage];
  const prevMobile =
    MOBILE_POS_SCREENS[
      (mobileIdx - 1 + MOBILE_POS_SCREENS.length) % MOBILE_POS_SCREENS.length
    ];
  const activeMobile = MOBILE_POS_SCREENS[mobileIdx];
  const nextMobile =
    MOBILE_POS_SCREENS[(mobileIdx + 1) % MOBILE_POS_SCREENS.length];
  const activeSuite =
    ERP_MODULE_SUITES.find((suite) => suite.id === activeSuiteId) ??
    ERP_MODULE_SUITES[0];
  const ActiveSuiteIcon = activeSuite.icon;

  return (
    <>
      {/* ═══════════════════════════════════════════════════════════════════ */}
      {/* 1. FULL ERP & POS COMMAND SUITE (INTERACTIVE 6-DOMAIN SHOWCASE)    */}
      {/* ═══════════════════════════════════════════════════════════════════ */}
      {showFeaturesSection && (
        <section
          id="features"
          className="bg-white py-20 sm:py-24 text-slate-900 border-b border-slate-200"
        >
          <div className="mx-auto w-full max-w-[1760px] px-4 sm:px-8 lg:px-12 space-y-10">
            <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
              <div className="max-w-3xl space-y-3">
                <p className="text-xs font-semibold uppercase tracking-wider text-sky-700">
                  Full ERP &amp; POS Suite
                </p>
                <h2 className="text-3xl sm:text-4xl font-bold tracking-tight text-slate-900 leading-tight">
                  Every counter tool, inventory control, and accounting ledger in one workspace
                </h2>
                <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
                  More than a billing screen—SalePay unifies offline POS counters, FEFO warehouse lots,
                  supplier GRNs, B2B credit &amp; EMI installments, double-entry accounting, and BI reporting.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3 shrink-0">
                <Link
                  href="/features"
                  className="inline-flex items-center gap-2 rounded-lg bg-[#0A1628] px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 transition-colors"
                >
                  <span>Explore All Features</span>
                  <ArrowRight size={16} />
                </Link>
                <Link
                  href="/industries"
                  className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 transition-colors"
                >
                  <span>10 Industry Counters</span>
                </Link>
              </div>
            </div>

            {/* 6-Domain Interactive Selector */}
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
              {ERP_MODULE_SUITES.map((suite) => {
                const Icon = suite.icon;
                const isSelected = suite.id === activeSuite.id;
                return (
                  <button
                    key={suite.id}
                    type="button"
                    onClick={() => setActiveSuiteId(suite.id)}
                    className={`rounded-xl border px-3.5 py-3 text-left transition-colors cursor-pointer flex items-center gap-2.5 ${
                      isSelected
                        ? "border-[#0A1628] bg-[#0A1628] text-white shadow-xs"
                        : "border-slate-200 bg-[#F8FAFC] text-slate-700 hover:border-slate-300 hover:bg-slate-100/80"
                    }`}
                  >
                    <span
                      className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${
                        isSelected
                          ? "bg-white/10 text-sky-300"
                          : "bg-white border border-slate-200 text-sky-700"
                      }`}
                    >
                      <Icon size={16} strokeWidth={1.85} />
                    </span>
                    <span className="text-xs sm:text-sm font-semibold leading-tight line-clamp-2">
                      {suite.label}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Active Suite Detail Panel */}
            <div className="rounded-2xl border border-slate-200 bg-[#F8FAFC] p-6 sm:p-8 lg:p-10">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
                <div className="lg:col-span-4 space-y-5">
                  <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-white border border-slate-200 text-sky-700 shadow-xs">
                    <ActiveSuiteIcon size={22} strokeWidth={1.75} />
                  </div>
                  <div className="space-y-2">
                    <span className="inline-block text-[11px] font-semibold uppercase tracking-wider text-sky-700">
                      Core Module Group
                    </span>
                    <h3 className="text-2xl font-bold text-slate-900">
                      {activeSuite.label}
                    </h3>
                    <p className="text-sm text-slate-600 leading-relaxed">
                      {activeSuite.shortDesc}
                    </p>
                  </div>
                  <div className="pt-1 flex flex-wrap items-center gap-3">
                    <Link
                      href={`/features#${activeSuite.id}`}
                      className="inline-flex items-center gap-1.5 text-sm font-semibold text-sky-700 hover:text-sky-800 transition-colors"
                    >
                      <span>Open {activeSuite.label.split("&")[0].trim()} Spec</span>
                      <ArrowRight size={15} />
                    </Link>
                  </div>
                </div>

                <div className="lg:col-span-8 grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {activeSuite.highlights.map((item) => (
                    <div
                      key={item.title}
                      className="rounded-xl border border-slate-200 bg-white p-5 flex flex-col justify-between gap-3 hover:border-slate-300 transition-colors"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <h4 className="text-sm sm:text-base font-semibold text-slate-900 leading-snug">
                          {item.title}
                        </h4>
                        {item.badge && (
                          <span className="shrink-0 rounded-md border border-sky-200 bg-sky-50 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-sky-700">
                            {item.badge}
                          </span>
                        )}
                      </div>
                      <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                        {item.detail}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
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
                      ? "bg-[#0A1628] text-white"
                      : "text-slate-600 hover:bg-slate-100"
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
                        Payment Confirmed • ৳3,538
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
                          ৳3,538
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
                      className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-4 space-y-2"
                    >
                      <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-sky-700">
                        <Icon size={17} strokeWidth={1.75} />
                      </div>
                      <h3 className="text-xs sm:text-sm font-semibold text-slate-900">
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

            <div
              className="xl:col-span-7 flex flex-col items-center justify-center space-y-5"
              onMouseEnter={() => setMobilePaused(true)}
              onMouseLeave={() => setMobilePaused(false)}
            >
              <div className="relative flex items-center justify-center gap-4 sm:gap-6 w-full py-2">
                <motion.div
                  key={`left-${prevMobile.id}`}
                  initial={{ opacity: 0, x: -20 }}
                  animate={{ opacity: 0.8, x: 0 }}
                  transition={{ duration: 0.4 }}
                  className="hidden md:block -mr-10 lg:-mr-6"
                >
                  <MobilePhoneFrame
                    screen={prevMobile}
                    variant="side"
                    onClick={() =>
                      setMobileIdx(
                        (mobileIdx - 1 + MOBILE_POS_SCREENS.length) %
                          MOBILE_POS_SCREENS.length
                      )
                    }
                  />
                </motion.div>

                <AnimatePresence mode="wait">
                  <motion.div
                    key={`center-${activeMobile.id}`}
                    initial={{ opacity: 0, y: 16, scale: 0.96 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: -16, scale: 0.96 }}
                    transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
                    className="relative z-20"
                  >
                    <MobilePhoneFrame screen={activeMobile} variant="center" />
                  </motion.div>
                </AnimatePresence>

                <motion.div
                  key={`right-${nextMobile.id}`}
                  initial={{ opacity: 0, x: 20 }}
                  animate={{ opacity: 0.8, x: 0 }}
                  transition={{ duration: 0.4 }}
                  className="hidden md:block -ml-10 lg:-ml-6"
                >
                  <MobilePhoneFrame
                    screen={nextMobile}
                    variant="side"
                    onClick={() =>
                      setMobileIdx((mobileIdx + 1) % MOBILE_POS_SCREENS.length)
                    }
                  />
                </motion.div>
              </div>

              <div className="flex flex-col items-center gap-2.5">
                <div className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-slate-50 px-3.5 py-1 text-xs font-medium text-slate-700">
                  <span
                    className="h-2 w-2 rounded-full"
                    style={{ backgroundColor: activeMobile.accent }}
                  />
                  <span className="font-semibold text-slate-900">{activeMobile.title}</span>
                  <span className="text-slate-400">•</span>
                  <span className="text-slate-500">{activeMobile.subtitle}</span>
                </div>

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
