"use client";

import React from "react";
import Link from "next/link";
import { ShieldCheck, Truck, Clock, RotateCcw, ArrowRight, CheckCircle2 } from "lucide-react";
import { useStoreConfig } from "@/context/StoreConfigContext";
import { useTheme } from "@/context/ThemeContext";
import { useI18n } from "@/context/I18nContext";

const HIGHLIGHTS = [
  {
    icon: ShieldCheck,
    title: "100% Authentic Products",
    desc: "Every item is sourced from verified suppliers and checked before dispatch.",
  },
  {
    icon: Truck,
    title: "Same-Day Dispatch",
    desc: "Confirmed orders move straight to our fulfillment desk for fast delivery.",
  },
  {
    icon: RotateCcw,
    title: "7-Day Return Policy",
    desc: "Clear, straightforward returns and exchanges on eligible items.",
  },
  {
    icon: Clock,
    title: "Dedicated Support",
    desc: "Responsive assistance for order updates, bulk requests, and product queries.",
  },
];

const FULFILLMENT_STEPS = [
  {
    step: "01",
    title: "Real-Time Inventory Verification",
    desc: "Stock availability and pricing on our online store stay synchronized with our main store counter.",
  },
  {
    step: "02",
    title: "Careful Packaging & Quality Check",
    desc: "Each order is inspected, sealed in protective packaging, and prepared for safe transit.",
  },
  {
    step: "03",
    title: "Trackable Doorstep Delivery",
    desc: "Follow your order status online from confirmation through dispatch and final delivery.",
  },
];

const COMMITMENTS = [
  "Transparent pricing with zero hidden fees at checkout",
  "Multiple payment options including bKash, Nagad, cards, and Cash on Delivery",
  "Fresh stock rotation across everyday essentials and seasonal drops",
  "Direct customer support via phone, email, and order tracking",
];

export default function AboutPage() {
  const { config, storeName } = useStoreConfig();
  const { theme } = useTheme();
  const { t, tPhrase } = useI18n();
  const aboutCfg = theme.aboutPage || {};
  const displayName = storeName || "SalePay";
  const tagline =
    aboutCfg.subtitle ||
    config?.tenant?.tagline ||
    `${displayName} brings curated everyday essentials, transparent pricing, and dependable home delivery into one seamless shopping experience.`;
  const storyDescription =
    aboutCfg.description ||
    "Whether you are shopping for daily household essentials, fresh bakery items, or bulk business supplies, our platform connects online ordering directly with live store fulfillment so you always receive accurate stock and timely delivery.";
  const showStats = aboutCfg.showStats !== false;
  const showHighlights = aboutCfg.showHighlights !== false;
  const showCommitments = aboutCfg.showCommitments !== false;
  const showSteps = aboutCfg.showSteps !== false;
  const statsList =
    Array.isArray(aboutCfg.stats) && aboutCfg.stats.length > 0
      ? aboutCfg.stats
      : [
          { value: "100%", label: "Verified Stock" },
          { value: "24/7", label: "Order Tracking" },
          { value: "7 Days", label: "Return Window" },
          { value: "Fast", label: "City Delivery" },
        ];
  const highlightIcons = [ShieldCheck, Truck, RotateCcw, Clock];
  const highlightsList =
    Array.isArray(aboutCfg.highlights) && aboutCfg.highlights.length > 0
      ? aboutCfg.highlights
      : HIGHLIGHTS.map((h) => ({ title: h.title, desc: h.desc }));
  const commitmentsList =
    Array.isArray(aboutCfg.commitments) && aboutCfg.commitments.length > 0
      ? aboutCfg.commitments
      : COMMITMENTS;
  const stepsList =
    Array.isArray(aboutCfg.steps) && aboutCfg.steps.length > 0
      ? aboutCfg.steps
      : FULFILLMENT_STEPS;
  const headerAlign = aboutCfg.headerAlign || "left";
  const heroLayout = aboutCfg.heroLayout || "split";
  const heroBg = aboutCfg.heroBg || "white";
  const highlightsCols = Number(aboutCfg.highlightsCols) || 4;
  const commitmentPosition = aboutCfg.commitmentPosition || "left";

  const heroBgClass =
    heroBg === "cream"
      ? "bg-[#FAF5EE]"
      : heroBg === "peach"
      ? "bg-[#FFF1E0]"
      : "bg-white";
  const highlightsGridClass =
    highlightsCols === 2
      ? "grid-cols-1 sm:grid-cols-2"
      : highlightsCols === 3
      ? "grid-cols-1 sm:grid-cols-2 lg:grid-cols-3"
      : "grid-cols-1 sm:grid-cols-2 lg:grid-cols-4";
  const alignClass =
    headerAlign === "center"
      ? "text-center mx-auto"
      : headerAlign === "right"
      ? "text-right ml-auto"
      : "";

  return (
    <div className="min-h-[75vh] bg-[#FAF8F5] text-stone-900 py-8 sm:py-12">
      <div className="max-w-[1720px] 2xl:max-w-[1800px] mx-auto px-4 sm:px-6 md:px-8 xl:px-12 space-y-8">
        {/* Hero Story Card */}
        <section
          className={`${heroBgClass} border border-orange-200/80 rounded-2xl p-7 sm:p-10 lg:p-12 shadow-[0_2px_12px_-4px_rgba(234,88,12,0.06)] flex flex-col ${
            heroLayout === "centered" ? "items-center text-center" : "lg:flex-row lg:items-center justify-between"
          } gap-8`}
        >
          <div className={`max-w-3xl space-y-4 ${alignClass}`}>
            <h1 className="text-2xl sm:text-3xl lg:text-4xl font-semibold tracking-tight !text-stone-900">
              {(() => {
                const fullTitle = aboutCfg.title
                  ? tPhrase(aboutCfg.title).trim()
                  : `${t("navbar.about")} ${displayName}`.trim();
                const words = fullTitle.split(/\s+/);
                if (words.length <= 1) return fullTitle;
                return (
                  <>
                    {words[0]}{" "}
                    <span className="text-orange-600">{words.slice(1).join(" ")}</span>
                  </>
                );
              })()}
            </h1>
            <p className="text-sm sm:text-base !text-stone-600 leading-relaxed">
              {tagline}
            </p>
            <p className="text-xs sm:text-sm !text-stone-600 leading-relaxed">
              {storyDescription}
            </p>
            <div className={`pt-2 flex flex-wrap gap-3 ${headerAlign === "center" ? "justify-center" : headerAlign === "right" ? "justify-end" : ""}`}>
              <Link
                href="/products"
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-orange-600 hover:bg-orange-700 !text-white text-xs font-semibold transition-colors"
              >
                <span>Browse Products</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
              <Link
                href="/contact"
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg border border-orange-200 bg-[#FFF1E0] hover:bg-orange-100 !text-orange-700 text-xs font-semibold transition-colors"
              >
                <span>Contact Us</span>
              </Link>
            </div>
          </div>

          {/* Quick Store Stats */}
          {showStats && (
          <div className={`grid ${heroLayout === "centered" ? "grid-cols-2 sm:grid-cols-4 w-full max-w-2xl" : "grid-cols-2 sm:w-[340px] shrink-0"} gap-3.5`}>
            {statsList.map((stat, idx) => (
              <div
                key={`${stat.label}-${idx}`}
                className="rounded-xl bg-[#FAF5EE] border border-orange-200/75 p-4 text-center"
              >
                <div className="text-xl sm:text-2xl font-bold text-orange-600 tabular-nums">
                  {stat.value}
                </div>
                <div className="text-xs font-medium !text-stone-600 mt-1">{stat.label}</div>
              </div>
            ))}
          </div>
          )}
        </section>

        {/* Core Highlights */}
        {showHighlights && (
        <section className={`grid ${highlightsGridClass} gap-4 lg:gap-5`}>
          {highlightsList.map((item, idx) => {
            const Icon = highlightIcons[idx % highlightIcons.length];
            return (
            <div
              key={`${item.title}-${idx}`}
              className="bg-white border border-orange-200/80 rounded-2xl p-6 space-y-3 shadow-[0_2px_10px_-4px_rgba(234,88,12,0.05)]"
            >
              <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-orange-500 to-orange-600 !text-white flex items-center justify-center shadow-sm shadow-orange-600/20">
                <Icon className="w-5 h-5" />
              </div>
              <h2 className="text-sm font-semibold !text-stone-900">{item.title}</h2>
              <p className="text-xs !text-stone-600 leading-relaxed">{item.desc}</p>
            </div>
            );
          })}
        </section>
        )}

        {/* Two-Column Story & Process */}
        {(showCommitments || showSteps) && (
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {showCommitments && (
          <div className={`${showSteps ? "lg:col-span-5" : "lg:col-span-12"} ${commitmentPosition === "right" ? "lg:order-2" : "lg:order-1"} bg-white border border-orange-200/80 rounded-2xl p-6 sm:p-8 space-y-4`}>
            <h2 className="text-lg sm:text-xl font-semibold !text-stone-900">
              {aboutCfg.commitmentTitle || (
                <>
                  Our <span className="text-orange-600">Commitment</span>
                </>
              )}
            </h2>
            <p className="text-xs sm:text-sm !text-stone-600 leading-relaxed">
              {aboutCfg.commitmentSubtitle ||
                "We focus on reliability from the moment you browse to the moment your package arrives at your door."}
            </p>
            <ul className="space-y-3 pt-1">
              {commitmentsList.map((item, idx) => (
                <li key={`${item}-${idx}`} className="flex items-start gap-2.5 text-xs sm:text-sm !text-stone-700">
                  <CheckCircle2 className="w-4 h-4 text-orange-600 shrink-0 mt-0.5" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>
          )}

          {showSteps && (
          <div className={`${showCommitments ? "lg:col-span-7" : "lg:col-span-12"} ${commitmentPosition === "right" ? "lg:order-1" : "lg:order-2"} bg-[#FFF1E0]/75 border border-orange-200 rounded-2xl p-6 sm:p-8 space-y-5`}>
            <h2 className="text-lg sm:text-xl font-semibold !text-stone-900">
              {aboutCfg.stepsTitle || (
                <>
                  How We Fulfill <span className="text-orange-600">Every Order</span>
                </>
              )}
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              {stepsList.map((item, idx) => (
                <div
                  key={`${item.step}-${idx}`}
                  className="bg-white border border-orange-200/80 rounded-xl p-5 space-y-2"
                >
                  <span className="inline-block text-xs font-bold text-orange-600 tabular-nums">
                    {item.step}
                  </span>
                  <h3 className="text-sm font-semibold !text-stone-900 leading-snug">
                    {item.title}
                  </h3>
                  <p className="text-xs !text-stone-600 leading-relaxed">{item.desc}</p>
                </div>
              ))}
            </div>
          </div>
          )}
        </section>
        )}
      </div>
    </div>
  );
}
