"use client";

import React, { useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowRight, ChevronDown, Menu, Phone, X } from "lucide-react";
import { siteConfig } from "@/config/site";
import { HEADER_MENUS } from "./marketing-data";

export function MarketingHeader({ onBookDemo }: { onBookDemo: () => void }) {
  const pathname = usePathname();
  const [scrolled, setScrolled] = useState(false);
  const [openMenu, setOpenMenu] = useState<string | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const navRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 16);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (navRef.current && !navRef.current.contains(e.target as Node)) {
        setOpenMenu(null);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpenMenu(null);
        setMobileMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", handleOutside);
    window.addEventListener("keydown", handleEsc);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      window.removeEventListener("keydown", handleEsc);
    };
  }, []);

  const telHref = `tel:${siteConfig.supportPhone.replace(/[^+\d]/g, "")}`;

  return (
    <header
      ref={navRef}
      className={`fixed top-0 inset-x-0 z-40 bg-white border-b transition-shadow duration-200 ${
        scrolled ? "border-slate-200 shadow-sm" : "border-slate-200/80"
      }`}
    >
      <div className="mx-auto w-full max-w-[1760px] px-4 sm:px-8 lg:px-12 h-20 sm:h-[84px] flex items-center justify-between gap-4 xl:gap-8">
        <Link href="/" className="flex items-center shrink-0">
          <Image
            src="/logos/salepay-logo-blue.png"
            alt="SalePay Enterprise"
            width={240}
            height={55}
            priority
            unoptimized
            className="h-10 sm:h-11 w-auto object-contain"
          />
        </Link>

        {/* Desktop 6 Dropdown Menus -> Dedicated Separate Pages */}
        <nav className="hidden lg:flex items-center gap-5 xl:gap-7">
          {HEADER_MENUS.map((group) => {
            const isOpen = openMenu === group.id;
            const isActivePage =
              pathname === group.href ||
              (group.href === "/industries" && pathname.startsWith("/industries"));

            return (
              <div
                key={group.id}
                className="relative"
                onMouseEnter={() => setOpenMenu(group.id)}
                onMouseLeave={() =>
                  setOpenMenu((prev) => (prev === group.id ? null : prev))
                }
              >
                <div className="inline-flex items-center">
                  <Link
                    href={group.href}
                    onClick={() => setOpenMenu(null)}
                    className={`py-2 text-sm font-medium transition-colors whitespace-nowrap ${
                      isActivePage || isOpen
                        ? "text-sky-700"
                        : "text-slate-700 hover:text-slate-950"
                    }`}
                  >
                    {group.label}
                  </Link>
                  <button
                    type="button"
                    aria-label={`Toggle ${group.label} menu`}
                    onClick={() =>
                      setOpenMenu((prev) => (prev === group.id ? null : group.id))
                    }
                    className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
                  >
                    <ChevronDown
                      size={14}
                      strokeWidth={1.75}
                      className={`transition-transform duration-150 ${
                        isOpen ? "rotate-180 text-sky-600" : ""
                      }`}
                    />
                  </button>
                </div>

                {isOpen && (
                  <div
                    className={`absolute left-0 top-full pt-2 z-50 ${
                      group.cols === 2 ? "w-[470px]" : "w-[300px]"
                    }`}
                  >
                    <div className="rounded-xl border border-slate-200 bg-white p-2 shadow-[0_20px_48px_-12px_rgba(15,23,42,0.18)]">
                      <div
                        className={
                          group.cols === 2 ? "grid grid-cols-2 gap-1" : "space-y-0.5"
                        }
                      >
                        {group.items.map((item) => (
                          <Link
                            key={item.label}
                            href={item.href}
                            onClick={() => setOpenMenu(null)}
                            className="block rounded-lg px-3 py-2 hover:bg-slate-50 transition-colors group"
                          >
                            <p className="text-xs font-semibold text-slate-900 group-hover:text-sky-700">
                              {item.label}
                            </p>
                            {item.desc && (
                              <p className="mt-0.5 text-[11px] text-slate-500 leading-snug">
                                {item.desc}
                              </p>
                            )}
                          </Link>
                        ))}
                      </div>
                      <div className="mt-1.5 pt-1.5 border-t border-slate-100">
                        <Link
                          href={group.href}
                          onClick={() => setOpenMenu(null)}
                          className="flex items-center justify-between rounded-lg px-3 py-1.5 text-[11px] font-semibold text-sky-700 hover:bg-sky-50 transition-colors"
                        >
                          <span>Explore {group.label} overview</span>
                          <ArrowRight size={12} />
                        </Link>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </nav>

        {/* Right Call Us + Book a Free Demo */}
        <div className="hidden md:flex items-center gap-4 xl:gap-5 shrink-0">
          <a
            href={telHref}
            className="hidden xl:flex items-center gap-2.5 group pr-1"
            title={`Call ${siteConfig.name} Support`}
          >
            <span className="flex h-10 w-10 items-center justify-center rounded-full bg-sky-50 border border-sky-200/80 text-sky-600 group-hover:bg-sky-100 transition-colors shrink-0">
              <Phone size={16} strokeWidth={1.75} />
            </span>
            <span className="leading-tight">
              <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-500">
                Call Us
              </span>
              <span className="block text-sm font-bold text-slate-900 tabular-nums whitespace-nowrap">
                {siteConfig.supportPhone}
              </span>
            </span>
          </a>

          <button
            type="button"
            onClick={onBookDemo}
            className="inline-flex items-center gap-2 rounded-lg bg-sky-600 hover:bg-sky-700 px-5 py-2.5 text-sm font-semibold text-white transition-colors shadow-xs cursor-pointer whitespace-nowrap"
          >
            <span>Book a Free Demo</span>
          </button>
        </div>

        {/* Mobile Controls */}
        <div className="flex md:hidden items-center gap-2">
          <a
            href={telHref}
            className="flex h-9 w-9 items-center justify-center rounded-full bg-sky-50 border border-sky-200 text-sky-600"
            aria-label="Call Us"
          >
            <Phone size={15} />
          </a>
          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-label="Toggle navigation menu"
            className="p-2 rounded-lg border border-slate-200 bg-white text-slate-700"
          >
            {mobileMenuOpen ? <X size={18} /> : <Menu size={18} />}
          </button>
        </div>
      </div>

      {mobileMenuOpen && (
        <div className="lg:hidden border-t border-slate-200 bg-white px-4 py-4 space-y-3 max-h-[82vh] overflow-y-auto">
          {HEADER_MENUS.map((group) => (
            <div key={group.id} className="space-y-1">
              <Link
                href={group.href}
                onClick={() => setMobileMenuOpen(false)}
                className="flex items-center justify-between px-2 py-1 text-xs font-bold uppercase tracking-wider text-slate-500 hover:text-sky-700"
              >
                <span>{group.label}</span>
                <ArrowRight size={12} />
              </Link>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1">
                {group.items.map((item) => (
                  <Link
                    key={item.label}
                    href={item.href}
                    onClick={() => setMobileMenuOpen(false)}
                    className="rounded-lg px-2.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                  >
                    {item.label}
                  </Link>
                ))}
              </div>
            </div>
          ))}
          <div className="pt-3 border-t border-slate-200 flex items-center justify-between gap-3">
            <a href={telHref} className="text-xs font-semibold text-slate-800">
              {siteConfig.supportPhone}
            </a>
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                onBookDemo();
              }}
              className="rounded-lg bg-sky-600 px-4 py-2 text-xs font-semibold text-white"
            >
              Book a Free Demo
            </button>
          </div>
        </div>
      )}
    </header>
  );
}
