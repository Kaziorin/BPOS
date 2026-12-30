"use client";

import React, { useEffect, useState } from "react";
import { assetUrl } from "@/lib/assets";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowRight,
  BookOpenCheck,
  Calculator,
  CheckCircle2,
  FileSpreadsheet,
  Pause,
  Play,
  Printer,
  Receipt,
  ShieldCheck,
} from "lucide-react";
import { QUICK_VAT_CARDS } from "./marketing-data";
import { getCurrencySymbol } from "@/lib/format";

const CARD_ICONS = {
  "MUSHAK 6.3": Receipt,
  "MUSHAK 6.1": FileSpreadsheet,
  "MUSHAK 6.2": BookOpenCheck,
  "AUTO LEDGER": Calculator,
} as const;

const TONE_STYLES = {
  emerald: {
    iconWrap: "bg-emerald-50 border-emerald-200 text-emerald-700",
    activeBorder:
      "border-emerald-400 bg-white ring-1 ring-emerald-400/25 shadow-[0_14px_34px_-12px_rgba(16,185,129,0.24)]",
    pill: "text-emerald-700 bg-emerald-50 border-emerald-200",
    barColor: "#059669",
  },
  sky: {
    iconWrap: "bg-sky-50 border-sky-200 text-sky-700",
    activeBorder:
      "border-sky-400 bg-white ring-1 ring-sky-400/25 shadow-[0_14px_34px_-12px_rgba(2,132,199,0.22)]",
    pill: "text-sky-700 bg-sky-50 border-sky-200",
    barColor: "#0284c7",
  },
  amber: {
    iconWrap: "bg-amber-50 border-amber-200 text-amber-700",
    activeBorder:
      "border-amber-400 bg-white ring-1 ring-amber-400/25 shadow-[0_14px_34px_-12px_rgba(217,119,6,0.22)]",
    pill: "text-amber-700 bg-amber-50 border-amber-200",
    barColor: "#d97706",
  },
  violet: {
    iconWrap: "bg-violet-50 border-violet-200 text-violet-700",
    activeBorder:
      "border-violet-400 bg-white ring-1 ring-violet-400/25 shadow-[0_14px_34px_-12px_rgba(124,58,237,0.22)]",
    pill: "text-violet-700 bg-violet-50 border-violet-200",
    barColor: "#7c3aed",
  },
} as const;

const BARCODE_PATTERN = [
  3, 1, 2, 1, 1, 3, 1, 2, 2, 1, 3, 1, 1, 2, 3, 1, 2, 1, 3, 1, 2, 1, 1, 3, 2, 1,
  2, 1, 3, 1,
];

export function VatComplianceSection({
  onGetStarted,
  ctaLabel = "Explore VAT & Mushak Engine",
  ctaHref = "/vat-compliance",
}: {
  onGetStarted?: () => void;
  ctaLabel?: string;
  ctaHref?: string;
}) {
  const [activeIdx, setActiveIdx] = useState(0);
  const [autoCycle, setAutoCycle] = useState(true);
  const [printCycle, setPrintCycle] = useState(0);

  useEffect(() => {
    if (!autoCycle) return;
    const id = window.setTimeout(() => {
      setActiveIdx((prev) => (prev + 1) % QUICK_VAT_CARDS.length);
      setPrintCycle((c) => c + 1);
    }, 4600);
    return () => window.clearTimeout(id);
  }, [activeIdx, autoCycle, printCycle]);

  const handleSelectCard = (idx: number) => {
    setActiveIdx(idx);
    setPrintCycle((c) => c + 1);
  };

  const activeCard = QUICK_VAT_CARDS[activeIdx] ?? QUICK_VAT_CARDS[0];
  const activeTone = TONE_STYLES[activeCard.tone];

  return (
    <section
      id="qr-invoices"
      className="relative bg-gradient-to-br from-[#F8FAFC] via-[#F1F7FF] to-[#EEF8F4] text-slate-900 py-20 sm:py-24 border-b border-slate-200 overflow-hidden"
    >
      {/* Crisp Architectural Light Grid + Soft Studio Daylight Washes */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0"
        style={{
          backgroundImage:
            "linear-gradient(to right, rgba(15,23,42,0.04) 1px, transparent 1px), linear-gradient(to bottom, rgba(15,23,42,0.04) 1px, transparent 1px)",
          backgroundSize: "56px 56px",
          maskImage:
            "radial-gradient(ellipse 85% 80% at 62% 50%, #000 40%, transparent 100%)",
        }}
      />
      <div
        aria-hidden
        className="pointer-events-none absolute -top-24 right-[6%] h-[420px] w-[520px] rounded-full bg-emerald-200/40 blur-3xl"
      />
      <div
        aria-hidden
        className="pointer-events-none absolute -bottom-24 right-[26%] h-[340px] w-[420px] rounded-full bg-sky-200/45 blur-3xl"
      />

      <div className="relative z-10 mx-auto w-full max-w-[1760px] px-4 sm:px-8 lg:px-12 grid grid-cols-1 lg:grid-cols-12 gap-10 xl:gap-12 items-center">
        {/* ═════════════════════════════════════════════════════════════════ */}
        {/* LEFT 6 COLS: Narrative + 3 Checkpoints + Interactive 2x2 Engine  */}
        {/* ═════════════════════════════════════════════════════════════════ */}
        <div className="lg:col-span-6 space-y-6">
          <div className="space-y-3.5">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50/90 px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-emerald-700 shadow-2xs">
              <ShieldCheck size={13} />
              <span>Bangladesh VAT &amp; Mushak 6.3 Engine</span>
            </span>

            <h2 className="text-3xl sm:text-4xl xl:text-[46px] font-bold tracking-tight leading-[1.09] text-[#0A1628]">
              Stay compliant with VAT &amp; Mushak 6.3 —{" "}
              <span className="text-emerald-600">automatically.</span>
            </h2>

            <p className="text-sm sm:text-base text-slate-600 leading-relaxed max-w-xl">
              Every counter checkout splits VAT automatically, embeds your store
              BIN on thermal receipts, and posts balanced debit/credit entries
              directly into your accounting books.
            </p>
          </div>

          <ul className="space-y-2 text-sm text-slate-700">
            <li className="flex items-center gap-2.5">
              <CheckCircle2 size={16} className="text-emerald-600 shrink-0" />
              <span>Itemized VAT &amp; Mushak 6.3 calculated the instant a bill prints</span>
            </li>
            <li className="flex items-center gap-2.5">
              <CheckCircle2 size={16} className="text-emerald-600 shrink-0" />
              <span>Store BIN, order ID &amp; thermal barcode printed on every slip</span>
            </li>
            <li className="flex items-center gap-2.5">
              <CheckCircle2 size={16} className="text-emerald-600 shrink-0" />
              <span>Offline POS queues preserve sequence and post journals on sync</span>
            </li>
          </ul>

          {/* 2x2 Crisp Light Interactive Compliance Module Selector */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
            {QUICK_VAT_CARDS.map((card, idx) => {
              const selected = idx === activeIdx;
              const tone = TONE_STYLES[card.tone];
              const CardIcon =
                CARD_ICONS[card.code as keyof typeof CARD_ICONS] ?? Receipt;

              return (
                <div
                  key={card.code}
                  role="button"
                  tabIndex={0}
                  onClick={() => handleSelectCard(idx)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      handleSelectCard(idx);
                    }
                  }}
                  className={`group rounded-2xl border p-4 transition-all cursor-pointer flex flex-col justify-between gap-2.5 ${
                    selected
                      ? tone.activeBorder
                      : "border-slate-200/90 bg-white/85 hover:border-sky-300 hover:bg-sky-50/50 hover:shadow-sm hover:-translate-y-0.5 shadow-2xs"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border ${tone.iconWrap}`}
                      >
                        <CardIcon size={15} strokeWidth={1.85} />
                      </span>
                      <div className="min-w-0">
                        <p className="text-xs font-bold tracking-wide text-slate-900 truncate">
                          {card.code}
                        </p>
                        <p className="text-[10px] font-mono uppercase tracking-wider text-slate-500">
                          {card.badge}
                        </p>
                      </div>
                    </div>

                    <Link
                      href={card.href}
                      onClick={(e) => e.stopPropagation()}
                      aria-label={`Open ${card.code}`}
                      className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-slate-600 hover:bg-sky-600 hover:border-sky-600 hover:text-white transition-colors"
                    >
                      <ArrowRight size={13} />
                    </Link>
                  </div>

                  <p className="text-xs text-slate-600 leading-relaxed">
                    {card.desc}
                  </p>
                </div>
              );
            })}
          </div>

          <div className="pt-2 flex flex-wrap items-center gap-3">
            {onGetStarted ? (
              <button
                type="button"
                onClick={onGetStarted}
                className="inline-flex items-center gap-2 rounded-lg bg-gradient-to-r from-[#0B4F8A] to-[#0284C7] hover:from-[#094173] hover:to-[#0369A1] px-5 py-3 text-sm font-semibold text-white transition-all cursor-pointer shadow-lg shadow-sky-700/20"
              >
                <span>{ctaLabel}</span>
                <ArrowRight size={15} />
              </button>
            ) : (
              <Link
                href={ctaHref}
                className="inline-flex items-center gap-2 rounded-lg bg-gradient-to-r from-[#0B4F8A] to-[#0284C7] hover:from-[#094173] hover:to-[#0369A1] px-5 py-3 text-sm font-semibold text-white transition-all shadow-lg shadow-sky-700/20"
              >
                <span>{ctaLabel}</span>
                <ArrowRight size={15} />
              </Link>
            )}

            <Link
              href="/vat-compliance"
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white hover:border-sky-300 hover:bg-sky-50 hover:text-sky-700 px-4 py-3 text-sm font-semibold text-slate-800 transition-colors shadow-2xs"
            >
              <span>View Mushak Guide</span>
              <ArrowRight size={14} />
            </Link>
          </div>
        </div>

        {/* ═════════════════════════════════════════════════════════════════ */}
        {/* RIGHT 6 COLS: Light Glass Compliance Stage + Vector Thermal Feed  */}
        {/* ═════════════════════════════════════════════════════════════════ */}
        <div className="lg:col-span-6">
          <div className="rounded-3xl border border-slate-200/90 bg-white/90 backdrop-blur-md p-5 sm:p-6 shadow-[0_28px_70px_-20px_rgba(15,23,42,0.14)] space-y-4">
            {/* Stage Top Telemetry Bar + Cycle Progress + Play/Pause */}
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-semibold text-slate-800">
                  <span className="relative flex h-2.5 w-2.5">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-500 opacity-60" />
                    <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-500" />
                  </span>
                  <span>Real-Time Tax &amp; Journal Posting</span>
                </div>

                <div className="flex items-center gap-2">
                  <span
                    className={`rounded-md border px-2 py-0.5 text-[10px] font-mono font-bold ${activeTone.pill}`}
                  >
                    {activeCard.code}
                  </span>
                  <button
                    type="button"
                    onClick={() => setPrintCycle((c) => c + 1)}
                    title="Reprint thermal slip animation"
                    className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-slate-50 hover:bg-slate-100 px-2.5 py-1 text-[10px] font-semibold text-slate-700 transition-colors cursor-pointer"
                  >
                    <Printer size={11} />
                    <span>Reprint</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setAutoCycle((prev) => !prev)}
                    aria-label={autoCycle ? "Pause animation" : "Resume animation"}
                    className="inline-flex h-6 w-6 items-center justify-center rounded-md border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 transition-colors cursor-pointer"
                  >
                    {autoCycle ? <Pause size={11} /> : <Play size={11} />}
                  </button>
                </div>
              </div>

              {/* Live Cycle Progress Bar */}
              <div className="h-[2.5px] w-full rounded-full bg-slate-100 overflow-hidden">
                <motion.div
                  key={`vat-progress-${activeIdx}-${printCycle}-${autoCycle}`}
                  initial={{ width: "0%" }}
                  animate={{ width: autoCycle ? "100%" : "35%" }}
                  transition={{ duration: autoCycle ? 4.6 : 0.25, ease: "linear" }}
                  style={{ backgroundColor: activeTone.barColor }}
                  className="h-full"
                />
              </div>
            </div>

            {/* Stage Split: Left Light Double-Entry Feed | Right Thermal Printer & Crisp Vector Invoice */}
            <div className="flex flex-col md:flex-row gap-5 items-stretch">
              {/* LEFT PANEL: Live Double-Entry Journal Feed */}
              <div
                style={{ flex: "1 1 0%", minWidth: 0 }}
                className="rounded-2xl border border-slate-200 bg-[#F8FAFC] p-4 flex flex-col justify-between gap-4"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-[10px] font-mono uppercase tracking-wider text-slate-500 truncate">
                        {activeCard.summaryTag}
                      </p>
                      <h3 className="text-sm font-bold text-slate-900 mt-0.5 truncate">
                        {activeCard.title}
                      </h3>
                    </div>
                    <span className="rounded-full bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-[10px] font-semibold text-emerald-700 shrink-0">
                      Balanced
                    </span>
                  </div>

                  {/* Staggered Animated Dr / Cr Accounting Rows */}
                  <AnimatePresence mode="wait">
                    <motion.div
                      key={`${activeCard.code}-${printCycle}`}
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0 }}
                      transition={{ duration: 0.18 }}
                      className="space-y-2 pt-1"
                    >
                      {activeCard.ledgerRows.map((row, rowIdx) => (
                        <motion.div
                          key={row.label}
                          initial={{ opacity: 0, x: -12 }}
                          animate={{ opacity: 1, x: 0 }}
                          transition={{
                            duration: 0.28,
                            delay: 0.08 + rowIdx * 0.07,
                            ease: [0.22, 1, 0.36, 1],
                          }}
                          className="rounded-xl border border-slate-200/90 bg-white px-3 py-2.5 shadow-2xs flex items-center justify-between gap-2"
                        >
                          <div className="min-w-0">
                            <p className="text-xs font-semibold text-slate-900 truncate">
                              {row.label}
                            </p>
                            <p className="text-[10px] font-mono text-slate-500 truncate">
                              {row.account}
                            </p>
                          </div>

                          <div className="flex items-center gap-1.5 shrink-0">
                            <span className="text-xs font-mono font-bold text-slate-900 tabular-nums">
                              {row.value}
                            </span>
                            <span
                              className={`rounded border px-1.5 py-0.5 text-[9px] font-mono font-bold ${
                                row.side === "DR"
                                  ? "bg-sky-50 border-sky-200 text-sky-700"
                                  : row.side === "CR"
                                  ? "bg-amber-50 border-amber-200 text-amber-700"
                                  : "bg-emerald-50 border-emerald-200 text-emerald-700"
                              }`}
                            >
                              {row.side}
                            </span>
                          </div>
                        </motion.div>
                      ))}
                    </motion.div>
                  </AnimatePresence>
                </div>

                {/* Bottom Status & Step Switch Dots */}
                <div className="pt-3 border-t border-slate-200 flex items-center justify-between gap-2 text-[11px] text-slate-500">
                  <span className="inline-flex items-center gap-1.5 text-emerald-700 font-semibold">
                    <CheckCircle2 size={13} />
                    <span>Auto-synced to Books</span>
                  </span>
                  <div className="flex items-center gap-1.5">
                    {QUICK_VAT_CARDS.map((c, idx) => (
                      <button
                        key={c.code}
                        type="button"
                        onClick={() => handleSelectCard(idx)}
                        aria-label={`Select ${c.code}`}
                        className={`h-1.5 rounded-full transition-all cursor-pointer ${
                          idx === activeIdx
                            ? "w-5 bg-emerald-600"
                            : "w-1.5 bg-slate-300 hover:bg-slate-400"
                        }`}
                      />
                    ))}
                  </div>
                </div>
              </div>

              {/* RIGHT PANEL: Contrasting Dark Metallic 80mm Printer Head + Crisp White Receipt */}
              <div className="w-full md:w-[325px] shrink-0 flex flex-col items-center">
                {/* Sleek Dark Metallic Printer Head Housing (Sharp Physical Contrast on Light Stage) */}
                <div className="w-full rounded-t-xl bg-gradient-to-b from-[#1e293b] via-[#0f172a] to-[#090f1d] border border-slate-700 px-3.5 pt-2.5 pb-2 shadow-md">
                  <div className="flex items-center justify-between text-[10px] font-mono text-slate-300 mb-2">
                    <span className="inline-flex items-center gap-1.5 text-white font-semibold">
                      <Printer size={11} className="text-sky-400" />
                      <span>80mm Thermal • POS-01</span>
                    </span>
                    <span className="inline-flex items-center gap-1 text-emerald-400">
                      <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                      <span>Mushak-6.3</span>
                    </span>
                  </div>
                  {/* Recessed Paper Exit Mouth */}
                  <div className="w-full h-2 rounded-full bg-black border-b border-slate-600/40 shadow-inner" />
                </div>

                {/* Paper Clip Viewport — Crisp Vector Receipt Feeds Out Downward */}
                <div className="w-[94%] overflow-hidden px-1 pb-3 -mt-0.5">
                  <motion.div
                    key={`slip-${printCycle}`}
                    initial={{ y: -110, opacity: 0.25 }}
                    animate={{ y: 0, opacity: 1 }}
                    transition={{ duration: 0.72, ease: [0.16, 1, 0.3, 1] }}
                    className="relative bg-white text-slate-900 rounded-b-lg shadow-[0_18px_40px_-10px_rgba(15,23,42,0.22)] border-x border-b border-slate-200 px-4 pt-3.5 pb-3.5 font-mono antialiased"
                  >
                    {/* Subtle Verification Laser Sweep after Thermal Print */}
                    <motion.div
                      key={`laser-${printCycle}`}
                      aria-hidden
                      initial={{ top: "0%", opacity: 0.75 }}
                      animate={{ top: "100%", opacity: 0 }}
                      transition={{ duration: 1.15, delay: 0.45, ease: "easeInOut" }}
                      className="pointer-events-none absolute inset-x-0 h-8 bg-gradient-to-b from-transparent via-emerald-400/20 to-emerald-500/35 border-b border-emerald-500/70 z-20"
                    />

                    {/* Crisp Vector SalePay Receipt Header */}
                    <div className="text-center space-y-0.5 pb-2 border-b border-dashed border-slate-300">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={assetUrl("/logos/salepay-logo-blue.png")}
                        alt="SalePay Enterprise"
                        className="h-6 w-auto mx-auto object-contain mb-1"
                      />
                      <p className="text-xs font-extrabold tracking-[0.2em] text-slate-950">
                        SALEPAY POS
                      </p>
                      <p className="text-[9.5px] text-slate-600">
                        Dhaka Flagship Outlet • Counter #POS-01
                      </p>
                      <p className="text-[9px] text-slate-500">
                        BIN / VAT Reg No: 002938194-0101 • Mushak-6.3
                      </p>
                    </div>

                    {/* Order Metadata */}
                    <div className="py-2 border-b border-dashed border-slate-300 text-[9.5px] text-slate-700 space-y-0.5">
                      <div className="flex justify-between gap-2">
                        <span>
                          Order: <strong className="text-slate-900">INV-1A10A7B3AFB</strong>
                        </span>
                        <span className="text-slate-500">5 Oct 2026</span>
                      </div>
                      <div className="flex justify-between gap-2">
                        <span>Cust: Walk-in Customer</span>
                        <span>
                          Source: <strong className="text-slate-900">RETAIL</strong>
                        </span>
                      </div>
                    </div>

                    {/* Line Items Table */}
                    <div className="py-2 border-b border-dashed border-slate-300 space-y-1.5">
                      <div
                        style={{
                          display: "grid",
                          gridTemplateColumns: "1fr 26px 46px 56px",
                          gap: 4,
                        }}
                        className="text-[9px] font-bold text-slate-500 border-b border-slate-200 pb-1"
                      >
                        <span>ITEM / SKU</span>
                        <span className="text-center">QTY</span>
                        <span className="text-right">RATE</span>
                        <span className="text-right">TOTAL</span>
                      </div>

                      <div
                        style={{
                          display: "grid",
                          gridTemplateColumns: "1fr 26px 46px 56px",
                          gap: 4,
                        }}
                        className="items-start text-[10px]"
                      >
                        <div className="min-w-0">
                          <p className="font-bold text-slate-900 leading-tight truncate">
                            H&amp;S Shampoo 400ml
                          </p>
                          <p className="text-[8.5px] text-slate-400 leading-tight mt-0.5 truncate">
                            SKU: HNS-0400 • Main Branch
                          </p>
                        </div>
                        <span className="text-center text-slate-800 tabular-nums">
                          1
                        </span>
                        <span className="text-right text-slate-600 tabular-nums">
                          {getCurrencySymbol()}135
                        </span>
                        <span className="text-right font-bold text-slate-900 tabular-nums">
                          {getCurrencySymbol()}135.00
                        </span>
                      </div>
                    </div>

                    {/* Totals + Highlighted VAT Line */}
                    <div className="py-2 border-b border-slate-300 space-y-1 text-[10px]">
                      <div className="flex justify-between text-slate-600">
                        <span>Subtotal:</span>
                        <span className="font-semibold text-slate-900 tabular-nums">
                          {getCurrencySymbol()}135.00
                        </span>
                      </div>
                      <motion.div
                        key={`vat-row-${printCycle}`}
                        initial={{ backgroundColor: "rgba(16,185,129,0.22)" }}
                        animate={{ backgroundColor: "rgba(16,185,129,0.06)" }}
                        transition={{ duration: 0.9, delay: 0.75 }}
                        className="flex justify-between items-center rounded px-1.5 py-0.5 -mx-1.5 text-emerald-900 font-semibold"
                      >
                        <span>VAT (Mushak 6.3 - 15%):</span>
                        <span className="tabular-nums">{getCurrencySymbol()}20.25</span>
                      </motion.div>
                      <div className="flex justify-between text-slate-500">
                        <span>Shipping &amp; Handling:</span>
                        <span className="tabular-nums">{getCurrencySymbol()}0.00</span>
                      </div>
                    </div>

                    {/* Net Payable in Bold Crisp Red */}
                    <div className="py-2 border-b border-slate-300 flex items-baseline justify-between">
                      <span className="text-xs font-extrabold text-slate-950">
                        Net Payable:
                      </span>
                      <span className="text-sm font-extrabold text-red-600 tabular-nums">
                        {getCurrencySymbol()}155.25
                      </span>
                    </div>

                    {/* Tender Details */}
                    <div className="py-2 border-b border-dashed border-slate-300 space-y-0.5 text-[9.5px] text-slate-600">
                      <div className="flex justify-between">
                        <span>Tender Method:</span>
                        <span className="font-bold text-slate-900">CASH</span>
                      </div>
                      <div className="flex justify-between">
                        <span>Tendered / Received:</span>
                        <span className="font-semibold text-slate-900 tabular-nums">
                          {getCurrencySymbol()}155.25
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span>Paid Amount:</span>
                        <span className="font-semibold text-slate-900 tabular-nums">
                          {getCurrencySymbol()}155.25
                        </span>
                      </div>
                    </div>

                    {/* Razor-Sharp Vector Barcode + Attribution Footer */}
                    <div className="pt-2.5 text-center space-y-1">
                      <div
                        className="flex items-center justify-center gap-[1.5px] h-7"
                        aria-hidden
                      >
                        {BARCODE_PATTERN.map((w, i) => (
                          <span
                            key={i}
                            className="bg-slate-950 inline-block h-full"
                            style={{ width: `${w}px` }}
                          />
                        ))}
                      </div>
                      <p className="text-[9px] tracking-[0.18em] text-slate-600">
                        *INV-1A10A7B3AFB*
                      </p>
                      <p className="text-[9.5px] font-semibold text-slate-800 leading-snug pt-0.5">
                        Thank you for your business! Please visit us again.
                      </p>
                      <p className="text-[8.5px] text-slate-400">
                        Software By Blue Oceans Technologies Ltd
                      </p>
                    </div>
                  </motion.div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
