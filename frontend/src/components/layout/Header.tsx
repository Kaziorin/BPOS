"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  LogOut,
  ChevronDown,
  ArrowRight,
  ShoppingCart,
  Building2,
  Search,
  Settings,
  LayoutDashboard,
  FileText,
  ShieldCheck,
  Menu,
  Sparkles,
  Crown,
  Maximize2,
  Minimize2,
} from "lucide-react";
import { useAuth } from "@/lib/auth";
import { cn } from "@/lib/cn";
import { CommandPalette } from "./CommandPalette";
import { PosTerminalModal } from "./PosTerminalModal";
import {
  checkRouteEntitlement,
  getAccessiblePosTerminals,
  getTenantEntitlementContext,
} from "@/lib/pos-terminals";
import { LanguageToggle, useI18n } from "@/lib/i18n";
import { assetUrl } from "@/lib/assets";

export function Header() {
  const { user, subscription, logout } = useAuth();
  const pathname = usePathname();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [posModalOpen, setPosModalOpen] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const mobileMenuRef = useRef<HTMLDivElement>(null);

  const toggleFullscreen = useCallback(async () => {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch { /* ignore */ }
  }, []);

  useEffect(() => {
    const onFsChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    onFsChange();
    const onKeyDown = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      const isTyping =
        t?.tagName === "INPUT" ||
        t?.tagName === "TEXTAREA" ||
        t?.tagName === "SELECT" ||
        t?.isContentEditable;
      if (!isTyping && !e.ctrlKey && !e.metaKey && !e.altKey && (e.key === "f" || e.key === "F")) {
        e.preventDefault();
        toggleFullscreen();
      } else if (e.key === "Escape" && document.fullscreenElement) {
        document.exitFullscreen().catch(() => {});
      }
    };
    document.addEventListener("fullscreenchange", onFsChange);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("fullscreenchange", onFsChange);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [toggleFullscreen]);
  const desktopMenuRef = useRef<HTMLDivElement>(null);
  const entCtx = getTenantEntitlementContext(user, subscription);
  const accessibleTerminals = getAccessiblePosTerminals(user, subscription);
  const { t } = useI18n();
  const canAccessReports = checkRouteEntitlement("/reports", user, subscription).allowed;
  const terminalBadge =
    accessibleTerminals.length === 1
      ? entCtx.businessType
      : `${accessibleTerminals.length} Modes`;

  const handlePosTerminalClick = () => {
    setOpen(false);
    if (accessibleTerminals.length === 1 && accessibleTerminals[0]?.href) {
      router.push(accessibleTerminals[0].href);
    } else {
      setPosModalOpen(true);
    }
  };

  useEffect(() => {
    const handleOpenPalette = () => setPaletteOpen(true);
    window.addEventListener("omni:open-command-palette", handleOpenPalette);
    return () => {
      window.removeEventListener("omni:open-command-palette", handleOpenPalette);
    };
  }, []);

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      const target = e.target as Node;
      const isInsideMobile = mobileMenuRef.current?.contains(target);
      const isInsideDesktop = desktopMenuRef.current?.contains(target);
      if (!isInsideMobile && !isInsideDesktop) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // Format page title cleanly
  const cleanTitle =
    pathname === "/" || pathname === "/dashboard"
      ? "Dashboard"
      : pathname === "/retail-pos"
      ? "Retail POS"
      : pathname === "/grocery/pos"
      ? "Grocery POS"
      : pathname === "/pos/holds" || pathname === "/retail-pos/holds"
      ? "POS / Held Sales"
      : pathname === "/pos/price-checker" || pathname === "/retail-pos/price-checker"
      ? "POS / Price Checker"
      : pathname === "/pos/self-checkout" || pathname === "/retail-pos/self-checkout"
      ? "POS / Self Checkout"
      : pathname
          .split("/")
          .filter(Boolean)
          .map((part) => part.charAt(0).toUpperCase() + part.slice(1).replace(/-/g, " "))
          .join(" / ");

  // Dynamic Role & Name from User / Database
  const displayRole = user?.roleName || user?.role || "Owner";
  const displayName = user?.name || "Super Administrator";
  const userInitial = displayName.charAt(0).toUpperCase();

  return (
    <>
      <header className="relative flex h-16 shrink-0 items-center justify-between px-3 sm:px-4 md:px-6 z-30 select-none bg-transparent">
        {/* Dual Side 3-Layer Ocean Wave Curves Background */}
        <div className="pointer-events-none absolute inset-0 w-full h-full z-0 overflow-hidden">
          {/* Top-Left 3-Layer Ocean Wave Curves (Behind Logo) */}
          <svg
            className="absolute left-0 top-0 h-full w-[340px] sm:w-[400px] md:w-[450px] lg:w-[480px]"
            viewBox="0 0 480 64"
            preserveAspectRatio="none"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
          >
            <defs>
              <linearGradient id="headerLeftL1" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="var(--theme-primary-200, #bae6fd)" stopOpacity="0.55" />
                <stop offset="100%" stopColor="var(--theme-primary-300, #7dd3fc)" stopOpacity="0.35" />
              </linearGradient>
              <linearGradient id="headerLeftL2" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="var(--theme-primary-400, #38bdf8)" stopOpacity="0.75" />
                <stop offset="100%" stopColor="var(--theme-primary-500, #0ea5e9)" stopOpacity="0.8" />
              </linearGradient>
              <linearGradient id="headerLeftL3" x1="0%" y1="0%" x2="100%" y2="80%">
                <stop offset="0%" stopColor="var(--theme-primary-600, #0284c7)" />
                <stop offset="70%" stopColor="var(--theme-primary-600, #0284c7)" />
                <stop offset="100%" stopColor="var(--theme-primary-700, #0369a1)" />
              </linearGradient>
            </defs>
            {/* Layer 1: Soft Cyan Back Wave */}
            <path
              d="M 0,0 L 480,0 C 400,12 320,58 220,62 C 120,64 50,64 0,64 Z"
              fill="url(#headerLeftL1)"
            />
            {/* Layer 2: Medium Ocean Blue Mid Wave */}
            <path
              d="M 0,0 L 440,0 C 370,10 290,54 200,58 C 110,62 45,63 0,64 Z"
              fill="url(#headerLeftL2)"
            />
            {/* Layer 3: Deep Ocean Blue Front Wave */}
            <path
              d="M 0,0 L 400,0 C 330,8 260,50 175,54 C 95,58 35,62 0,64 Z"
              fill="url(#headerLeftL3)"
            />
          </svg>

          {/* Top-Right 3-Layer Soft Wave Curves */}
          <svg
            className="absolute right-0 top-0 h-full w-[260px] sm:w-[320px] md:w-[380px] lg:w-[420px]"
            viewBox="0 0 420 64"
            preserveAspectRatio="none"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
          >
            <defs>
              <linearGradient id="headerRightL1" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="var(--theme-primary-200, #bae6fd)" stopOpacity="0.45" />
                <stop offset="100%" stopColor="var(--theme-primary-300, #7dd3fc)" stopOpacity="0.3" />
              </linearGradient>
              <linearGradient id="headerRightL2" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="var(--theme-primary-400, #38bdf8)" stopOpacity="0.65" />
                <stop offset="100%" stopColor="var(--theme-primary-500, #0ea5e9)" stopOpacity="0.75" />
              </linearGradient>
              <linearGradient id="headerRightL3" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="var(--theme-primary-500, #0ea5e9)" stopOpacity="0.85" />
                <stop offset="100%" stopColor="var(--theme-primary-600, #0284c7)" stopOpacity="0.95" />
              </linearGradient>
            </defs>
            {/* Layer 1: Soft Cyan Back Wave */}
            <path
              d="M 420,0 L 10,0 C 80,24 160,60 260,60 C 320,60 380,38 420,12 Z"
              fill="url(#headerRightL1)"
            />
            {/* Layer 2: Medium Ocean Blue Mid Wave */}
            <path
              d="M 420,0 L 40,0 C 110,22 190,56 280,56 C 340,56 390,34 420,15 Z"
              fill="url(#headerRightL2)"
            />
            {/* Layer 3: Solid Ocean Blue Front Wave */}
            <path
              d="M 420,0 L 80,0 C 140,20 220,52 300,52 C 360,52 400,30 420,18 Z"
              fill="url(#headerRightL3)"
            />
          </svg>
        </div>

        {/* ── Mobile Layout (< lg) ── */}
        <div className="relative z-10 flex w-full items-center justify-between lg:hidden">
          {/* Mobile Left: Circular Hamburger + Logo */}
          <div className="flex items-center gap-2.5">
            <button
              onClick={() => window.dispatchEvent(new Event("omni:open-mobile-menu"))}
              className="flex h-9 w-9 items-center justify-center rounded-full bg-brand-primary text-white hover:bg-brand-primary-hover shadow-xs transition active:scale-95 cursor-pointer shrink-0 border border-white/40"
              title="Open Navigation Menu"
              aria-label="Open Navigation Menu"
            >
              <Menu size={16} className="stroke-[2.5]" />
            </button>
            <Link href="/dashboard" className="flex items-center shrink-0">
              <Image
                src={assetUrl("/logos/salepay-logo-white.png")}
                alt="SalePay Enterprise"
                width={200}
                height={46}
                priority
                unoptimized
                className="h-8 sm:h-9 w-auto max-w-[165px] object-contain drop-shadow-xs"
              />
            </Link>
          </div>

          {/* Mobile Right: Language + Fullscreen + Avatar Pill */}
          <div className="relative flex items-center gap-2" ref={mobileMenuRef}>
            <LanguageToggle />
            <button
              type="button"
              onClick={toggleFullscreen}
              title={isFullscreen ? "Exit Fullscreen (F / Esc)" : "Fullscreen (F)"}
              aria-label="Toggle Fullscreen"
              className="flex h-8.5 w-8.5 items-center justify-center rounded-full bg-white/95 text-slate-700 border border-brand-border/70 shadow-xs cursor-pointer"
            >
              {isFullscreen ? <Minimize2 size={14} /> : <Maximize2 size={14} />}
            </button>
            <button
              onClick={() => setOpen((v) => !v)}
              className="flex h-8.5 w-8.5 shrink-0 items-center justify-center rounded-full bg-white text-xs font-bold text-brand-primary shadow-xs border border-white/80 hover:ring-2 hover:ring-white transition cursor-pointer"
              aria-label="User account menu"
            >
              {userInitial}
            </button>

            {/* Mobile Dropdown Menu */}
            {open && (
              <div className="absolute right-0 top-full z-50 mt-2 w-64 origin-top-right overflow-hidden rounded-xl border border-brand-border bg-white p-2.5 shadow-2xl animate-[scale-in_140ms_ease-out]">
                <div className="flex items-center gap-2.5 rounded-lg bg-brand-50/80 border border-brand-border p-2.5 mb-2">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand-gradient text-xs font-bold text-white shadow-xs">
                    {userInitial}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="truncate text-xs font-bold text-slate-800">{displayName}</p>
                    <p className="truncate text-[10.5px] text-brand-primary font-medium">{user?.email || ""}</p>
                    <div className="mt-0.5 flex flex-wrap items-center gap-1">
                      <span className="inline-flex items-center rounded-full bg-white px-2 py-0.5 text-[9px] font-bold text-brand-primary border border-brand-border shadow-2xs">
                        <ShieldCheck size={10} className="mr-1 text-emerald-600" />
                        {displayRole}
                      </span>
                      <span className="inline-flex items-center rounded-full bg-amber-50 px-2 py-0.5 text-[9px] font-bold text-amber-700 border border-amber-200">
                        <Crown size={9} className="mr-1 text-amber-600" />
                        {entCtx.planName} • {entCtx.businessType}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="space-y-0.5 text-xs">
                  <Link
                    href="/dashboard"
                    onClick={() => setOpen(false)}
                    className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 font-semibold text-slate-700 hover:bg-brand-50 hover:text-brand-primary transition"
                  >
                    <LayoutDashboard size={14} className="text-brand-primary" />
                    Dashboard
                  </Link>
                  <button
                    onClick={handlePosTerminalClick}
                    className="flex w-full items-center justify-between rounded-lg px-2.5 py-2 font-semibold text-slate-700 hover:bg-brand-50 hover:text-brand-primary transition cursor-pointer text-left"
                  >
                    <div className="flex items-center gap-2">
                      <ShoppingCart size={14} className="text-brand-primary" />
                      <span>{accessibleTerminals.length === 1 ? "POS Terminal" : "All POS Terminals"}</span>
                    </div>
                    <span className="rounded-full bg-brand-50 border border-brand-border px-2 py-0.5 text-[9px] font-bold text-brand-primary">
                      {terminalBadge}
                    </span>
                  </button>
                  <Link
                    href="/settings?tab=subscription"
                    onClick={() => setOpen(false)}
                    className="flex w-full items-center justify-between rounded-lg px-2.5 py-2 font-semibold text-slate-700 hover:bg-brand-50 hover:text-brand-primary transition"
                  >
                    <div className="flex items-center gap-2">
                      <Crown size={14} className="text-amber-500" />
                      <span>My Subscription</span>
                    </div>
                    <span className="rounded-full bg-amber-50 border border-amber-200 px-2 py-0.5 text-[9px] font-bold text-amber-700">
                      {entCtx.planName}
                    </span>
                  </Link>
                  <Link
                    href="/settings"
                    onClick={() => setOpen(false)}
                    className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 font-semibold text-slate-700 hover:bg-brand-50 hover:text-brand-primary transition"
                  >
                    <Settings size={14} className="text-brand-primary" />
                    Store Settings
                  </Link>
                  {canAccessReports && (
                    <Link
                      href="/reports"
                      onClick={() => setOpen(false)}
                      className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 font-semibold text-slate-700 hover:bg-brand-50 hover:text-brand-primary transition"
                    >
                      <FileText size={14} className="text-brand-primary" />
                      Reports & Analytics
                    </Link>
                  )}
                  <Link
                    href="/ai"
                    onClick={() => setOpen(false)}
                    className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 font-semibold text-slate-700 hover:bg-brand-50 hover:text-brand-primary transition"
                  >
                    <Sparkles size={14} className="text-amber-500" />
                    AI Agent & Intelligence
                  </Link>
                </div>

                <div className="border-t border-slate-100 pt-2 mt-1.5">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      logout();
                    }}
                    className="flex w-full items-center justify-center gap-2 rounded-lg bg-rose-50 border border-rose-200 px-3 py-2 text-xs font-bold text-rose-600 transition hover:bg-rose-600 hover:text-white cursor-pointer shadow-2xs active:scale-95"
                  >
                    <LogOut size={14} />
                    <span>Sign Out</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* ── Desktop Layout (lg+) ── */}
        <div className="relative z-10 hidden w-full items-center justify-between gap-3 lg:flex">
          {/* Left: Brand Logo Block + Circle Toggle + Branch Pill */}
          <div className="flex min-w-0 items-center gap-3">
            {/* Brand Logo Block */}
            <Link href="/dashboard" className="flex items-center shrink-0 mr-4 group">
              <Image
                src={assetUrl("/logos/salepay-logo-white.png")}
                alt="SalePay Enterprise"
                width={230}
                height={52}
                priority
                unoptimized
                className="h-9 lg:h-10 w-auto object-contain drop-shadow-xs group-hover:scale-[1.02] transition-transform"
              />
            </Link>

            {/* Circular Hamburger Toggle Button */}
            <button
              onClick={() => window.dispatchEvent(new Event("bpos:toggle-sidebar"))}
              className="flex h-9 w-9 items-center justify-center rounded-full bg-brand-primary hover:bg-brand-primary-hover text-white shadow-xs transition active:scale-95 cursor-pointer shrink-0 border border-white/40"
              title="Toggle Sidebar"
              aria-label="Toggle Sidebar"
            >
              <Menu size={16} className="stroke-[2.5]" />
            </button>

            {/* Branch / Terminal Pill Selector */}
            <div className="flex items-center gap-2 rounded-full border border-brand-border/60 bg-white/95 px-4 py-2 text-xs font-semibold text-slate-700 shadow-xs hover:bg-white hover:border-brand-border transition cursor-pointer">
              <Building2 size={14} className="text-brand-primary shrink-0" />
              <span className="text-slate-800 font-bold">Main Branch - Terminal-01</span>
              <ChevronDown size={13} className="text-slate-400 ml-0.5 shrink-0" />
            </div>
          </div>

          {/* Center: Global Search Pill */}
          <div className="flex-1 max-w-xs xl:max-w-md mx-2">
            <button
              onClick={() => setPaletteOpen(true)}
              className="theme-search-pill w-full flex items-center gap-2.5 rounded-full px-4.5 py-2 text-xs text-slate-600 cursor-pointer group"
              title="Quick Search (Ctrl + K)"
            >
              <Search size={14} className="text-brand-primary shrink-0" />
              <span className="font-medium text-slate-400 truncate">{t("header.searchPlaceholder")}</span>
            </button>
          </div>

          {/* Right: Language Toggle + Quick POS Terminal Button + User Profile Pill */}
          <div className="flex items-center gap-3 shrink-0">
            <LanguageToggle />
            {/* Quick AI Agent Button */}
            <Link
              href="/ai"
              className="flex items-center gap-1.5 rounded-full bg-white/95 hover:bg-white text-slate-700 hover:text-sky-600 px-3.5 py-2 text-xs font-bold border border-brand-border/70 shadow-xs transition hover:shadow-md cursor-pointer shrink-0"
              title={t("header.aiAssistant")}
            >
              <Sparkles size={14} className="text-amber-500 fill-amber-400/30" />
              <span>{t("header.aiAssistant")}</span>
              <span className="px-1.5 py-0.2 rounded-full text-[9px] font-black bg-amber-50 text-amber-700 border border-amber-200">
                AI
              </span>
            </Link>

            {/* Quick POS Terminal Action Button */}
            <button
              onClick={handlePosTerminalClick}
              className="flex items-center gap-2 rounded-full bg-brand-gradient px-4.5 py-2 text-xs font-bold text-white shadow-brand-button transition hover:brightness-105 active:scale-95 cursor-pointer shrink-0 border border-white/25"
              title={accessibleTerminals.length === 1 ? accessibleTerminals[0].name : t("header.posTerminal")}
            >
              <ShoppingCart size={14} className="stroke-[2.5]" />
              <span>{t("header.posTerminal")}</span>
              {accessibleTerminals.length === 1 ? (
                <ArrowRight size={13} className="opacity-85 ml-0.5 shrink-0" />
              ) : (
                <ChevronDown size={13} className="opacity-80 ml-0.5 shrink-0" />
              )}
            </button>

            {/* Fullscreen Toggle Button */}
            <button
              type="button"
              onClick={toggleFullscreen}
              title={isFullscreen ? "Exit Fullscreen (F / Esc)" : "Fullscreen Mode (F)"}
              aria-label="Toggle Fullscreen"
              className="flex h-9 w-9 items-center justify-center rounded-full border border-brand-border/70 bg-white/95 text-slate-600 hover:text-brand-primary hover:bg-white shadow-xs transition hover:shadow-md cursor-pointer shrink-0 active:scale-95"
            >
              {isFullscreen ? <Minimize2 size={15} /> : <Maximize2 size={15} />}
            </button>

            {/* User Profile Pill Card */}
            <div className="relative" ref={desktopMenuRef}>
              <button
                onClick={() => setOpen((v) => !v)}
                className={cn(
                  "flex items-center gap-2.5 rounded-full border border-brand-border/70 bg-white/95 pl-1.5 pr-3.5 py-1.5 shadow-xs transition hover:bg-white hover:border-brand-border hover:shadow-md cursor-pointer",
                  open && "bg-white border-brand-primary ring-2 ring-brand-border/40"
                )}
                aria-expanded={open}
                aria-haspopup="true"
              >
                {/* Avatar Icon */}
                <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-brand-primary text-xs font-bold text-white shadow-xs">
                  {userInitial}
                </div>

                {/* Name and Role */}
                <div className="text-left min-w-0 pr-0.5">
                  <p className="truncate text-xs font-bold text-slate-800 leading-tight">
                    {displayName}
                  </p>
                  <p className="truncate text-[10px] font-medium text-slate-400 leading-tight">
                    {displayRole}
                  </p>
                </div>

                {/* Chevron */}
                <ChevronDown
                  size={13}
                  className={cn(
                    "text-slate-400 transition-transform shrink-0",
                    open && "rotate-180 text-brand-primary"
                  )}
                />
              </button>

              {/* Desktop Profile Dropdown Card */}
              {open && (
                <div className="absolute right-0 top-full z-50 mt-2 w-64 origin-top-right overflow-hidden rounded-xl border border-brand-border bg-white p-2.5 shadow-2xl animate-[scale-in_140ms_ease-out]">
                  <div className="flex items-center gap-3 rounded-lg bg-brand-50/80 border border-brand-border p-3 mb-1.5">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand-gradient text-xs font-bold text-white shadow-xs">
                      {userInitial}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="truncate text-xs font-bold text-slate-800">{displayName}</p>
                      <p className="truncate text-[11px] text-brand-primary font-medium">{user?.email || ""}</p>
                      <div className="mt-1 flex flex-wrap items-center gap-1.5">
                        <span className="inline-flex items-center rounded-full bg-white px-2 py-0.5 text-[9.5px] font-bold text-brand-primary border border-brand-border shadow-2xs">
                          <ShieldCheck size={10} className="mr-1 text-emerald-600" />
                          {displayRole}
                        </span>
                        <span className="inline-flex items-center rounded-full bg-amber-50 px-2 py-0.5 text-[9.5px] font-bold text-amber-700 border border-amber-200">
                          <Crown size={9} className="mr-1 text-amber-600" />
                          {entCtx.planName} • {entCtx.businessType}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center justify-between px-2.5 py-1.5 text-[11px] font-medium border-b border-slate-100 mb-1">
                    <span className="flex items-center gap-1 text-slate-500">
                      <Building2 size={12} className="text-brand-primary" /> Branch:
                    </span>
                    <span className="font-semibold text-slate-800">Main • Terminal-01</span>
                  </div>

                  <div className="space-y-0.5">
                    <Link
                      href="/dashboard"
                      onClick={() => setOpen(false)}
                      className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-xs font-semibold text-slate-700 hover:bg-brand-50 hover:text-brand-primary transition"
                    >
                      <LayoutDashboard size={14} className="text-brand-primary" />
                      Dashboard
                    </Link>

                    <button
                      onClick={handlePosTerminalClick}
                      className="flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-xs font-semibold text-slate-700 hover:bg-brand-50 hover:text-brand-primary transition cursor-pointer text-left"
                    >
                      <div className="flex items-center gap-2.5">
                        <ShoppingCart size={14} className="text-brand-primary" />
                        <span>{accessibleTerminals.length === 1 ? "POS Terminal" : "All POS Terminals"}</span>
                      </div>
                      <span className="rounded-full bg-brand-50 border border-brand-border px-2 py-0.5 text-[9px] font-bold text-brand-primary">
                        {terminalBadge}
                      </span>
                    </button>

                    <Link
                      href="/settings?tab=subscription"
                      onClick={() => setOpen(false)}
                      className="flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-xs font-semibold text-slate-700 hover:bg-brand-50 hover:text-brand-primary transition"
                    >
                      <div className="flex items-center gap-2.5">
                        <Crown size={14} className="text-amber-500" />
                        <span>My Subscription</span>
                      </div>
                      <span className="rounded-full bg-amber-50 border border-amber-200 px-2 py-0.5 text-[9px] font-bold text-amber-700">
                        {entCtx.planName}
                      </span>
                    </Link>

                    <Link
                      href="/settings"
                      onClick={() => setOpen(false)}
                      className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-xs font-semibold text-slate-700 hover:bg-brand-50 hover:text-brand-primary transition"
                    >
                      <Settings size={14} className="text-brand-primary" />
                      Store Settings
                    </Link>

                    {canAccessReports && (
                      <Link
                        href="/reports"
                        onClick={() => setOpen(false)}
                        className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-xs font-semibold text-slate-700 hover:bg-brand-50 hover:text-brand-primary transition"
                      >
                        <FileText size={14} className="text-brand-primary" />
                        Reports & Analytics
                      </Link>
                    )}

                    <button
                      onClick={() => {
                        setOpen(false);
                        setPaletteOpen(true);
                      }}
                      className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-xs font-semibold text-slate-700 hover:bg-brand-50 hover:text-brand-primary transition text-left cursor-pointer"
                    >
                      <Search size={14} className="text-brand-primary" />
                      Command Palette
                    </button>
                  </div>

                  <div className="border-t border-slate-100 pt-2 mt-1.5">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        logout();
                      }}
                      className="flex w-full items-center justify-center gap-2 rounded-lg bg-rose-50 border border-rose-200 px-3 py-2 text-xs font-bold text-rose-600 transition hover:bg-rose-600 hover:text-white cursor-pointer shadow-2xs active:scale-95"
                    >
                      <LogOut size={14} />
                      <span>Sign Out</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </header>

      {/* Global Command Palette */}
      <CommandPalette isOpen={paletteOpen} onClose={() => setPaletteOpen(false)} />

      {/* POS Terminals Hub Modal */}
      <PosTerminalModal isOpen={posModalOpen} onClose={() => setPosModalOpen(false)} />
    </>
  );
}
