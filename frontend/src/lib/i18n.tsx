"use client";

import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { Check, ChevronDown, Globe } from "lucide-react";
import en from "@/locales/en.json";
import bn from "@/locales/bn.json";

export type Locale = "en" | "bn";

export const DEFAULT_LOCALE: Locale = "en";

export interface SupportedLocaleMeta {
  code: Locale;
  intlLocale: string;
  shortLabel: string;
  nativeName: string;
  rtl: boolean;
}

/**
 * Single source of truth for supported Web POS languages.
 *
 * To add a new language (e.g. Japanese "ja", Arabic "ar"):
 * 1. Copy `src/locales/en.json` -> `src/locales/<code>.json` and translate its values.
 * 2. Import the JSON above, add the code to `Locale`, add it to `DICTIONARIES`, and add 1 entry here.
 * 3. Run `npm run check:i18n` to verify 100% key and placeholder parity.
 */
export const SUPPORTED_LOCALES: ReadonlyArray<SupportedLocaleMeta> = [
  { code: "en", intlLocale: "en-US", shortLabel: "EN", nativeName: "English", rtl: false },
  { code: "bn", intlLocale: "bn-BD", shortLabel: "বাংলা", nativeName: "বাংলা", rtl: false },
  // Future international languages — add src/locales/<code>.json and register here:
  // { code: "ja", intlLocale: "ja-JP", shortLabel: "日本語", nativeName: "日本語", rtl: false },
  // { code: "ar", intlLocale: "ar-SA", shortLabel: "العربية", nativeName: "العربية", rtl: true },
];

export const RTL_LOCALES: ReadonlySet<Locale> = new Set(
  SUPPORTED_LOCALES.filter((l) => l.rtl).map((l) => l.code)
);

const SUPPORTED_LOCALE_CODES: ReadonlySet<string> = new Set(
  SUPPORTED_LOCALES.map((l) => l.code)
);

const DICTIONARIES: Record<Locale, Record<string, any>> = { en, bn };
const STORAGE_KEY = "salepay_locale";

export function isSupportedLocale(val: string | null | undefined): val is Locale {
  return typeof val === "string" && SUPPORTED_LOCALE_CODES.has(val);
}

export function getLocaleMeta(code: Locale): SupportedLocaleMeta {
  return SUPPORTED_LOCALES.find((l) => l.code === code) ?? SUPPORTED_LOCALES[0];
}

function lookupKey(dict: Record<string, any> | undefined, key: string): string | undefined {
  if (!dict || !key) return undefined;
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

function normalizePhrase(raw: string): string {
  return raw.trim().toLowerCase().replace(/\s+/g, " ");
}

function buildPhraseMap(dict: Record<string, any> | undefined): Map<string, string> {
  const map = new Map<string, string>();
  const addObj = (obj: Record<string, any> | undefined) => {
    if (!obj || typeof obj !== "object") return;
    for (const [k, v] of Object.entries(obj)) {
      if (typeof v === "string" && k.trim() && v.trim()) {
        map.set(normalizePhrase(k), v);
      }
    }
  };
  addObj(dict?.nav);
  addObj(dict?.phrases);
  return map;
}

const PHRASE_MAPS: Record<Locale, Map<string, string>> = Object.fromEntries(
  SUPPORTED_LOCALES.map((item) => [
    item.code,
    item.code === DEFAULT_LOCALE ? new Map<string, string>() : buildPhraseMap(DICTIONARIES[item.code]),
  ])
) as Record<Locale, Map<string, string>>;

const originalTextMap = new WeakMap<Text, string>();
const lastAppliedTextMap = new WeakMap<Text, string>();
const originalAttrMap = new WeakMap<Element, Record<string, string>>();
const lastAppliedAttrMap = new WeakMap<Element, Record<string, string>>();

const SKIP_TAGS = new Set(["SCRIPT", "STYLE", "TEXTAREA", "CODE", "PRE", "SVG", "NOSCRIPT"]);
const ATTRS = ["placeholder", "title", "aria-label"] as const;
const PREFIX_SYMBOL_RE = /^([^\p{L}\p{N}]+)\s*(.+)$/u;
const SUFFIX_PUNCT_RE = /^(.+?)(\s*[:*…]|\.{3})$/;
const SUFFIX_COUNT_RE = /^(.+?)(\s*\(\d[\d,.\s]*\))$/;
const PREFIX_COUNT_RE = /^([৳$€£¥₹]?\d[\d,.\s]*%?\s+)(.+)$/;
const PAREN_PREFIX_COUNT_RE = /^\(([৳$€£¥₹]?\d[\d,.\s]*%?\s+)(.+)\)$/;
const MIDDLE_DOT_SPLIT_RE = /(\s*[·•—]\s*)/;
const DYNAMIC_PHRASE_TEMPLATES: ReadonlyArray<{ re: RegExp; key: string; vars: string[] }> = [
  { re: /^Earned on ([৳$€£¥₹]?\d[\d,.\s]*) spend$/i, key: "earned on {amount} spend", vars: ["amount"] },
  { re: /^Redeemed for ([৳$€£¥₹]?\d[\d,.\s]*) discount$/i, key: "redeemed for {amount} discount", vars: ["amount"] },
  { re: /^Are you sure you want to mark appointment (.+?) as (.+?)\? This will update floor availability and customer records\.$/i, key: "are you sure you want to mark appointment {code} as {status}? this will update floor availability and customer records.", vars: ["code", "status"] },
  { re: /^(\d[\d,.\s]*%)\s+OFF$/i, key: "{pct} off", vars: ["pct"] },
  { re: /^EXPIRED (\d+)D AGO$/i, key: "expired {days}d ago", vars: ["days"] },
  { re: /^\((\d+)D\)$/i, key: "({days}d)", vars: ["days"] },
  { re: /^(\d+)d ago$/i, key: "{days}d ago", vars: ["days"] },
  { re: /^\((\d+)\s*min\)$/i, key: "({mins} min)", vars: ["mins"] },
];

function lookupSinglePhrase(text: string, phraseMap: Map<string, string>): string | null {
  const directHit = phraseMap.get(normalizePhrase(text));
  if (directHit) return directHit;

  const suffixMatch = text.match(SUFFIX_PUNCT_RE);
  if (suffixMatch) {
    const [, core, suffix] = suffixMatch;
    const coreHit = phraseMap.get(normalizePhrase(core));
    if (coreHit) return `${coreHit}${suffix}`;
  }

  const countSuffixMatch = text.match(SUFFIX_COUNT_RE);
  if (countSuffixMatch) {
    const [, core, countSuffix] = countSuffixMatch;
    const coreHit = phraseMap.get(normalizePhrase(core));
    if (coreHit) return `${coreHit}${countSuffix}`;
  }

  const countPrefixMatch = text.match(PREFIX_COUNT_RE);
  if (countPrefixMatch) {
    const [, countPrefix, core] = countPrefixMatch;
    const coreHit = phraseMap.get(normalizePhrase(core));
    if (coreHit) return `${countPrefix}${coreHit}`;
  }

  const parenCountMatch = text.match(PAREN_PREFIX_COUNT_RE);
  if (parenCountMatch) {
    const [, countPrefix, core] = parenCountMatch;
    const coreHit = phraseMap.get(normalizePhrase(core));
    if (coreHit) return `(${countPrefix}${coreHit})`;
  }

  for (const tpl of DYNAMIC_PHRASE_TEMPLATES) {
    const m = text.match(tpl.re);
    if (m) {
      const tplHit = phraseMap.get(tpl.key);
      if (tplHit) {
        let out = tplHit;
        tpl.vars.forEach((v, i) => {
          out = out.replace(`{${v}}`, m[i + 1] ?? "");
        });
        return out;
      }
    }
  }
  return null;
}

function lookupCorePhrase(text: string, phraseMap: Map<string, string>): string | null {
  const single = lookupSinglePhrase(text, phraseMap);
  if (single) return single;

  if (text.includes("·") || text.includes("•") || text.includes("—")) {
    const parts = text.split(MIDDLE_DOT_SPLIT_RE);
    let anyTranslated = false;
    const translated = parts.map((part, idx) => {
      if (idx % 2 === 1) return part;
      const t = part.trim();
      if (!t) return part;
      const hit = lookupSinglePhrase(t, phraseMap);
      if (hit) {
        anyTranslated = true;
        return hit;
      }
      return part;
    });
    if (anyTranslated) return translated.join("");
  }
  return null;
}

function translateString(raw: string, phraseMap: Map<string, string>): string | null {
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length < 2) return null;
  const lead = raw.match(/^\s*/)?.[0] || "";
  const trail = raw.match(/\s*$/)?.[0] || "";

  const direct = lookupCorePhrase(trimmed, phraseMap);
  if (direct) {
    return `${lead}${direct}${trail}`;
  }

  const prefixMatch = trimmed.match(PREFIX_SYMBOL_RE);
  if (prefixMatch) {
    const [, prefix, rest] = prefixMatch;
    const restHit = lookupCorePhrase(rest.trim(), phraseMap);
    if (restHit) {
      return `${lead}${prefix.trim()} ${restHit}${trail}`;
    }
  }
  return null;
}

function applyTextNode(tNode: Text, locale: Locale, phraseMap: Map<string, string>) {
  const parent = tNode.parentElement;
  if (!parent || SKIP_TAGS.has(parent.tagName) || parent.closest("[data-no-translate]")) return;

  const current = tNode.nodeValue ?? "";
  const lastApplied = lastAppliedTextMap.get(tNode);

  if (locale !== DEFAULT_LOCALE) {
    // If React mutated this text node after our last write, treat `current` as the fresh source string.
    const reactUpdated = lastApplied !== undefined && current !== lastApplied;
    const orig = reactUpdated ? current : (originalTextMap.get(tNode) ?? current);

    if (!/[A-Za-z]{2,}/.test(orig)) {
      if (reactUpdated) {
        originalTextMap.delete(tNode);
        lastAppliedTextMap.delete(tNode);
      }
      return;
    }

    const translated = translateString(orig, phraseMap);
    if (translated) {
      originalTextMap.set(tNode, orig);
      lastAppliedTextMap.set(tNode, translated);
      if (current !== translated) tNode.nodeValue = translated;
    } else if (originalTextMap.has(tNode)) {
      if (!reactUpdated && current !== orig) {
        tNode.nodeValue = orig;
      }
      originalTextMap.delete(tNode);
      lastAppliedTextMap.delete(tNode);
    }
  } else if (originalTextMap.has(tNode)) {
    const orig = originalTextMap.get(tNode)!;
    // Only restore if React did not replace this node's text in the meantime.
    if (lastApplied === undefined || current === lastApplied) {
      if (current !== orig) tNode.nodeValue = orig;
    }
    originalTextMap.delete(tNode);
    lastAppliedTextMap.delete(tNode);
  }
}

function applyElementAttrs(el: Element, locale: Locale, phraseMap: Map<string, string>) {
  if ((SKIP_TAGS.has(el.tagName) && el.tagName !== "TEXTAREA") || el.closest("[data-no-translate]")) return;

  let saved = originalAttrMap.get(el);
  let lastSaved = lastAppliedAttrMap.get(el);

  if (locale !== DEFAULT_LOCALE) {
    for (const attr of ATTRS) {
      const current = el.getAttribute(attr);
      if (current === null) {
        if (saved) delete saved[attr];
        if (lastSaved) delete lastSaved[attr];
        continue;
      }

      const lastVal = lastSaved?.[attr];
      const reactUpdated = lastVal !== undefined && current !== lastVal;
      const orig = reactUpdated ? current : (saved?.[attr] ?? current);

      if (!/[A-Za-z]{2,}/.test(orig)) {
        if (reactUpdated) {
          if (saved) delete saved[attr];
          if (lastSaved) delete lastSaved[attr];
        }
        continue;
      }

      const translated = translateString(orig, phraseMap);
      if (translated) {
        if (!saved) {
          saved = {};
          originalAttrMap.set(el, saved);
        }
        if (!lastSaved) {
          lastSaved = {};
          lastAppliedAttrMap.set(el, lastSaved);
        }
        saved[attr] = orig;
        lastSaved[attr] = translated;
        if (current !== translated) el.setAttribute(attr, translated);
      } else if (saved && attr in saved) {
        if (!reactUpdated && current !== saved[attr]) {
          el.setAttribute(attr, saved[attr]);
        }
        delete saved[attr];
        if (lastSaved) delete lastSaved[attr];
      }
    }
  } else if (saved) {
    for (const attr of ATTRS) {
      if (attr in saved) {
        const current = el.getAttribute(attr);
        const lastVal = lastSaved?.[attr];
        if (current !== null && (lastVal === undefined || current === lastVal) && current !== saved[attr]) {
          el.setAttribute(attr, saved[attr]);
        }
      }
    }
    originalAttrMap.delete(el);
    lastAppliedAttrMap.delete(el);
  }
}

function applyDomTranslation(locale: Locale, root?: Node, attrsOnly = false) {
  if (typeof document === "undefined" || !document.body) return;
  const targetRoot = root ?? document.body;
  const phraseMap = PHRASE_MAPS[locale] ?? new Map<string, string>();

  if (targetRoot.nodeType === Node.TEXT_NODE) {
    applyTextNode(targetRoot as Text, locale, phraseMap);
    return;
  }

  if (attrsOnly && targetRoot instanceof Element) {
    applyElementAttrs(targetRoot, locale, phraseMap);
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
    applyTextNode(node, locale, phraseMap);
    node = walker.nextNode() as Text | null;
  }

  if (targetRoot instanceof Element) {
    if (
      targetRoot.hasAttribute("placeholder") ||
      targetRoot.hasAttribute("title") ||
      targetRoot.hasAttribute("aria-label")
    ) {
      applyElementAttrs(targetRoot, locale, phraseMap);
    }
    targetRoot.querySelectorAll("[placeholder], [title], [aria-label]").forEach((el) => {
      applyElementAttrs(el, locale, phraseMap);
    });
  }
}

interface I18nContextValue {
  locale: Locale;
  intlLocale: string;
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
  const [locale, setLocaleState] = useState<Locale>(DEFAULT_LOCALE);
  const hasTranslatedRef = useRef(false);

  useEffect(() => {
    (window as unknown as { __SALEPAY_HYDRATED__?: boolean }).__SALEPAY_HYDRATED__ = true;
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (isSupportedLocale(saved)) {
        setLocaleState(saved);
        syncDocumentDirection(saved);
      } else {
        syncDocumentDirection(DEFAULT_LOCALE);
      }
      if (
        localStorage.getItem("salepay_currency") ||
        localStorage.getItem("salepay_timezone")
      ) {
        window.dispatchEvent(new Event("salepay:localization-changed"));
      }
    } catch {}
  }, []);

  useEffect(() => {
    syncDocumentDirection(locale);
    if (typeof document === "undefined" || !document.body) return;
    let applying = false;
    let rafId = 0;
    const pendingNodes = new Set<Node>();
    const pendingAttrEls = new Set<Element>();
    let observer: MutationObserver | null = null;

    const flush = () => {
      if (applying || (pendingNodes.size === 0 && pendingAttrEls.size === 0)) return;
      applying = true;
      try {
        const nodes = Array.from(pendingNodes);
        const attrEls = Array.from(pendingAttrEls);
        pendingNodes.clear();
        pendingAttrEls.clear();

        for (const n of nodes) {
          if (document.body.contains(n)) {
            applyDomTranslation(locale, n);
          }
        }
        for (const el of attrEls) {
          if (!pendingNodes.has(el) && document.body.contains(el)) {
            applyDomTranslation(locale, el, true);
          }
        }
      } finally {
        // Drain mutations caused by our own DOM updates before re-enabling observer handling.
        observer?.takeRecords();
        applying = false;
      }
    };

    const runFull = () => {
      if (applying) return;
      applying = true;
      try {
        applyDomTranslation(locale, document.body);
      } finally {
        observer?.takeRecords();
        applying = false;
      }
    };

    if (locale !== DEFAULT_LOCALE) {
      hasTranslatedRef.current = true;
      runFull();
    } else if (hasTranslatedRef.current) {
      runFull();
    }

    if (locale === DEFAULT_LOCALE) return;

    observer = new MutationObserver((mutations) => {
      if (applying) return;
      for (const m of mutations) {
        if (m.type === "childList") {
          m.addedNodes.forEach((n) => {
            if (n.nodeType === Node.ELEMENT_NODE || n.nodeType === Node.TEXT_NODE) {
              pendingNodes.add(n);
            }
          });
        } else if (m.type === "characterData" && m.target.nodeType === Node.TEXT_NODE) {
          pendingNodes.add(m.target);
        } else if (m.type === "attributes" && m.target instanceof Element) {
          pendingAttrEls.add(m.target);
        }
      }
      if (pendingNodes.size > 0 || pendingAttrEls.size > 0) {
        cancelAnimationFrame(rafId);
        rafId = requestAnimationFrame(flush);
      }
    });
    observer.observe(document.body, {
      childList: true,
      subtree: true,
      characterData: true,
      attributes: true,
      attributeFilter: [...ATTRS],
    });

    return () => {
      cancelAnimationFrame(rafId);
      observer?.disconnect();
    };
  }, [locale]);

  const setLocale = useCallback((next: Locale) => {
    if (!isSupportedLocale(next)) return;
    setLocaleState(next);
    try {
      localStorage.setItem(STORAGE_KEY, next);
      syncDocumentDirection(next);
    } catch {}
  }, []);

  const toggleLocale = useCallback(() => {
    const idx = SUPPORTED_LOCALES.findIndex((l) => l.code === locale);
    const next = SUPPORTED_LOCALES[(idx + 1) % SUPPORTED_LOCALES.length]?.code ?? DEFAULT_LOCALE;
    setLocale(next);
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
        lookupKey(DICTIONARIES[DEFAULT_LOCALE], key) ??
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
      const defaultNav = DICTIONARIES[DEFAULT_LOCALE]?.nav;
      if (defaultNav && typeof defaultNav[label] === "string") {
        return defaultNav[label];
      }
      return label;
    },
    [locale]
  );

  const meta = getLocaleMeta(locale);

  return (
    <I18nContext.Provider
      value={{
        locale,
        intlLocale: meta.intlLocale,
        isRtl: meta.rtl,
        setLocale,
        toggleLocale,
        t,
        tNav,
      }}
    >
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

  const current = getLocaleMeta(locale);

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
        className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-700 shadow-xs transition-all hover:border-slate-300 hover:bg-slate-50 hover:text-brand-primary focus:border-brand-primary focus:outline-none cursor-pointer"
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
