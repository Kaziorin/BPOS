"use client";

import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import en from "@/locales/en.json";
import bn from "@/locales/bn.json";

export type Locale = "en" | "bn";

const DICTIONARIES: Record<Locale, Record<string, any>> = { en, bn };
const STORAGE_KEY = "salepay_locale";

function lookupKey(dict: Record<string, any>, key: string): string | undefined {
  if (!key) return undefined;
  const parts = key.split(".");
  let cur: any = dict;
  for (const part of parts) {
    if (cur && typeof cur === "object" && part in cur) {
      cur = cur[part];
    } else {
      return undefined;
    }
  }
  return typeof cur === "string" ? cur : undefined;
}

function interpolate(text: string, params?: Record<string, string | number>): string {
  if (!params) return text;
  return text.replace(/\{(\w+)\}/g, (_, k) => (k in params ? String(params[k]) : `{${k}}`));
}

// Build normalized phrase lookup map for global DOM translation
const PHRASE_MAP: Map<string, string> = (() => {
  const map = new Map<string, string>();
  const addObj = (obj: Record<string, any> | undefined) => {
    if (!obj || typeof obj !== "object") return;
    for (const [k, v] of Object.entries(obj)) {
      if (typeof v === "string" && k.trim() && v.trim()) {
        map.set(k.trim().toLowerCase().replace(/\s+/g, " "), v);
      }
    }
  };
  addObj((bn as any).nav);
  addObj((bn as any).phrases);
  return map;
})();

const originalTextMap = new WeakMap<Text, string>();
const originalAttrMap = new WeakMap<Element, Record<string, string>>();
const SKIP_TAGS = new Set(["SCRIPT", "STYLE", "TEXTAREA", "CODE", "PRE", "SVG", "NOSCRIPT"]);
const ATTRS = ["placeholder", "title", "aria-label"] as const;

function translateString(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length < 2) return null;
  const lead = raw.match(/^\s*/)?.[0] || "";
  const trail = raw.match(/\s*$/)?.[0] || "";

  const directNorm = trimmed.toLowerCase().replace(/\s+/g, " ");
  const directHit = PHRASE_MAP.get(directNorm);
  if (directHit) {
    return `${lead}${directHit}${trail}`;
  }

  // Strip leading emoji/symbol prefix (e.g. "🍳 ", "⚡ ", "✓ ", "🌱 ") and preserve it
  const prefixMatch = trimmed.match(/^([^\w\u0980-\u09FF]+)\s*(.+)$/);
  if (prefixMatch) {
    const [, prefix, rest] = prefixMatch;
    const restNorm = rest.trim().toLowerCase().replace(/\s+/g, " ");
    const restHit = PHRASE_MAP.get(restNorm);
    if (restHit) {
      return `${lead}${prefix.trim()} ${restHit}${trail}`;
    }
  }
  return null;
}

function applyDomTranslation(locale: Locale) {
  if (typeof document === "undefined" || !document.body) return;

  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  let node = walker.nextNode() as Text | null;
  while (node) {
    const parent = node.parentElement;
    if (parent && !SKIP_TAGS.has(parent.tagName) && !parent.closest("[data-no-translate]")) {
      if (locale === "bn") {
        const current = node.nodeValue || "";
        const orig = originalTextMap.get(node) ?? current;
        const translated = translateString(orig);
        if (translated) {
          if (!originalTextMap.has(node)) {
            originalTextMap.set(node, orig);
          }
          if (current !== translated) {
            node.nodeValue = translated;
          }
        }
      } else if (originalTextMap.has(node)) {
        const orig = originalTextMap.get(node)!;
        originalTextMap.delete(node);
        if (node.nodeValue !== orig) {
          node.nodeValue = orig;
        }
      }
    }
    node = walker.nextNode() as Text | null;
  }

  const els = document.body.querySelectorAll("[placeholder], [title], [aria-label]");
  els.forEach((el) => {
    if (el.closest("[data-no-translate]")) return;
    let saved = originalAttrMap.get(el);
    if (locale === "bn") {
      for (const attr of ATTRS) {
        const current = el.getAttribute(attr);
        if (current === null) continue;
        const orig = saved?.[attr] ?? current;
        const translated = translateString(orig);
        if (translated) {
          if (!saved) {
            saved = {};
            originalAttrMap.set(el, saved);
          }
          if (!(attr in saved)) {
            saved[attr] = orig;
          }
          if (current !== translated) {
            el.setAttribute(attr, translated);
          }
        }
      }
    } else if (saved) {
      for (const attr of ATTRS) {
        if (attr in saved && el.getAttribute(attr) !== saved[attr]) {
          el.setAttribute(attr, saved[attr]);
        }
      }
      originalAttrMap.delete(el);
    }
  });
}

interface I18nContextValue {
  locale: Locale;
  setLocale: (next: Locale) => void;
  toggleLocale: () => void;
  t: (key: string, fallbackOrParams?: string | Record<string, string | number>, params?: Record<string, string | number>) => string;
  tNav: (label: string) => string;
}

const I18nContext = createContext<I18nContextValue | undefined>(undefined);

export function I18nProvider({ children }: { children: React.ReactNode }) {
  const [locale, setLocaleState] = useState<Locale>("en");

  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved === "bn" || saved === "en") {
        setLocaleState(saved);
        document.documentElement.lang = saved;
      }
    } catch {}
  }, []);

  useEffect(() => {
    if (typeof document === "undefined" || !document.body) return;
    let applying = false;
    let rafId = 0;

    const run = () => {
      if (applying) return;
      applying = true;
      try {
        applyDomTranslation(locale);
      } finally {
        applying = false;
      }
    };

    run();

    if (locale !== "bn") return;

    const observer = new MutationObserver(() => {
      if (applying) return;
      cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(run);
    });
    observer.observe(document.body, {
      childList: true,
      subtree: true,
    });

    return () => {
      cancelAnimationFrame(rafId);
      observer.disconnect();
    };
  }, [locale]);

  const setLocale = useCallback((next: Locale) => {
    setLocaleState(next);
    try {
      localStorage.setItem(STORAGE_KEY, next);
      document.documentElement.lang = next;
    } catch {}
  }, []);

  const toggleLocale = useCallback(() => {
    setLocale(locale === "en" ? "bn" : "en");
  }, [locale, setLocale]);

  const t = useCallback(
    (
      key: string,
      fallbackOrParams?: string | Record<string, string | number>,
      params?: Record<string, string | number>
    ): string => {
      const fallback = typeof fallbackOrParams === "string" ? fallbackOrParams : undefined;
      const vars = typeof fallbackOrParams === "object" ? fallbackOrParams : params;

      const localized =
        lookupKey(DICTIONARIES[locale], key) ??
        lookupKey(DICTIONARIES.en, key) ??
        fallback ??
        key;

      return interpolate(localized, vars);
    },
    [locale]
  );

  const tNav = useCallback(
    (label: string): string => {
      const dictNav = DICTIONARIES[locale]?.nav;
      if (dictNav && typeof dictNav[label] === "string") {
        return dictNav[label];
      }
      const enNav = DICTIONARIES.en?.nav;
      if (enNav && typeof enNav[label] === "string") {
        return enNav[label];
      }
      return label;
    },
    [locale]
  );

  return (
    <I18nContext.Provider value={{ locale, setLocale, toggleLocale, t, tNav }}>
      {children}
    </I18nContext.Provider>
  );
}

export function useI18n() {
  const ctx = useContext(I18nContext);
  if (!ctx) {
    throw new Error("useI18n must be used within I18nProvider");
  }
  return ctx;
}

export function LanguageToggle({ className = "" }: { className?: string }) {
  const { locale, setLocale } = useI18n();
  return (
    <div
      data-no-translate="true"
      className={`relative z-10 shrink-0 inline-flex items-center rounded-md border border-slate-200 bg-white p-0.5 text-[11px] font-bold shadow-xs ${className}`}
      role="group"
      aria-label="Language switcher"
    >
      <button
        type="button"
        onClick={() => setLocale("en")}
        className={`px-2 py-1 rounded transition-colors cursor-pointer ${
          locale === "en"
            ? "bg-brand-primary text-white"
            : "text-slate-600 hover:text-slate-900"
        }`}
      >
        EN
      </button>
      <button
        type="button"
        onClick={() => setLocale("bn")}
        className={`px-2 py-1 rounded transition-colors cursor-pointer ${
          locale === "bn"
            ? "bg-brand-primary text-white"
            : "text-slate-600 hover:text-slate-900"
        }`}
      >
        বাংলা
      </button>
    </div>
  );
}
