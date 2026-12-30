"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { ArrowRight, Tag, Copy, Check, ChevronLeft, ChevronRight, Zap, Clock } from "lucide-react";
import { SectionItem } from "@/lib/builderTypes";
import { storeAssetUrl } from "@/lib/assets";
import { useI18n } from "@/context/I18nContext";

interface HeroSliderProps {
  section: SectionItem;
  noticeSection?: SectionItem;
  flashSaleSection?: SectionItem;
  isDarkMode?: boolean;
}

interface HeroSlide {
  badge: string;
  title: string;
  subtitle: string;
  ctaText: string;
  ctaLink: string;
  image: string;
}

export default function HeroSliderSection({ section, noticeSection, flashSaleSection, isDarkMode }: HeroSliderProps) {
  const { tPhrase } = useI18n();
  const { title, subtitle, badge, settings } = section;
  const ctaText = settings?.ctaText || "Shop Now";
  const ctaLink = settings?.ctaLink || "/products?sort=newest";
  const heroImage =
    settings?.heroImage ||
    "https://images.unsplash.com/photo-1483985988355-763728e1935b?w=1200&auto=format&fit=crop&q=80";
  const sideDealTitle = settings?.sideDealTitle || "Flash Deal";
  const sideDealBadge = settings?.sideDealBadge || "Up to 70% off";
  const sideDealImage =
    settings?.sideDealImage && !settings.sideDealImage.includes("1505740420928")
      ? settings.sideDealImage
      : "https://images.unsplash.com/photo-1490481651871-ab68de25d43d?w=800&auto=format&fit=crop&q=80";

  const defaultSlides: HeroSlide[] = [
    {
      badge: badge || "New Arrival",
      title: title || "Upgrade Your Everyday Style",
      subtitle:
        subtitle ||
        "Authentic collections and live store inventory delivered to your door.",
      ctaText,
      ctaLink,
      image: heroImage,
    },
    {
      badge: "Trending",
      title: "Curated Audio & Lifestyle",
      subtitle:
        "Top-rated essentials synced directly with real-time store stock.",
      ctaText,
      ctaLink,
      image:
        "https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=1200&auto=format&fit=crop&q=80",
    },
    {
      badge: "Fresh Drops",
      title: "Everyday Living Made Better",
      subtitle:
        "New arrivals across every category with fast dispatch and COD checkout.",
      ctaText,
      ctaLink,
      image:
        "https://images.unsplash.com/photo-1441986300917-64674bd600d8?w=1200&auto=format&fit=crop&q=80",
    },
  ];

  const customSlides = Array.isArray(settings?.slides) ? settings.slides : [];
  const slides: HeroSlide[] =
    customSlides.length > 0
      ? customSlides.map((s: any, idx: number) => ({
          badge: s?.badge || (idx === 0 ? badge || "New Arrival" : "Featured"),
          title: s?.title || title || "Featured Collection",
          subtitle: s?.subtitle || subtitle || "Explore our latest products.",
          ctaText: s?.ctaText || ctaText,
          ctaLink: s?.ctaLink || ctaLink,
          image: s?.image || heroImage,
        }))
      : defaultSlides;

  const [activeIndex, setActiveIndex] = useState(0);
  const safeIndex = activeIndex >= slides.length ? 0 : activeIndex;
  const [isPaused, setIsPaused] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);

  const initialFlashHours =
    settings?.timerHours !== undefined && settings?.timerHours !== ""
      ? Math.max(0, Number(settings.timerHours) || 0)
      : Number(flashSaleSection?.settings?.hoursLeft) || 8;
  const initialFlashMinutes =
    settings?.timerMinutes !== undefined && settings?.timerMinutes !== ""
      ? Math.min(59, Math.max(0, Number(settings.timerMinutes) || 0))
      : 59;

  const timerEndsAtMs = settings?.timerEndsAt ? new Date(settings.timerEndsAt).getTime() : NaN;
  const hasValidEndsAt = !Number.isNaN(timerEndsAtMs);

  const computeRemaining = () => {
    if (hasValidEndsAt) {
      const diffSec = Math.max(0, Math.floor((timerEndsAtMs - Date.now()) / 1000));
      return {
        hours: Math.floor(diffSec / 3600),
        minutes: Math.floor((diffSec % 3600) / 60),
        seconds: diffSec % 60,
        expired: diffSec <= 0,
      };
    }
    return {
      hours: initialFlashHours,
      minutes: initialFlashMinutes,
      seconds: initialFlashHours === 0 && initialFlashMinutes === 0 ? 0 : 59,
      expired: initialFlashHours === 0 && initialFlashMinutes === 0,
    };
  };

  const [flashTimeLeft, setFlashTimeLeft] = useState(computeRemaining);

  useEffect(() => {
    setFlashTimeLeft(computeRemaining());
  }, [settings?.timerEndsAt, initialFlashHours, initialFlashMinutes]);

  useEffect(() => {
    const countdown = setInterval(() => {
      if (hasValidEndsAt) {
        setFlashTimeLeft(computeRemaining());
        return;
      }
      setFlashTimeLeft((prev) => {
        if (prev.expired) return prev;
        if (prev.seconds > 0) return { ...prev, seconds: prev.seconds - 1 };
        if (prev.minutes > 0) return { ...prev, minutes: prev.minutes - 1, seconds: 59 };
        if (prev.hours > 0) return { ...prev, hours: prev.hours - 1, minutes: 59, seconds: 59 };
        return { hours: 0, minutes: 0, seconds: 0, expired: true };
      });
    }, 1000);
    return () => clearInterval(countdown);
  }, [settings?.timerEndsAt, initialFlashHours, initialFlashMinutes]);

  const isOfferExpired = flashTimeLeft.expired;

  const couponCode = settings?.couponCode || "SHOP2026";
  const handleCopyCode = () => {
    if (typeof navigator !== "undefined" && navigator.clipboard) {
      navigator.clipboard.writeText(couponCode).catch(() => {});
    }
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 2000);
  };

  useEffect(() => {
    if (isPaused || slides.length <= 1) return;
    const timer = setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % slides.length);
    }, 4500);
    return () => clearInterval(timer);
  }, [isPaused, slides.length]);

  const currentSlide = slides[safeIndex];

  const renderTwoToneTitle = (heading: string, accentWords = 2, accentClass = "text-orange-600") => {
    const localized = tPhrase(heading).trim();
    const words = localized.split(/\s+/);
    if (words.length <= accentWords) return localized;
    return (
      <>
        {words.slice(0, -accentWords).join(" ")}{" "}
        <span className={accentClass}>{words.slice(-accentWords).join(" ")}</span>
      </>
    );
  };

  const offerBadge = settings?.offerBadge || noticeSection?.badge || "Special Offer";
  const offerTitle = settings?.offerTitle || "Weekend Flash Sale";
  const offerSubtitle = settings?.offerSubtitle || "Instant discount at checkout";
  const offerLink = settings?.offerLink || noticeSection?.settings?.ctaLink || "/products?sort=newest";
  const offerCta = settings?.offerCta || noticeSection?.settings?.ctaText || "Shop deals";
  const discountLabel = settings?.discountLabel || "Up to";
  const discountValue = settings?.discountValue || "60%";
  const discountSuffix = settings?.discountSuffix || "OFF";
  const sideDealSubtitle = settings?.sideDealSubtitle || "Limited-time bestsellers";
  const sideDealCta = settings?.sideDealCta || "Browse collection";
  const sideDealLink = settings?.sideDealLink || "/products";

  return (
    <section className="relative overflow-hidden py-4 sm:py-6">
      <div className="max-w-[1720px] 2xl:max-w-[1800px] mx-auto px-4 sm:px-6 md:px-8 xl:px-12">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 lg:gap-5 items-stretch">
          {/* Card 1: Auto-Infinite Main Hero Slider (Col 8) */}
          <div
            onMouseEnter={() => setIsPaused(true)}
            onMouseLeave={() => setIsPaused(false)}
            className={`group lg:col-span-8 relative rounded-2xl overflow-hidden p-7 sm:p-10 lg:p-12 flex flex-col justify-center border transition-all ${
              isDarkMode
                ? "bg-zinc-900 border-zinc-800"
                : "bg-[#FAF5EE] border-orange-200/70"
            }`}
            style={{ minHeight: "420px" }}
          >
            {/* Slide Background Images with Smooth Crossfade */}
            {slides.map((s, idx) => (
              <div
                key={idx}
                className={`absolute inset-y-0 right-0 w-full sm:w-[64%] bg-cover bg-center pointer-events-none transition-opacity duration-700 ${
                  idx === safeIndex ? "opacity-55 sm:opacity-100" : "opacity-0"
                }`}
                style={{
                  backgroundImage: `url('${storeAssetUrl(s.image)}')`,
                  maskImage: "linear-gradient(to right, transparent, black 20%)",
                  WebkitMaskImage: "linear-gradient(to right, transparent, black 20%)",
                }}
              />
            ))}

            {/* Soft left scrim for crisp text */}
            <div
              className={`absolute inset-0 pointer-events-none ${
                isDarkMode
                  ? "bg-gradient-to-r from-zinc-900 via-zinc-900/85 sm:via-zinc-900/55 to-transparent"
                  : "bg-gradient-to-r from-[#FAF5EE] via-[#FAF5EE]/90 sm:via-[#FAF5EE]/55 to-transparent"
              }`}
            />

            {/* Top Badge & Headings */}
            <div className="relative z-10 max-w-2xl">
              {settings?.showBadge !== false && currentSlide.badge && (
                <div className={`inline-flex items-center px-3 py-1 rounded-full text-xs font-medium border mb-4 ${
                  isDarkMode
                    ? "bg-orange-500/20 border-orange-500/30 text-orange-300"
                    : "bg-orange-100/90 border-orange-200 text-orange-800"
                }`}>
                  <span className="capitalize">{currentSlide.badge.toLowerCase()}</span>
                </div>
              )}

              {settings?.showTitle !== false && (
                <h1
                  className={`text-2xl sm:text-3xl lg:text-[32px] font-semibold tracking-tight leading-snug lg:whitespace-nowrap ${
                    isDarkMode ? "!text-white" : "!text-stone-900"
                  }`}
                >
                  {renderTwoToneTitle(currentSlide.title)}
                </h1>
              )}
              {settings?.showSubtitle !== false && currentSlide.subtitle && (
                <p
                  className={`mt-2.5 text-xs sm:text-sm font-normal max-w-md leading-relaxed ${
                    isDarkMode ? "!text-zinc-300" : "!text-stone-600"
                  }`}
                >
                  {currentSlide.subtitle}
                </p>
              )}
            </div>

            {/* Bottom Actions */}
            <div className="relative z-10 pt-6">
              <div className="flex flex-wrap items-center gap-3">
                <Link
                  href={currentSlide.ctaLink}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg text-xs font-semibold text-white bg-orange-600 hover:bg-orange-700 transition-colors"
                >
                  <span>{currentSlide.ctaText}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
                <Link
                  href="/products?sort=popular"
                  className={`inline-flex items-center gap-2 px-5 py-2.5 rounded-lg text-xs font-medium border transition-colors ${
                    isDarkMode
                      ? "border-zinc-700 bg-zinc-800 text-zinc-100 hover:bg-zinc-700"
                      : "border-orange-200 bg-white text-stone-800 hover:border-orange-600 hover:text-orange-700"
                  }`}
                >
                  <span>Popular items</span>
                </Link>
              </div>
            </div>

            {/* Slider Prev/Next Controls (visible on hover) */}
            <button
              type="button"
              aria-label="Previous slide"
              onClick={() => setActiveIndex((prev) => (prev - 1 + slides.length) % slides.length)}
              className="opacity-0 group-hover:opacity-100 transition-opacity absolute left-3 top-1/2 -translate-y-1/2 z-20 w-8 h-8 rounded-full bg-white/90 border border-stone-200 text-stone-700 hover:text-orange-600 flex items-center justify-center shadow-sm cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              aria-label="Next slide"
              onClick={() => setActiveIndex((prev) => (prev + 1) % slides.length)}
              className="opacity-0 group-hover:opacity-100 transition-opacity absolute right-3 top-1/2 -translate-y-1/2 z-20 w-8 h-8 rounded-full bg-white/90 border border-stone-200 text-stone-700 hover:text-orange-600 flex items-center justify-center shadow-sm cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
            </button>

            {/* Slider Dots Indicator */}
            <div className="absolute bottom-4 right-5 z-20 flex items-center gap-1.5">
              {slides.map((_, idx) => (
                <button
                  key={idx}
                  type="button"
                  aria-label={`Go to slide ${idx + 1}`}
                  onClick={() => setActiveIndex(idx)}
                  className={`h-1.5 rounded-full transition-all cursor-pointer ${
                    idx === safeIndex
                      ? "w-6 bg-orange-600"
                      : "w-1.5 bg-stone-400/60 hover:bg-stone-600"
                  }`}
                />
              ))}
            </div>
          </div>

          {/* Right Column (Col 4): 2 Clean Balanced Cards */}
          <div className="lg:col-span-4 flex flex-col gap-4 lg:gap-5">
            {/* Card 2 (Top-Right): Modern Split Offer Card */}
            <div
              className={`relative overflow-hidden rounded-2xl p-5 border flex items-center justify-between gap-4 ${
                isDarkMode
                  ? "bg-zinc-900 border-zinc-800 text-white"
                  : "bg-gradient-to-br from-[#FFF8F1] via-[#FFF1E0] to-[#FFE7CC] border-orange-200/90 text-stone-900 shadow-[0_2px_12px_-4px_rgba(234,88,12,0.08)]"
              }`}
            >
              {/* Subtle Ambient Glow Accent */}
              <div
                aria-hidden="true"
                className={`pointer-events-none absolute -right-10 -top-10 w-36 h-36 rounded-full blur-2xl ${
                  isDarkMode ? "bg-orange-500/10" : "bg-orange-300/25"
                }`}
              />

              <div className="relative z-10 min-w-0 flex-1">
                <div
                  className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full border text-[11px] font-semibold tracking-wide mb-2.5 ${
                    isDarkMode
                      ? "bg-orange-500/15 border-orange-500/30 text-orange-300"
                      : "bg-white/90 border-orange-200/80 text-orange-700 shadow-[0_1px_2px_rgba(234,88,12,0.06)]"
                  }`}
                >
                  <Tag className="w-3 h-3" />
                  <span>{offerBadge}</span>
                </div>

                <h2
                  className={`text-xl sm:text-[21px] font-semibold tracking-tight leading-snug ${
                    isDarkMode ? "!text-white" : "!text-stone-900"
                  }`}
                >
                  {renderTwoToneTitle(offerTitle)}
                </h2>
                <p
                  className={`mt-1 text-xs font-medium ${
                    isDarkMode ? "!text-zinc-400" : "!text-stone-600"
                  }`}
                >
                  {offerSubtitle}
                </p>

                <div className="flex flex-wrap items-center gap-2 mt-3.5">
                  <button
                    type="button"
                    onClick={handleCopyCode}
                    title="Copy voucher code"
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-dashed text-xs font-mono font-semibold tracking-wide transition-all cursor-pointer ${
                      copiedCode
                        ? "bg-emerald-50 border-emerald-400 text-emerald-700"
                        : isDarkMode
                        ? "bg-zinc-800 border-zinc-700 text-zinc-100 hover:border-orange-500"
                        : "bg-white border-orange-300 !text-stone-900 shadow-xs hover:border-orange-600 hover:!text-orange-600"
                    }`}
                  >
                    <span>{copiedCode ? "Copied!" : couponCode}</span>
                    {copiedCode ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3 h-3 opacity-65" />}
                  </button>

                  <Link
                    href={offerLink}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-orange-600 hover:bg-orange-700 !text-white text-xs font-semibold shadow-xs transition-colors"
                  >
                    <span>{offerCta}</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              </div>

              {/* Sculpted Layered Discount Ticket */}
              <div className="relative z-10 overflow-hidden w-[98px] py-3.5 px-2.5 rounded-2xl bg-gradient-to-br from-orange-500 to-orange-600 border border-orange-400/50 !text-white shadow-md shadow-orange-600/20 flex flex-col items-center justify-center shrink-0 select-none">
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute -top-4 -right-4 w-12 h-12 rounded-full bg-white/15"
                />
                <span className="text-[10px] font-semibold tracking-widest uppercase text-orange-100 leading-none">
                  {discountLabel}
                </span>
                <span className="text-[28px] font-bold leading-none tracking-tight tabular-nums my-1 !text-white">
                  {discountValue}
                </span>
                <span className="text-[10px] font-bold tracking-[0.2em] uppercase text-orange-100 leading-none">
                  {discountSuffix}
                </span>
              </div>
            </div>

            {/* Card 3 (Bottom-Right): Full-Bleed Image + Seamless Bottom Gradient Overlay */}
            <div
              className={`group relative overflow-hidden flex-1 rounded-2xl p-4 sm:p-5 flex flex-col justify-between border min-h-[245px] ${
                isDarkMode
                  ? "bg-zinc-900 border-zinc-800"
                  : "bg-stone-100 border-orange-200/80 shadow-[0_2px_12px_-4px_rgba(234,88,12,0.08)]"
              }`}
            >
              {/* Full-Bleed Crisp Image */}
              <img
                src={storeAssetUrl(sideDealImage)}
                alt={sideDealTitle}
                className="absolute inset-0 w-full h-full object-cover object-center group-hover:scale-105 transition-transform duration-500"
                loading="lazy"
              />

              {/* Seamless Bottom Scrim for High-Contrast Text */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 bg-gradient-to-t from-stone-950/90 via-stone-950/40 to-black/10"
              />

              {/* Top Row: Discount Pill & Unified Live Countdown Timer */}
              <div className="relative z-10 flex flex-wrap items-center justify-between gap-2">
                <span className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full !text-white text-xs font-semibold shadow-md ${isOfferExpired ? "bg-stone-600" : "bg-orange-600"}`}>
                  <Zap className="w-3.5 h-3.5 fill-current" />
                  <span>{isOfferExpired ? "Offer Ended" : sideDealBadge}</span>
                </span>

                <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-stone-950/85 backdrop-blur-md border border-white/20 shadow-md">
                  <Clock className="w-3.5 h-3.5 text-orange-400 shrink-0" />
                  {isOfferExpired ? (
                    <span className="font-mono text-xs sm:text-sm font-bold tracking-wide !text-rose-300">
                      00h : 00m : 00s (Ended)
                    </span>
                  ) : (
                    <span className="font-mono text-xs sm:text-sm font-bold tabular-nums tracking-wide !text-white">
                      {String(flashTimeLeft.hours).padStart(2, "0")}h
                      <span className="text-orange-400 mx-1">:</span>
                      {String(flashTimeLeft.minutes).padStart(2, "0")}m
                      <span className="text-orange-400 mx-1">:</span>
                      {String(flashTimeLeft.seconds).padStart(2, "0")}s
                    </span>
                  )}
                </div>
              </div>

              {/* Clean Floating Content Over Bottom Gradient */}
              <div className="relative z-10 flex flex-wrap items-end justify-between gap-3 pt-6">
                <div className="min-w-0">
                  <h3 className="text-xl font-semibold tracking-tight leading-tight !text-white drop-shadow-xs">
                    {renderTwoToneTitle(sideDealTitle, 1, "text-orange-400")}
                  </h3>
                  <p className="mt-1 text-xs font-medium !text-stone-200">
                    {sideDealSubtitle}
                  </p>
                </div>

                {!isOfferExpired ? (
                  <Link
                    href={sideDealLink}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-orange-600 hover:bg-orange-500 !text-white text-xs font-semibold shadow-sm transition-colors shrink-0"
                  >
                    <span>{sideDealCta}</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                ) : (
                  <span className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-stone-700/80 !text-stone-300 text-xs font-semibold shrink-0 cursor-not-allowed">
                    Offer Expired
                  </span>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
