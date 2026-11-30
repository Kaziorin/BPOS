"use client";

import React from "react";
import Link from "next/link";
import { ArrowRight, Check, Layers, Minus } from "lucide-react";
import {
  MarketingShell,
  useMarketingModal,
} from "@/components/marketing/MarketingShell";
import {
  COMPARISON_ROWS,
  ERP_MODULE_SUITES,
} from "@/components/marketing/marketing-data";

function FeaturesDirectoryContent() {
  const { openCheckoutModal } = useMarketingModal();

  return (
    <>
      <section className="bg-[#0A1628] text-white border-b border-slate-800 py-14 sm:py-18">
        <div className="mx-auto w-full max-w-[1760px] px-4 sm:px-8 lg:px-12 space-y-8">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-8">
            <div className="max-w-3xl space-y-4">
              <div className="inline-flex items-center gap-2 rounded-full border border-sky-400/30 bg-sky-500/10 px-3 py-1 text-xs font-semibold uppercase tracking-wider text-sky-300">
                <Layers size={14} />
                <span>Complete Enterprise ERP &amp; POS Directory</span>
              </div>
              <h1 className="text-3xl sm:text-5xl font-bold tracking-tight leading-tight">
                Six Integrated Suites Built Into One Connected Workspace
              </h1>
              <p className="text-sm sm:text-base text-slate-300 leading-relaxed max-w-2xl">
                Run every operational department—from high-speed offline POS counters
                and warehouse FEFO batches to GRN landed costing, customer EMI ledgers,
                Mushak 6.3 VAT journals, and staff commissions—without fragmented plug-ins.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3 shrink-0">
              <button
                type="button"
                onClick={() => openCheckoutModal({ mode: "trial" })}
                className="rounded-lg bg-sky-600 px-5 py-3 text-sm font-semibold text-white hover:bg-sky-500 transition-colors cursor-pointer inline-flex items-center gap-2"
              >
                <span>Start Free 14-Day Trial</span>
                <ArrowRight size={16} />
              </button>
              <Link
                href="/pricing"
                className="rounded-lg border border-white/20 bg-white/5 px-5 py-3 text-sm font-semibold text-white hover:bg-white/10 transition-colors"
              >
                Plans &amp; Pricing
              </Link>
            </div>
          </div>

          {/* Anchor Quick Jump Pills */}
          <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-white/10">
            {ERP_MODULE_SUITES.map((suite) => (
              <a
                key={suite.id}
                href={`#${suite.id}`}
                className="rounded-lg border border-white/15 bg-white/5 px-3.5 py-2 text-xs font-semibold text-slate-200 hover:bg-white/10 transition-colors"
              >
                {suite.label}
              </a>
            ))}
          </div>
        </div>
      </section>

      {/* All 6 Suites Detailed Sections */}
      <section className="bg-white py-16 sm:py-20 text-slate-900 border-b border-slate-200">
        <div className="mx-auto w-full max-w-[1760px] px-4 sm:px-8 lg:px-12 space-y-10">
          {ERP_MODULE_SUITES.map((suite, idx) => {
            const Icon = suite.icon;
            return (
              <div
                key={suite.id}
                id={suite.id}
                className="rounded-2xl border border-slate-200 bg-[#F8FAFC] p-6 sm:p-8 lg:p-10 scroll-mt-24"
              >
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
                  <div className="lg:col-span-4 space-y-4">
                    <div className="flex items-center gap-3">
                      <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-white border border-slate-200 text-sky-700 shadow-xs">
                        <Icon size={21} strokeWidth={1.75} />
                      </div>
                      <span className="text-xs font-mono font-bold text-slate-400">
                        SUITE 0{idx + 1}
                      </span>
                    </div>
                    <div className="space-y-2">
                      <h2 className="text-2xl font-bold text-slate-900">
                        {suite.label}
                      </h2>
                      <p className="text-sm text-slate-600 leading-relaxed">
                        {suite.shortDesc}
                      </p>
                    </div>
                    {suite.id === "accounting" && (
                      <Link
                        href="/vat-compliance"
                        className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 hover:text-emerald-800"
                      >
                        <span>Explore Mushak 6.3 Engine →</span>
                      </Link>
                    )}
                    {suite.id === "pos" && (
                      <Link
                        href="/software"
                        className="inline-flex items-center gap-1.5 text-xs font-semibold text-sky-700 hover:text-sky-800"
                      >
                        <span>Preview 10 POS Counters &amp; Mobile Apps →</span>
                      </Link>
                    )}
                  </div>

                  <div className="lg:col-span-8 grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {suite.highlights.map((item) => (
                      <div
                        key={item.title}
                        className="rounded-xl border border-slate-200 bg-white p-5 space-y-2"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <h3 className="text-base font-bold text-slate-900">
                            {item.title}
                          </h3>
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
            );
          })}
        </div>
      </section>

      {/* Architecture Benchmark Table */}
      <section className="bg-[#F8FAFC] py-16 sm:py-20 text-slate-900">
        <div className="mx-auto w-full max-w-[1760px] px-4 sm:px-8 lg:px-12 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div className="space-y-2">
              <p className="text-xs font-semibold uppercase tracking-wider text-sky-700">
                Platform Comparison
              </p>
              <h2 className="text-2xl sm:text-3xl font-bold text-slate-900">
                SalePay Enterprise vs. Generic Single-Screen POS
              </h2>
            </div>
            <Link
              href="/pricing"
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-sky-700 hover:text-sky-800"
            >
              <span>See Plans &amp; Add-ons</span>
              <ArrowRight size={15} />
            </Link>
          </div>

          <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white">
            <table className="w-full text-left border-collapse min-w-[680px]">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-600">
                  <th className="px-6 py-4">Capability</th>
                  <th className="px-6 py-4 text-[#0A1628] bg-sky-50/70">
                    SalePay Enterprise
                  </th>
                  <th className="px-6 py-4 text-slate-500">Generic Billing Apps</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-sm">
                {COMPARISON_ROWS.map((row) => (
                  <tr key={row.feature} className="hover:bg-slate-50/70">
                    <td className="px-6 py-4 font-semibold text-slate-900">
                      {row.feature}
                    </td>
                    <td className="px-6 py-4 bg-sky-50/35 text-slate-800">
                      <span className="inline-flex items-start gap-2">
                        <Check
                          size={16}
                          className="mt-0.5 text-emerald-600 shrink-0"
                        />
                        <span>{row.salepay}</span>
                      </span>
                    </td>
                    <td className="px-6 py-4 text-slate-500">
                      <span className="inline-flex items-start gap-2">
                        <Minus
                          size={16}
                          className="mt-0.5 text-slate-400 shrink-0"
                        />
                        <span>{row.generic}</span>
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>
    </>
  );
}

export default function FeaturesPage() {
  return (
    <MarketingShell defaultBusinessType="RETAIL">
      <FeaturesDirectoryContent />
    </MarketingShell>
  );
}
