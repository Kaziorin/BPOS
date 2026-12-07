const BASE_PATH = process.env.NEXT_PUBLIC_BASE_PATH || "";

/** Prefix root-relative public asset paths with the Next.js basePath in production. */
export function assetUrl(src?: string | null): string {
  const s = (src || "").trim();
  if (!s) return "";
  if (
    s.startsWith("http://") ||
    s.startsWith("https://") ||
    s.startsWith("data:") ||
    s.startsWith("blob:")
  ) {
    return s;
  }
  if (BASE_PATH && (s === BASE_PATH || s.startsWith(`${BASE_PATH}/`))) {
    return s;
  }
  if (s.startsWith("/")) {
    return `${BASE_PATH}${s}`;
  }
  return s;
}
