import { DEFAULT_LOCALE, getLocaleMeta, isSupportedLocale } from "@/context/I18nContext";

export const CURRENCY_DECIMALS: Record<string, number> = {
  JPY: 0,
  KRW: 0,
  VND: 0,
  KWD: 3,
  BHD: 3,
  OMR: 3,
  JOD: 3,
  TND: 3,
};

export const CURRENCY_SYMBOLS: Record<string, string> = {
  BDT: "৳",
  USD: "$",
  EUR: "€",
  GBP: "£",
  INR: "₹",
  SAR: "﷼",
  AED: "د.إ",
  QAR: "QAR",
  KWD: "KWD",
  BHD: "BHD",
  OMR: "OMR",
  JPY: "¥",
  CNY: "¥",
  KRW: "₩",
  CAD: "C$",
  AUD: "A$",
};

const CURRENCY_STORAGE_KEY = "salepay_currency";
const TIMEZONE_STORAGE_KEY = "salepay_timezone";
const LOCALE_STORAGE_KEY = "salepay_locale";

export function getCurrencyDecimals(currencyCode?: string): number {
  const code = (currencyCode || getActiveCurrency()).toUpperCase();
  return CURRENCY_DECIMALS[code] ?? 2;
}

export function getCurrencySymbol(currencyCode?: string): string {
  const code = (currencyCode || getActiveCurrency()).toUpperCase();
  return CURRENCY_SYMBOLS[code] ?? code;
}

export function getActiveCurrency(): string {
  if (typeof window !== "undefined") {
    try {
      const saved = localStorage.getItem(CURRENCY_STORAGE_KEY);
      if (saved && saved.trim()) return saved.trim().toUpperCase();
    } catch {}
  }
  return "BDT";
}

export function getActiveTimezone(): string {
  if (typeof window !== "undefined") {
    try {
      const saved = localStorage.getItem(TIMEZONE_STORAGE_KEY);
      if (saved && saved.trim()) return saved.trim();
    } catch {}
  }
  return "Asia/Dhaka";
}

export function getActiveIntlLocale(): string {
  if (typeof window !== "undefined") {
    try {
      const saved = localStorage.getItem(LOCALE_STORAGE_KEY);
      if (isSupportedLocale(saved)) {
        return getLocaleMeta(saved).intlLocale;
      }
    } catch {}
  }
  return getLocaleMeta(DEFAULT_LOCALE).intlLocale;
}

export function setActiveLocalizationPreferences(prefs: {
  currencyCode?: string;
  timeZone?: string;
}) {
  if (typeof window === "undefined") return;
  try {
    if (prefs.currencyCode && prefs.currencyCode.trim()) {
      localStorage.setItem(CURRENCY_STORAGE_KEY, prefs.currencyCode.trim().toUpperCase());
    }
    if (prefs.timeZone && prefs.timeZone.trim()) {
      localStorage.setItem(TIMEZONE_STORAGE_KEY, prefs.timeZone.trim());
    }
    window.dispatchEvent(new Event("salepay:localization-changed"));
  } catch {}
}

export function formatMoney(
  value?: string | number | null,
  currencyCode?: string,
  intlLocale?: string
): string {
  const code = (currencyCode || getActiveCurrency()).toUpperCase();
  const decimals = getCurrencyDecimals(code);
  const symbol = getCurrencySymbol(code);
  const loc = intlLocale || getActiveIntlLocale();
  const n = typeof value === "string" ? Number(value) : Number(value ?? 0);
  const safe = isNaN(n) ? 0 : n;
  return `${symbol}${safe.toLocaleString(loc, {
    minimumFractionDigits: 0,
    maximumFractionDigits: decimals,
  })}`;
}
