const BASE_PATH = process.env.NEXT_PUBLIC_BASE_PATH || "";

function getBackendOrigin(): string {
  const envApi = (process.env.NEXT_PUBLIC_API_URL || "").trim();
  if (envApi) return envApi.replace(/\/api\/?$/, "").replace(/\/+$/, "");
  if (
    typeof window !== "undefined" &&
    window.location.hostname !== "localhost" &&
    window.location.hostname !== "127.0.0.1"
  ) {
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
  if (s.startsWith("/image_storage/") || s.startsWith("/uploads/")) {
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
