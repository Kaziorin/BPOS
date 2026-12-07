"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Award,
  CheckCircle2,
  Clock,
  Gem,
  MapPin,
  Quote,
  ShieldCheck,
  Star,
} from "lucide-react";
import { useWebsite, websiteAssetUrl, resolveProductImageUrl } from "@/context/WebsiteContext";
import HeroVfxCanvas from "@/components/HeroVfxCanvas";
import ShowcaseImage from "@/components/ShowcaseImage";

const HIGHLIGHT_ICONS = [Gem, ShieldCheck, Award];

export default function HomePage() {
  const { site, products, categories } = useWebsite();
  const [slideIdx, setSlideIdx] = useState(0);

  const isSliderActive = site.heroBgStyle === "slider" && site.heroImages.length > 0;

  useEffect(() => {
    if (!isSliderActive || site.heroImages.length <= 1) return;
    const timer = setInterval(() => {
      setSlideIdx((prev) => (prev + 1) % site.heroImages.length);
    }, 4500);
    return () => clearInterval(timer);
  }, [isSliderActive, site.heroImages.length]);

  useEffect(() => {
    if (slideIdx >= site.heroImages.length) setSlideIdx(0);
  }, [site.heroImages.length, slideIdx]);

  return (
    <div className="page-enter w-full">
      {/* Premium 9-Industry Editorial Hero / Custom Banner Slider */}
      <section
        className="relative w-full overflow-hidden pt-20 pb-28 sm:pt-28 sm:pb-36 text-white"
        style={{ backgroundColor: "#090d1a" }}
      >
        {isSliderActive ? (
          <>
            {site.heroImages.map((imgUrl, idx) => {
              const active = idx === slideIdx;
              return (
                <div
                  key={`${imgUrl.slice(0, 32)}-${idx}`}
                  className={`absolute inset-0 transition-all duration-1000 ease-out pointer-events-none ${active ? "opacity-100 scale-105" : "opacity-0 scale-100"
                    }`}
                >
                  <img src={resolveProductImageUrl(imgUrl) || websiteAssetUrl(imgUrl)} alt={`Banner ${idx + 1}`} className="w-full h-full object-cover" />
                </div>
              );
            })}
            <div className="absolute inset-0 bg-gradient-to-r from-slate-950/85 via-slate-950/50 to-transparent pointer-events-none" />
          </>
        ) : (
          <HeroVfxCanvas
            variant={site.heroBgStyle}
            industryKey={site.key}
            accent={site.accent}
          />
        )}

        <div className="relative z-10 max-w-[1680px] mx-auto px-5 sm:px-8 lg:px-12">
          <div className="max-w-3xl space-y-6">
            {site.pill && (
              <div className="inline-flex items-center gap-2.5 px-4 py-1.5 rounded-full text-xs font-extrabold bg-white/10 border border-white/20 backdrop-blur-md">
                <span
                  className="w-2 h-2 rounded-full animate-pulse"
                  style={{ backgroundColor: site.accent }}
                />
                <span>{site.pill}</span>
              </div>
            )}

            <h1 className="text-4xl sm:text-6xl lg:text-[68px] font-black tracking-tight leading-[1.06]">
              {(() => {
                const words = (site.title || "").trim().split(/\s+/);
                if (words.length <= 2) return site.title;
                const head = words.slice(0, -2).join(" ");
                const tail = words.slice(-2).join(" ");
                return (
                  <>
                    <span className="text-white">{head} </span>
                    <span className="text-sky-300">{tail}</span>
                  </>
                );
              })()}
            </h1>

            <p className="text-base sm:text-xl text-white/80 max-w-2xl leading-relaxed font-normal">
              {site.desc}
            </p>

            <div className="flex flex-wrap items-center gap-4 pt-2">
              <Link
                href="/showcase"
                className="inline-flex items-center gap-2 px-7 py-3.5 rounded-2xl bg-white text-slate-950 font-extrabold text-sm shadow-2xl hover:-translate-y-0.5 transition"
              >
                <span>{site.cta}</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
              <Link
                href="/contact"
                className="inline-flex items-center gap-2 px-7 py-3.5 rounded-2xl bg-white/10 hover:bg-white/20 border border-white/25 text-white font-bold text-sm backdrop-blur-md transition"
              >
                Book / Visit Us
              </Link>
            </div>

            {isSliderActive && site.heroImages.length > 1 && (
              <div className="flex items-center gap-2 pt-3">
                {site.heroImages.map((_, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setSlideIdx(idx)}
                    aria-label={`Slide ${idx + 1}`}
                    className={`h-2 rounded-full transition-all ${idx === slideIdx ? "w-7 bg-white" : "w-2 bg-white/40 hover:bg-white/75"
                      }`}
                  />
                ))}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Overlapping Elevated 3D Highlights */}
      <section className="relative z-20 max-w-[1680px] mx-auto px-5 sm:px-8 lg:px-12 -mt-12 pb-14 grid md:grid-cols-3 gap-6">
        {site.highlights.map((h, i) => {
          const Icon = HIGHLIGHT_ICONS[i % HIGHLIGHT_ICONS.length];
          return (
            <Link
              key={i}
              href="/highlights"
              className="group card-3d bg-white rounded-3xl p-7 border border-slate-200/90 shadow-lg hover:shadow-2xl space-y-3 block transition"
            >
              <div className="flex items-center justify-between">
                <div
                  className="w-11 h-11 rounded-2xl flex items-center justify-center text-white shadow-md"
                  style={{ backgroundColor: site.accent }}
                >
                  <Icon className="w-5 h-5" />
                </div>
                <span className="text-[11px] font-black uppercase tracking-widest text-slate-400 group-hover:text-slate-600 transition">
                  0{i + 1} • Highlight
                </span>
              </div>
              <div className="font-extrabold text-lg text-slate-900 pt-1">{h[0]}</div>
              <div className="text-sm text-slate-600 leading-relaxed">{h[1]}</div>
            </Link>
          );
        })}
      </section>

      {/* Editorial Brand Story Section */}
      <section className="max-w-[1680px] mx-auto px-5 sm:px-8 lg:px-12 pb-16">
        {(() => {
          const displayTags =
            categories.length > 0
              ? categories.slice(0, 5).map((c) => c.name)
              : site.highlights.map((h) => h[0]);

          return (
            <div className="bg-white rounded-[32px] border border-slate-200/90 p-6 sm:p-10 lg:p-12 shadow-[0_18px_50px_-28px_rgba(15,23,42,0.12)] grid lg:grid-cols-12 gap-8 lg:gap-12 items-center">
              {/* Left: Clean Light Architectural Brand Identity Panel (Zero external image dependency) */}
              <div className="lg:col-span-6">
                <div
                  className="relative rounded-[26px] border border-slate-200/90 p-4 sm:p-5 space-y-3 overflow-hidden"
                  style={{
                    background: `radial-gradient(circle at 100% 0%, ${site.accent}1A 0%, transparent 55%), linear-gradient(180deg, #F8FAFC 0%, #F1F5F9 100%)`,
                  }}
                >
                  {/* Main White Identity & Brand Promise Card */}
                  <div className="relative rounded-2xl border border-slate-200/90 bg-white p-6 sm:p-7 shadow-[0_10px_28px_-18px_rgba(15,23,42,0.14)] overflow-hidden space-y-5">
                    {/* Subtle Accent Top-Right Glow & Left Accent Bar */}
                    <div
                      className="pointer-events-none absolute top-0 left-0 bottom-0 w-1.5"
                      style={{ backgroundColor: site.accent }}
                    />
                    <div
                      className="pointer-events-none absolute -top-14 -right-14 w-44 h-44 rounded-full blur-3xl opacity-15"
                      style={{ backgroundColor: site.accent }}
                    />

                    {/* Top Row: Clean Logo + Verified Status Pill */}
                    <div className="relative z-10 flex items-center justify-between gap-3">
                      <img
                        src={websiteAssetUrl(site.logoUrl || "/logos/salepay-logo-blue.png")}
                        alt={site.storeName}
                        onError={(e) => {
                          e.currentTarget.src = websiteAssetUrl("/logos/salepay-logo-blue.png");
                        }}
                        className="h-9 sm:h-10 w-auto max-w-[150px] object-contain"
                      />
                      <span
                        className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-bold border"
                        style={{
                          color: site.accent,
                          backgroundColor: `${site.accent}12`,
                          borderColor: `${site.accent}30`,
                        }}
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>Trusted Brand</span>
                      </span>
                    </div>

                    {/* Brand Name & Tagline */}
                    <div className="relative z-10 space-y-1">
                      <div
                        className="text-[11px] font-extrabold uppercase tracking-[0.14em]"
                        style={{ color: site.accent }}
                      >
                        {site.tagline}
                      </div>
                      <div className="text-2xl sm:text-[28px] font-black text-slate-950 tracking-tight leading-tight">
                        {site.storeName}
                      </div>
                    </div>

                    {/* Clean 3-Point Brand Promises (from site.highlights) */}
                    <div className="relative z-10 divide-y divide-slate-100 rounded-xl border border-slate-200/80 bg-slate-50/70 px-4">
                      {site.highlights.slice(0, 3).map((h, i) => (
                        <div
                          key={i}
                          className="py-2.5 flex items-start gap-2.5"
                        >
                          <CheckCircle2
                            className="w-4 h-4 mt-0.5 shrink-0"
                            style={{ color: site.accent }}
                          />
                          <div className="min-w-0 leading-snug">
                            <span className="text-xs font-bold text-slate-900">
                              {h[0]}
                            </span>
                            <span className="text-xs text-slate-500">
                              {" "}
                              — {h[1]}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Crisp 3-Column Metrics Strip */}
                  <div className="grid grid-cols-3 gap-2.5">
                    <div className="rounded-xl border border-slate-200/80 bg-white px-3.5 py-3 shadow-2xs flex items-center gap-2.5">
                      <span
                        className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0"
                        style={{
                          backgroundColor: `${site.accent}15`,
                          color: site.accent,
                        }}
                      >
                        <Award className="w-4 h-4" />
                      </span>
                      <div className="min-w-0">
                        <div className="text-base sm:text-lg font-black text-slate-950 leading-none">
                          {site.years}
                        </div>
                        <div className="text-[10px] font-semibold text-slate-500 mt-1 truncate">
                          Experience
                        </div>
                      </div>
                    </div>

                    <div className="rounded-xl border border-slate-200/80 bg-white px-3.5 py-3 shadow-2xs flex items-center gap-2.5">
                      <span
                        className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0"
                        style={{
                          backgroundColor: `${site.accent}15`,
                          color: site.accent,
                        }}
                      >
                        <Gem className="w-4 h-4" />
                      </span>
                      <div className="min-w-0">
                        <div className="text-base sm:text-lg font-black text-slate-950 leading-none">
                          {products.length > 0 ? products.length : "50+"}
                        </div>
                        <div className="text-[10px] font-semibold text-slate-500 mt-1 truncate">
                          Offerings
                        </div>
                      </div>
                    </div>

                    <div className="rounded-xl border border-slate-200/80 bg-white px-3.5 py-3 shadow-2xs flex items-center gap-2.5">
                      <span
                        className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0"
                        style={{
                          backgroundColor: `${site.accent}15`,
                          color: site.accent,
                        }}
                      >
                        <ShieldCheck className="w-4 h-4" />
                      </span>
                      <div className="min-w-0">
                        <div className="text-base sm:text-lg font-black text-slate-950 leading-none">
                          {categories.length > 0 ? categories.length : "100%"}
                        </div>
                        <div className="text-[10px] font-semibold text-slate-500 mt-1 truncate">
                          {categories.length > 0 ? "Categories" : "Authentic"}
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Clean Store Hours & Location Footer Bar */}
                  {(site.hours || site.address) && (
                    <div className="rounded-xl border border-slate-200/80 bg-white/95 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-[11px] font-medium text-slate-600">
                      {site.hours && (
                        <span className="inline-flex items-center gap-1.5 min-w-0">
                          <Clock
                            className="w-3.5 h-3.5 shrink-0"
                            style={{ color: site.accent }}
                          />
                          <span className="truncate">{site.hours}</span>
                        </span>
                      )}
                      {site.address && (
                        <span className="inline-flex items-center gap-1.5 min-w-0">
                          <MapPin
                            className="w-3.5 h-3.5 shrink-0"
                            style={{ color: site.accent }}
                          />
                          <span className="truncate max-w-[240px]">
                            {site.address}
                          </span>
                        </span>
                      )}
                    </div>
                  )}
                </div>
              </div>

              {/* Right: Editorial Brand Narrative */}
              <div className="lg:col-span-6 space-y-5">
                <div
                  className="inline-flex items-center gap-2 rounded-full border px-3.5 py-1 text-[11px] font-extrabold uppercase tracking-widest"
                  style={{
                    color: site.accent,
                    backgroundColor: `${site.accent}10`,
                    borderColor: `${site.accent}30`,
                  }}
                >
                  <span
                    className="w-1.5 h-1.5 rounded-full"
                    style={{ backgroundColor: site.accent }}
                  />
                  <span>About {site.storeName}</span>
                </div>

                <h2 className="text-3xl sm:text-4xl font-black text-slate-900 leading-[1.12] tracking-tight">
                  {site.aboutTitle}
                </h2>

                <p className="text-base text-slate-600 leading-relaxed">
                  {site.aboutText}
                </p>

                {/* Interactive Category Pills */}
                <div className="flex flex-wrap gap-2 pt-1">
                  {displayTags.map((label, idx) => (
                    <Link
                      key={idx}
                      href="/showcase"
                      className="px-3 py-1.5 rounded-full bg-slate-50 hover:bg-slate-100 border border-slate-200/90 text-xs font-semibold text-slate-700 transition"
                    >
                      {label}
                    </Link>
                  ))}
                </div>

                <div className="flex flex-wrap gap-3 pt-2">
                  <Link
                    href="/showcase"
                    className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl text-white font-bold text-sm shadow-md hover:opacity-95 transition"
                    style={{ backgroundColor: site.accent }}
                  >
                    <span>Explore Showcase ({products.length})</span>
                    <ArrowRight className="w-4 h-4" />
                  </Link>
                  <Link
                    href="/about"
                    className="px-6 py-3.5 rounded-xl bg-white border border-slate-300 text-slate-800 font-bold text-sm hover:bg-slate-50 transition"
                  >
                    Read Full Story
                  </Link>
                </div>
              </div>
            </div>
          );
        })()}
      </section>

      {/* Featured Showcase Preview */}
      <section className="w-full bg-white border-y border-slate-200/80 py-16">
        <div className="max-w-[1680px] mx-auto px-5 sm:px-8 lg:px-12 space-y-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div>
              <div
                className="text-xs font-extrabold uppercase tracking-widest"
                style={{ color: site.accent }}
              >
                Curated For You
              </div>
              <h2 className="text-3xl font-black text-slate-900 mt-1">
                {site.preset.catalogHeading}
              </h2>
            </div>
            <Link
              href="/showcase"
              className="inline-flex items-center gap-1.5 text-xs font-extrabold hover:underline"
              style={{ color: site.accent }}
            >
              <span>View Full Showcase</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-6">
            {products.length > 0
              ? products.slice(0, 4).map((p) => (
                <Link
                  key={p.id}
                  href="/showcase"
                  className="group card-3d bg-slate-50 hover:bg-white rounded-3xl border border-slate-200 overflow-hidden shadow-sm hover:shadow-xl flex flex-col transition"
                >
                  <div className="aspect-[4/3] bg-gradient-to-b from-white to-slate-50 border-b border-slate-100 p-4 flex items-center justify-center overflow-hidden">
                    <ShowcaseImage
                      src={p.imageUrl}
                      alt={p.name}
                      accent={site.accent}
                      label={p.categoryName}
                      className="max-w-full max-h-full object-contain rounded-xl group-hover:scale-105 transition duration-500"
                    />
                  </div>
                  <div className="p-5 space-y-1.5">
                    <div
                      className="text-[10px] font-extrabold uppercase tracking-wider"
                      style={{ color: site.accent }}
                    >
                      {p.categoryName || "Featured"}
                    </div>
                    <div className="font-bold text-sm text-slate-900 line-clamp-1">
                      {p.name}
                    </div>
                    <div className="font-black text-base text-slate-900">
                      ৳{Number(p.sellingPrice || p.price || 0).toFixed(0)}
                    </div>
                  </div>
                </Link>
              ))
              : site.highlights.map((h, i) => (
                <Link
                  key={i}
                  href="/showcase"
                  className="card-3d bg-slate-50 hover:bg-white rounded-3xl border border-slate-200 p-6 shadow-sm space-y-2.5 block transition"
                >
                  <div
                    className="w-10 h-10 rounded-xl flex items-center justify-center text-white font-black text-sm"
                    style={{ backgroundColor: site.accent }}
                  >
                    0{i + 1}
                  </div>
                  <div className="font-extrabold text-sm text-slate-900">{h[0]}</div>
                  <div className="text-xs text-slate-500 leading-relaxed">{h[1]}</div>
                </Link>
              ))}
          </div>
        </div>
      </section>

      {/* Trust Metrics & Testimonials */}
      <section className="max-w-[1680px] mx-auto px-5 sm:px-8 lg:px-12 py-16 space-y-10">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-5">
          {[
            [site.years, "Years Experience"],
            ["10K+", "Happy Guests & Clients"],
            [`${products.length || 50}+`, "Curated Offerings"],
            ["4.9★", "Customer Rating"],
          ].map(([val, label]) => (
            <div
              key={label}
              className="card-3d bg-white rounded-3xl border border-slate-200 p-7 text-center shadow-sm"
            >
              <div className="text-3xl sm:text-4xl font-black" style={{ color: site.accent }}>
                {val}
              </div>
              <div className="text-xs font-bold text-slate-500 mt-1.5 uppercase tracking-wider">
                {label}
              </div>
            </div>
          ))}
        </div>

        <div className="grid md:grid-cols-3 gap-6">
          {[
            [
              "Exceptional quality, warm hospitality, and consistent excellence every time we visit.",
              "Tariq Hasan",
              "Regular Patron",
            ],
            [
              "Super clean environment, attentive staff, and transparent standards. Highly recommended!",
              "Nusrat Jahan",
              "Verified Client",
            ],
            [
              "Always our first choice in town. Prompt service and an unforgettable brand experience.",
              "Mahmudul Karim",
              "Corporate Guest",
            ],
          ].map(([quote, author, role]) => (
            <div
              key={author}
              className="card-3d bg-white rounded-3xl border border-slate-200 p-7 shadow-sm space-y-4 flex flex-col justify-between"
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <div className="text-amber-400 text-sm tracking-wide">★★★★★</div>
                  <Quote className="w-5 h-5 text-slate-200" />
                </div>
                <p className="text-sm text-slate-600 leading-relaxed">“{quote}”</p>
              </div>
              <div className="pt-2 border-t border-slate-100">
                <div className="text-xs font-extrabold text-slate-900">{author}</div>
                <div className="text-[11px] text-slate-400 font-semibold">{role}</div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Bottom CTA Banner */}
      <section className="max-w-[1680px] mx-auto px-5 sm:px-8 lg:px-12 pb-16">
        <div
          className="relative overflow-hidden rounded-[32px] p-8 sm:p-14 text-white flex flex-col md:flex-row items-start md:items-center justify-between gap-8 shadow-2xl"
          style={{ background: `linear-gradient(135deg, #060913 0%, #0f172a 45%, ${site.accent} 100%)` }}
        >
          <div className="space-y-2.5 max-w-2xl relative z-10">
            <div className="text-xs font-extrabold uppercase tracking-widest text-white/75">
              Visit or Connect Today
            </div>
            <h3 className="text-2xl sm:text-4xl font-black leading-tight">
              Experience {site.storeName} in Person
            </h3>
            <p className="text-sm text-white/80">
              {site.address} • {site.hours} • {site.phone}
            </p>
          </div>
          <Link
            href="/contact"
            className="relative z-10 inline-flex items-center gap-2 px-7 py-4 rounded-2xl bg-white text-slate-950 font-extrabold text-sm shadow-xl hover:-translate-y-0.5 transition shrink-0"
          >
            <span>Book / Contact Us</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </section>
    </div>
  );
}
