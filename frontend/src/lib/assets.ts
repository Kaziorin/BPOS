const BASE_PATH = process.env.NEXT_PUBLIC_BASE_PATH || "";

function getBackendOrigin(): string {
  const isRemoteHost =
    typeof window !== "undefined" &&
    window.location.hostname !== "localhost" &&
    window.location.hostname !== "127.0.0.1";
  const envApi = (process.env.NEXT_PUBLIC_API_URL || "").trim();
  const isEnvLocal = /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?/i.test(envApi);
  if (envApi && !(isRemoteHost && isEnvLocal)) {
    return envApi.replace(/\/api\/?$/, "").replace(/\/+$/, "");
  }
  if (isRemoteHost) {
    return `${window.location.origin}${BASE_PATH}`;
  }
  return "http://localhost:4000";
}

/** Resolve public static asset paths and uploaded media URLs across dev and production subpath builds. */
export function assetUrl(src?: string | null): string {
  let s = (src || "").trim();
  if (!s) return "";
  if (
    typeof window !== "undefined" &&
    window.location.hostname !== "localhost" &&
    window.location.hostname !== "127.0.0.1" &&
    /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?\//i.test(s)
  ) {
    s = s.replace(/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?/i, "");
  }
  if (
    s.startsWith("http://") ||
    s.startsWith("https://") ||
    s.startsWith("data:") ||
    s.startsWith("blob:")
  ) {
    return s;
  }
  if (s.startsWith("/image_storage/") || s.startsWith("/uploads/") || s.startsWith("/api/")) {
    return `${getBackendOrigin()}${s}`;
  }
  if (BASE_PATH && (s === BASE_PATH || s.startsWith(`${BASE_PATH}/`))) {
    return s;
  }
  if (s.startsWith("/")) {
    return `${BASE_PATH}${s}`;
  }
  return s;
}

const CATEGORY_EMOJI_KEYWORDS: Array<[RegExp, string]> = [
  [/hardware|tool|bolt|screw/i, "🔧"],
  [/build|construct|cement|brick/i, "🧱"],
  [/metal|steel|alumin|iron/i, "⚙️"],
  [/textile|fabric|cotton|garment/i, "🧵"],
  [/pack|carton|box/i, "📦"],
  [/food|process|canned/i, "🥫"],
  [/plumb|pipe|sanit/i, "🚿"],
  [/logis|transport|ship|freight/i, "🚚"],
  [/polymer|chem|plastic|hdpe/i, "🧪"],
  [/electr|cable|wire|switch/i, "⚡"],
  [/dairy|milk|cheese/i, "🥛"],
  [/paint|coat/i, "🎨"],
  [/bev|bottl|juice|drink/i, "🥤"],
  [/bread|loaf/i, "🍞"],
  [/cake|pastry/i, "🍰"],
  [/croissant|savory/i, "🥐"],
  [/cookie|biscuit/i, "🍪"],
  [/donut/i, "🍩"],
  [/coffee|tea/i, "☕"],
];

/** Resolve category/product emoji cleanly, replacing corrupted MySQL '?' placeholders with keyword icons. */
export function resolveCategoryEmoji(icon?: string | null, name?: string, fallback = "📦"): string {
  const ic = (icon || "").trim();
  if (ic && ic !== "📦" && !/[?\uFFFD]/.test(ic) && !ic.startsWith("/") && !ic.startsWith("http")) {
    return ic;
  }
  const label = (name || "").trim();
  const matched = CATEGORY_EMOJI_KEYWORDS.find(([re]) => re.test(label));
  return matched ? matched[1] : fallback;
}
