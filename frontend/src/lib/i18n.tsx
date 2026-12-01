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

function applyDomTranslation(locale: Locale, root?: Node) {
  if (typeof document === "undefined" || !document.body) return;
  const targetRoot = root ?? document.body;

  if (targetRoot.nodeType === Node.TEXT_NODE) {
    const tNode = targetRoot as Text;
    const parent = tNode.parentElement;
    if (parent && !SKIP_TAGS.has(parent.tagName) && !parent.closest("[data-no-translate]")) {
      if (locale === "bn") {
        const current = tNode.nodeValue || "";
        if (current && /[A-Za-z]{2,}/.test(current)) {
          const orig = originalTextMap.get(tNode) ?? current;
          const translated = translateString(orig);
          if (translated) {
            if (!originalTextMap.has(tNode)) originalTextMap.set(tNode, orig);
            if (current !== translated) tNode.nodeValue = translated;
          }
        }
      } else if (originalTextMap.has(tNode)) {
        const orig = originalTextMap.get(tNode)!;
        originalTextMap.delete(tNode);
        if (tNode.nodeValue !== orig) tNode.nodeValue = orig;
      }
    }
    return;
  }

  const walker = document.createTreeWalker(targetRoot, NodeFilter.SHOW_TEXT);
  let node = walker.nextNode() as Text | null;
  while (node) {
    const parent = node.parentElement;
    if (parent && !SKIP_TAGS.has(parent.tagName) && !parent.closest("[data-no-translate]")) {
      if (locale === "bn") {
        const current = node.nodeValue || "";
        if (current && /[A-Za-z]{2,}/.test(current)) {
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

  if (targetRoot instanceof Element) {
    const attrNodes: Element[] = [];
    if (targetRoot.hasAttribute("placeholder") || targetRoot.hasAttribute("title") || targetRoot.hasAttribute("aria-label")) {
      attrNodes.push(targetRoot);
    }
    targetRoot.querySelectorAll("[placeholder], [title], [aria-label]").forEach((el) => attrNodes.push(el));
    for (const el of attrNodes) {
      if (el.closest("[data-no-translate]")) continue;
      let saved = originalAttrMap.get(el);
      if (locale === "bn") {
        for (const attr of ATTRS) {
          const current = el.getAttribute(attr);
          if (current === null || !/[A-Za-z]{2,}/.test(current)) continue;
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
    }
  }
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

    const pendingNodes = new Set<Node>();

    const flush = () => {
      if (applying || pendingNodes.size === 0) return;
      applying = true;
      try {
        const nodes = Array.from(pendingNodes);
        pendingNodes.clear();
        for (const n of nodes) {
          if (document.body.contains(n)) {
            applyDomTranslation(locale, n);
          }
        }
      } finally {
        applying = false;
      }
    };

    const runFull = () => {
      if (applying) return;
      applying = true;
      try {
        applyDomTranslation(locale, document.body);
      } finally {
        applying = false;
      }
    };

    runFull();

    if (locale !== "bn") return;

    const observer = new MutationObserver((mutations) => {
      if (applying) return;
      for (const m of mutations) {
        if (m.type === "childList") {
          m.addedNodes.forEach((n) => {
            if (n.nodeType === Node.ELEMENT_NODE || n.nodeType === Node.TEXT_NODE) {
              pendingNodes.add(n);
            }
          });
        }
      }
      if (pendingNodes.size > 0) {
        cancelAnimationFrame(rafId);
        rafId = requestAnimationFrame(flush);
      }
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
