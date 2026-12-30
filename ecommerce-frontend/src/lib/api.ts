import axios from "axios";
import { getBackendOrigin, getStorefrontApiBaseUrl } from "@/lib/assets";
import { getCurrencySymbol } from "@/lib/format";

export const API_BASE_URL = getStorefrontApiBaseUrl();
export const MEDIA_BASE_URL = getBackendOrigin();

/**
 * Resolves active tenant slug from URL parameters, Subdomain, Cookies, or default fallback
 */
export function getTenantSlug(): string {
  if (typeof window === "undefined") {
    return process.env.NEXT_PUBLIC_DEFAULT_TENANT_SLUG || "demo-shop";
  }

  // 1. Check URL query parameters (e.g. ?store=aarong or ?tenant=aarong)
  const params = new URLSearchParams(window.location.search);
  const storeParam = params.get("store") || params.get("tenant");
  if (storeParam) {
    document.cookie = `current_tenant_slug=${encodeURIComponent(storeParam)}; path=/; max-age=604800`;
    return storeParam;
  }

  // 2. Check document cookie set by middleware (unless it's the generic fallback and an SSO token is present)
  const match = document.cookie.match(new RegExp("(^| )current_tenant_slug=([^;]+)"));
  const cookieSlug = match && match[2] ? decodeURIComponent(match[2]) : "";
  if (cookieSlug && cookieSlug !== "demo-shop" && cookieSlug !== "default-store") {
    return cookieSlug;
  }

  // 3. Check logged-in POS SSO token's tenantId before falling back to demo-shop
  try {
    const posToken = localStorage.getItem("modernpos_token");
    if (posToken && posToken.includes(".")) {
      const payload = JSON.parse(atob(posToken.split(".")[1].replace(/-/g, "+").replace(/_/g, "/")));
      if (payload?.tenantId) {
        return String(payload.tenantId);
      }
    }
  } catch {}

  if (cookieSlug) {
    return cookieSlug;
  }

  // 4. Check hostname subdomain (e.g. aarong.bpos.com)
  const host = window.location.hostname;
  if (host && !host.includes("localhost") && !host.startsWith("127.0.0.1")) {
    const parts = host.split(".");
    if (parts.length >= 3) {
      return parts[0] === "www" ? parts[1] : parts[0];
    }
    return host.replace(/^www\./, "");
  }

  // 5. Default fallback
  return process.env.NEXT_PUBLIC_DEFAULT_TENANT_SLUG || "demo-shop";
}

const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    "Content-Type": "application/json",
  },
});

// Interceptor to automatically attach Tenant ID/Slug and Customer JWT Token
api.interceptors.request.use((config) => {
  if (typeof window !== "undefined") {
    config.baseURL = getStorefrontApiBaseUrl();
    // 1. Attach Tenant Identifier
    const tenantSlug = getTenantSlug();
    if (tenantSlug) {
      config.headers["x-tenant-id"] = tenantSlug;
      config.headers["x-tenant-slug"] = tenantSlug;
    }

    // 2. Attach Customer Auth Token if logged in
    const token = localStorage.getItem(`customer_token_${tenantSlug}`) || localStorage.getItem("customer_token");
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
  }
  return config;
});

export interface ProductItem {
  id: string;
  name: string;
  sku?: string;
  barcode?: string;
  productType?: string;
  sellingPrice: number;
  wholesalePrice?: number;
  imageUrl?: string;
  manufacturer?: string;
  description?: string;
  attributes?: Record<string, any>;
  warrantyDays?: number;
  createdAt?: string;
  categoryName?: string;
  categoryId?: string;
  subCategoryId?: string;
  subCategoryName?: string;
  brandId?: string;
  brandName?: string;
  unitName?: string;
  totalStock?: number;
  inStock?: boolean;
  stockQuantity?: number;
  // Pharmacy specific
  dosage?: string;
  genericName?: string;
  strength?: string;
  requiresPrescription?: boolean;
  // Fashion specific
  sizes?: string[];
  colors?: string[];
  // Restaurant specific
  spiceLevel?: number;
  isVegetarian?: boolean;
  calories?: number;
}

export interface StorefrontPromotionItem {
  id: string;
  name: string;
  description?: string;
  type?: string;
  value?: number;
  min_qty?: number;
  minAmount?: number;
  maxDiscount?: number;
  validFrom?: string;
  validTo?: string;
  priority?: number;
  isActive?: boolean;
}

export interface StorefrontCouponItem {
  id: string;
  code: string;
  discountType: string;
  discountValue: number;
  minOrderAmount?: number;
  maxDiscountAmount?: number;
  startDate?: string;
  endDate?: string;
  usageLimit?: number;
  usageCount?: number;
  status?: string;
}

export interface CategoryItem {
  id: string;
  name: string;
  code?: string;
  description?: string;
  parentId?: string;
  productCount?: number;
  subCategories?: CategoryItem[];
}

export interface StoreTenantMeta {
  id: string;
  name: string;
  slug: string;
  businessType: string;
  address?: string;
  phone?: string;
  email?: string;
  currency?: string;
  logoUrl?: string;
  bannerUrl?: string;
  tagline?: string;
  themeColor?: string;
  accentColor?: string;
}

export interface StoreConfig {
  tenant: StoreTenantMeta;
  businessType: string;
  ecommerceEnabled?: boolean;
  settings?: Record<string, any>;
  totalCategories: number;
  totalProducts: number;
  supportedPaymentMethods: string[];
  deliveryMethods: { id: string; name: string; cost: number; eta: string }[];
}

export interface CartItem {
  productId: string;
  name: string;
  price: number;
  qty: number;
  imageUrl?: string;
  sku?: string;
  variant?: string;
  unitName?: string;
  maxStock?: number;
  selectedSize?: string;
  selectedColor?: string;
  selectedDosage?: string;
  notes?: string;
}

export const StorefrontAPI = {
  async getConfig(): Promise<StoreConfig> {
    try {
      const res = await api.get("/config");
      const data = res.data?.data || res.data;
      if (data && data.tenant) {
        return data;
      }
      throw new Error("Invalid config format");
    } catch (e) {
      const currentSlug = getTenantSlug();
      // Graceful fallback for local development or disconnected state
      return {
        tenant: {
          id: currentSlug,
          name: currentSlug.replace(/-/g, " ").replace(/\b\w/g, (c) => c.toUpperCase()) || "SalePay Store",
          slug: currentSlug,
          businessType: "RETAIL",
          phone: "+880 1700-000000",
          email: `contact@${currentSlug}.com`,
          currency: "BDT",
          tagline: "Quality Products with Direct Store Pickup & Superfast Home Delivery",
        },
        businessType: "RETAIL",
        totalCategories: 8,
        totalProducts: 24,
        supportedPaymentMethods: ["COD", "BKASH", "NAGAD", "CARD"],
        deliveryMethods: [
          { id: "STANDARD", name: "Standard Home Delivery", cost: 60, eta: "2-3 Days" },
          { id: "EXPRESS", name: "Express Same-Day Dispatch", cost: 120, eta: "Inside City (24h)" },
          { id: "STORE_PICKUP", name: "Store Pickup (Click & Collect)", cost: 0, eta: "Ready in 2 Hours" },
        ],
      };
    }
  },

  async getCategories(): Promise<CategoryItem[]> {
    try {
      const res = await api.get("/categories");
      return res.data?.data || [];
    } catch (e) {
      return [];
    }
  },

  async getBrands(): Promise<any[]> {
    try {
      const res = await api.get("/brands");
      return res.data?.data || [];
    } catch (e) {
      return [];
    }
  },

  async getPromotions(): Promise<{ promotions: StorefrontPromotionItem[]; coupons: StorefrontCouponItem[] }> {
    try {
      const res = await api.get("/promotions");
      return res.data?.data || { promotions: [], coupons: [] };
    } catch (e) {
      return { promotions: [], coupons: [] };
    }
  },

  async getFeatured(): Promise<{ newArrivals: ProductItem[]; topCategories: any[]; promotions: any[] }> {
    try {
      const res = await api.get("/featured");
      return res.data?.data || { newArrivals: [], topCategories: [], promotions: [] };
    } catch (e) {
      return { newArrivals: [], topCategories: [], promotions: [] };
    }
  },

  async getProducts(params?: {
    search?: string;
    categoryId?: string;
    subCategoryId?: string;
    brandId?: string;
    businessType?: string;
    minPrice?: number;
    maxPrice?: number;
    inStock?: boolean;
    sort?: string;
    page?: number;
    limit?: number;
  }): Promise<{ items: ProductItem[]; total: number; page: number; limit: number; totalPages: number }> {
    try {
      const res = await api.get("/products", { params });
      return res.data?.data || { items: [], total: 0, page: 1, limit: 24, totalPages: 1 };
    } catch (e) {
      return { items: [], total: 0, page: 1, limit: 24, totalPages: 1 };
    }
  },

  async getProductById(id: string): Promise<ProductItem & { relatedProducts?: ProductItem[] }> {
    const res = await api.get(`/products/${id}`);
    return res.data?.data || res.data;
  },

  async checkout(orderData: {
    customerName: string;
    customerPhone: string;
    customerEmail?: string;
    shippingAddress: string;
    paymentMethod: string;
    shippingCost?: number;
    discountTotal?: number;
    taxTotal?: number;
    notes?: string;
    items: { productId: string; qty: number; unitPrice?: number; variant?: string }[];
  }) {
    const res = await api.post("/checkout", orderData);
    return res.data?.data || res.data;
  },

  async trackOrder(orderNo: string, phone?: string) {
    const res = await api.get(`/orders/track/${encodeURIComponent(orderNo)}`, {
      params: { phone },
    });
    return res.data?.data || res.data;
  },

  async uploadImage(file: File): Promise<{ url: string; filename: string; size: number }> {
    const formData = new FormData();
    formData.append("file", file);
    const res = await api.post("/upload-image", formData, {
      headers: { "Content-Type": "multipart/form-data" },
    });
    return res.data?.data || res.data;
  },

  async validateCoupon(code: string, cartTotal: number): Promise<{ valid: boolean; discount: number; message?: string }> {
    try {
      const promotions = await this.getPromotions();
      const upper = code.trim().toUpperCase();
      const match = promotions.coupons?.find((c) => c.code.toUpperCase() === upper && (c.status === "ACTIVE" || !c.status));
      if (!match) {
        return { valid: false, discount: 0, message: "Invalid or expired coupon code" };
      }
      if (match.minOrderAmount && cartTotal < match.minOrderAmount) {
        return { valid: false, discount: 0, message: `Minimum order amount for this coupon is ${getCurrencySymbol()}${match.minOrderAmount}` };
      }
      let discount = 0;
      if (match.discountType === "PERCENTAGE") {
        discount = (cartTotal * match.discountValue) / 100;
        if (match.maxDiscountAmount && discount > match.maxDiscountAmount) {
          discount = match.maxDiscountAmount;
        }
      } else {
        discount = match.discountValue;
      }
      return { valid: true, discount: Math.min(discount, cartTotal), message: `Coupon ${upper} applied successfully!` };
    } catch (e) {
      return { valid: false, discount: 0, message: "Failed to validate coupon" };
    }
  },

  async login(identifier: string, password: string) {
    const res = await api.post("/auth/login", { identifier, password });
    return res.data?.data || res.data;
  },

  async register(data: { name: string; phone: string; email?: string; password: string }) {
    const res = await api.post("/auth/register", data);
    return res.data?.data || res.data;
  },

  async getAccount() {
    const res = await api.get("/account");
    return res.data?.data || res.data;
  },

  async updateProfile(data: {
    name: string;
    phone: string;
    email?: string;
    currentPassword?: string;
    newPassword?: string;
  }) {
    const res = await api.put("/account/profile", data);
    return res.data?.data || res.data;
  },

  async updateAddresses(addresses: Array<{
    id: string;
    label: string;
    recipientName: string;
    phone: string;
    district: string;
    street: string;
    isDefault?: boolean;
  }>) {
    const res = await api.put("/account/addresses", { addresses });
    return res.data?.data || res.data;
  },

  async cancelOrder(orderId: string) {
    const res = await api.post(`/orders/${encodeURIComponent(orderId)}/cancel`);
    return res.data?.data || res.data;
  },

  async getReviews(productId?: string) {
    const res = await api.get("/reviews", {
      params: productId ? { productId } : undefined,
    });
    return res.data?.data || res.data || [];
  },

  async submitReview(payload: {
    name: string;
    role?: string;
    rating: number;
    comment: string;
    productId?: string;
    productName?: string;
  }) {
    const res = await api.post("/reviews", payload);
    return res.data?.data || res.data;
  },
};

export default api;
