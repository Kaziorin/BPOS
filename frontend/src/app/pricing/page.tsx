"use client";

import React from "react";
import Link from "next/link";
import { ArrowRight, CreditCard, ShieldCheck } from "lucide-react";
import {
  MarketingShell,
  useMarketingModal,
} from "@/components/marketing/MarketingShell";
import { PricingComparisonSection } from "@/components/marketing/PricingComparisonSection";

function PricingPageContent() {
  const { openCheckoutModal } = useMarketingModal();

  return (
    <>
      <section className="bg-[#0A1628] text-white border-b border-slate-800 py-14 sm:py-18">
        <div className="mx-auto w-full max-w-[1760px] px-4 sm:px-8 lg:px-12 flex flex-col lg:flex-row lg:items-end justify-between gap-8">
          <div className="max-w-3xl space-y-4">
            <div className="inline-flex items-center gap-2 rounded-full border border-sky-400/30 bg-sky-500/10 px-3 py-1 text-xs font-semibold uppercase tracking-wider text-sky-300">
              <CreditCard size={14} />
              <span>Plans, Quotas &amp; Add-Ons</span>
            </div>
            <h1 className="text-3xl sm:text-5xl font-bold tracking-tight leading-tight">
              Predictable Cloud POS &amp; ERP Pricing Built to Scale
            </h1>
            <p className="text-sm sm:text-base text-slate-300 leading-relaxed max-w-2xl">
              Start with a 14-day guided trial or activate immediately online via
              SSLCommerz (Card, bKash, Nagad). Upgrade branch quotas or toggle
              vertical add-ons whenever your store expands.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => openCheckoutModal({ mode: "trial" })}
              className="rounded-lg bg-sky-600 px-5 py-3 text-sm font-semibold text-white hover:bg-sky-500 transition-colors cursor-pointer inline-flex items-center gap-2"
            >
              <span>Start 14-Day Free Trial</span>
              <ArrowRight size={16} />
            </button>
            <Link
              href="/resources#faq"
              className="rounded-lg border border-white/20 bg-white/5 px-5 py-3 text-sm font-semibold text-white hover:bg-white/10 transition-colors"
            >
              Read Billing FAQ
            </Link>
          </div>
        </div>
      </section>

      <PricingComparisonSection
        id="plans"
        showComparisonTable={true}
        showAddons={true}
        showComparisonLink={false}
      />

      <section className="bg-[#F8FAFC] py-14 sm:py-16 text-slate-900">
        <div className="mx-auto w-full max-w-[1760px] px-4 sm:px-8 lg:px-12 flex flex-col sm:flex-row sm:items-center justify-between gap-6 rounded-2xl border border-slate-200 bg-white p-6 sm:p-8">
          <div className="flex items-start gap-4 max-w-2xl">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700">
              <ShieldCheck size={20} />
            </div>
            <div className="space-y-1">
              <h2 className="text-lg sm:text-xl font-bold text-slate-900">
                Multi-Branch Franchise or Custom Migration?
              </h2>
              <p className="text-sm text-slate-600">
                Need bulk CSV migration from existing software, dedicated branch
                onboarding, or multi-outlet franchise provisioning?
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => openCheckoutModal({ mode: "trial" })}
            className="rounded-lg bg-[#0A1628] px-5 py-3 text-sm font-semibold text-white hover:bg-slate-800 transition-colors cursor-pointer shrink-0"
          >
            Request Assisted Setup →
          </button>
        </div>
      </section>
    </>
  );
}

export default function PricingPage() {
  return (
    <MarketingShell defaultBusinessType="RETAIL">
      <PricingPageContent />
    </MarketingShell>
  );
}
