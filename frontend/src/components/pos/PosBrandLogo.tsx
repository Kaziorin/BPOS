"use client";

import { cn } from "@/lib/cn";
import { assetUrl } from "@/lib/assets";

export interface PosBrandLogoProps {
  /** POS screen name shown right underneath the logo (e.g. "Restaurant POS") */
  label: string;
  /** Light headers use "blue" (Logo 3); dark/colored headers use "white" (Logo 2). */
  variant?: "blue" | "white";
  subTextClassName?: string;
  className?: string;
  size?: "sm" | "md";
  showLabel?: boolean;
}

export function PosBrandLogo({
  label,
  variant = "blue",
  subTextClassName,
  className,
  size = "md",
  showLabel = true,
}: PosBrandLogoProps) {
  const src = assetUrl(
    variant === "white"
      ? "/logos/salepay-logo-white.png"
      : "/logos/salepay-logo-blue.png"
  );

  const isLongLabel = label.length >= 15;

  return (
    <div
      className={cn(
        "inline-flex flex-col items-center leading-none select-none shrink-0",
        className,
      )}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={src}
        alt={`SalePay Enterprise — ${label}`}
        className={cn(
          "w-auto object-contain block",
          size === "sm" ? "h-[24px] sm:h-[26px]" : "h-[26px] sm:h-[28px]",
        )}
      />
      {showLabel && label && (
        <span
        className={cn(
          "mt-1 w-full text-center font-black uppercase leading-none whitespace-nowrap",
          size === "sm" ? "text-[8.5px] sm:text-[9px]" : "text-[9px] sm:text-[9.5px]",
          isLongLabel ? "tracking-[0.06em]" : "tracking-[0.14em]",
          variant === "white" ? "text-white/95" : "text-slate-600",
          subTextClassName,
        )}
      >
        {label}
      </span>
      )}
    </div>
  );
}
