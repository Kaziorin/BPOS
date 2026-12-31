import axios, { AxiosError } from "axios";

export const TENANT_STORAGE_KEY = "blueoceans_tenant";

export interface StoredTenant {
  id: string;
  slug: string;
  name: string;
}

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

function getApiUrl(): string {
  const envUrl = (process.env.NEXT_PUBLIC_API_URL || "").trim();
  if (!envUrl) return "";
  if (
    typeof window !== "undefined" &&
    window.location.hostname !== "localhost" &&
    window.location.hostname !== "127.0.0.1" &&
    /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?/i.test(envUrl)
  ) {
    return "";
  }
  return envUrl.replace(/\/api\/?$/, "");
}

export const API_URL = getApiUrl();

export const axiosClient = axios.create({
  baseURL: API_URL || undefined,
  headers: { "Content-Type": "application/json" },
});


/**
 * Normalize a frontend path to the Python backend's real route space.
 * The frontend was originally written against the TS-era server which accepted
 * bare paths (`/products`, `/customers`, …). The Python API mounts every
 * resource at `/api/v1/*` (auth is the lone exception at `/api/auth/login`).
 *
 *  "/products"            → "/api/v1/products"
 *  "/auth/login"          → "/api/auth/login"   (no v1 on auth)
 *  "/v1/products?limit=1" → "/api/v1/products?limit=1"
 *  "/api/v1/..."          → unchanged
 */
export function normalizeApiPath(path: string): string {
  if (path.startsWith("/api/")) return path;
  if (path.startsWith("/v1/")) return `/api${path}`;
  if (path.startsWith("/auth/")) return `/api${path}`;
  return `/api/v1${path}`;
}

axiosClient.interceptors.request.use((config) => {
  if (config.url) config.url = normalizeApiPath(config.url);
  if (typeof window !== "undefined") {
    const token = localStorage.getItem("modernpos_token");
    if (token) config.headers.Authorization = `Bearer ${token}`;
    // Tenant identity for /api/v1/* endpoints — comes from DB-backed login selection.
    const raw = localStorage.getItem(TENANT_STORAGE_KEY);
    if (raw) {
      try {
        const tenant: StoredTenant = JSON.parse(raw);
        config.headers["x-tenant-id"] = tenant.slug || tenant.id;
      } catch {
        /* ignore malformed stored tenant */
      }
    }
  }
  return config;
});

axiosClient.interceptors.response.use(
  (res) => res,
  (error: AxiosError<{ error?: string; detail?: string; message?: string }>) => {
    const status = error.response?.status ?? 0;
    const serverData = error.response?.data;
    const serverMsg =
      typeof serverData === "object" && serverData !== null
        ? serverData.detail || serverData.error || serverData.message
        : undefined;
    let message = serverMsg || error.message || "Something went wrong";

    if (status >= 500 && !serverMsg && error.config?.url) {
      message = `${message} (${error.config.url})`;
    }

    if (status === 401 && typeof window !== "undefined") {
      const isLoginOrRegister =
        error.config?.url?.includes("/auth/login") || error.config?.url?.includes("/auth/register");
      if (!isLoginOrRegister) {
        localStorage.removeItem("modernpos_token");
        localStorage.removeItem("modernpos_user");
        localStorage.removeItem("modernpos_subscription");
        localStorage.removeItem(TENANT_STORAGE_KEY);
        if (
          !window.location.pathname.includes("/login") &&
          !window.location.pathname.includes("/register")
        ) {
          const basePath = process.env.NEXT_PUBLIC_BASE_PATH || "";
          window.location.href = `${basePath}/login`;
        }
      }
    }

    if (error.code === "ERR_NETWORK" || (!error.response && message === "Network Error")) {
      const target = error.config?.url || "API";
      message = `Network Error: Failed to connect to ${target}. Please verify the backend service is running.`;
    }
    return Promise.reject(new ApiError(message, status));
  }
);

export const api = {
  get: <T>(path: string, config?: any) => axiosClient.get<T>(path, config).then((res) => res.data),
  post: <T>(path: string, body?: unknown, config?: any) => axiosClient.post<T>(path, body, config).then((res) => res.data),
  put: <T>(path: string, body?: unknown, config?: any) => axiosClient.put<T>(path, body, config).then((res) => res.data),
  patch: <T>(path: string, body?: unknown, config?: any) => axiosClient.patch<T>(path, body, config).then((res) => res.data),
  del: <T>(path: string, config?: any) => axiosClient.delete<T>(path, config).then((res) => res.data),
  delete: <T>(path: string, config?: any) => axiosClient.delete<T>(path, config).then((res) => res.data),
};
