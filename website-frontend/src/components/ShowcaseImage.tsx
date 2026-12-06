"use client";

import React, { useEffect, useState } from "react";
import { Package } from "lucide-react";
import { resolveProductImageUrl } from "@/context/WebsiteContext";

interface ShowcaseImageProps {
  src?: string;
  alt: string;
  accent?: string;
  className?: string;
  label?: string;
}

export default function ShowcaseImage({
  src,
  alt,
  accent = "#2563eb",
  className = "w-full h-full object-contain",
  label,
}: ShowcaseImageProps) {
  const resolved = resolveProductImageUrl(src);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [resolved]);

  if (!resolved || failed) {
    const initials = (alt || label || "SP")
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((w) => w[0]?.toUpperCase() || "")
      .join("");
    return (
      <div
        className="w-full h-full flex flex-col items-center justify-center gap-1.5 px-3 text-center"
        style={{
          background: `linear-gradient(135deg, ${accent}18 0%, #f1f5f9 100%)`,
        }}
      >
        <div
          className="w-11 h-11 rounded-2xl flex items-center justify-center shadow-xs"
          style={{ backgroundColor: `${accent}22`, color: accent }}
        >
          <Package className="w-5 h-5" />
        </div>
        <span
          className="text-xs font-black tracking-wider uppercase"
          style={{ color: accent }}
        >
          {initials || "SP"}
        </span>
      </div>
    );
  }

  return (
    <img
      src={resolved}
      alt={alt}
      onError={() => setFailed(true)}
      className={className}
    />
  );
}
