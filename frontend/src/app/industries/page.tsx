"use client";

import React, { useState } from "react";
import Link from "next/link";
import { assetUrl } from "@/lib/assets";
import { ArrowRight, CheckCircle2, Layers } from "lucide-react";
import { MarketingShell, useMarketingModal } from "@/components/marketing/MarketingShell";
import { INDUSTRY_SPECS } from "@/components/marketing/marketing-data";

const INDUSTRY_GROUPS = [
  { id: "ALL", label: "All 10 Industries" },
  { id: "FOOD", label: "Food & Hospitality", slugs: ["restaurant", "bakery"] },
  { id: "COMMERCE", label: "Retail, Pharma & Mart", slugs: ["retail", "pharmacy", "grocery"] },
  { id: "B2B", label: "Wholesale, Factory & Franchise", slugs: ["wholesale", "manufacturing", "franchise"] },
  { id: "SERVICES", label: "Salon & Repair Services", slugs: ["salon", "repair"] },
];

function IndustriesDirectoryContent() {
  const { openCheckoutModal } = useMarketingModal();
  const [groupFilter, setGroupFilter] = useState("ALL");

  const activeGroup = INDUSTRY_GROUPS.find((g) => g.id === groupFilter);
  const visibleIndustries =
    !activeGroup || !activeGroup.slugs
      ? INDUSTRY_SPECS
      : INDUSTRY_SPECS.filter((ind) => activeGroup.slugs?.includes(ind.slug));

  return (
    <>
      <section className="bg-[#0A1628] text-white border-b border-slate-800 py-14 sm:py-18">
        <div className="mx-auto w-full max-w-[1760px] px-4 sm:px-8 lg:px-12 flex flex-col lg:flex-row lg:items-end justify-between gap-8">
          <div className="max-w-3xl space-y-4">
            <div className="inline-flex items-center gap-2 rounded-full border border-sky-400/30 bg-sky-500/10 px-3 py-1 text-xs font-semibold uppercase tracking-wider text-sky-300">
              <Layers size={14} />
              <span>10 Purpose-Built Vertical POS Counters</span>
            </div>
            <h1 className="text-3xl sm:text-5xl font-bold tracking-tight leading-tight">
              Every Industry Gets Its Own Specialized POS Interface
            </h1>
            <p className="text-sm sm:text-base text-slate-300 leading-relaxed max-w-2xl">
              Unlike generic single-screen POS software, SalePay equips pharmacies
              with FEFO expiry controls, restaurants with floor plans &amp; KOTs,
              repair shops with IMEI job cards, and wholesalers with dealer credit
              ledgers—all sharing one unified ERP backbone.
            </p>
          </div>

          <button
            type="button"
            onClick={() => openCheckoutModal({ mode: "trial" })}
            className="rounded-lg bg-sky-600 px-5 py-3 text-sm font-semibold text-white hover:bg-sky-500 transition-colors cursor-pointer inline-flex items-center gap-2 self-start shrink-0"
          >
            <span>Book an Industry Demo</span>
            <ArrowRight size={16} />
          </button>
        </div>
      </section>

      <section className="bg-[#F8FAFC] py-16 sm:py-20 text-slate-900">
        <div className="mx-auto w-full max-w-[1760px] px-4 sm:px-8 lg:px-12 space-y-10">
          {/* Category Filter Tabs */}
          <div className="flex flex-wrap items-center gap-2">
            {INDUSTRY_GROUPS.map((g) => (
              <button
                key={g.id}
                type="button"
                onClick={() => setGroupFilter(g.id)}
                className={`rounded-lg px-4 py-2 text-xs sm:text-sm font-semibold border transition-colors cursor-pointer ${
                  groupFilter === g.id
                    ? "bg-[#0A1628] border-[#0A1628] text-white"
                    : "bg-white border-slate-200 text-slate-700 hover:bg-slate-100"
                }`}
              >
                {g.label}
              </button>
            ))}
          </div>

          {/* Rich Industry Showcase Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 lg:gap-8">
            {visibleIndustries.map((ind) => {
              const Icon = ind.icon;
              return (
                <div
                  key={ind.slug}
                  className="rounded-2xl border border-slate-200 bg-white overflow-hidden shadow-xs flex flex-col justify-between"
                >
                  <div>
                    <Link
                      href={`/industries/${ind.slug}`}
                      className="block relative aspect-[16/9] w-full bg-slate-100 border-b border-slate-200 overflow-hidden group"
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={assetUrl(ind.webImage)}
                        alt={`${ind.name} live interface`}
                        className="h-full w-full object-cover object-top transition-transform duration-300 group-hover:scale-[1.02]"
                      />
                      {ind.mobileImage && (
                        <span className="absolute top-3 right-3 rounded-full bg-slate-950/80 px-2.5 py-1 text-[11px] font-semibold text-white backdrop-blur-xs">
                          + Mobile POS App
                        </span>
                      )}
                    </Link>

                    <div className="p-6 space-y-4">
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-center gap-3">
                          <span
                            className="flex h-10 w-10 items-center justify-center rounded-xl text-white shrink-0"
                            style={{ backgroundColor: ind.accentHex }}
                          >
                            <Icon size={20} strokeWidth={1.85} />
                          </span>
                          <div>
                            <h2 className="text-xl font-bold text-slate-900">
                              {ind.name}
                            </h2>
                            <p className="text-xs font-medium text-sky-700">
                              {ind.headline}
                            </p>
                          </div>
                        </div>
                      </div>

                      <p className="text-sm text-slate-600 leading-relaxed">
                        {ind.description}
                      </p>

                      <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-2 border-t border-slate-100">
                        {ind.highlights.map((item) => (
                          <li
                            key={item}
                            className="flex items-start gap-2 text-xs text-slate-700"
                          >
                            <CheckCircle2
                              size={14}
                              className="mt-0.5 shrink-0 text-emerald-600"
                            />
                            <span>{item}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>

                  <div className="px-6 py-4 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3">
                    <Link
                      href={`/industries/${ind.slug}`}
                      className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#0A1628] hover:text-sky-700 transition-colors"
                    >
                      <span>Explore {ind.shortName} Workflows</span>
                      <ArrowRight size={15} />
                    </Link>

                    <button
                      type="button"
                      onClick={() =>
                        openCheckoutModal({
                          mode: "trial",
                          businessType: ind.businessType,
                        })
                      }
                      className="rounded-lg bg-sky-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-sky-500 transition-colors cursor-pointer"
                    >
                      Start {ind.shortName} Trial
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>
    </>
  );
}

export default function IndustriesPage() {
  return (
    <MarketingShell defaultBusinessType="RESTAURANT">
      <IndustriesDirectoryContent />
    </MarketingShell>
  );
}
