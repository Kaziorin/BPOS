"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import {
  ArrowRight,
  ChevronDown,
  Phone,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { siteConfig } from "@/config/site";
import { useAuth } from "@/lib/auth";
import { DashboardShowcaseVFX } from "@/components/landing/DashboardShowcaseVFX";
import { EcosystemVFXShowcase } from "@/components/landing/EcosystemVFXShowcase";
import {
  MarketingShell,
  useMarketingModal,
} from "@/components/marketing/MarketingShell";
import { VatComplianceSection } from "@/components/marketing/VatComplianceSection";
import { PricingComparisonSection } from "@/components/marketing/PricingComparisonSection";
import { INDUSTRY_SPECS, LANDING_FAQS } from "@/components/marketing/marketing-data";

const HERO_METRICS = [
  {
    value: "10 Terminals",
    label: "Industry-tuned web POS counters across retail, F&B, pharma & B2B",
  },
  {
    value: "5 Mobile Apps",
    label: "Native Flutter apps with Bluetooth 80mm & 58mm thermal printing",
  },
  {
    value: "1–3 Days",
    label: "From catalog CSV import & BIN setup to live counter billing",
  },
  {
    value: "Offline + VAT",
    label: "IndexedDB queued checkout paired with automated Mushak 6.3 tax",
  },
];

function LandingContent() {
  const { user, loading } = useAuth();
  const router = useRouter();
  const { openCheckoutModal } = useMarketingModal();
  const [openFaqIdx, setOpenFaqIdx] = useState<number | null>(0);

  useEffect(() => {
    if (loading) return;
    const hasToken =
      typeof window !== "undefined" &&
      Boolean(localStorage.getItem("modernpos_token"));
    if (user || hasToken) {
      router.replace("/dashboard");
    }
  }, [user, loading, router]);

  const telHref = `tel:${siteConfig.supportPhone.replace(/[^+\d]/g, "")}`;

  return (
    <>
      {/* ═══════════════════════════════════════════════════════════════════ */}
      {/* 1. ANIMATED LIGHT STUDIO HERO + 3D POP-OUT MONITOR STAGE            */}
      {/* ═══════════════════════════════════════════════════════════════════ */}
      <section className="relative overflow-hidden bg-gradient-to-br from-[#F8FAFC] via-[#EDF4FF] to-[#F1F5F9] text-slate-900 border-b border-slate-200">
        {/* Crisp Architectural Light Grid */}
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0"
          style={{
            backgroundImage:
              "linear-gradient(to right, rgba(15,23,42,0.045) 1px, transparent 1px), linear-gradient(to bottom, rgba(15,23,42,0.045) 1px, transparent 1px)",
            backgroundSize: "64px 64px",
            maskImage:
              "radial-gradient(ellipse 85% 80% at 55% 45%, #000 50%, transparent 100%)",
          }}
        />

        {/* Animated Soft Studio Light Washes for Natural 3D Stage Separation */}
        <motion.div
          aria-hidden
          animate={{ x: [0, 36, -18, 0], y: [0, -24, 18, 0] }}
          transition={{ duration: 18, repeat: Infinity, ease: "easeInOut" }}
          className="pointer-events-none absolute -top-28 right-[8%] h-[460px] w-[520px] rounded-full bg-sky-200/55 blur-3xl"
        />
        <motion.div
          aria-hidden
          animate={{ x: [0, -32, 20, 0], y: [0, 22, -16, 0] }}
          transition={{ duration: 22, repeat: Infinity, ease: "easeInOut" }}
          className="pointer-events-none absolute -bottom-24 left-[12%] h-[380px] w-[440px] rounded-full bg-cyan-100/70 blur-3xl"
        />

        <div className="relative z-10 mx-auto w-full max-w-[1760px] px-4 sm:px-8 lg:px-12 pt-6 pb-8 lg:pt-10 lg:pb-11">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4 }}
              className="lg:col-span-5 space-y-5"
            >
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-sky-200 bg-white/90 px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-sky-700 shadow-2xs">
                  <Sparkles size={12} />
                  <span>Point of Sale &amp; ERP Platform</span>
                </span>
                <Link
                  href="/vat-compliance"
                  className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50/90 px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-emerald-700 hover:bg-emerald-100 transition-colors"
                >
                  <ShieldCheck size={12} />
                  <span>VAT &amp; Mushak 6.3 Ready</span>
                </Link>
              </div>

              <h1 className="text-3xl sm:text-5xl xl:text-[50px] font-bold tracking-tight text-[#0A1628] leading-[1.08]">
                <span className="text-sky-600">Unified POS Software</span> for
                Retail, Restaurants &amp; Chains
              </h1>

              <p className="text-sm sm:text-base lg:text-[17px] text-slate-600 leading-relaxed max-w-xl">
                Run offline-resilient counter billing, FEFO pharmacy batches,
                live Kitchen KOT &amp; dual displays, automated Mushak 6.3 VAT
                receipts, B2B credit ledgers, and 5 native mobile POS apps.
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => openCheckoutModal({ mode: "trial" })}
                  className="rounded-lg bg-[#0A1628] px-6 py-3.5 text-sm sm:text-base font-semibold text-white hover:bg-sky-700 transition-colors cursor-pointer inline-flex items-center gap-2 shadow-lg shadow-slate-900/15"
                >
                  <span>Book a Free Demo</span>
                  <ArrowRight size={17} />
                </button>
                <Link
                  href="/features"
                  className="rounded-lg border border-slate-300 bg-white px-5 py-3.5 text-sm sm:text-base font-semibold text-slate-800 hover:border-sky-300 hover:bg-sky-50 hover:text-sky-700 transition-colors shadow-2xs"
                >
                  Explore All Features
                </Link>
              </div>

              <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs sm:text-sm text-slate-500 pt-1">
                <a
                  href={telHref}
                  className="inline-flex items-center gap-1.5 font-semibold text-slate-800 hover:text-sky-700 transition-colors"
                >
                  <Phone size={14} className="text-sky-600" />
                  <span>Call {siteConfig.supportPhone}</span>
                </a>
                <span aria-hidden>•</span>
                <span>
                  Existing store?{" "}
                  <Link
                    href="/login"
                    className="font-semibold text-sky-700 hover:text-sky-800 underline underline-offset-4"
                  >
                    Sign in to workspace
                  </Link>
                </span>
              </div>
            </motion.div>

            <div className="lg:col-span-7 flex justify-center lg:justify-end">
              <div className="w-full max-w-[780px] xl:max-w-[840px]">
                <DashboardShowcaseVFX
                  surfaceTone="light"
                  onSelectVertical={(businessType) =>
                    openCheckoutModal({ mode: "trial", businessType })
                  }
                />
              </div>
            </div>
          </div>

          <div className="mt-8 border-t border-slate-200/80 pt-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {HERO_METRICS.map((item) => (
              <div
                key={item.value}
                className="group space-y-1 rounded-xl border border-transparent p-3 -m-1 hover:border-sky-200/80 hover:bg-sky-50/70 transition-all"
              >
                <p className="text-xl sm:text-2xl font-bold text-[#0A1628] group-hover:text-sky-700 transition-colors tabular-nums">
                  {item.value}
                </p>
                <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                  {item.label}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ═══════════════════════════════════════════════════════════════════ */}
      {/* 2. AUTOMATIC VAT & MUSHAK 6.3 COMPLIANCE ENGINE                      */}
      {/* ═══════════════════════════════════════════════════════════════════ */}
      <VatComplianceSection
        onGetStarted={() => openCheckoutModal({ mode: "trial" })}
        ctaLabel="Explore VAT & Mushak Engine"
        ctaHref="/vat-compliance"
      />

      {/* ═══════════════════════════════════════════════════════════════════ */}
      {/* 3. INTERACTIVE FULL ERP SUITE + LIVE KOT + 5 MOBILE POS APPS        */}
      {/* ═══════════════════════════════════════════════════════════════════ */}
      <EcosystemVFXShowcase />

      {/* ═══════════════════════════════════════════════════════════════════ */}
      {/* 4. 10 SPECIALIZED INDUSTRY POS TERMINALS (DEDICATED SUB-PAGES)      */}
      {/* ═══════════════════════════════════════════════════════════════════ */}
      <section className="bg-[#F8FAFC] py-20 sm:py-24 text-slate-900 border-b border-slate-200">
        <div className="mx-auto w-full max-w-[1760px] px-4 sm:px-8 lg:px-12 space-y-10">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
            <div className="max-w-3xl space-y-3">
              <p className="text-xs font-semibold uppercase tracking-wider text-sky-700">
                10 Specialized Industry POS Counters
              </p>
              <h2 className="text-3xl sm:text-4xl font-bold tracking-tight text-slate-900 leading-tight">
                Dedicated billing workflows built around how your trade operates
              </h2>
              <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
                Open any industry below to inspect its live counter interface,
                workflow checklists, and specialized hardware pairings on a dedicated page.
              </p>
            </div>
            <Link
              href="/industries"
              className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-800 hover:border-sky-300 hover:bg-sky-50 hover:text-sky-700 transition-colors shrink-0 self-start"
            >
              <span>Browse All 10 Industries</span>
              <ArrowRight size={16} />
            </Link>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
            {INDUSTRY_SPECS.map((ind) => {
              const Icon = ind.icon;
              return (
                <Link
                  key={ind.slug}
                  href={`/industries/${ind.slug}`}
                  className="group rounded-xl border border-slate-200 bg-white overflow-hidden flex flex-col justify-between hover:border-sky-400 hover:bg-sky-50/40 hover:shadow-[0_14px_34px_-14px_rgba(2,132,199,0.28)] hover:-translate-y-0.5 transition-all"
                >
                  <div>
                    <div className="relative aspect-[16/10] w-full bg-slate-100 border-b border-slate-200 overflow-hidden">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={ind.webImage}
                        alt={`${ind.name} live interface`}
                        className="h-full w-full object-cover object-top transition-transform duration-300 group-hover:scale-[1.03]"
                        loading="lazy"
                      />
                    </div>
                    <div className="p-4 space-y-1.5">
                      <div className="flex items-center gap-2">
                        <span
                          className="flex h-6 w-6 items-center justify-center rounded-md text-white shrink-0"
                          style={{ backgroundColor: ind.accentHex }}
                        >
                          <Icon size={13} strokeWidth={2} />
                        </span>
                        <h3 className="text-sm font-bold text-slate-900 group-hover:text-sky-700 transition-colors">
                          {ind.shortName} POS
                        </h3>
                      </div>
                      <p className="text-xs text-slate-600 line-clamp-2 leading-relaxed">
                        {ind.headline}
                      </p>
                    </div>
                  </div>
                  <div className="px-4 pb-3.5 pt-1 flex items-center justify-between text-xs font-semibold text-sky-700">
                    <span>Open workflow</span>
                    <ArrowRight
                      size={13}
                      className="transition-transform group-hover:translate-x-0.5"
                    />
                  </div>
                </Link>
              );
            })}
          </div>
        </div>
      </section>

      {/* ═══════════════════════════════════════════════════════════════════ */}
      {/* 5. TRANSPARENT PLANS & PRICING PREVIEW                              */}
      {/* ═══════════════════════════════════════════════════════════════════ */}
      <PricingComparisonSection
        showComparisonTable={false}
        showAddons={false}
        showComparisonLink={true}
      />

      {/* ═══════════════════════════════════════════════════════════════════ */}
      {/* 6. EXECUTIVE FAQ PREVIEW + CTA BAND                                 */}
      {/* ═══════════════════════════════════════════════════════════════════ */}
      <section className="bg-[#F8FAFC] py-20 sm:py-24 text-slate-900">
        <div className="mx-auto w-full max-w-[1760px] px-4 sm:px-8 lg:px-12 grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
          <div className="lg:col-span-5 space-y-5">
            <div className="space-y-2.5">
              <p className="text-xs font-semibold uppercase tracking-wider text-sky-700">
                Deployment &amp; Resources
              </p>
              <h2 className="text-3xl sm:text-4xl font-bold tracking-tight text-slate-900">
                Questions store owners ask before going live
              </h2>
              <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
                Explore hardware compatibility checklists, 1–3 day migration onboarding steps,
                and offline counter architecture.
              </p>
            </div>

            <div className="rounded-2xl bg-[#0A1628] text-white p-6 space-y-4">
              <h3 className="text-lg font-bold">
                Ready for a personalized live walkthrough?
              </h3>
              <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                Schedule a 15-minute live session configured with your exact industry POS
                terminal, printer setup, and VAT structure.
              </p>
              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => openCheckoutModal({ mode: "trial" })}
                  className="rounded-lg bg-sky-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-sky-500 transition-colors cursor-pointer"
                >
                  Book a Free Demo
                </button>
                <Link
                  href="/resources"
                  className="inline-flex items-center gap-1.5 text-sm font-semibold text-sky-300 hover:text-sky-200"
                >
                  <span>Full Resources &amp; FAQ</span>
                  <ArrowRight size={15} />
                </Link>
              </div>
            </div>
          </div>

          <div className="lg:col-span-7 space-y-3">
            {LANDING_FAQS.slice(0, 4).map((faq, idx) => {
              const isOpen = openFaqIdx === idx;
              return (
                <div
                  key={faq.q}
                  className="rounded-xl border border-slate-200 bg-white overflow-hidden hover:border-sky-300 hover:shadow-xs transition-all"
                >
                  <button
                    type="button"
                    onClick={() => setOpenFaqIdx(isOpen ? null : idx)}
                    className="group w-full px-5 py-4 text-left flex items-center justify-between gap-4 cursor-pointer hover:bg-sky-50/70 transition-colors"
                  >
                    <span className="text-sm sm:text-base font-semibold text-slate-900 group-hover:text-sky-800 transition-colors">
                      {faq.q}
                    </span>
                    <ChevronDown
                      size={18}
                      className={`shrink-0 transition-transform duration-200 ${
                        isOpen
                          ? "rotate-180 text-sky-700"
                          : "text-slate-500 group-hover:text-sky-600"
                      }`}
                    />
                  </button>
                  {isOpen && (
                    <div className="px-5 pb-4 text-sm text-slate-600 leading-relaxed border-t border-slate-100 pt-3">
                      {faq.a}
                    </div>
                  )}
                </div>
              );
            })}

            <div className="pt-2">
              <Link
                href="/resources#faq"
                className="inline-flex items-center gap-1.5 text-sm font-semibold text-sky-700 hover:text-sky-800"
              >
                <span>See all FAQs, supported hardware &amp; rollout timeline</span>
                <ArrowRight size={15} />
              </Link>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}

export function LandingPage() {
  return (
    <MarketingShell defaultBusinessType="RESTAURANT">
      <LandingContent />
    </MarketingShell>
  );
}
