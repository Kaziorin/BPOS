"use client";

import React, { useState } from "react";
import Link from "next/link";
import { SectionItem } from "@/lib/builderTypes";
import { useI18n } from "@/context/I18nContext";
import { storeAssetUrl } from "@/lib/assets";

interface Props {
  section: SectionItem;
  isDarkMode?: boolean;
}

export interface BrandItem {
  name: string;
  logo?: string;
}

const svgDataUrl = (svg: string) => `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;

export const DEFAULT_BRAND_PRESETS: BrandItem[] = [
  {
    name: "Apple",
    logo: svgDataUrl(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="#1D1D1F"><path d="M16.365 1.43c0 1.14-.493 2.27-1.177 3.08-.744.9-1.99 1.57-2.987 1.57-.12 0-.23-.02-.3-.03-.01-.06-.04-.22-.04-.39 0-1.15.572-2.27 1.206-2.98.804-.94 2.142-1.64 3.248-1.68.03.13.05.28.05.43zm4.565 15.71c-.03.07-.463 1.58-1.518 3.12-.945 1.34-1.94 2.71-3.43 2.71-1.517 0-1.9-.88-3.63-.88-1.698 0-2.302.91-3.67.91-1.377 0-2.332-1.26-3.428-2.8-1.287-1.82-2.323-4.63-2.323-7.28 0-4.28 2.797-6.55 5.552-6.55 1.448 0 2.675.95 3.6.95.865 0 2.222-1.01 3.902-1.01.613 0 2.886.06 4.374 2.19-.13.09-2.383 1.37-2.383 4.19 0 3.26 2.854 4.42 2.955 4.45z"/></svg>`),
  },
  {
    name: "Samsung",
    logo: svgDataUrl(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 144 38"><ellipse cx="72" cy="19" rx="66" ry="15" transform="rotate(-7 72 19)" fill="#1428A0"/><text x="72" y="24" text-anchor="middle" font-size="14.5" font-weight="900" letter-spacing="2" fill="#FFFFFF" font-family="sans-serif">SAMSUNG</text></svg>`),
  },
  {
    name: "Nike",
    logo: svgDataUrl(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 24" fill="#111111"><path d="M18.4 20.6C12.1 22.8 6.4 21.5 3.5 17.5.9 13.8 1.5 7.9 6 2.4c-1.5 3.7-1.6 7.5.5 9.8 2.4 2.6 6.8 2.6 12.9.8L62 1.2 18.4 20.6z"/></svg>`),
  },
  {
    name: "Adidas",
    logo: svgDataUrl(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 36 24" fill="#000000"><path d="M7.5 22L2 14.5l4.4-2.5L13.2 22H7.5zm10.1 0L9.7 9.8l4.4-2.5L23.4 22h-5.8zm10.2 0L17.4 5l4.4-2.5L33.5 22h-5.7z"/></svg>`),
  },
  {
    name: "L'Oreal",
    logo: svgDataUrl(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 34"><text x="60" y="18" text-anchor="middle" font-size="16" font-weight="700" letter-spacing="3" fill="#1C1917" font-family="serif">L'ORÉAL</text><text x="60" y="30" text-anchor="middle" font-size="8" font-weight="600" letter-spacing="4" fill="#B45309" font-family="sans-serif">PARIS</text></svg>`),
  },
  {
    name: "P&G",
    logo: svgDataUrl(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 36 36"><circle cx="18" cy="18" r="15" fill="none" stroke="#003DA5" stroke-width="2.5"/><text x="18" y="22" text-anchor="middle" font-size="11" font-weight="900" fill="#003DA5" font-family="serif">P&amp;G</text></svg>`),
  },
  {
    name: "Coca-Cola",
    logo: svgDataUrl(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 130 34"><text x="65" y="21" text-anchor="middle" font-size="20" font-style="italic" font-weight="700" fill="#F40009" font-family="serif">Coca-Cola</text><path d="M12 27 Q 55 21, 118 26" stroke="#F40009" stroke-width="2.2" fill="none" stroke-linecap="round"/></svg>`),
  },
  {
    name: "Sony",
    logo: svgDataUrl(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 30"><text x="50" y="22" text-anchor="middle" font-size="19" font-weight="900" letter-spacing="4" fill="#111111" font-family="serif">SONY</text></svg>`),
  },
];

export function resolveBrandLogoUrl(brand: BrandItem): string {
  const raw = (brand.logo || "").trim();
  if (/^(https?:\/\/|\/|data:image\/)/i.test(raw)) return raw;
  const key = (brand.name || "").trim().toLowerCase().replace(/[^a-z0-9]/g, "");
  const matched = DEFAULT_BRAND_PRESETS.find(
    (p) => p.name.toLowerCase().replace(/[^a-z0-9]/g, "") === key
  );
  return matched?.logo || "";
}

function BrandLogoTile({ brand, isDarkMode }: { brand: BrandItem; isDarkMode?: boolean }) {
  const [imgError, setImgError] = useState(false);
  const raw = resolveBrandLogoUrl(brand);
  const isImage = /^(https?:\/\/|\/|data:image\/)/i.test(raw);
  const src = storeAssetUrl(raw);

  if (isImage && !imgError) {
    return (
      <div className="inline-flex items-center gap-2.5">
        <img
          src={src}
          alt={brand.name}
          onError={() => setImgError(true)}
          className="h-8 sm:h-9 w-auto max-w-[130px] object-contain"
          loading="lazy"
        />
      </div>
    );
  }

  return (
    <span className={`text-lg sm:text-xl font-extrabold tracking-tight ${isDarkMode ? "text-zinc-200" : "text-stone-800"}`}>
      {brand.name}
    </span>
  );
}

export default function BrandsCarouselSection({ section, isDarkMode }: Props) {
  const { title, subtitle, settings } = section;
  const [isPaused, setIsPaused] = useState(false);
  const headerAlign = settings?.headerAlign || "left";
  const alignClass =
    headerAlign === "center" ? "text-center" : headerAlign === "right" ? "text-right" : "text-left";

  const brands: BrandItem[] =
    Array.isArray(settings?.brands) && settings.brands.length > 0
      ? settings.brands
      : DEFAULT_BRAND_PRESETS;

  const repeatFactor = Math.max(1, Math.ceil(8 / brands.length));
  const halfTrack = Array.from({ length: repeatFactor }, () => brands).flat();
  const loopBrands = [...halfTrack, ...halfTrack];
  const durationSeconds = Math.max(26, halfTrack.length * 3.8);

  const { tPhrase } = useI18n();
  const heading = tPhrase((title || "Shop by Top Brands").trim());
  const words = heading.split(/\s+/);
  const headingHead = words.length > 1 ? words.slice(0, -1).join(" ") : "";
  const headingTail = words.length > 1 ? words[words.length - 1] : heading;

  return (
    <section className={`py-8 sm:py-10 ${isDarkMode ? "bg-zinc-950" : "bg-[#FAF8F5]"}`}>
      <style>{`
        @keyframes brandInfiniteScroll {
          0% { transform: translate3d(0, 0, 0); }
          100% { transform: translate3d(-50%, 0, 0); }
        }
      `}</style>

      <div className="max-w-[1720px] 2xl:max-w-[1800px] mx-auto px-4 sm:px-6 md:px-8 xl:px-12">
        {/* Clean Section Header */}
        {(settings?.showTitle !== false || (settings?.showSubtitle !== false && Boolean(subtitle))) && (
          <div className={`mb-6 ${alignClass}`}>
            {settings?.showTitle !== false && (
              <h2
                className={`text-xl sm:text-2xl font-semibold tracking-tight ${
                  isDarkMode ? "!text-white" : "!text-stone-900"
                }`}
              >
                {headingHead ? (
                  <>
                    {headingHead}{" "}
                    <span className="text-orange-600">{headingTail}</span>
                  </>
                ) : (
                  headingTail
                )}
              </h2>
            )}
            {settings?.showSubtitle !== false && subtitle && (
              <p className={`text-xs sm:text-sm mt-1 ${isDarkMode ? "!text-zinc-400" : "!text-stone-600"}`}>
                {subtitle}
              </p>
            )}
          </div>
        )}

        {/* Floating Card-Free Auto-Infinite Brand Logo Slider */}
        <div
          onMouseEnter={() => setIsPaused(true)}
          onMouseLeave={() => setIsPaused(false)}
          className="relative overflow-hidden py-3"
          style={{
            maskImage: "linear-gradient(to right, transparent, black 3%, black 97%, transparent)",
            WebkitMaskImage: "linear-gradient(to right, transparent, black 3%, black 97%, transparent)",
          }}
        >
          <div
            className="flex w-max items-center gap-12 sm:gap-16 pr-12 sm:pr-16"
            style={{
              animationName: "brandInfiniteScroll",
              animationDuration: `${durationSeconds}s`,
              animationTimingFunction: "linear",
              animationIterationCount: "infinite",
              animationPlayState: isPaused ? "paused" : "running",
              willChange: "transform",
              backfaceVisibility: "hidden",
            }}
          >
            {loopBrands.map((b, idx) => (
              <Link
                key={`${b.name}-${idx}`}
                href={`/products?search=${encodeURIComponent(b.name)}`}
                aria-label={b.name}
                className="shrink-0 inline-flex items-center justify-center opacity-90 hover:opacity-100 hover:scale-105 transition-all select-none whitespace-nowrap"
              >
                <BrandLogoTile brand={b} isDarkMode={isDarkMode} />
              </Link>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
