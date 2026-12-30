"use client";

import React from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight, MapPin, Phone, ShieldCheck } from "lucide-react";
import { siteConfig } from "@/config/site";
import { INDUSTRY_SPECS, SHOW_VAT_MUSHAK_PUBLIC } from "./marketing-data";
import { assetUrl } from "@/lib/assets";
import { getCurrencySymbol } from "@/lib/format";

export function MarketingFooter({ onBookDemo }: { onBookDemo?: () => void }) {
  const currentYear = new Date().getFullYear();
  const telHref = `tel:${siteConfig.supportPhone.replace(/[^+\d]/g, "")}`;
  const primaryIndustries = INDUSTRY_SPECS.slice(0, 5);
  const secondaryIndustries = INDUSTRY_SPECS.slice(5);

  return (
    <footer className="relative overflow-hidden bg-gradient-to-b from-[#EAF2FB] via-[#E3EEF9] to-[#DBE9F7] text-[#334E68] border-t border-sky-200/80">
      {/* Subtle Architectural Grid Texture */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 opacity-45"
        style={{
          backgroundImage:
            "linear-gradient(to right, rgba(11,79,138,0.05) 1px, transparent 1px), linear-gradient(to bottom, rgba(11,79,138,0.05) 1px, transparent 1px)",
          backgroundSize: "48px 48px",
        }}
      />

      {/* Main Directory Grid */}
      <div className="relative mx-auto w-full max-w-[1760px] px-4 sm:px-8 lg:px-12 py-14 sm:py-16">
        <div className="flex flex-col lg:flex-row gap-12 xl:gap-16 items-start">
          {/* Brand, Contact & Compliance Summary */}
          <div className="w-full lg:w-[340px] xl:w-[380px] shrink-0 space-y-5">
            <Link href="/" className="inline-block">
              <Image
                src={assetUrl("/logos/salepay-logo-blue.png")}
                alt="SalePay Enterprise"
                width={190}
                height={44}
                unoptimized
                className="h-9 w-auto object-contain"
              />
            </Link>

            <p className="text-sm text-[#334E68] leading-relaxed">
              {siteConfig.description}. Unified web counters, Kitchen KOT, Customer
              Displays, Flutter Mobile POS apps, Mushak 6.3 VAT compliance, and real-time
              double-entry accounting.
            </p>

            <div className="space-y-2.5 pt-1 text-xs text-[#334E68]">
              <a
                href={telHref}
                className="inline-flex items-center gap-2 font-bold text-[#0B2545] hover:text-[#0B4F8A] transition-colors"
              >
                <Phone size={14} className="text-[#0284C7] shrink-0" />
                <span className="tabular-nums">{siteConfig.supportPhone}</span>
              </a>
              <div className="flex items-center gap-2">
                <MapPin size={14} className="text-[#0B4F8A]/70 shrink-0" />
                <span>Dhaka, Bangladesh · Built for BDT ({getCurrencySymbol()}) &amp; Multi-Outlet Retail</span>
              </div>
              {SHOW_VAT_MUSHAK_PUBLIC && (
                <div className="flex items-center gap-2">
                  <ShieldCheck size={14} className="text-emerald-600 shrink-0" />
                  <span>Mushak 6.3, 6.1 &amp; 6.2 Automated VAT Architecture</span>
                </div>
              )}
            </div>

            <div className="pt-1">
              <span className="inline-flex items-center gap-2 rounded-full border border-sky-900/10 bg-white/85 px-3 py-1 text-[11px] font-semibold text-[#0B2545] shadow-2xs">
                <span className="h-2 w-2 rounded-full bg-emerald-500" />
                <span>All cloud &amp; offline sync services operational</span>
              </span>
            </div>
          </div>

          {/* 4-Column Link Directory */}
          <div
            style={{ flex: "1 1 0%", minWidth: 0 }}
            className="w-full grid grid-cols-2 sm:grid-cols-4 gap-8 lg:gap-10"
          >
            {/* Platform */}
            <div className="space-y-3.5">
              <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-[#0B2545]">
                Platform
              </p>
              <ul className="space-y-1.5 text-sm text-[#334E68]">
                <li>
                  <Link href="/software" className="inline-block rounded-md px-2 -mx-2 py-1 hover:bg-white/80 hover:text-[#0284C7] transition-all">
                    Software &amp; Mobile Apps
                  </Link>
                </li>
                <li>
                  <Link href="/features" className="inline-block rounded-md px-2 -mx-2 py-1 hover:bg-white/80 hover:text-[#0284C7] transition-all">
                    ERP Feature Suite
                  </Link>
                </li>
                {SHOW_VAT_MUSHAK_PUBLIC && (
                  <li>
                    <Link href="/vat-compliance" className="inline-block rounded-md px-2 -mx-2 py-1 hover:bg-white/80 hover:text-[#0284C7] transition-all">
                      VAT &amp; Mushak 6.3
                    </Link>
                  </li>
                )}
                <li>
                  <Link href="/pricing" className="inline-block rounded-md px-2 -mx-2 py-1 hover:bg-white/80 hover:text-[#0284C7] transition-all">
                    Pricing &amp; Plans
                  </Link>
                </li>
                <li>
                  <Link href="/resources" className="inline-block rounded-md px-2 -mx-2 py-1 hover:bg-white/80 hover:text-[#0284C7] transition-all">
                    Resources &amp; FAQ
                  </Link>
                </li>
              </ul>
            </div>

            {/* Food, Retail & Health POS */}
            <div className="space-y-3.5">
              <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-[#0B2545]">
                Retail &amp; Food POS
              </p>
              <ul className="space-y-1.5 text-sm text-[#334E68]">
                {primaryIndustries.map((ind) => (
                  <li key={ind.slug}>
                    <Link
                      href={`/industries/${ind.slug}`}
                      className="inline-block rounded-md px-2 -mx-2 py-1 hover:bg-white/80 hover:text-[#0284C7] transition-all"
                    >
                      {ind.name}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>

            {/* Trade, Services & Enterprise POS */}
            <div className="space-y-3.5">
              <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-[#0B2545]">
                Trade &amp; Services
              </p>
              <ul className="space-y-1.5 text-sm text-[#334E68]">
                {secondaryIndustries.map((ind) => (
                  <li key={ind.slug}>
                    <Link
                      href={`/industries/${ind.slug}`}
                      className="inline-block rounded-md px-2 -mx-2 py-1 hover:bg-white/80 hover:text-[#0284C7] transition-all"
                    >
                      {ind.name}
                    </Link>
                  </li>
                ))}
                <li className="pt-1">
                  <Link
                    href="/industries"
                    className="inline-flex items-center gap-1 rounded-md px-2 -mx-2 py-1 text-xs font-bold text-[#0B4F8A] hover:bg-white/80 hover:text-[#0284C7] transition-all"
                  >
                    <span>All 10 industry counters</span>
                    <ArrowRight size={12} />
                  </Link>
                </li>
              </ul>
            </div>

            {/* Workspace */}
            <div className="space-y-3.5">
              <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-[#0B2545]">
                Workspace
              </p>
              <ul className="space-y-1.5 text-sm text-[#334E68]">
                <li>
                  <Link
                    href="/login"
                    className="inline-block rounded-md px-2 -mx-2 py-1 font-bold text-[#0B4F8A] hover:bg-white/80 hover:text-[#0284C7] transition-all"
                  >
                    Sign In to Workspace
                  </Link>
                </li>
                <li>
                  <Link href="/register" className="inline-block rounded-md px-2 -mx-2 py-1 hover:bg-white/80 hover:text-[#0284C7] transition-all">
                    Register Organization
                  </Link>
                </li>
                {onBookDemo && (
                  <li>
                    <button
                      type="button"
                      onClick={onBookDemo}
                      className="inline-block rounded-md px-2 -mx-2 py-1 hover:bg-white/80 hover:text-[#0284C7] transition-all cursor-pointer text-left"
                    >
                      Book a Free Demo
                    </button>
                  </li>
                )}
                {SHOW_VAT_MUSHAK_PUBLIC && (
                  <li>
                    <Link href="/vat-compliance" className="inline-block rounded-md px-2 -mx-2 py-1 hover:bg-white/80 hover:text-[#0284C7] transition-all">
                      Mushak Compliance Guide
                    </Link>
                  </li>
                )}
                <li>
                  <a href={telHref} className="inline-block rounded-md px-2 -mx-2 py-1 hover:bg-white/80 hover:text-[#0284C7] transition-all">
                    Contact Sales
                  </a>
                </li>
              </ul>
            </div>
          </div>
        </div>
      </div>

      {/* Grounded Bottom Legal & Developer Attribution Bar */}
      <div className="relative border-t border-sky-900/10 bg-[#D6E6F6]/85">
        <div className="mx-auto w-full max-w-[1760px] px-4 sm:px-8 lg:px-12 py-5 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs">
          <div className="flex flex-wrap items-center justify-center sm:justify-start gap-x-3 gap-y-1 text-[#334E68] font-medium">
            <span>© {currentYear} {siteConfig.name}. All rights reserved.</span>
            <span aria-hidden className="hidden sm:inline text-sky-900/30">·</span>
            <span>Enterprise POS, Inventory &amp; ERP Platform</span>
          </div>

          <a
            href={siteConfig.developerUrl}
            target="_blank"
            rel="noopener noreferrer"
            title={`Developed by ${siteConfig.developerName}`}
            className="inline-flex items-center gap-3.5 rounded-xl border border-sky-900/15 bg-white/95 px-5 py-2.5 shadow-sm hover:bg-white transition-colors"
          >
            <span className="text-xs sm:text-sm font-semibold text-slate-600">
              Developed by
            </span>
            <Image
              src={assetUrl("/logos/blue-oceans-tech-logo.png")}
              alt={siteConfig.developerName}
              width={180}
              height={45}
              unoptimized
              className="h-8 sm:h-9 w-auto object-contain"
            />
          </a>
        </div>
      </div>
    </footer>
  );
}
