const BASE_PATH = process.env.NEXT_PUBLIC_BASE_PATH || "";

function isRemoteHost(): boolean {
  return (
    typeof window !== "undefined" &&
    window.location.hostname !== "localhost" &&
    window.location.hostname !== "127.0.0.1"
  );
}

function isLocalOriginUrl(u: string): boolean {
  return /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?(\/|$)/i.test(u);
}

/** Resolve runtime backend origin (without /api) for media assets and Auth SSO calls. */
export function getBackendOrigin(): string {
  const envMedia = (process.env.NEXT_PUBLIC_MEDIA_URL || "").trim();
  const envApi = (process.env.NEXT_PUBLIC_API_URL || "").trim();
  const remote = isRemoteHost();

  if (envMedia && !(remote && isLocalOriginUrl(envMedia))) {
    return envMedia.replace(/\/+$/, "");
  }
  if (envApi && !(remote && isLocalOriginUrl(envApi))) {
    return envApi
      .replace(/\/api\/v1\/storefront\/?$/, "")
      .replace(/\/api\/?$/, "")
      .replace(/\/+$/, "");
  }
  if (remote) {
    const mount = BASE_PATH.startsWith("/enterprice-pos") ? "/enterprice-pos" : BASE_PATH;
    return `${window.location.origin}${mount}`;
  }
  return "http://localhost:4000";
}

/** Resolve runtime storefront API base URL without freezing SSR localhost values on remote browsers. */
export function getStorefrontApiBaseUrl(): string {
  const envApi = (process.env.NEXT_PUBLIC_API_URL || "").trim();
  const remote = isRemoteHost();
  if (envApi && !(remote && isLocalOriginUrl(envApi))) {
    return envApi.replace(/\/+$/, "");
  }
  if (remote) {
    const mount = BASE_PATH.startsWith("/enterprice-pos") ? "/enterprice-pos" : BASE_PATH;
    return `${window.location.origin}${mount}/api/v1/storefront`;
  }
  return "http://localhost:4000/api/v1/storefront";
}

/** Resolve runtime POS web app URL (used for Admin -> POS Products link). */
export function getPosAppUrl(): string {
  const envPos = (process.env.NEXT_PUBLIC_POS_URL || "").trim();
  const remote = isRemoteHost();
  if (envPos && !(remote && isLocalOriginUrl(envPos))) {
    return envPos.replace(/\/+$/, "");
  }
  if (remote) {
    return `${window.location.origin}/enterprice-pos`;
  }
  return "http://localhost:3000";
}

/** Resolve static subpath assets and uploaded media URLs across dev and production subpath builds. */
export function storeAssetUrl(src?: string | null): string {
  let s = (src || "").trim();
  if (!s) return "";
  if (isRemoteHost() && isLocalOriginUrl(s)) {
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
