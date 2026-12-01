"use client";

import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { Check, ChevronDown, Globe } from "lucide-react";
import en from "@/locales/en.json";
import bn from "@/locales/bn.json";

export type Locale = "en" | "bn";

export const RTL_LOCALES: ReadonlySet<Locale> = new Set();

export const SUPPORTED_LOCALES: ReadonlyArray<{
  code: Locale;
  shortLabel: string;
  nativeName: string;
  rtl: boolean;
}> = [
  { code: "en", shortLabel: "EN", nativeName: "English", rtl: false },
  { code: "bn", shortLabel: "বাংলা", nativeName: "বাংলা", rtl: false },
];

const DICTIONARIES: Record<Locale, Record<string, any>> = { en, bn };
const STORAGE_KEY = "salepay_locale";

function isSupportedLocale(val: string | null): val is Locale {
  return val === "en" || val === "bn";
}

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

function buildPhraseMap(dict: Record<string, any>): Map<string, string> {
  const map = new Map<string, string>();
  const addObj = (obj: Record<string, any> | undefined) => {
    if (!obj || typeof obj !== "object") return;
    for (const [k, v] of Object.entries(obj)) {
      if (typeof v === "string" && k.trim() && v.trim()) {
        map.set(k.trim().toLowerCase().replace(/\s+/g, " "), v);
      }
    }
  };
  addObj(dict.nav);
  addObj(dict.phrases);
  return map;
}

const PHRASE_MAPS: Record<Locale, Map<string, string>> = {
  en: new Map(),
  bn: buildPhraseMap(bn),
};

const originalTextMap = new WeakMap<Text, string>();
const originalAttrMap = new WeakMap<Element, Record<string, string>>();
const SKIP_TAGS = new Set(["SCRIPT", "STYLE", "TEXTAREA", "CODE", "PRE", "SVG", "NOSCRIPT"]);
const ATTRS = ["placeholder", "title", "aria-label"] as const;

function translateString(raw: string, phraseMap: Map<string, string>): string | null {
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length < 2) return null;
  const lead = raw.match(/^\s*/)?.[0] || "";
  const trail = raw.match(/\s*$/)?.[0] || "";

  const directNorm = trimmed.toLowerCase().replace(/\s+/g, " ");
  const directHit = phraseMap.get(directNorm);
  if (directHit) {
    return `${lead}${directHit}${trail}`;
  }

  const prefixMatch = trimmed.match(/^([^\w\u0600-\u06FF\u0980-\u09FF]+)\s*(.+)$/);
  if (prefixMatch) {
    const [, prefix, rest] = prefixMatch;
    const restNorm = rest.trim().toLowerCase().replace(/\s+/g, " ");
    const restHit = phraseMap.get(restNorm);
    if (restHit) {
      return `${lead}${prefix.trim()} ${restHit}${trail}`;
    }
  }
  return null;
}

function applyDomTranslation(locale: Locale, root?: Node) {
  if (typeof document === "undefined" || !document.body) return;
  const targetRoot = root ?? document.body;
  const phraseMap = PHRASE_MAPS[locale];

  const handleTextNode = (tNode: Text) => {
    const parent = tNode.parentElement;
    if (!parent || SKIP_TAGS.has(parent.tagName) || parent.closest("[data-no-translate]")) return;

    if (locale !== "en") {
      const current = tNode.nodeValue || "";
      const orig = originalTextMap.get(tNode) ?? current;
      if (!/[A-Za-z]{2,}/.test(orig)) return;
      const translated = translateString(orig, phraseMap);
      if (translated) {
        if (!originalTextMap.has(tNode)) originalTextMap.set(tNode, orig);
        if (current !== translated) tNode.nodeValue = translated;
      } else if (originalTextMap.has(tNode) && current !== orig) {
        tNode.nodeValue = orig;
      }
    } else if (originalTextMap.has(tNode)) {
      const orig = originalTextMap.get(tNode)!;
      originalTextMap.delete(tNode);
      if (tNode.nodeValue !== orig) tNode.nodeValue = orig;
    }
  };

  if (targetRoot.nodeType === Node.TEXT_NODE) {
    handleTextNode(targetRoot as Text);
    return;
  }

  const walker = document.createTreeWalker(
    targetRoot,
    NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT,
    {
      acceptNode(n) {
        if (n.nodeType === Node.ELEMENT_NODE) {
          const el = n as Element;
          if (SKIP_TAGS.has(el.tagName) || el.hasAttribute("data-no-translate")) {
            return NodeFilter.FILTER_REJECT;
          }
          return NodeFilter.FILTER_SKIP;
        }
        return NodeFilter.FILTER_ACCEPT;
      },
    }
  );
  let node = walker.nextNode() as Text | null;
  while (node) {
    handleTextNode(node);
    node = walker.nextNode() as Text | null;
  }

  if (targetRoot instanceof Element) {
    const attrNodes: Element[] = [];
    if (
      targetRoot.hasAttribute("placeholder") ||
      targetRoot.hasAttribute("title") ||
      targetRoot.hasAttribute("aria-label")
    ) {
      attrNodes.push(targetRoot);
    }
    targetRoot.querySelectorAll("[placeholder], [title], [aria-label]").forEach((el) => attrNodes.push(el));
    for (const el of attrNodes) {
      if (el.closest("[data-no-translate]")) continue;
      let saved = originalAttrMap.get(el);
      if (locale !== "en") {
        for (const attr of ATTRS) {
          const current = el.getAttribute(attr);
          if (current === null) continue;
          const orig = saved?.[attr] ?? current;
          if (!/[A-Za-z]{2,}/.test(orig)) continue;
          const translated = translateString(orig, phraseMap);
          if (translated) {
            if (!saved) {
              saved = {};
              originalAttrMap.set(el, saved);
            }
            if (!(attr in saved)) saved[attr] = orig;
            if (current !== translated) el.setAttribute(attr, translated);
          } else if (saved && attr in saved && current !== saved[attr]) {
            el.setAttribute(attr, saved[attr]);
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
  isRtl: boolean;
  setLocale: (next: Locale) => void;
  toggleLocale: () => void;
  t: (
    key: string,
    fallbackOrParams?: string | Record<string, string | number>,
    params?: Record<string, string | number>
  ) => string;
  tNav: (label: string) => string;
}

const I18nContext = createContext<I18nContextValue | undefined>(undefined);

function syncDocumentDirection(loc: Locale) {
  if (typeof document === "undefined") return;
  document.documentElement.lang = loc;
  document.documentElement.dir = RTL_LOCALES.has(loc) ? "rtl" : "ltr";
}

export function I18nProvider({ children }: { children: React.ReactNode }) {
  const [locale, setLocaleState] = useState<Locale>("en");
  const hasTranslatedRef = useRef(false);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (isSupportedLocale(saved)) {
        setLocaleState(saved);
        syncDocumentDirection(saved);
      } else {
        syncDocumentDirection("en");
      }
    } catch {}
  }, []);

  useEffect(() => {
    syncDocumentDirection(locale);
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

    if (locale !== "en") {
      hasTranslatedRef.current = true;
      runFull();
    } else if (hasTranslatedRef.current) {
      runFull();
    }

    if (locale === "en") return;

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
      syncDocumentDirection(next);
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

  const isRtl = RTL_LOCALES.has(locale);

  return (
    <I18nContext.Provider value={{ locale, isRtl, setLocale, toggleLocale, t, tNav }}>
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
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  const current = SUPPORTED_LOCALES.find((l) => l.code === locale) || SUPPORTED_LOCALES[0];

  return (
    <div
      ref={containerRef}
      data-no-translate="true"
      className={`relative z-30 shrink-0 ${className}`}
    >
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label="Language switcher"
        className="inline-flex h-9 items-center gap-1.5 rounded-full border border-brand-border/70 bg-white/95 px-3 text-xs font-bold text-slate-700 shadow-xs transition-all hover:border-brand-border hover:bg-white hover:text-brand-primary focus:border-brand-primary focus:outline-none cursor-pointer"
      >
        <Globe className="h-3.5 w-3.5 text-brand-primary shrink-0" />
        <span>{current.shortLabel}</span>
        <ChevronDown
          className={`h-3.5 w-3.5 text-slate-400 transition-transform duration-150 ${
            open ? "rotate-180" : ""
          }`}
        />
      </button>

      {open && (
        <div
          role="listbox"
          aria-label="Select language"
          className="absolute end-0 mt-1.5 w-48 origin-top-right rounded-xl border border-slate-200 bg-white p-1 shadow-lg ring-1 ring-slate-900/5"
        >
          {SUPPORTED_LOCALES.map((item) => {
            const active = item.code === locale;
            return (
              <button
                key={item.code}
                type="button"
                role="option"
                aria-selected={active}
                onClick={() => {
                  setLocale(item.code);
                  setOpen(false);
                }}
                className={`flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-xs transition-colors cursor-pointer ${
                  active
                    ? "bg-brand-primary/10 text-brand-primary font-semibold"
                    : "text-slate-700 hover:bg-slate-50 font-medium"
                }`}
              >
                <span className="flex items-center gap-2">
                  <span
                    className={`inline-flex h-5 w-6 items-center justify-center rounded text-[10px] font-bold uppercase ${
                      active
                        ? "bg-brand-primary text-white"
                        : "bg-slate-100 text-slate-600"
                    }`}
                  >
                    {item.code}
                  </span>
                  <span>{item.nativeName}</span>
                </span>
                <span className="flex items-center gap-1">
                  {item.rtl && (
                    <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[9px] font-bold text-amber-700">
                      RTL
                    </span>
                  )}
                  {active && <Check className="h-3.5 w-3.5 text-brand-primary" />}
                </span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
