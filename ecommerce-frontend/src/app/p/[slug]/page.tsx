"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft, FileText } from "lucide-react";
import { useTheme } from "@/context/ThemeContext";
import { StorefrontAPI, ProductItem, CategoryItem } from "@/lib/api";
import StoreSectionRenderer from "@/components/sections/StoreSectionRenderer";

export default function DynamicCustomPage() {
  const params = useParams();
  const slug = String(params?.slug || "").trim().toLowerCase();
  const { theme } = useTheme();

  const [products, setProducts] = useState<ProductItem[]>([]);
  const [categories, setCategories] = useState<CategoryItem[]>([]);

  const customPages = Array.isArray(theme.customPages) ? theme.customPages : [];
  const navMenus = Array.isArray(theme.navMenus) ? theme.navMenus : [];
  const matchingMenu = navMenus.find(
    (m) => (m.href || "").trim().toLowerCase() === `/p/${slug}`
  );
  const hasActiveMenu = navMenus.length === 0 ? true : Boolean(matchingMenu && matchingMenu.enabled !== false);
  const page = hasActiveMenu
    ? customPages.find((p) => p.published !== false && p.slug.trim().toLowerCase() === slug)
    : undefined;

  useEffect(() => {
    if (!page?.sections || page.sections.length === 0) return;
    StorefrontAPI.getProducts({ limit: 24 })
      .then((res) => setProducts(res?.items || []))
      .catch(() => {});
    StorefrontAPI.getCategories()
      .then((cats) => setCategories(Array.isArray(cats) ? cats : []))
      .catch(() => {});
  }, [page?.id, page?.sections?.length]);

  if (!page) {
    return (
      <div className="min-h-[65vh] bg-[#FAF8F5] flex items-center justify-center px-4">
        <div className="bg-white rounded-2xl border border-orange-200/80 p-8 max-w-md w-full text-center space-y-4">
          <FileText className="w-10 h-10 text-orange-400 mx-auto" />
          <h1 className="text-lg font-bold !text-stone-800">Page Not Found</h1>
          <p className="text-xs !text-stone-500">
            This page does not exist or has not been published yet.
          </p>
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-orange-600 hover:bg-orange-700 !text-white text-xs font-semibold"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Home</span>
          </Link>
        </div>
      </div>
    );
  }

  const hasSections = Array.isArray(page.sections) && page.sections.length > 0;

  if (hasSections) {
    return (
      <div className={`min-h-[70vh] ${theme.isDarkMode ? "bg-zinc-950 text-white" : "bg-[#FAF8F5]"}`}>
        {(page.sections || [])
          .filter((s) => s.enabled !== false)
          .map((sec) => (
            <StoreSectionRenderer
              key={sec.id}
              sec={sec}
              products={products}
              categories={categories}
              isDarkMode={theme.isDarkMode}
            />
          ))}
      </div>
    );
  }

  return (
    <div className="min-h-[70vh] bg-[#FAF8F5]">
      <div className="max-w-[1720px] 2xl:max-w-[1800px] mx-auto px-4 sm:px-6 md:px-8 xl:px-12 py-8 sm:py-12 space-y-6">
        <div className="pb-5 border-b border-orange-200/70">
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight !text-stone-900">
            {page.title}
          </h1>
          {page.subtitle && (
            <p className="text-xs sm:text-sm !text-stone-600 mt-1.5 max-w-2xl">
              {page.subtitle}
            </p>
          )}
        </div>

        <div className="bg-white rounded-2xl border border-orange-200/80 shadow-xs p-6 sm:p-8 text-sm !text-stone-700 leading-relaxed whitespace-pre-line">
          {page.content}
        </div>
      </div>
    </div>
  );
}
