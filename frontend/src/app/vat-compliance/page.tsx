"use client";

import React from "react";
import Link from "next/link";
import { ArrowRight, CheckCircle2, FileCheck2, QrCode, Receipt, ShieldCheck } from "lucide-react";
import { MarketingShell, useMarketingModal } from "@/components/marketing/MarketingShell";
import { VatComplianceSection } from "@/components/marketing/VatComplianceSection";
import { LANDING_FAQS } from "@/components/marketing/marketing-data";

const COMPLIANCE_WORKFLOW_STEPS = [
  {
    id: "qr-invoices",
    icon: QrCode,
    step: "Step 01 • Settings & BIN Binding",
    title: "Configure Store BIN, TIN & Mushak 6.3 Series Once",
    detail:
      "Enter your registered Business Identification Number (BIN), store trade license header, tax percentage, and thermal receipt footer once per organization or branch.",
    points: [
      "Supports standard VAT %, zero-rated items, and tax-inclusive or exclusive pricing",
      "Embeds scannable verification QR codes and unique sequential Mushak numbers on every slip",
    ],
  },
  {
    id: "ledger-sync",
    icon: Receipt,
    step: "Step 02 • Real-Time Ledger Mapping",
    title: "Automatic Output VAT, Input VAT & Balanced Journal Posting",
    detail:
      "Every finalized POS counter sale and supplier Goods Received Note (GRN) splits taxable base amounts and VAT liabilities straight into your chart of accounts.",
    points: [
      "Output VAT payable recorded automatically on POS invoices and B2B credit dispatches",
      "Input VAT purchase credit tracked from vendor bills, returns, and purchase adjustments",
    ],
  },
  {
    id: "audit-trail",
    icon: FileCheck2,
    step: "Step 03 • Export & Audit Readiness",
    title: "Chronological Registers, Offline Sync & Immutable Audit Trail",
    detail:
      "Even when a branch drops offline, local IndexedDB queues preserve exact timestamps, tax splits, and sequential receipt metadata until cloud reconnection completes.",
    points: [
      "Zero duplicate invoice numbers across multiple counter tabs",
      "Instant filtering by branch, cashier shift, payment method, and VAT bucket",
    ],
  },
];

function VatComplianceContent() {
  const { openCheckoutModal } = useMarketingModal();
  const vatFaqs = LANDING_FAQS.filter(
    (item) =>
      item.q.toLowerCase().includes("vat") ||
      item.q.toLowerCase().includes("mushak") ||
      item.q.toLowerCase().includes("offline")
  );

  return (
    <>
      {/* Subpage Header Banner */}
      <section className="bg-[#0A1628] text-white border-b border-slate-800 py-14 sm:py-18">
        <div className="mx-auto w-full max-w-[1760px] px-4 sm:px-8 lg:px-12 flex flex-col lg:flex-row lg:items-end justify-between gap-8">
          <div className="max-w-3xl space-y-4">
            <div className="inline-flex items-center gap-2 rounded-full border border-emerald-400/30 bg-emerald-500/10 px-3 py-1 text-xs font-semibold uppercase tracking-wider text-emerald-300">
              <ShieldCheck size={14} />
              <span>VAT, Mushak 6.3 &amp; Double-Entry Engine</span>
            </div>
            <h1 className="text-3xl sm:text-5xl font-bold tracking-tight leading-tight">
              Automated Mushak 6.3 Invoicing &amp; Double-Entry Tax Compliance
            </h1>
            <p className="text-sm sm:text-base text-slate-300 leading-relaxed max-w-2xl">
              Generate compliant thermal &amp; A4 tax invoices at full counter speed
              while keeping your Mushak registers, purchase input credits, and
              accounting ledger permanently reconciled.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => openCheckoutModal({ mode: "trial" })}
              className="rounded-lg bg-sky-600 px-5 py-3 text-sm font-semibold text-white hover:bg-sky-500 transition-colors cursor-pointer inline-flex items-center gap-2"
            >
              <span>Book VAT &amp; Mushak Demo</span>
              <ArrowRight size={16} />
            </button>
            <Link
              href="/features#accounting"
              className="rounded-lg border border-white/20 bg-white/5 px-5 py-3 text-sm font-semibold text-white hover:bg-white/10 transition-colors"
            >
              View Accounting Module
            </Link>
          </div>
        </div>
      </section>

      {/* Main High-Craft Dark Compliance Showcase + Receipt */}
      <VatComplianceSection
        onGetStarted={() => openCheckoutModal({ mode: "trial" })}
        ctaLabel="Start Free 14-Day Trial"
        ctaHref="/pricing"
      />

      {/* Step-by-Step Workflow Architecture */}
      <section className="bg-white py-20 sm:py-24 text-slate-900 border-b border-slate-200">
        <div className="mx-auto w-full max-w-[1760px] px-4 sm:px-8 lg:px-12 space-y-12">
          <div className="max-w-2xl space-y-3">
            <p className="text-xs font-semibold uppercase tracking-wider text-sky-700">
              End-to-End Tax Architecture
            </p>
            <h2 className="text-3xl sm:text-4xl font-bold tracking-tight text-slate-900">
              Built into every counter click, not bolted on afterward
            </h2>
            <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
              Cashiers bill customers normally in Retail, Restaurant, Pharmacy, or
              Wholesale counters—SalePay handles BIN headers, itemized VAT splits, and
              general ledger entries automatically underneath.
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {COMPLIANCE_WORKFLOW_STEPS.map((block) => {
              const Icon = block.icon;
              return (
                <div
                  key={block.id}
                  id={block.id}
                  className="rounded-2xl border border-slate-200 bg-[#F8FAFC] p-6 sm:p-7 space-y-5 scroll-mt-24"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-white border border-slate-200 text-sky-700">
                      <Icon size={20} strokeWidth={1.75} />
                    </div>
                    <span className="text-[11px] font-mono font-semibold text-slate-500">
                      {block.step}
                    </span>
                  </div>

                  <div className="space-y-2">
                    <h3 className="text-lg font-bold text-slate-900">
                      {block.title}
                    </h3>
                    <p className="text-sm text-slate-600 leading-relaxed">
                      {block.detail}
                    </p>
                  </div>

                  <ul className="space-y-2 pt-2 border-t border-slate-200">
                    {block.points.map((pt) => (
                      <li key={pt} className="flex items-start gap-2 text-xs sm:text-sm text-slate-700">
                        <CheckCircle2 size={15} className="mt-0.5 text-emerald-600 shrink-0" />
                        <span>{pt}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Compliance FAQ Strip */}
      <section className="bg-[#F8FAFC] py-16 sm:py-20 text-slate-900">
        <div className="mx-auto w-full max-w-[1760px] px-4 sm:px-8 lg:px-12 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-4 space-y-3">
            <p className="text-xs font-semibold uppercase tracking-wider text-sky-700">
              Compliance FAQ
            </p>
            <h2 className="text-2xl sm:text-3xl font-bold text-slate-900">
              Common tax &amp; offline billing questions
            </h2>
            <Link
              href="/resources#faq"
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-sky-700 hover:text-sky-800 pt-1"
            >
              <span>All platform FAQs</span>
              <ArrowRight size={15} />
            </Link>
          </div>
          <div className="lg:col-span-8 grid grid-cols-1 md:grid-cols-2 gap-4">
            {vatFaqs.map((faq) => (
              <div
                key={faq.q}
                className="rounded-xl border border-slate-200 bg-white p-5 space-y-2"
              >
                <h3 className="text-sm sm:text-base font-semibold text-slate-900">
                  {faq.q}
                </h3>
                <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                  {faq.a}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>
    </>
  );
}

export default function VatCompliancePage() {
  return (
    <MarketingShell defaultBusinessType="RETAIL">
      <VatComplianceContent />
    </MarketingShell>
  );
}
