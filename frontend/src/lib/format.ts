import { DEFAULT_LOCALE, getLocaleMeta, isSupportedLocale } from "@/lib/i18n";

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

function isClientHydrated(): boolean {
  return (
    typeof window !== "undefined" &&
    Boolean((window as unknown as { __SALEPAY_HYDRATED__?: boolean }).__SALEPAY_HYDRATED__)
  );
}

export function getCurrencyDecimals(currencyCode?: string): number {
  const code = (currencyCode || getActiveCurrency()).toUpperCase();
  return CURRENCY_DECIMALS[code] ?? 2;
}

export function getCurrencySymbol(currencyCode?: string): string {
  const code = (currencyCode || getActiveCurrency()).toUpperCase();
  return CURRENCY_SYMBOLS[code] ?? code;
}

export function getActiveCurrency(): string {
  if (isClientHydrated()) {
    try {
      const saved = localStorage.getItem(CURRENCY_STORAGE_KEY);
      if (saved && saved.trim()) return saved.trim().toUpperCase();
    } catch {}
  }
  return "BDT";
}

export function getActiveTimezone(): string {
  if (isClientHydrated()) {
    try {
      const saved = localStorage.getItem(TIMEZONE_STORAGE_KEY);
      if (saved && saved.trim()) return saved.trim();
    } catch {}
  }
  return "Asia/Dhaka";
}

export function getActiveIntlLocale(): string {
  if (isClientHydrated()) {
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

export function formatNumber(
  value?: string | number | null,
  options?: Intl.NumberFormatOptions,
  intlLocale?: string
): string {
  const n = typeof value === "string" ? Number(value) : Number(value ?? 0);
  if (isNaN(n)) return "0";
  return n.toLocaleString(intlLocale || getActiveIntlLocale(), options);
}

export function money(
  value?: string | number | null,
  currencyCode?: string,
  intlLocale?: string
): string {
  const code = (currencyCode || getActiveCurrency()).toUpperCase();
  const decimals = getCurrencyDecimals(code);
  const symbol = getCurrencySymbol(code);
  const loc = intlLocale || getActiveIntlLocale();

  const zeroStr = decimals === 0 ? "0" : `0.${"0".repeat(decimals)}`;
  if (value === undefined || value === null || value === "") {
    return `${symbol} ${zeroStr}`;
  }
  const n = typeof value === "string" ? Number(value) : value;
  if (isNaN(n)) {
    return `${symbol} ${zeroStr}`;
  }
  const formatted = n.toLocaleString(loc, {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
  return `${symbol} ${formatted}`;
}

function parseUtcDate(value: string | Date): Date {
  if (value instanceof Date) return value;
  const trimmed = String(value).trim();
  const hasZone = /([zZ]|[+-]\d{2}:?\d{2})$/.test(trimmed);
  const isoCandidate =
    trimmed.includes(" ") && !trimmed.includes("T")
      ? trimmed.replace(" ", "T")
      : trimmed;
  return new Date(hasZone ? isoCandidate : `${isoCandidate}Z`);
}

export function dateTime(
  value?: string | Date | null,
  timeZone?: string,
  intlLocale?: string
): string {
  if (!value) return "—";
  try {
    const d = parseUtcDate(value);
    if (isNaN(d.getTime())) return String(value);
    return d.toLocaleString(intlLocale || getActiveIntlLocale(), {
      timeZone: timeZone || getActiveTimezone(),
      day: "2-digit",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return String(value);
  }
}

export function dateOnly(
  value?: string | Date | null,
  timeZone?: string,
  intlLocale?: string
): string {
  if (!value) return "—";
  try {
    const d = parseUtcDate(value);
    if (isNaN(d.getTime())) return String(value);
    return d.toLocaleDateString(intlLocale || getActiveIntlLocale(), {
      timeZone: timeZone || getActiveTimezone(),
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
  } catch {
    return String(value);
  }
}
