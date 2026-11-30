"use client";

import React from "react";
import Link from "next/link";
import { ArrowRight, CheckCircle2, Cloud, Database, Monitor, WifiOff } from "lucide-react";
import { MarketingShell, useMarketingModal } from "@/components/marketing/MarketingShell";
import { DashboardShowcaseVFX } from "@/components/landing/DashboardShowcaseVFX";
import { EcosystemVFXShowcase } from "@/components/landing/EcosystemVFXShowcase";
import { HARDWARE_SUPPORT } from "@/components/marketing/marketing-data";

function SoftwareContent() {
  const { openCheckoutModal } = useMarketingModal();

  return (
    <>
      {/* Subpage Header + Web POS Interactive Deck */}
      <section
        id="web-pos"
        className="bg-[#0A1628] text-white border-b border-slate-800 py-14 sm:py-18 scroll-mt-24"
      >
        <div className="mx-auto w-full max-w-[1760px] px-4 sm:px-8 lg:px-12 space-y-10">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-8">
            <div className="max-w-3xl space-y-4">
              <div className="inline-flex items-center gap-2 rounded-full border border-sky-400/30 bg-sky-500/10 px-3 py-1 text-xs font-semibold uppercase tracking-wider text-sky-300">
                <Monitor size={14} />
                <span>Multi-Surface Counter Architecture</span>
              </div>
              <h1 className="text-3xl sm:text-5xl font-bold tracking-tight leading-tight">
                Web Cloud Counters, Dual Screens &amp; 5 Native Mobile Apps
              </h1>
              <p className="text-sm sm:text-base text-slate-300 leading-relaxed max-w-2xl">
                Switch between all 10 specialized browser POS counters below, test
                synchronized kitchen and customer displays, or explore Flutter
                mobile POS apps built for portable field billing.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3 shrink-0">
              <button
                type="button"
                onClick={() => openCheckoutModal({ mode: "trial" })}
                className="rounded-lg bg-sky-600 px-5 py-3 text-sm font-semibold text-white hover:bg-sky-500 transition-colors cursor-pointer inline-flex items-center gap-2"
              >
                <span>Launch Free Workspace</span>
                <ArrowRight size={16} />
              </button>
              <Link
                href="/resources#hardware"
                className="rounded-lg border border-white/20 bg-white/5 px-5 py-3 text-sm font-semibold text-white hover:bg-white/10 transition-colors"
              >
                Hardware Guide
              </Link>
            </div>
          </div>

          <DashboardShowcaseVFX
            surfaceTone="dark"
            onSelectVertical={(businessType) =>
              openCheckoutModal({ mode: "trial", businessType })
            }
          />
        </div>
      </section>

      {/* Live Counter Displays Anchor */}
      <div id="counter-displays" className="scroll-mt-24">
        <EcosystemVFXShowcase
          showFeaturesSection={false}
          showLiveDisplays={true}
          showMobileApp={false}
        />
      </div>

      {/* 5 Mobile POS Apps Anchor */}
      <div id="mobile-pos" className="scroll-mt-24">
        <EcosystemVFXShowcase
          showFeaturesSection={false}
          showLiveDisplays={false}
          showMobileApp={true}
        />
      </div>

      {/* Offline Engine & Counter Continuity */}
      <section
        id="offline-engine"
        className="bg-[#F8FAFC] py-20 sm:py-24 text-slate-900 scroll-mt-24"
      >
        <div className="mx-auto w-full max-w-[1760px] px-4 sm:px-8 lg:px-12 space-y-12">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
            <div className="lg:col-span-5 space-y-4">
              <div className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700">
                <WifiOff size={14} />
                <span>Offline Sync Architecture</span>
              </div>
              <h2 className="text-3xl sm:text-4xl font-bold tracking-tight text-slate-900">
                Keep billing smoothly even when broadband drops
              </h2>
              <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
                SalePay stores active product catalogs, customer credit profiles,
                and pending invoices directly inside IndexedDB on web counters
                and local SQLite queues inside Flutter mobile POS.
              </p>
              <ul className="space-y-2.5 text-sm text-slate-700 pt-2">
                <li className="flex items-start gap-2.5">
                  <CheckCircle2 size={16} className="mt-0.5 text-emerald-600 shrink-0" />
                  <span>Print 80mm / 58mm thermal receipts instantaneously offline</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <CheckCircle2 size={16} className="mt-0.5 text-emerald-600 shrink-0" />
                  <span>Hold and recall multiple baskets across active counter shifts</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <CheckCircle2 size={16} className="mt-0.5 text-emerald-600 shrink-0" />
                  <span>Automatic background sync replays queued invoices upon reconnect</span>
                </li>
              </ul>
            </div>

            <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-4">
              {HARDWARE_SUPPORT.map((hw) => {
                const Icon = hw.icon;
                return (
                  <div
                    key={hw.title}
                    className="rounded-2xl border border-slate-200 bg-white p-6 space-y-3"
                  >
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-sky-50 border border-sky-200 text-sky-700">
                      <Icon size={20} strokeWidth={1.75} />
                    </div>
                    <h3 className="text-base font-bold text-slate-900">
                      {hw.title}
                    </h3>
                    <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                      {hw.desc}
                    </p>
                  </div>
                );
              })}

              <div className="sm:col-span-2 rounded-2xl border border-slate-200 bg-[#0A1628] text-white p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-white/10 text-sky-300 shrink-0">
                    <Database size={20} />
                  </div>
                  <div>
                    <h3 className="text-base font-bold">
                      Cloud ERP + Multi-Branch Sync
                    </h3>
                    <p className="text-xs text-slate-300">
                      Consolidate stock, cash registers &amp; VAT ledgers automatically.
                    </p>
                  </div>
                </div>
                <Link
                  href="/features"
                  className="inline-flex items-center gap-1.5 text-sm font-semibold text-sky-300 hover:text-sky-200 shrink-0"
                >
                  <Cloud size={15} />
                  <span>See All Modules →</span>
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}

export default function SoftwarePage() {
  return (
    <MarketingShell defaultBusinessType="RESTAURANT">
      <SoftwareContent />
    </MarketingShell>
  );
}
