"use client";

import React, { useEffect, useMemo, useState } from "react";
import { assetUrl } from "@/lib/assets";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowRight,
  CreditCard,
  Globe,
  LayoutTemplate,
  Lock,
  Maximize2,
  MessageCircle,
  PackageCheck,
  Percent,
  RefreshCw,
  ShieldCheck,
  ShoppingBag,
  Truck,
  X,
} from "lucide-react";
import { useMarketingModal } from "./MarketingShell";
import { getCurrencySymbol } from "@/lib/format";
import { useI18n } from "@/lib/i18n";

interface LightboxState {
  title: string;
  url: string;
  image: string;
  badge: string;
}

const WEBSITE_CAPABILITIES = [
  {
    icon: LayoutTemplate,
    title: "Industry-Tailored CMS",
    detail: "Edit hero banners, logo, colors, highlights & contact sections live.",
  },
  {
    icon: RefreshCw,
    title: "Live POS Catalog & Menu",
    detail: "Products, prices & availability sync automatically from SalePay POS.",
  },
  {
    icon: ShieldCheck,
    title: "Custom Domain + Free SSL",
    detail: "Launch on yourstore.salepay.shop or map your own .com / .com.bd.",
  },
  {
    icon: MessageCircle,
    title: "Booking & Lead Capture",
    detail: "Accept appointments, table reservations & customer inquiries online.",
  },
];

const ECOMMERCE_CAPABILITIES = [
  {
    icon: PackageCheck,
    title: "2-Way Real-Time Stock Sync",
    detail: "Counter & web orders share one warehouse stock pool—zero overselling.",
  },
  {
    icon: Percent,
    title: "Flash Deals & Coupon Engine",
    detail: "Run countdown flash sales, promo codes (SHOP2026) & category offers.",
  },
  {
    icon: CreditCard,
    title: "bKash, Nagad, Card & COD",
    detail: "Built-in online checkout with auto invoice & double-entry ledger posting.",
  },
  {
    icon: Truck,
    title: "EN/বাংলা, WhatsApp & Tracking",
    detail: "Bilingual storefront, direct WhatsApp order button & live order tracking.",
  },
];

const UNIFIED_SYNC_PILLARS = [
  {
    icon: RefreshCw,
    title: "Single Live Catalog",
    desc: "Add an item once in SalePay POS—publish it to counter, mobile, website & web shop.",
  },
  {
    icon: PackageCheck,
    title: "Zero Overselling",
    desc: "Real-time stock reservation keeps branch shelves and online cart quantities aligned.",
  },
  {
    icon: CreditCard,
    title: "Auto Ledger Posting",
    desc: "Every online payment, COD collection & shipping fee posts automatically to accounts.",
  },
  {
    icon: Truck,
    title: "Centralized Fulfillment",
    desc: "Receive web orders directly in POS & KDS with thermal packing slips & courier dispatch.",
  },
];

export function WebCommerceShowcaseSection({
  id = "web-commerce",
}: {
  id?: string;
}) {
  const { addons, openCheckoutModal } = useMarketingModal();
  const [lightbox, setLightbox] = useState<LightboxState | null>(null);

  useEffect(() => {
    if (!lightbox) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setLightbox(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [lightbox]);

  const { intlLocale } = useI18n();
  const { websitePrice, ecommercePrice } = useMemo(() => {
    const webAddon = addons.find(
      (a) =>
        a.code === "website_builder" || /dynamic.*website|website/i.test(a.name)
    );
    const ecomAddon = addons.find(
      (a) =>
        a.code === "ecommerce_storefront" ||
        /e-?commerce|storefront/i.test(a.name)
    );
    return {
      websitePrice: webAddon?.monthlyPrice ?? 790,
      ecommercePrice: ecomAddon?.monthlyPrice ?? 990,
    };
  }, [addons]);

  return (
    <section
      id={id}
      className="bg-white py-20 sm:py-24 text-slate-900 border-b border-slate-200 scroll-mt-24"
    >
      <div className="mx-auto w-full max-w-[1760px] px-4 sm:px-8 lg:px-12 space-y-14">
        {/* Editorial Section Header */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
          <div className="max-w-3xl space-y-3">
            <p className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.14em] text-sky-700">
              <Globe size={14} />
              <span>Omnichannel Web &amp; E-Commerce · Built Into SalePay</span>
            </p>
            <h2 className="text-3xl sm:text-4xl lg:text-[2.6rem] font-bold tracking-tight text-slate-950 leading-[1.1]">
              Launch a Dynamic Website &amp; E-Commerce Store synced with your POS
            </h2>
            <p className="text-sm sm:text-base text-slate-600 leading-relaxed max-w-2xl">
              Skip separate web agencies and disconnected stock sheets. Activate
              your branded business website and full online storefront right
              inside your SalePay subscription—powered by one live catalog and
              ledger.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {[
              "2-Way POS Stock Sync",
              "EN & বাংলা Ready",
              "Custom Domain + SSL",
            ].map((pill) => (
              <span
                key={pill}
                className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-[#F8FAFC] px-3.5 py-1.5 text-xs font-semibold text-slate-700"
              >
                <span className="h-1.5 w-1.5 rounded-full bg-sky-600" />
                {pill}
              </span>
            ))}
          </div>
        </div>

        {/* ═══════════════════════════════════════════════════════════════════ */}
        {/* SHOWCASE 01 — DYNAMIC BUSINESS WEBSITE (Editorial Left + Real UI Right) */}
        {/* ═══════════════════════════════════════════════════════════════════ */}
        <div className="rounded-3xl border border-slate-200/90 bg-gradient-to-br from-white via-[#FBFDFF] to-[#F4F9FE] p-6 sm:p-8 lg:p-10 shadow-[0_20px_56px_-28px_rgba(15,23,42,0.14)] hover:border-sky-300/90 transition-colors">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
            {/* Left Details (5 cols) */}
            <div className="lg:col-span-5 space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <span className="inline-flex items-center gap-2 rounded-full border border-sky-200 bg-sky-50 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-sky-700">
                  <Globe size={13} />
                  <span>01 · Dynamic Business Website</span>
                </span>
                <span className="inline-flex items-baseline gap-0.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-sm font-extrabold text-emerald-800 tabular-nums">
                  +{getCurrencySymbol()}{websitePrice.toLocaleString(intlLocale)}
                  <span className="text-[11px] font-semibold text-emerald-700">
                    /mo
                  </span>
                </span>
              </div>

              <div className="space-y-2.5">
                <h3 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-950 leading-tight">
                  Branded industry website managed directly from your POS
                </h3>
                <p className="text-sm text-slate-600 leading-relaxed">
                  Launch a fast, modern website tailored to Pharmacy,
                  Restaurant, Retail, Salon, or Repair—complete with live
                  service highlights, wellness/product catalogs, and online
                  booking buttons.
                </p>
              </div>

              {/* Crisp 2x2 Capability Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {WEBSITE_CAPABILITIES.map((cap) => {
                  const Icon = cap.icon;
                  return (
                    <div
                      key={cap.title}
                      className="rounded-xl border border-slate-200/80 bg-white p-3.5 space-y-1.5 hover:border-sky-300 hover:shadow-xs transition-all"
                    >
                      <div className="flex items-center gap-2">
                        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-sky-50 border border-sky-200/80 text-sky-700">
                          <Icon size={14} strokeWidth={2} />
                        </span>
                        <h4 className="text-xs font-bold text-slate-950 leading-tight">
                          {cap.title}
                        </h4>
                      </div>
                      <p className="text-[11.5px] text-slate-600 leading-relaxed">
                        {cap.detail}
                      </p>
                    </div>
                  );
                })}
              </div>

              {/* Action Row */}
              <div className="flex flex-wrap items-center gap-3 pt-1">
                <button
                  type="button"
                  onClick={() =>
                    openCheckoutModal({
                      mode: "pay",
                      businessType: "PHARMACY",
                    })
                  }
                  className="inline-flex items-center gap-2 rounded-lg bg-sky-600 hover:bg-sky-700 px-5 py-2.5 text-sm font-semibold text-white transition-colors shadow-sm cursor-pointer"
                >
                  <span>Activate Dynamic Website</span>
                  <ArrowRight size={15} />
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setLightbox({
                      title: "SalePay Dynamic Business Website",
                      url: "https://yourstore.salepay.shop",
                      image: "/web-commerce/dynamic-website.png?v=2",
                      badge: "Live CMS · Auto-Synced",
                    })
                  }
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-xs sm:text-sm font-semibold text-slate-700 hover:border-sky-300 hover:bg-sky-50 hover:text-sky-700 transition-colors cursor-pointer"
                >
                  <Maximize2 size={14} />
                  <span>Full Preview</span>
                </button>
              </div>
            </div>

            {/* Right Real Screenshot Browser Stage (7 cols) */}
            <div className="lg:col-span-7">
              <div className="rounded-2xl border border-teal-200/70 bg-gradient-to-br from-[#ECFEFF] via-[#F1F5F9] to-[#E0F2FE] p-3 sm:p-4 shadow-inner">
                <div
                  role="button"
                  tabIndex={0}
                  onClick={() =>
                    setLightbox({
                      title: "SalePay Dynamic Business Website",
                      url: "https://yourstore.salepay.shop",
                      image: "/web-commerce/dynamic-website.png?v=2",
                      badge: "Live CMS · Auto-Synced",
                    })
                  }
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      setLightbox({
                        title: "SalePay Dynamic Business Website",
                        url: "https://yourstore.salepay.shop",
                        image: "/web-commerce/dynamic-website.png?v=2",
                        badge: "Live CMS · Auto-Synced",
                      });
                    }
                  }}
                  className="group relative rounded-xl border border-slate-200/90 bg-white overflow-hidden shadow-[0_22px_50px_-18px_rgba(15,23,42,0.28)] cursor-pointer"
                >
                  {/* Sleek Browser Chrome */}
                  <div className="flex items-center justify-between gap-3 border-b border-slate-200/90 bg-[#F8FAFC] px-3.5 py-2.5">
                    <div className="flex items-center gap-1.5 shrink-0">
                      <span className="h-2.5 w-2.5 rounded-full bg-rose-400" />
                      <span className="h-2.5 w-2.5 rounded-full bg-amber-400" />
                      <span className="h-2.5 w-2.5 rounded-full bg-emerald-400" />
                    </div>
                    <div className="flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3 py-0.5 text-[11px] font-mono text-slate-600 truncate max-w-[280px]">
                      <Lock size={10} className="text-emerald-600 shrink-0" />
                      <span className="truncate">
                        https://yourstore.salepay.shop
                      </span>
                    </div>
                    <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[10px] font-bold text-emerald-700 shrink-0">
                      <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                      Live Website
                    </span>
                  </div>

                  {/* Real Dynamic Website Screenshot */}
                  <div className="relative overflow-hidden bg-white">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={assetUrl("/web-commerce/dynamic-website.png?v=2")}
                      alt="SalePay Dynamic Business Website Live Interface"
                      loading="lazy"
                      className="w-full h-auto block transition-transform duration-500 group-hover:scale-[1.015]"
                    />
                    <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-slate-950/10 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
                    <span className="pointer-events-none absolute bottom-3 right-3 inline-flex items-center gap-1.5 rounded-full bg-white/95 border border-slate-200 px-3 py-1 text-[11px] font-semibold text-slate-800 shadow-md opacity-0 group-hover:opacity-100 transition-opacity">
                      <Maximize2 size={11} className="text-sky-600" />
                      Click to zoom
                    </span>
                  </div>
                </div>

                {/* Stage Caption Footer */}
                <div className="mt-3 px-1 flex flex-wrap items-center justify-between gap-2 text-[11px] font-medium text-slate-600">
                  <span>
                    Includes Hero Builder · Live Highlights · Catalog &amp; Book
                    / Contact Modal
                  </span>
                  <span className="font-semibold text-sky-700">
                    Adapts to all 10 verticals
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* ═══════════════════════════════════════════════════════════════════ */}
        {/* SHOWCASE 02 — DYNAMIC E-COMMERCE STOREFRONT (Real UI Left + Editorial Right) */}
        {/* ═══════════════════════════════════════════════════════════════════ */}
        <div className="rounded-3xl border border-slate-200/90 bg-gradient-to-br from-white via-[#FFFDFB] to-[#F4F9FE] p-6 sm:p-8 lg:p-10 shadow-[0_20px_56px_-28px_rgba(15,23,42,0.14)] hover:border-sky-300/90 transition-colors">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
            {/* Left Real Screenshot Browser Stage (7 cols — order 2 on mobile, order 1 on lg) */}
            <div className="lg:col-span-7 order-2 lg:order-1">
              <div className="rounded-2xl border border-orange-200/70 bg-gradient-to-br from-[#FFF7ED] via-[#F8FAFC] to-[#E0F2FE] p-3 sm:p-4 shadow-inner">
                <div
                  role="button"
                  tabIndex={0}
                  onClick={() =>
                    setLightbox({
                      title: "SalePay Dynamic E-Commerce Online Storefront",
                      url: "https://shop.yourstore.com.bd",
                      image: "/web-commerce/ecommerce-storefront.png",
                      badge: "Real-Time POS Inventory Synced",
                    })
                  }
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      setLightbox({
                        title: "SalePay Dynamic E-Commerce Online Storefront",
                        url: "https://shop.yourstore.com.bd",
                        image: "/web-commerce/ecommerce-storefront.png",
                        badge: "Real-Time POS Inventory Synced",
                      });
                    }
                  }}
                  className="group relative rounded-xl border border-slate-200/90 bg-white overflow-hidden shadow-[0_22px_50px_-18px_rgba(15,23,42,0.28)] cursor-pointer"
                >
                  {/* Sleek Browser Chrome */}
                  <div className="flex items-center justify-between gap-3 border-b border-slate-200/90 bg-[#F8FAFC] px-3.5 py-2.5">
                    <div className="flex items-center gap-1.5 shrink-0">
                      <span className="h-2.5 w-2.5 rounded-full bg-rose-400" />
                      <span className="h-2.5 w-2.5 rounded-full bg-amber-400" />
                      <span className="h-2.5 w-2.5 rounded-full bg-emerald-400" />
                    </div>
                    <div className="flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3 py-0.5 text-[11px] font-mono text-slate-600 truncate max-w-[280px]">
                      <Lock size={10} className="text-emerald-600 shrink-0" />
                      <span className="truncate">
                        https://shop.yourstore.com.bd
                      </span>
                    </div>
                    <span className="inline-flex items-center gap-1 rounded-full border border-sky-200 bg-sky-50 px-2.5 py-0.5 text-[10px] font-bold text-sky-700 shrink-0">
                      <RefreshCw size={10} />
                      POS Synced
                    </span>
                  </div>

                  {/* Real E-Commerce Storefront Screenshot */}
                  <div className="relative overflow-hidden bg-white">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={assetUrl("/web-commerce/ecommerce-storefront.png")}
                      alt="SalePay Dynamic E-Commerce Storefront Live Interface"
                      loading="lazy"
                      className="w-full h-auto block transition-transform duration-500 group-hover:scale-[1.015]"
                    />
                    <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-slate-950/10 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
                    <span className="pointer-events-none absolute bottom-3 right-3 inline-flex items-center gap-1.5 rounded-full bg-white/95 border border-slate-200 px-3 py-1 text-[11px] font-semibold text-slate-800 shadow-md opacity-0 group-hover:opacity-100 transition-opacity">
                      <Maximize2 size={11} className="text-sky-600" />
                      Click to zoom
                    </span>
                  </div>
                </div>

                {/* Stage Caption Footer */}
                <div className="mt-3 px-1 flex flex-wrap items-center justify-between gap-2 text-[11px] font-medium text-slate-600">
                  <span>
                    Includes Flash Sale Timers · EN / বাংলা Toggle · Customize
                    Store Bar &amp; WhatsApp Order
                  </span>
                  <span className="font-semibold text-sky-700">
                    2-Way Stock &amp; Price Sync
                  </span>
                </div>
              </div>
            </div>

            {/* Right Details (5 cols — order 1 on mobile, order 2 on lg) */}
            <div className="lg:col-span-5 order-1 lg:order-2 space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <span className="inline-flex items-center gap-2 rounded-full border border-orange-200 bg-orange-50 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-orange-700">
                  <ShoppingBag size={13} />
                  <span>02 · Dynamic E-Commerce Storefront</span>
                </span>
                <span className="inline-flex items-baseline gap-0.5 rounded-full border border-sky-200 bg-sky-50 px-3 py-1 text-sm font-extrabold text-sky-800 tabular-nums">
                  +{getCurrencySymbol()}{ecommercePrice.toLocaleString(intlLocale)}
                  <span className="text-[11px] font-semibold text-sky-700">
                    /mo
                  </span>
                </span>
              </div>

              <div className="space-y-2.5">
                <h3 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-950 leading-tight">
                  Full D2C online store with live POS inventory &amp; flash deals
                </h3>
                <p className="text-sm text-slate-600 leading-relaxed">
                  Sell 24/7 online with a high-conversion web shop featuring
                  category browsing, countdown flash deals, promo codes,
                  EN/বাংলা switching, WhatsApp ordering, and built-in admin
                  customization.
                </p>
              </div>

              {/* Crisp 2x2 Capability Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {ECOMMERCE_CAPABILITIES.map((cap) => {
                  const Icon = cap.icon;
                  return (
                    <div
                      key={cap.title}
                      className="rounded-xl border border-slate-200/80 bg-white p-3.5 space-y-1.5 hover:border-sky-300 hover:shadow-xs transition-all"
                    >
                      <div className="flex items-center gap-2">
                        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-sky-50 border border-sky-200/80 text-sky-700">
                          <Icon size={14} strokeWidth={2} />
                        </span>
                        <h4 className="text-xs font-bold text-slate-950 leading-tight">
                          {cap.title}
                        </h4>
                      </div>
                      <p className="text-[11.5px] text-slate-600 leading-relaxed">
                        {cap.detail}
                      </p>
                    </div>
                  );
                })}
              </div>

              {/* Action Row */}
              <div className="flex flex-wrap items-center gap-3 pt-1">
                <button
                  type="button"
                  onClick={() =>
                    openCheckoutModal({
                      mode: "pay",
                      businessType: "RETAIL",
                    })
                  }
                  className="inline-flex items-center gap-2 rounded-lg bg-sky-600 hover:bg-sky-700 px-5 py-2.5 text-sm font-semibold text-white transition-colors shadow-sm cursor-pointer"
                >
                  <span>Launch E-Commerce Store</span>
                  <ArrowRight size={15} />
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setLightbox({
                      title: "SalePay Dynamic E-Commerce Online Storefront",
                      url: "https://shop.yourstore.com.bd",
                      image: "/web-commerce/ecommerce-storefront.png",
                      badge: "Real-Time POS Inventory Synced",
                    })
                  }
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-xs sm:text-sm font-semibold text-slate-700 hover:border-sky-300 hover:bg-sky-50 hover:text-sky-700 transition-colors cursor-pointer"
                >
                  <Maximize2 size={14} />
                  <span>Full Preview</span>
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Unified Omnichannel Sync Strip */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {UNIFIED_SYNC_PILLARS.map((pillar) => {
            const Icon = pillar.icon;
            return (
              <div
                key={pillar.title}
                className="rounded-xl border border-slate-200/90 bg-[#F8FAFC] p-4 flex items-start gap-3 hover:border-sky-300 hover:bg-sky-50/40 transition-colors"
              >
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-white border border-slate-200/80 text-sky-700 shadow-2xs">
                  <Icon size={16} strokeWidth={1.85} />
                </span>
                <div className="space-y-0.5">
                  <p className="text-xs sm:text-sm font-bold text-slate-950">
                    {pillar.title}
                  </p>
                  <p className="text-[11px] sm:text-xs text-slate-600 leading-relaxed">
                    {pillar.desc}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Crisp Click-to-Zoom Full-Screen Browser Preview Modal */}
      <AnimatePresence>
        {lightbox && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setLightbox(null)}
            className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-4 sm:p-8"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.97, y: 8 }}
              transition={{ duration: 0.2 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-6xl rounded-2xl border border-slate-200 bg-white overflow-hidden shadow-2xl"
            >
              <div className="flex items-center justify-between gap-4 border-b border-slate-200 bg-[#F8FAFC] px-4 sm:px-5 py-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="hidden sm:flex items-center gap-1.5 shrink-0">
                    <span className="h-2.5 w-2.5 rounded-full bg-rose-400" />
                    <span className="h-2.5 w-2.5 rounded-full bg-amber-400" />
                    <span className="h-2.5 w-2.5 rounded-full bg-emerald-400" />
                  </div>
                  <span className="text-xs sm:text-sm font-bold text-slate-900 truncate">
                    {lightbox.title}
                  </span>
                  <span className="hidden md:inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-0.5 text-[11px] font-mono text-slate-500">
                    <Lock size={10} className="text-emerald-600" />
                    {lightbox.url}
                  </span>
                </div>
                <div className="flex items-center gap-2.5 shrink-0">
                  <span className="hidden sm:inline-block rounded-full bg-sky-50 border border-sky-200 px-2.5 py-0.5 text-[10px] font-bold text-sky-700">
                    {lightbox.badge}
                  </span>
                  <button
                    type="button"
                    onClick={() => setLightbox(null)}
                    aria-label="Close preview"
                    className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-sky-50 hover:text-sky-700 transition-colors cursor-pointer"
                  >
                    <X size={16} />
                  </button>
                </div>
              </div>
              <div className="bg-slate-100 max-h-[82vh] overflow-auto">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={assetUrl(lightbox.image)}
                  alt={lightbox.title}
                  className="w-full h-auto block"
                />
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}
