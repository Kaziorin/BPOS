"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  Clock,
  LogIn,
  Phone,
  Sparkles,
} from "lucide-react";
import { siteConfig } from "@/config/site";
import {
  MarketingShell,
  useMarketingModal,
} from "@/components/marketing/MarketingShell";
import {
  HARDWARE_SUPPORT,
  LANDING_FAQS,
} from "@/components/marketing/marketing-data";

const ONBOARDING_STEPS = [
  {
    day: "Day 1",
    title: "Tenant Setup, Store BIN & Catalog Import",
    detail:
      "Provision your business vertical (Retail, Restaurant, Pharmacy, Wholesale, Salon, Repair, etc.), configure store BIN/TIN VAT percentages, and bulk import existing SKU & customer lists via CSV.",
  },
  {
    day: "Day 2",
    title: "Thermal Printers, Scanners & Dual Screens",
    detail:
      "Test 80mm / 58mm receipts, pair Bluetooth printers on Flutter Mobile POS apps, configure grocery weight-scale barcodes, and verify Kitchen KOT & Customer Facing Display tabs.",
  },
  {
    day: "Day 3",
    title: "Cashier Training, Role Permissions & Live Launch",
    detail:
      "Configure RBAC staff credentials, practice Hold/Recall, split MFS payments, and go live cleanly with full offline IndexedDB safety net enabled.",
  },
];

function ResourcesContent() {
  const { openCheckoutModal } = useMarketingModal();
  const [openFaqIdx, setOpenFaqIdx] = useState<number | null>(0);
  const telHref = `tel:${siteConfig.supportPhone.replace(/[^+\d]/g, "")}`;

  return (
    <>
      <section className="bg-[#0A1628] text-white border-b border-slate-800 py-14 sm:py-18">
        <div className="mx-auto w-full max-w-[1760px] px-4 sm:px-8 lg:px-12 flex flex-col lg:flex-row lg:items-end justify-between gap-8">
          <div className="max-w-3xl space-y-4">
            <div className="inline-flex items-center gap-2 rounded-full border border-sky-400/30 bg-sky-500/10 px-3 py-1 text-xs font-semibold uppercase tracking-wider text-sky-300">
              <Sparkles size={14} />
              <span>Deployment Resources &amp; Support</span>
            </div>
            <h1 className="text-3xl sm:text-5xl font-bold tracking-tight leading-tight">
              Roll Out Your Store in 1–3 Days Without Hardware Guesswork
            </h1>
            <p className="text-sm sm:text-base text-slate-300 leading-relaxed max-w-2xl">
              Review our step-by-step onboarding schedule, verified POS hardware
              compatibility list, and answers on offline mode, VAT printing, and
              existing workspace login.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => openCheckoutModal({ mode: "trial" })}
              className="rounded-lg bg-sky-600 px-5 py-3 text-sm font-semibold text-white hover:bg-sky-500 transition-colors cursor-pointer inline-flex items-center gap-2"
            >
              <span>Schedule Live Walkthrough</span>
              <ArrowRight size={16} />
            </button>
            <Link
              href="/login"
              className="rounded-lg border border-white/20 bg-white/5 px-5 py-3 text-sm font-semibold text-white hover:bg-white/10 transition-colors inline-flex items-center gap-2"
            >
              <LogIn size={15} />
              <span>Workspace Login</span>
            </Link>
          </div>
        </div>
      </section>

      {/* 1-3 Days Onboarding Timeline */}
      <section
        id="onboarding"
        className="bg-white py-20 sm:py-24 text-slate-900 border-b border-slate-200 scroll-mt-24"
      >
        <div className="mx-auto w-full max-w-[1760px] px-4 sm:px-8 lg:px-12 space-y-10">
          <div className="max-w-2xl space-y-3">
            <p className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-sky-700">
              <Clock size={14} />
              <span>Structured Rollout Schedule</span>
            </p>
            <h2 className="text-3xl sm:text-4xl font-bold tracking-tight text-slate-900">
              From trial workspace to live counter billing in 1–3 days
            </h2>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {ONBOARDING_STEPS.map((item) => (
              <div
                key={item.day}
                className="rounded-2xl border border-slate-200 bg-[#F8FAFC] p-6 sm:p-7 space-y-3"
              >
                <span className="inline-block rounded-full bg-sky-100 border border-sky-200 px-3 py-1 text-xs font-bold text-sky-800">
                  {item.day}
                </span>
                <h3 className="text-lg font-bold text-slate-900">{item.title}</h3>
                <p className="text-sm text-slate-600 leading-relaxed">
                  {item.detail}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Hardware Compatibility */}
      <section
        id="hardware"
        className="bg-[#F8FAFC] py-20 sm:py-24 text-slate-900 border-b border-slate-200 scroll-mt-24"
      >
        <div className="mx-auto w-full max-w-[1760px] px-4 sm:px-8 lg:px-12 space-y-10">
          <div className="max-w-2xl space-y-3">
            <p className="text-xs font-semibold uppercase tracking-wider text-sky-700">
              Verified Peripherals
            </p>
            <h2 className="text-3xl sm:text-4xl font-bold tracking-tight text-slate-900">
              Works with standard USB, LAN &amp; Bluetooth POS hardware
            </h2>
            <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
              No proprietary lock-in required—use standard 80mm/58mm thermal
              printers, HID scanners, grocery scale barcodes, and existing browser
              screens.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
            {HARDWARE_SUPPORT.map((hw) => {
              const Icon = hw.icon;
              return (
                <div
                  key={hw.title}
                  className="rounded-2xl border border-slate-200 bg-white p-6 space-y-3"
                >
                  <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-sky-50 border border-sky-200 text-sky-700">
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
          </div>
        </div>
      </section>

      {/* Complete FAQ Accordion & Support Contact */}
      <section
        id="faq"
        className="bg-white py-20 sm:py-24 text-slate-900 scroll-mt-24"
      >
        <div className="mx-auto w-full max-w-[1760px] px-4 sm:px-8 lg:px-12 grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
          <div className="lg:col-span-5 space-y-5">
            <div className="space-y-2.5">
              <p className="text-xs font-semibold uppercase tracking-wider text-sky-700">
                Frequently Asked Questions
              </p>
              <h2 className="text-3xl font-bold tracking-tight text-slate-900">
                Direct answers on offline billing, VAT &amp; deployment
              </h2>
              <p className="text-sm text-slate-600 leading-relaxed">
                Still evaluating for multiple branches or specialized hardware?
                Reach our team directly by phone or register online in minutes.
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-[#F8FAFC] p-6 space-y-4">
              <a
                href={telHref}
                className="flex items-center gap-3 text-slate-900 hover:text-sky-700 transition-colors"
              >
                <span className="flex h-10 w-10 items-center justify-center rounded-full bg-orange-50 border border-orange-200 text-orange-600">
                  <Phone size={17} />
                </span>
                <div>
                  <span className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    Direct Support Desk
                  </span>
                  <span className="text-base font-bold tabular-nums">
                    {siteConfig.supportPhone}
                  </span>
                </div>
              </a>

              <div className="grid grid-cols-2 gap-3 pt-2">
                <Link
                  href="/login"
                  className="text-center rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-xs font-semibold text-slate-800 hover:bg-slate-50 transition-colors"
                >
                  Workspace Login
                </Link>
                <Link
                  href="/register"
                  className="text-center rounded-lg bg-[#0A1628] px-4 py-2.5 text-xs font-semibold text-white hover:bg-slate-800 transition-colors"
                >
                  Create Account
                </Link>
              </div>
            </div>
          </div>

          <div className="lg:col-span-7 space-y-3">
            {LANDING_FAQS.map((faq, idx) => {
              const isOpen = openFaqIdx === idx;
              return (
                <div
                  key={faq.q}
                  className="rounded-xl border border-slate-200 bg-[#F8FAFC] overflow-hidden"
                >
                  <button
                    type="button"
                    onClick={() => setOpenFaqIdx(isOpen ? null : idx)}
                    className="w-full px-5 py-4 text-left flex items-center justify-between gap-4 cursor-pointer hover:bg-slate-100/70 transition-colors"
                  >
                    <span className="text-sm sm:text-base font-semibold text-slate-900 flex items-center gap-2.5">
                      <CheckCircle2 size={16} className="text-sky-700 shrink-0" />
                      <span>{faq.q}</span>
                    </span>
                    <ChevronDown
                      size={18}
                      className={`shrink-0 text-slate-500 transition-transform duration-200 ${
                        isOpen ? "rotate-180 text-sky-700" : ""
                      }`}
                    />
                  </button>
                  {isOpen && (
                    <div className="px-5 pb-4 text-sm text-slate-600 leading-relaxed bg-white border-t border-slate-200 pt-3">
                      {faq.a}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>
    </>
  );
}

export default function ResourcesPage() {
  return (
    <MarketingShell defaultBusinessType="RETAIL">
      <ResourcesContent />
    </MarketingShell>
  );
}
