"use client";

import React from "react";
import { ArrowRight, CheckCircle2, Cpu, Phone } from "lucide-react";
import { siteConfig } from "@/config/site";
import {
  MarketingShell,
  useMarketingModal,
} from "@/components/marketing/MarketingShell";
import { HardwareShowcaseSection } from "@/components/marketing/HardwareShowcaseSection";

function HardwarePageContent() {
  const { openCheckoutModal } = useMarketingModal();
  const telHref = `tel:${siteConfig.supportPhone.replace(/[^+\d]/g, "")}`;

  return (
    <>
      <section className="bg-gradient-to-br from-[#F8FAFC] via-[#EDF4FF] to-[#F1F5F9] text-slate-900 border-b border-slate-200 py-14 sm:py-18">
        <div className="mx-auto w-full max-w-[1760px] px-4 sm:px-8 lg:px-12 flex flex-col lg:flex-row lg:items-end justify-between gap-8">
          <div className="max-w-3xl space-y-4">
            <span className="inline-flex items-center gap-2 rounded-full border border-sky-200 bg-white px-3.5 py-1 text-xs font-semibold text-sky-700 shadow-2xs">
              <Cpu size={13} />
              <span>Plug &amp; Play POS Hardware Ecosystem</span>
            </span>
            <h1 className="text-3xl sm:text-5xl font-bold tracking-tight text-slate-950 leading-[1.08]">
              Complete POS Hardware Guide for SalePay
            </h1>
            <p className="text-base sm:text-lg text-slate-600 leading-relaxed max-w-2xl">
              Use your existing counter equipment or build a new multi-lane setup
              with zero proprietary lock-in. Inspect all 12 supported POS
              terminals, printers, scanners, scales, displays, and cash drawers.
            </p>
            <div className="flex flex-wrap items-center gap-4 pt-1 text-xs sm:text-sm font-medium text-slate-700">
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 size={15} className="text-emerald-600" />
                Zero Proprietary Hardware Lock-In
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 size={15} className="text-emerald-600" />
                USB, LAN &amp; Bluetooth ESC/POS Ready
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 size={15} className="text-emerald-600" />
                Remote Counter Setup Assistance
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => openCheckoutModal({ mode: "trial" })}
              className="inline-flex items-center gap-2 rounded-lg bg-sky-600 hover:bg-sky-700 px-5 py-3 text-sm font-semibold text-white transition-colors shadow-sm cursor-pointer"
            >
              <span>Book Hardware Setup Demo</span>
              <ArrowRight size={15} />
            </button>
            <a
              href={telHref}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-3 text-sm font-semibold text-slate-800 hover:border-sky-300 hover:bg-sky-50 hover:text-sky-700 transition-colors"
            >
              <Phone size={15} className="text-sky-600" />
              <span className="tabular-nums">{siteConfig.supportPhone}</span>
            </a>
          </div>
        </div>
      </section>

      <HardwareShowcaseSection id="hardware" surface="tinted" />
    </>
  );
}

export default function HardwarePage() {
  return (
    <MarketingShell>
      <HardwarePageContent />
    </MarketingShell>
  );
}
