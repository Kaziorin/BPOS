"use client";

import React, { useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowRight, ChevronDown, LogIn, Menu, Phone, X } from "lucide-react";
import { siteConfig } from "@/config/site";
import { HEADER_MENUS, SHOW_VAT_MUSHAK_PUBLIC } from "./marketing-data";
import { assetUrl } from "@/lib/assets";

export function MarketingHeader({ onBookDemo }: { onBookDemo: () => void }) {
  const pathname = usePathname();
  const [scrolled, setScrolled] = useState(false);
  const [openMenu, setOpenMenu] = useState<string | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const headerRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 16);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    setOpenMenu(null);
    setMobileMenuOpen(false);
  }, [pathname]);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (headerRef.current && !headerRef.current.contains(e.target as Node)) {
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

  const visibleMenus = SHOW_VAT_MUSHAK_PUBLIC
    ? HEADER_MENUS
    : HEADER_MENUS.filter((g) => g.id !== "vat");
  const activeGroup = visibleMenus.find((g) => g.id === openMenu) ?? null;
  const telHref = `tel:${siteConfig.supportPhone.replace(/[^+\d]/g, "")}`;

  return (
    <header
      ref={headerRef}
      className={`fixed top-0 inset-x-0 z-40 bg-white border-b transition-shadow duration-200 ${
        scrolled ? "border-slate-200 shadow-sm" : "border-slate-200/80"
      }`}
    >
      <div className="mx-auto w-full max-w-[1760px] px-4 sm:px-8 lg:px-12 h-20 sm:h-[84px] flex items-center justify-between gap-4 xl:gap-8">
        <Link
          href="/"
          onClick={() => setOpenMenu(null)}
          className="flex items-center shrink-0"
        >
          <Image
            src={assetUrl("/logos/salepay-logo-blue.png")}
            alt="SalePay Enterprise"
            width={240}
            height={55}
            priority
            unoptimized
            className="h-10 sm:h-11 w-auto object-contain"
          />
        </Link>

        {/* Desktop Navigation Tabs — Click to Animate Full Mega-Menu */}
        <nav className="hidden lg:flex items-center gap-1.5 xl:gap-3">
          <Link
            href="/"
            onClick={() => setOpenMenu(null)}
            className={`relative inline-flex items-center rounded-lg py-2 px-3 text-sm font-medium transition-all duration-150 whitespace-nowrap ${
              pathname === "/" && !openMenu
                ? "text-sky-700 bg-sky-50/70 font-semibold"
                : "text-slate-700 hover:text-sky-700 hover:bg-sky-50"
            }`}
          >
            <span>Home</span>
            {pathname === "/" && !openMenu && (
              <motion.span
                layoutId="header-active-underline"
                transition={{ type: "spring", stiffness: 420, damping: 32 }}
                className="absolute inset-x-2 -bottom-0.5 h-0.5 rounded-full bg-sky-600"
              />
            )}
          </Link>

          {visibleMenus.map((group) => {
            const isOpen = openMenu === group.id;
            const isActivePage =
              pathname === group.href ||
              (group.href === "/industries" && pathname.startsWith("/industries"));

            return (
              <button
                key={group.id}
                type="button"
                aria-expanded={isOpen}
                onClick={() =>
                  setOpenMenu((prev) => (prev === group.id ? null : group.id))
                }
                className={`group relative inline-flex items-center gap-1.5 rounded-lg py-2 px-3 text-sm font-medium transition-all duration-150 cursor-pointer whitespace-nowrap ${
                  isOpen
                    ? "text-sky-700 bg-sky-50 font-semibold"
                    : isActivePage
                    ? "text-sky-700 bg-sky-50/60 hover:bg-sky-50"
                    : "text-slate-700 hover:text-sky-700 hover:bg-sky-50"
                }`}
              >
                <span>{group.label}</span>
                <ChevronDown
                  size={14}
                  strokeWidth={2}
                  className={`transition-transform duration-200 ${
                    isOpen
                      ? "rotate-180 text-sky-600"
                      : "text-slate-400 group-hover:text-sky-600"
                  }`}
                />
                {isOpen && (
                  <motion.span
                    layoutId="header-active-underline"
                    transition={{ type: "spring", stiffness: 420, damping: 32 }}
                    className="absolute inset-x-2 -bottom-0.5 h-0.5 rounded-full bg-sky-600"
                  />
                )}
              </button>
            );
          })}

          <Link
            href="/pos-hardware"
            onClick={() => setOpenMenu(null)}
            className={`relative inline-flex items-center rounded-lg py-2 px-3 text-sm font-medium transition-all duration-150 whitespace-nowrap ${
              pathname === "/pos-hardware" && !openMenu
                ? "text-sky-700 bg-sky-50/70 font-semibold"
                : "text-slate-700 hover:text-sky-700 hover:bg-sky-50"
            }`}
          >
            <span>Hardware</span>
            {pathname === "/pos-hardware" && !openMenu && (
              <motion.span
                layoutId="header-active-underline"
                transition={{ type: "spring", stiffness: 420, damping: 32 }}
                className="absolute inset-x-2 -bottom-0.5 h-0.5 rounded-full bg-sky-600"
              />
            )}
          </Link>
        </nav>

        {/* Right Call Us + Sign In + Book a Free Demo */}
        <div className="hidden md:flex items-center gap-3 xl:gap-4 shrink-0">
          <a
            href={telHref}
            className="hidden 2xl:flex items-center gap-2.5 group pr-1"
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

          <Link
            href="/login"
            onClick={() => setOpenMenu(null)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-800 hover:border-sky-300 hover:bg-sky-50 hover:text-sky-700 transition-colors whitespace-nowrap"
          >
            <LogIn size={15} strokeWidth={2} />
            <span>Sign In</span>
          </Link>

          <button
            type="button"
            onClick={() => {
              setOpenMenu(null);
              onBookDemo();
            }}
            className="inline-flex items-center gap-2 rounded-lg bg-sky-600 hover:bg-sky-700 px-5 py-2.5 text-sm font-semibold text-white transition-colors shadow-xs cursor-pointer whitespace-nowrap"
          >
            <span>Book a Free Demo</span>
          </button>
        </div>

        {/* Mobile Controls */}
        <div className="flex lg:hidden items-center gap-2">
          <a
            href={telHref}
            className="flex h-9 w-9 items-center justify-center rounded-full bg-sky-50 border border-sky-200 text-sky-600 md:hidden"
            aria-label="Call Us"
          >
            <Phone size={15} />
          </a>
          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-label="Toggle navigation menu"
            className="p-2 rounded-lg border border-slate-200 bg-white text-slate-700 cursor-pointer"
          >
            {mobileMenuOpen ? <X size={18} /> : <Menu size={18} />}
          </button>
        </div>
      </div>

      {/* Desktop Animated Full Mega-Menu Panel (Inspired by International SaaS Benchmark) */}
      <AnimatePresence>
        {activeGroup && (
          <motion.div
            key="desktop-mega-menu-backdrop"
            initial={{ opacity: 0, y: -10, scale: 0.99 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8, scale: 0.99 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            className="hidden lg:block absolute top-full inset-x-0 z-50 px-4 sm:px-8 lg:px-12 pt-3"
          >
            <div
              style={{ maxWidth: 1280 }}
              className="mx-auto w-full rounded-2xl border border-slate-200 bg-white shadow-[0_28px_70px_-14px_rgba(10,22,40,0.22)] p-6 xl:p-8"
            >
              <AnimatePresence mode="wait">
                <motion.div
                  key={activeGroup.id}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -4 }}
                  transition={{ duration: 0.16, ease: "easeOut" }}
                  style={{ display: "flex", gap: 32, alignItems: "stretch" }}
                >
                  {/* Left & Middle Navigation Area (Inline flex/grid widths — immune to Tailwind collapse) */}
                  <div
                    style={{
                      flex: "1 1 0%",
                      minWidth: 0,
                      display: "flex",
                      flexDirection: "column",
                      justifyContent: "space-between",
                      gap: 24,
                    }}
                  >
                    <div
                      style={{
                        display: "flex",
                        gap: 28,
                        alignItems: "flex-start",
                      }}
                    >
                      {activeGroup.sections.map((section, secIdx) => (
                        <div
                          key={section.heading}
                          style={{
                            flex: section.cols === 2 ? "2 1 0%" : "1 1 0%",
                            minWidth: 0,
                            ...(secIdx > 0
                              ? { borderLeft: "1px solid #f1f5f9", paddingLeft: 28 }
                              : {}),
                          }}
                        >
                          <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-sky-700 mb-3">
                            {section.heading}
                          </p>

                          <div
                            style={
                              section.cols === 2
                                ? {
                                    display: "grid",
                                    gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
                                    columnGap: 16,
                                    rowGap: 4,
                                  }
                                : {
                                    display: "flex",
                                    flexDirection: "column",
                                    gap: 4,
                                  }
                            }
                          >
                            {section.items.map((item, idx) => {
                              const ItemIcon = item.icon;
                              return (
                                <motion.div
                                  key={item.label}
                                  initial={{ opacity: 0, x: -6 }}
                                  animate={{ opacity: 1, x: 0 }}
                                  transition={{
                                    duration: 0.18,
                                    delay: Math.min(0.18, (secIdx * 3 + idx) * 0.02),
                                  }}
                                  style={{ minWidth: 0 }}
                                >
                                  <Link
                                    href={item.href}
                                    onClick={() => setOpenMenu(null)}
                                    style={{ minWidth: 0 }}
                                    className="group flex items-center gap-3 rounded-xl px-2.5 py-2 hover:bg-slate-50 transition-colors"
                                  >
                                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-slate-200/80 bg-[#F8FAFC] text-slate-700 group-hover:border-sky-200 group-hover:bg-sky-50 group-hover:text-sky-700 transition-colors">
                                      <ItemIcon size={16} strokeWidth={1.75} />
                                    </span>
                                    <span style={{ minWidth: 0, flex: "1 1 0%" }}>
                                      <span className="block text-sm font-medium text-slate-900 group-hover:text-sky-700 transition-colors whitespace-nowrap overflow-hidden text-ellipsis">
                                        {item.label}
                                      </span>
                                      {item.desc && (
                                        <span className="block text-[11px] text-slate-500 whitespace-nowrap overflow-hidden text-ellipsis">
                                          {item.desc}
                                        </span>
                                      )}
                                    </span>
                                  </Link>
                                </motion.div>
                              );
                            })}
                          </div>
                        </div>
                      ))}
                    </div>

                    <div className="pt-3 border-t border-slate-100 flex items-center justify-between">
                      <Link
                        href={activeGroup.href}
                        onClick={() => setOpenMenu(null)}
                        className="inline-flex items-center gap-1.5 text-sm font-semibold text-sky-700 hover:text-sky-800 transition-colors"
                      >
                        <span>Explore {activeGroup.label} Page</span>
                        <ArrowRight size={15} />
                      </Link>
                      <span className="text-xs text-slate-400">
                        Opens dedicated {activeGroup.label.toLowerCase()} overview
                      </span>
                    </div>
                  </div>

                  {/* Right Column: Featured Dark Navy Promo Card */}
                  <div
                    style={{ width: 300, flexShrink: 0 }}
                    className="rounded-xl bg-[#0A1628] text-white p-6 flex flex-col justify-between gap-5 shadow-inner"
                  >
                    <div className="space-y-3">
                      <span className="inline-block rounded-full border border-sky-400/30 bg-sky-500/15 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-sky-300">
                        {activeGroup.promo.badge}
                      </span>
                      <h3 className="text-lg font-bold leading-snug text-white">
                        {activeGroup.promo.title}
                      </h3>
                      <p className="text-xs text-slate-300 leading-relaxed">
                        {activeGroup.promo.description}
                      </p>
                    </div>

                    <div className="space-y-3">
                      <button
                        type="button"
                        onClick={() => {
                          setOpenMenu(null);
                          onBookDemo();
                        }}
                        className="w-full rounded-lg bg-sky-600 hover:bg-sky-500 py-2.5 px-4 text-sm font-semibold text-white transition-colors cursor-pointer shadow-md"
                      >
                        {activeGroup.promo.ctaLabel}
                      </button>
                      <a
                        href={telHref}
                        className="block text-xs font-semibold text-emerald-400 hover:text-emerald-300 transition-colors"
                      >
                        Call {siteConfig.supportPhone} →
                      </a>
                    </div>

                    <div className="pt-3 border-t border-white/10 text-[11px] font-medium text-slate-300">
                      {activeGroup.promo.footnote}
                    </div>
                  </div>
                </motion.div>
              </AnimatePresence>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Mobile Navigation Drawer */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.2 }}
            className="lg:hidden border-t border-slate-200 bg-white overflow-hidden"
          >
            <div className="px-4 py-4 space-y-4 max-h-[82vh] overflow-y-auto">
              <Link
                href="/"
                onClick={() => setMobileMenuOpen(false)}
                className={`flex items-center justify-between rounded-lg px-2.5 py-2 text-xs font-bold uppercase tracking-wider transition-colors ${
                  pathname === "/"
                    ? "bg-sky-50 text-sky-700"
                    : "text-slate-800 hover:bg-slate-50"
                }`}
              >
                <span>Home</span>
                <ArrowRight size={12} />
              </Link>

              {visibleMenus.map((group) => (
                <div key={group.id} className="space-y-1.5">
                  <Link
                    href={group.href}
                    onClick={() => setMobileMenuOpen(false)}
                    className="flex items-center justify-between px-2 py-1 text-xs font-bold uppercase tracking-wider text-sky-700"
                  >
                    <span>{group.label}</span>
                    <ArrowRight size={12} />
                  </Link>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-1">
                    {group.items.map((item) => {
                      const ItemIcon = item.icon;
                      return (
                        <Link
                          key={item.label}
                          href={item.href}
                          onClick={() => setMobileMenuOpen(false)}
                          className="flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                        >
                          <ItemIcon size={14} className="text-sky-600 shrink-0" />
                          <span>{item.label}</span>
                        </Link>
                      );
                    })}
                  </div>
                </div>
              ))}

              <Link
                href="/pos-hardware"
                onClick={() => setMobileMenuOpen(false)}
                className={`flex items-center justify-between rounded-lg px-2.5 py-2 text-xs font-bold uppercase tracking-wider transition-colors ${
                  pathname === "/pos-hardware"
                    ? "bg-sky-50 text-sky-700"
                    : "text-slate-800 hover:bg-sky-50 hover:text-sky-700"
                }`}
              >
                <span>Hardware</span>
                <ArrowRight size={12} />
              </Link>
              <div className="pt-3 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2.5">
                <a href={telHref} className="text-xs font-semibold text-slate-800">
                  {siteConfig.supportPhone}
                </a>
                <div className="flex items-center gap-2">
                  <Link
                    href="/login"
                    onClick={() => setMobileMenuOpen(false)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 hover:border-sky-300 hover:bg-sky-50 hover:text-sky-700 transition-colors"
                  >
                    <LogIn size={13} />
                    <span>Sign In</span>
                  </Link>
                  <button
                    type="button"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      onBookDemo();
                    }}
                    className="rounded-lg bg-sky-600 hover:bg-sky-700 px-4 py-2 text-xs font-semibold text-white cursor-pointer"
                  >
                    Book a Free Demo
                  </button>
                </div>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}
