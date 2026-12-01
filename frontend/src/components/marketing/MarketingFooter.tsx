"use client";

import React from "react";
import Image from "next/image";
import Link from "next/link";
import { Phone } from "lucide-react";
import { siteConfig } from "@/config/site";
import { INDUSTRY_SPECS } from "./marketing-data";

export function MarketingFooter({ onBookDemo }: { onBookDemo?: () => void }) {
  const currentYear = new Date().getFullYear();
  const telHref = `tel:${siteConfig.supportPhone.replace(/[^+\d]/g, "")}`;

  return (
    <footer className="bg-[#0A1628] text-slate-300 border-t border-slate-800">
      <div className="mx-auto w-full max-w-[1760px] px-4 sm:px-8 lg:px-12 py-14 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-10">
        {/* Brand Summary */}
        <div className="lg:col-span-4 space-y-4">
          <Link href="/" className="inline-block">
            <Image
              src="/logos/salepay-logo-white.png"
              alt="SalePay Enterprise"
              width={200}
              height={46}
              unoptimized
              className="h-9 w-auto object-contain"
            />
          </Link>
          <p className="text-sm text-slate-400 leading-relaxed max-w-sm">
            {siteConfig.description}. Unified web counters, Kitchen KOT, Customer
            Displays, Flutter Mobile POS apps, Mushak 6.3 VAT compliance, and real-time
            double-entry accounting.
          </p>
          <a
            href={telHref}
            className="inline-flex items-center gap-2 text-xs font-semibold text-slate-200 hover:text-white transition-colors"
          >
            <Phone size={14} className="text-sky-400" />
            <span className="tabular-nums">{siteConfig.supportPhone}</span>
          </a>
        </div>

        {/* Platform Pages */}
        <div className="lg:col-span-2 space-y-3">
          <p className="text-xs font-bold uppercase tracking-wider text-white">
            Platform
          </p>
          <ul className="space-y-2 text-xs text-slate-400">
            <li>
              <Link href="/software" className="hover:text-white transition-colors">
                Software &amp; Mobile Apps
              </Link>
            </li>
            <li>
              <Link href="/features" className="hover:text-white transition-colors">
                ERP Feature Suite
              </Link>
            </li>
            <li>
              <Link href="/vat-compliance" className="hover:text-white transition-colors">
                VAT &amp; Mushak 6.3
              </Link>
            </li>
            <li>
              <Link href="/pricing" className="hover:text-white transition-colors">
                Pricing &amp; Plans
              </Link>
            </li>
            <li>
              <Link href="/resources" className="hover:text-white transition-colors">
                Resources &amp; FAQ
              </Link>
            </li>
          </ul>
        </div>

        {/* Industry POS */}
        <div className="lg:col-span-4 space-y-3">
          <div className="flex items-center justify-between">
            <p className="text-xs font-bold uppercase tracking-wider text-white">
              Industries (10 POS Counters)
            </p>
            <Link
              href="/industries"
              className="text-[11px] font-medium text-sky-400 hover:text-sky-300"
            >
              View all
            </Link>
          </div>
          <ul className="grid grid-cols-2 gap-x-4 gap-y-2 text-xs text-slate-400">
            {INDUSTRY_SPECS.map((ind) => (
              <li key={ind.slug}>
                <Link
                  href={`/industries/${ind.slug}`}
                  className="hover:text-white transition-colors"
                >
                  {ind.name}
                </Link>
              </li>
            ))}
          </ul>
        </div>

        {/* Workspace Access */}
        <div className="lg:col-span-2 space-y-3">
          <p className="text-xs font-bold uppercase tracking-wider text-white">
            Workspace
          </p>
          <ul className="space-y-2 text-xs text-slate-400">
            <li>
              <Link href="/login" className="text-sky-300 font-semibold hover:text-sky-200 transition-colors">
                Sign In to Workspace
              </Link>
            </li>
            <li>
              <Link href="/register" className="hover:text-white transition-colors">
                Register Organization
              </Link>
            </li>
            {onBookDemo && (
              <li>
                <button
                  type="button"
                  onClick={onBookDemo}
                  className="hover:text-white transition-colors cursor-pointer text-left"
                >
                  Book a Free Demo
                </button>
              </li>
            )}
          </ul>
        </div>
      </div>

      {/* Bottom Legal & Developer Strip */}
      <div className="border-t border-slate-800/90 bg-[#071120]">
        <div className="mx-auto w-full max-w-[1760px] px-4 sm:px-8 lg:px-12 py-5 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs">
          <p className="text-slate-500">
            © {currentYear} {siteConfig.name}. All rights reserved.
          </p>

          <a
            href={siteConfig.developerUrl}
            target="_blank"
            rel="noopener noreferrer"
            title={`Developed by ${siteConfig.developerName}`}
            className="inline-flex items-center gap-2 rounded-full bg-white px-3.5 py-1 hover:bg-slate-100 transition-colors"
          >
            <span className="text-[11px] font-medium text-slate-600">
              Developed by
            </span>
            <Image
              src="/logos/blue-oceans-tech-logo.png"
              alt={siteConfig.developerName}
              width={108}
              height={27}
              unoptimized
              className="h-4.5 w-auto object-contain"
            />
          </a>
        </div>
      </div>
    </footer>
  );
}
