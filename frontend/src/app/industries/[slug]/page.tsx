"use client";

import React from "react";
import Link from "next/link";
import { assetUrl } from "@/lib/assets";
import { useParams } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Monitor,
  Smartphone,
} from "lucide-react";
import {
  MarketingShell,
  useMarketingModal,
} from "@/components/marketing/MarketingShell";
import { INDUSTRY_SPECS } from "@/components/marketing/marketing-data";

function IndustryDetailContent({ slug }: { slug?: string }) {
  const { openCheckoutModal } = useMarketingModal();
  const ind = INDUSTRY_SPECS.find((item) => item.slug === slug);

  if (!ind) {
    return (
      <section className="py-24 bg-[#F8FAFC] text-slate-900">
        <div className="mx-auto max-w-2xl px-6 text-center space-y-5">
          <h1 className="text-3xl font-bold">Industry Page Not Found</h1>
          <p className="text-sm text-slate-600">
            Browse all 10 specialized POS terminals available in SalePay.
          </p>
          <Link
            href="/industries"
            className="inline-flex items-center gap-2 rounded-lg bg-[#0A1628] px-5 py-3 text-sm font-semibold text-white"
          >
            <ArrowLeft size={16} />
            <span>Back to All Industries</span>
          </Link>
        </div>
      </section>
    );
  }

  const Icon = ind.icon;

  return (
    <>
      {/* Quick Industry Switcher Bar */}
      <div className="bg-slate-50 border-b border-slate-200">
        <div className="mx-auto w-full max-w-[1760px] px-4 sm:px-8 lg:px-12 py-3 flex items-center gap-2 overflow-x-auto">
          <Link
            href="/industries"
            className="shrink-0 inline-flex items-center gap-1 rounded-md px-2.5 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-200/70"
          >
            <ArrowLeft size={13} />
            <span>All 10</span>
          </Link>
          <span className="text-slate-300">|</span>
          {INDUSTRY_SPECS.map((item) => (
            <Link
              key={item.slug}
              href={`/industries/${item.slug}`}
              className={`shrink-0 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
                item.slug === ind.slug
                  ? "bg-[#0A1628] text-white"
                  : "text-slate-600 hover:bg-slate-200/70"
              }`}
            >
              {item.shortName}
            </Link>
          ))}
        </div>
      </div>

      {/* Hero Split for the Selected Industry */}
      <section className="bg-[#0A1628] text-white border-b border-slate-800 py-14 sm:py-20">
        <div className="mx-auto w-full max-w-[1760px] px-4 sm:px-8 lg:px-12 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
          <div className="lg:col-span-5 space-y-5">
            <div className="inline-flex items-center gap-2.5 rounded-full border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-semibold">
              <span
                className="flex h-6 w-6 items-center justify-center rounded-full text-white"
                style={{ backgroundColor: ind.accentHex }}
              >
                <Icon size={13} />
              </span>
              <span className="text-sky-300 uppercase tracking-wider">
                {ind.name}
              </span>
            </div>

            <h1 className="text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight leading-tight">
              {ind.headline}
            </h1>

            <p className="text-sm sm:text-base text-slate-300 leading-relaxed">
              {ind.description}
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <button
                type="button"
                onClick={() =>
                  openCheckoutModal({
                    mode: "trial",
                    businessType: ind.businessType,
                  })
                }
                className="rounded-lg bg-sky-600 px-5 py-3 text-sm font-semibold text-white hover:bg-sky-500 transition-colors cursor-pointer inline-flex items-center gap-2"
              >
                <span>Start Free {ind.shortName} Trial</span>
                <ArrowRight size={16} />
              </button>
              <Link
                href="/pricing"
                className="rounded-lg border border-white/20 bg-white/5 px-5 py-3 text-sm font-semibold text-white hover:bg-white/10 transition-colors"
              >
                View Plans &amp; Add-ons
              </Link>
            </div>
          </div>

          {/* Authentic Web POS Screenshot Frame */}
          <div className="lg:col-span-7">
            <div className="rounded-2xl border border-white/15 bg-[#0F1D32] p-3 shadow-2xl">
              <div className="flex items-center justify-between px-3 pb-2.5 text-[11px] text-slate-400">
                <span className="inline-flex items-center gap-1.5 font-medium text-slate-200">
                  <Monitor size={13} className="text-sky-400" />
                  <span>{ind.name} — Live Counter Screen</span>
                </span>
                <span className="text-emerald-400 font-medium">
                  Offline Sync Ready
                </span>
              </div>
              <div className="aspect-[1919/908] w-full overflow-hidden rounded-xl border border-slate-700/70 bg-white">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={assetUrl(ind.webImage)}
                  alt={`${ind.name} screenshot`}
                  className="h-full w-full object-cover object-top"
                />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Deep Highlights & Operational Workflows */}
      <section className="bg-white py-20 sm:py-24 text-slate-900 border-b border-slate-200">
        <div className="mx-auto w-full max-w-[1760px] px-4 sm:px-8 lg:px-12 grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
          <div className="lg:col-span-7 space-y-8">
            <div className="space-y-2">
              <p className="text-xs font-semibold uppercase tracking-wider text-sky-700">
                Built-In Counter Capabilities
              </p>
              <h2 className="text-2xl sm:text-3xl font-bold text-slate-900">
                Key workflows inside {ind.name}
              </h2>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              {ind.workflows.map((wf, idx) => (
                <div
                  key={wf.title}
                  className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-5 space-y-2"
                >
                  <span className="inline-block text-[11px] font-mono font-bold text-sky-700">
                    0{idx + 1}
                  </span>
                  <h3 className="text-base font-bold text-slate-900">
                    {wf.title}
                  </h3>
                  <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                    {wf.detail}
                  </p>
                </div>
              ))}
            </div>

            <div className="rounded-2xl border border-slate-200 bg-[#F8FAFC] p-6 space-y-4">
              <h3 className="text-lg font-bold text-slate-900">
                Included inside this terminal
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {ind.highlights.map((hl) => (
                  <div
                    key={hl}
                    className="flex items-start gap-2.5 rounded-lg bg-white border border-slate-200 p-3.5 text-sm text-slate-700"
                  >
                    <CheckCircle2
                      size={16}
                      className="mt-0.5 text-emerald-600 shrink-0"
                    />
                    <span>{hl}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Right Companion Mobile App or ERP Summary */}
          <div className="lg:col-span-5">
            {ind.mobileImage ? (
              <div className="rounded-2xl border border-slate-200 bg-[#F8FAFC] p-6 sm:p-8 flex flex-col items-center text-center space-y-5">
                <div className="inline-flex items-center gap-1.5 rounded-full bg-white border border-slate-200 px-3 py-1 text-xs font-semibold text-sky-700">
                  <Smartphone size={14} />
                  <span>Native Flutter Mobile App Included</span>
                </div>
                <div className="w-[220px] rounded-[2rem] border-[6px] border-slate-900 bg-white overflow-hidden shadow-xl">
                  <div className="aspect-[9/20] w-full">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={assetUrl(ind.mobileImage)}
                      alt={`${ind.shortName} Mobile POS screen`}
                      className="h-full w-full object-cover object-top"
                    />
                  </div>
                </div>
                <div className="space-y-2 max-w-sm">
                  <h3 className="text-lg font-bold text-slate-900">
                    Bill from phone or counter seamlessly
                  </h3>
                  <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                    Pair Bluetooth 80mm/58mm thermal printers, scan product
                    barcodes with your device camera, and sync directly with
                    cloud branches.
                  </p>
                </div>
              </div>
            ) : (
              <div className="rounded-2xl border border-slate-200 bg-[#0A1628] text-white p-7 sm:p-8 space-y-5">
                <h3 className="text-2xl font-bold">
                  Connected directly to your Cloud ERP
                </h3>
                <p className="text-sm text-slate-300 leading-relaxed">
                  Every invoice processed inside {ind.name} automatically
                  updates warehouse stock balances, customer/supplier ledgers,
                  Mushak 6.3 VAT reports, and double-entry financial accounts.
                </p>
                <div className="space-y-3 pt-2">
                  <button
                    type="button"
                    onClick={() =>
                      openCheckoutModal({
                        mode: "trial",
                        businessType: ind.businessType,
                      })
                    }
                    className="w-full rounded-lg bg-sky-600 px-5 py-3 text-sm font-semibold text-white hover:bg-sky-500 transition-colors cursor-pointer"
                  >
                    Book Live Walkthrough for {ind.shortName}
                  </button>
                  <Link
                    href="/features"
                    className="block w-full text-center rounded-lg border border-white/20 px-5 py-2.5 text-xs font-semibold text-slate-200 hover:bg-white/10 transition-colors"
                  >
                    Explore All 6 ERP Module Suites →
                  </Link>
                </div>
              </div>
            )}
          </div>
        </div>
      </section>
    </>
  );
}

export default function IndustryDetailPage() {
  const params = useParams<{ slug?: string }>();
  const slug = Array.isArray(params?.slug) ? params.slug[0] : params?.slug;
  const matched = INDUSTRY_SPECS.find((item) => item.slug === slug);

  return (
    <MarketingShell defaultBusinessType={matched?.businessType ?? "RESTAURANT"}>
      <IndustryDetailContent slug={slug} />
    </MarketingShell>
  );
}
