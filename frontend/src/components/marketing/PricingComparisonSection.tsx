"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ArrowRight, Check, Layers, Minus } from "lucide-react";
import { formatPlanQuota } from "@/lib/subscription-catalog";
import { useMarketingModal } from "./MarketingShell";
import { COMPARISON_ROWS } from "./marketing-data";
import { getCurrencySymbol } from "@/lib/format";

export function PricingComparisonSection({
  id = "pricing",
  showComparisonTable = false,
  showAddons = false,
  showComparisonLink = true,
}: {
  id?: string;
  showComparisonTable?: boolean;
  showAddons?: boolean;
  showComparisonLink?: boolean;
}) {
  const { plans, addons, openCheckoutModal } = useMarketingModal();
  const [billingCycle, setBillingCycle] = useState<"MONTHLY" | "YEARLY">("MONTHLY");

  return (
    <section
      id={id}
      className="bg-white py-20 sm:py-24 text-slate-900 border-b border-slate-200"
    >
      <div className="mx-auto w-full max-w-[1760px] px-4 sm:px-8 lg:px-12 space-y-12">
        {/* Header & Billing Cycle Switch */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
          <div className="max-w-2xl space-y-3">
            <p className="text-xs font-semibold uppercase tracking-wider text-sky-700">
              Transparent Subscription Plans
            </p>
            <h2 className="text-3xl sm:text-4xl font-bold tracking-tight text-slate-900 leading-tight">
              Pricing designed for single stores to national chains
            </h2>
            <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
              Every plan includes cloud ERP access, automated Mushak 6.3 VAT receipts,
              IndexedDB offline counter billing, and 14-day guided trial onboarding.
            </p>
          </div>

          <div className="inline-flex items-center rounded-xl border border-slate-200 bg-[#F8FAFC] p-1 self-start">
            <button
              type="button"
              onClick={() => setBillingCycle("MONTHLY")}
              className={`rounded-lg px-4 py-2 text-xs sm:text-sm font-semibold transition-colors cursor-pointer ${
                billingCycle === "MONTHLY"
                  ? "bg-sky-600 text-white shadow-xs"
                  : "text-slate-600 hover:bg-sky-50 hover:text-sky-700"
              }`}
            >
              Monthly Billing
            </button>
            <button
              type="button"
              onClick={() => setBillingCycle("YEARLY")}
              className={`rounded-lg px-4 py-2 text-xs sm:text-sm font-semibold transition-colors cursor-pointer flex items-center gap-2 ${
                billingCycle === "YEARLY"
                  ? "bg-sky-600 text-white shadow-xs"
                  : "text-slate-600 hover:bg-sky-50 hover:text-sky-700"
              }`}
            >
              <span>Annual Billing</span>
              <span className="rounded bg-emerald-100 px-1.5 py-0.5 text-[10px] font-bold text-emerald-700">
                Save Annual
              </span>
            </button>
          </div>
        </div>

        {/* 3 Plan Cards */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-stretch">
          {plans.map((plan) => {
            const isPopular = Boolean(plan.popular);
            const activePrice =
              billingCycle === "YEARLY" ? plan.yearlyPrice : plan.monthlyPrice;
            const monthlyEquivalent =
              billingCycle === "YEARLY"
                ? Math.round(plan.yearlyPrice / 12)
                : plan.monthlyPrice;

            return (
              <div
                key={plan.code}
                className={`rounded-2xl p-6 sm:p-8 flex flex-col justify-between gap-6 transition-all duration-200 hover:-translate-y-1 ${
                  isPopular
                    ? "bg-[#0A1628] text-white border-2 border-sky-500 shadow-[0_24px_60px_-20px_rgba(10,22,40,0.35)] hover:border-sky-400 hover:shadow-[0_28px_68px_-18px_rgba(2,132,199,0.4)]"
                    : "bg-[#F8FAFC] text-slate-900 border border-slate-200 hover:border-sky-400 hover:bg-sky-50/30 hover:shadow-[0_20px_48px_-20px_rgba(2,132,199,0.22)]"
                }`}
              >
                <div className="space-y-5">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h3
                        className={`text-xl font-bold ${
                          isPopular ? "text-white" : "text-slate-900"
                        }`}
                      >
                        {plan.name}
                      </h3>
                      <p
                        className={`mt-1 text-xs sm:text-sm leading-relaxed ${
                          isPopular ? "text-slate-300" : "text-slate-600"
                        }`}
                      >
                        {plan.description}
                      </p>
                    </div>
                    {isPopular && (
                      <span className="shrink-0 rounded-full bg-sky-500/20 border border-sky-400/40 px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-sky-300">
                        Recommended
                      </span>
                    )}
                  </div>

                  {/* Price Block */}
                  <div
                    className={`border-y py-4 ${
                      isPopular ? "border-white/10" : "border-slate-200"
                    }`}
                  >
                    <div className="flex items-baseline gap-2">
                      <span
                        className={`text-3xl sm:text-4xl font-bold tabular-nums ${
                          isPopular ? "text-white" : "text-slate-900"
                        }`}
                      >
                        {getCurrencySymbol()}{monthlyEquivalent.toLocaleString()}
                      </span>
                      <span
                        className={`text-sm ${
                          isPopular ? "text-slate-300" : "text-slate-500"
                        }`}
                      >
                        / month
                      </span>
                    </div>
                    <p
                      className={`mt-1 text-xs tabular-nums ${
                        isPopular ? "text-slate-400" : "text-slate-500"
                      }`}
                    >
                      {billingCycle === "YEARLY"
                        ? `Billed ${getCurrencySymbol()}${activePrice.toLocaleString()} annually`
                        : "Flexible month-to-month billing via SSLCommerz or invoice"}
                    </p>
                  </div>

                  {/* Quotas Summary */}
                  <div className="grid grid-cols-2 gap-2.5 text-xs">
                    <div
                      className={`rounded-lg px-3 py-2 border ${
                        isPopular
                          ? "border-white/10 bg-white/5 text-slate-200"
                          : "border-slate-200 bg-white text-slate-700"
                      }`}
                    >
                      <span className="block text-[10px] uppercase tracking-wider opacity-70">
                        Branches
                      </span>
                      <span className="font-semibold">
                        {formatPlanQuota(plan.maxBranches)}
                      </span>
                    </div>
                    <div
                      className={`rounded-lg px-3 py-2 border ${
                        isPopular
                          ? "border-white/10 bg-white/5 text-slate-200"
                          : "border-slate-200 bg-white text-slate-700"
                      }`}
                    >
                      <span className="block text-[10px] uppercase tracking-wider opacity-70">
                        POS Counters
                      </span>
                      <span className="font-semibold">
                        {formatPlanQuota(plan.maxPOS)}
                      </span>
                    </div>
                    <div
                      className={`rounded-lg px-3 py-2 border ${
                        isPopular
                          ? "border-white/10 bg-white/5 text-slate-200"
                          : "border-slate-200 bg-white text-slate-700"
                      }`}
                    >
                      <span className="block text-[10px] uppercase tracking-wider opacity-70">
                        Staff Users
                      </span>
                      <span className="font-semibold">
                        {formatPlanQuota(plan.maxUsers)}
                      </span>
                    </div>
                    <div
                      className={`rounded-lg px-3 py-2 border ${
                        isPopular
                          ? "border-white/10 bg-white/5 text-slate-200"
                          : "border-slate-200 bg-white text-slate-700"
                      }`}
                    >
                      <span className="block text-[10px] uppercase tracking-wider opacity-70">
                        Product SKUs
                      </span>
                      <span className="font-semibold">
                        {formatPlanQuota(plan.maxProducts, 100000)}
                      </span>
                    </div>
                  </div>

                  {/* Feature Checklist */}
                  <ul className="space-y-2.5 text-sm">
                    {plan.features.map((feat) => (
                      <li key={feat} className="flex items-start gap-2.5">
                        <Check
                          size={16}
                          className={`mt-0.5 shrink-0 ${
                            isPopular ? "text-emerald-400" : "text-sky-700"
                          }`}
                        />
                        <span
                          className={isPopular ? "text-slate-200" : "text-slate-700"}
                        >
                          {feat}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>

                {/* Actions */}
                <div className="space-y-2.5 pt-2">
                  <button
                    type="button"
                    onClick={() =>
                      openCheckoutModal({
                        planCode: plan.code,
                        billingCycle,
                        mode: "pay",
                      })
                    }
                    className={`w-full rounded-lg px-4 py-3 text-sm font-semibold transition-colors cursor-pointer flex items-center justify-center gap-2 ${
                      isPopular
                        ? "bg-sky-600 text-white hover:bg-sky-500"
                        : "bg-sky-600 text-white hover:bg-sky-700"
                    }`}
                  >
                    <span>Activate {plan.name}</span>
                    <ArrowRight size={15} />
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      openCheckoutModal({
                        planCode: plan.code,
                        billingCycle,
                        mode: "trial",
                      })
                    }
                    className={`w-full rounded-lg px-4 py-2.5 text-xs font-semibold border transition-colors cursor-pointer ${
                      isPopular
                        ? "border-white/20 text-slate-200 hover:border-sky-400/50 hover:bg-sky-500/20 hover:text-white"
                        : "border-slate-300 bg-white text-slate-700 hover:border-sky-300 hover:bg-sky-50 hover:text-sky-700"
                    }`}
                  >
                    Start 14-Day Free Trial
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        {/* Link to full comparison page when shown on / */}
        {showComparisonLink && !showComparisonTable && (
          <div className="flex flex-col sm:flex-row items-center justify-between gap-4 rounded-xl border border-slate-200 bg-[#F8FAFC] px-6 py-4 hover:border-sky-300 hover:bg-sky-50/40 transition-colors">
            <p className="text-sm text-slate-700">
              Need specialized add-ons (WhatsApp Invoices, Ecommerce Storefront, KDS) or side-by-side platform benchmarks?
            </p>
            <Link
              href="/pricing"
              className="inline-flex items-center gap-2 text-sm font-semibold text-sky-700 hover:text-sky-800 shrink-0"
            >
              <span>Compare Plans &amp; Add-ons</span>
              <ArrowRight size={15} />
            </Link>
          </div>
        )}

        {/* Industry Add-ons */}
        {showAddons && addons.length > 0 && (
          <div id="addons" className="pt-6 space-y-6">
            <div className="space-y-2 max-w-2xl">
              <p className="text-xs font-semibold uppercase tracking-wider text-sky-700">
                Modular Industry Extensions
              </p>
              <h3 className="text-2xl font-bold text-slate-900">
                Optional Add-Ons for Specialized Workflows
              </h3>
              <p className="text-sm text-slate-600">
                Enable only what your branches require—such as Kitchen KOT Displays, QR Menus,
                Ecommerce Storefronts, or WhatsApp notifications.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {addons.map((addon) => {
                const price =
                  billingCycle === "YEARLY"
                    ? Math.round(addon.yearlyPrice / 12)
                    : addon.monthlyPrice;
                return (
                  <div
                    key={addon.code}
                    className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-5 flex flex-col justify-between gap-4"
                  >
                    <div className="space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-sky-700">
                          <Layers size={14} />
                          <span>{addon.industry}</span>
                        </span>
                        {addon.badge && (
                          <span className="rounded bg-white border border-slate-200 px-2 py-0.5 text-[10px] font-semibold text-slate-600">
                            {addon.badge}
                          </span>
                        )}
                      </div>
                      <h4 className="text-base font-semibold text-slate-900">
                        {addon.name}
                      </h4>
                      <p className="text-xs text-slate-600 leading-relaxed">
                        {addon.description}
                      </p>
                    </div>
                    <div className="flex items-center justify-between border-t border-slate-200 pt-3">
                      <span className="text-sm font-bold text-slate-900 tabular-nums">
                        +{getCurrencySymbol()}{price.toLocaleString()}/mo
                      </span>
                      <button
                        type="button"
                        onClick={() => openCheckoutModal({ billingCycle, mode: "pay" })}
                        className="text-xs font-semibold text-sky-700 hover:text-sky-800 cursor-pointer"
                      >
                        Select with plan →
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* SalePay vs Generic POS Table */}
        {showComparisonTable && (
          <div id="comparison" className="pt-6 space-y-5">
            <div className="space-y-2">
              <p className="text-xs font-semibold uppercase tracking-wider text-sky-700">
                Architecture Benchmark
              </p>
              <h3 className="text-2xl font-bold text-slate-900">
                Why Operators Switch from Generic Billing Tools to SalePay
              </h3>
            </div>

            <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white">
              <table className="w-full text-left border-collapse min-w-[680px]">
                <thead>
                  <tr className="border-b border-slate-200 bg-[#F8FAFC] text-xs font-semibold uppercase tracking-wider text-slate-600">
                    <th className="px-6 py-4">Capability</th>
                    <th className="px-6 py-4 text-[#0A1628] bg-sky-50/70">
                      SalePay Enterprise Cloud + Offline ERP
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
                          <Check size={16} className="mt-0.5 text-emerald-600 shrink-0" />
                          <span>{row.salepay}</span>
                        </span>
                      </td>
                      <td className="px-6 py-4 text-slate-500">
                        <span className="inline-flex items-start gap-2">
                          <Minus size={16} className="mt-0.5 text-slate-400 shrink-0" />
                          <span>{row.generic}</span>
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
