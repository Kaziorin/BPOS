export const CURRENCY_DECIMALS: Record<string, number> = {
  JPY: 0,
  KRW: 0,
  KWD: 3,
  BHD: 3,
  OMR: 3,
  JOD: 3,
  TND: 3,
};

export const CURRENCY_SYMBOLS: Record<string, string> = {
  BDT: "Tk",
  USD: "$",
  EUR: "€",
  GBP: "£",
  INR: "₹",
  SAR: "SAR",
  AED: "AED",
  QAR: "QAR",
  KWD: "KWD",
  BHD: "BHD",
  OMR: "OMR",
  JPY: "¥",
  CNY: "¥",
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
      if (saved) return saved.toUpperCase();
    } catch {}
  }
  return "BDT";
}

export function getActiveTimezone(): string {
  if (typeof window !== "undefined") {
    try {
      const saved = localStorage.getItem(TIMEZONE_STORAGE_KEY);
      if (saved) return saved;
    } catch {}
  }
  return "Asia/Dhaka";
}

export function getActiveIntlLocale(): string {
  if (typeof window !== "undefined") {
    try {
      const loc = localStorage.getItem(LOCALE_STORAGE_KEY);
      if (loc === "ar") return "ar-SA";
      if (loc === "es") return "es-ES";
      if (loc === "fr") return "fr-FR";
      if (loc === "bn") return "bn-BD";
    } catch {}
  }
  return "en-US";
}

export function setActiveLocalizationPreferences(prefs: {
  currencyCode?: string;
  timeZone?: string;
}) {
  if (typeof window === "undefined") return;
  try {
    if (prefs.currencyCode) {
      localStorage.setItem(CURRENCY_STORAGE_KEY, prefs.currencyCode.toUpperCase());
    }
    if (prefs.timeZone) {
      localStorage.setItem(TIMEZONE_STORAGE_KEY, prefs.timeZone);
    }
  } catch {}
}

export function money(
  value?: string | number | null,
  currencyCode?: string,
  intlLocale?: string
): string {
  const code = (currencyCode || getActiveCurrency()).toUpperCase();
  const decimals = getCurrencyDecimals(code);
  const symbol = getCurrencySymbol(code);
  const loc = intlLocale || (code === "BDT" ? "en-BD" : getActiveIntlLocale());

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
  // Ensure bare ISO timestamps from DB (without Z or offset) are interpreted as UTC
  const hasZone = /([zZ]|[+-]\d{2}:?\d{2})$/.test(trimmed);
  const isoCandidate = trimmed.includes(" ") && !trimmed.includes("T")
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
