"use client";

import React from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { ArrowRight, CheckCircle2 } from "lucide-react";
import { QUICK_VAT_CARDS } from "./marketing-data";

export function VatComplianceSection({
  onGetStarted,
  ctaLabel = "Explore VAT & Mushak Engine",
  ctaHref = "/vat-compliance",
}: {
  onGetStarted?: () => void;
  ctaLabel?: string;
  ctaHref?: string;
}) {
  return (
    <section
      id="qr-invoices"
      className="relative bg-[#0A1628] text-white py-20 sm:py-24 border-b border-slate-800 overflow-hidden"
    >
      {/* Subtle architectural dot backdrop */}
      <div
        className="pointer-events-none absolute inset-0 opacity-[0.04]"
        style={{
          backgroundImage:
            "radial-gradient(circle, rgba(255,255,255,0.6) 1px, transparent 1px)",
          backgroundSize: "24px 24px",
        }}
        aria-hidden
      />

      <div className="relative z-10 mx-auto w-full max-w-[1760px] px-4 sm:px-8 lg:px-12 grid grid-cols-1 lg:grid-cols-12 gap-12 xl:gap-16 items-center">
        {/* LEFT 6 COLS: Narrative + 3 Checkpoints + 4 Compliance Modules */}
        <div className="lg:col-span-6 space-y-6">
          <div className="space-y-3">
            <h2 className="text-3xl sm:text-5xl font-bold tracking-tight leading-[1.1] text-white">
              Stay compliant with VAT &amp; Mushak 6.3 —{" "}
              <span className="text-emerald-400">automatically.</span>
            </h2>
            <p className="text-sm sm:text-base text-slate-300 leading-relaxed max-w-2xl">
              Built-in VAT and tax accounting calculates line-level tax rates at
              counter checkout, embeds store BIN/TIN on thermal receipts, and syncs
              every invoice directly into your accounting books without manual spreadsheets.
            </p>
          </div>

          <ul className="space-y-2.5 text-sm text-slate-200">
            <li className="flex items-center gap-2.5">
              <CheckCircle2 size={17} className="text-emerald-400 shrink-0" />
              <span>Every invoice records VAT &amp; Mushak 6.3 lines the moment it prints</span>
            </li>
            <li className="flex items-center gap-2.5">
              <CheckCircle2 size={17} className="text-emerald-400 shrink-0" />
              <span>Merchant BIN, invoice sequence &amp; QR verification printed per receipt</span>
            </li>
            <li className="flex items-center gap-2.5">
              <CheckCircle2 size={17} className="text-emerald-400 shrink-0" />
              <span>Offline POS invoices queue tax entries cleanly and post automatically on sync</span>
            </li>
          </ul>

          {/* 4 Interactive Compliance Module Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 pt-2">
            {QUICK_VAT_CARDS.map((card) => {
              const badgeColors =
                card.tone === "emerald"
                  ? "bg-emerald-500 text-white"
                  : card.tone === "sky"
                  ? "bg-sky-500 text-white"
                  : card.tone === "amber"
                  ? "bg-amber-500 text-white"
                  : "bg-indigo-500 text-white";

              return (
                <Link
                  key={card.code}
                  href={card.href}
                  className="group rounded-xl border border-slate-700/80 bg-[#102038] hover:border-slate-500 hover:bg-[#142642] p-4 transition-colors flex items-start justify-between gap-3"
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <span
                      className={`mt-0.5 rounded-lg px-2 py-1.5 text-[10px] font-bold uppercase tracking-wide shrink-0 ${badgeColors}`}
                    >
                      {card.badge}
                    </span>
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-white group-hover:text-sky-300 transition-colors">
                        {card.code}
                      </p>
                      <p className="mt-0.5 text-[11px] text-slate-400 leading-snug">
                        {card.desc}
                      </p>
                    </div>
                  </div>
                  <ArrowRight
                    size={14}
                    className="text-slate-500 group-hover:text-white shrink-0 mt-1 transition-colors"
                  />
                </Link>
              );
            })}
          </div>

          <div className="pt-2">
            {onGetStarted ? (
              <button
                type="button"
                onClick={onGetStarted}
                className="inline-flex items-center gap-2 rounded-lg bg-sky-600 hover:bg-sky-500 px-5 py-3 text-sm font-semibold text-white transition-colors cursor-pointer"
              >
                <span>{ctaLabel}</span>
                <ArrowRight size={15} />
              </button>
            ) : (
              <Link
                href={ctaHref}
                className="inline-flex items-center gap-2 rounded-lg bg-sky-600 hover:bg-sky-500 px-5 py-3 text-sm font-semibold text-white transition-colors"
              >
                <span>{ctaLabel}</span>
                <ArrowRight size={15} />
              </Link>
            )}
          </div>
        </div>

        {/* RIGHT 6 COLS: Real Tilted Thermal Sample Receipt + Live Ledger Sync Panel */}
        <div className="lg:col-span-6 flex flex-col sm:flex-row items-center justify-center gap-6 relative py-4">
          {/* Floating Live Filing & Accounting Card */}
          <motion.div
            initial={{ opacity: 0, x: -16, y: 12 }}
            whileInView={{ opacity: 1, x: 0, y: 0 }}
            viewport={{ once: true, amount: 0.35 }}
            transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
            className="w-full sm:w-64 rounded-xl border border-slate-700 bg-[#0F1E35] p-4 shadow-2xl space-y-3 sm:self-end sm:mb-8 z-20"
          >
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-200 border-b border-slate-800 pb-2.5">
              <span className="h-2 w-2 rounded-full bg-emerald-400" />
              <span>Live Tax &amp; Ledger Status</span>
            </div>

            <div className="space-y-2.5 text-xs">
              {[
                { key: "Mushak 6.3", status: "Recorded" },
                { key: "Output VAT", status: "Posted to 2100" },
                { key: "COGS & Stock", status: "Deducted" },
                { key: "Offline Queue", status: "Synced live" },
              ].map((row, idx) => (
                <motion.div
                  key={row.key}
                  initial={{ opacity: 0, x: -8 }}
                  whileInView={{ opacity: 1, x: 0 }}
                  viewport={{ once: true, amount: 0.35 }}
                  transition={{ duration: 0.3, delay: 0.1 + idx * 0.06 }}
                  className="flex items-center justify-between gap-2"
                >
                  <span className="font-mono text-slate-400">{row.key}</span>
                  <span className="inline-flex items-center gap-1 font-medium text-emerald-400">
                    <CheckCircle2 size={12} />
                    {row.status}
                  </span>
                </motion.div>
              ))}
            </div>
          </motion.div>

          {/* Authentic SalePay 80mm Sample Thermal Invoice */}
          <motion.div
            initial={{ opacity: 0, y: 24, rotate: 3 }}
            whileInView={{ opacity: 1, y: 0, rotate: 1.5 }}
            whileHover={{ rotate: 0, y: -5, scale: 1.015 }}
            viewport={{ once: true, amount: 0.35 }}
            transition={{ type: "spring", stiffness: 220, damping: 24 }}
            className="relative w-full max-w-[330px] rounded-xl bg-white p-2 shadow-[0_32px_70px_-15px_rgba(0,0,0,0.65)] border border-slate-200 cursor-default"
          >
            <span className="absolute -top-3 right-5 rounded-full bg-sky-600 px-3 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white shadow-sm z-10">
              Sample Receipt
            </span>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/pos-screens/salepay-sample-invoice.png"
              alt="SalePay POS Mushak 6.3 Thermal Invoice — INV-1A10A7B3AFB"
              className="w-full h-auto rounded-lg block select-none"
            />
          </motion.div>
        </div>
      </div>
    </section>
  );
}
