import axios from "axios";
import { getTenantSlug } from "@/lib/api";
import { getStorefrontApiBaseUrl } from "@/lib/assets";

export interface AdminOverviewData {
  tenant: {
    id: string;
    name: string;
    slug: string;
    businessType: string;
    contactPhone: string;
    contactEmail: string;
  };
  stats: {
    totalOrders: number;
    activeOrders: number;
    totalRevenue: number;
    totalProducts: number;
    totalCustomers: number;
    totalInquiries: number;
  };
  orders: any[];
  products: any[];
  customers: any[];
  inquiries: any[];
}

export const ORDER_STATUSES = [
  "PENDING",
  "CONFIRMED",
  "PROCESSING",
  "SHIPPED",
  "DELIVERED",
  "CANCELLED",
];

function adminHeaders() {
  const token =
    typeof window !== "undefined" ? localStorage.getItem("modernpos_token") : null;
  const slug = getTenantSlug();
  return {
    Authorization: `Bearer ${token || ""}`,
    "x-tenant-id": slug,
    "x-tenant-slug": slug,
  };
}

export async function fetchAdminOverview(): Promise<AdminOverviewData> {
  const res = await axios.get(`${getStorefrontApiBaseUrl()}/admin/overview`, {
    headers: adminHeaders(),
  });
  return res.data?.data || res.data;
}

export async function updateAdminOrderStatus(orderId: string, status: string) {
  const res = await axios.put(
    `${getStorefrontApiBaseUrl()}/admin/orders/${orderId}/status`,
    { status },
    { headers: adminHeaders() }
  );
  return res.data?.data || res.data;
}

export async function fetchAdminOrders(params: {
  search?: string;
  status?: string;
  sort?: string;
  page?: number;
  limit?: number;
}): Promise<{
  items: any[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}> {
  const res = await axios.get(`${getStorefrontApiBaseUrl()}/admin/orders`, {
    params,
    headers: adminHeaders(),
  });
  return res.data?.data || res.data;
}

export async function deleteAdminOrder(orderId: string) {
  const res = await axios.delete(`${getStorefrontApiBaseUrl()}/admin/orders/${orderId}`, {
    headers: adminHeaders(),
  });
  return res.data?.data || res.data;
}

export async function fetchAdminProducts(params: {
  search?: string;
  categoryId?: string;
  sort?: string;
  page?: number;
  limit?: number;
}): Promise<{
  items: any[];
  categories: Array<{ id: string; name: string }>;
  brands: Array<{ id: string; name: string }>;
  units: Array<{ id: string; name: string }>;
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}> {
  const res = await axios.get(`${getStorefrontApiBaseUrl()}/admin/products`, {
    params,
    headers: adminHeaders(),
  });
  return res.data?.data || res.data;
}

export interface AdminProductPayload {
  name: string;
  sku?: string;
  barcode?: string;
  productType?: string;
  costPrice?: number;
  sellingPrice: number;
  wholesalePrice?: number | null;
  categoryId?: string;
  brandId?: string;
  unitId?: string;
  manufacturer?: string;
  taxRate?: number;
  warrantyDays?: number | null;
  reorderPoint?: number | null;
  initialStock?: number;
  imageUrl?: string;
  description?: string;
  status?: string;
}

export async function createAdminProduct(payload: AdminProductPayload) {
  const res = await axios.post(`${getStorefrontApiBaseUrl()}/admin/products`, payload, {
    headers: adminHeaders(),
  });
  return res.data?.data || res.data;
}

export async function updateAdminProduct(productId: string, payload: AdminProductPayload) {
  const res = await axios.put(`${getStorefrontApiBaseUrl()}/admin/products/${productId}`, payload, {
    headers: adminHeaders(),
  });
  return res.data?.data || res.data;
}

export async function deleteAdminProduct(productId: string) {
  const res = await axios.delete(`${getStorefrontApiBaseUrl()}/admin/products/${productId}`, {
    headers: adminHeaders(),
  });
  return res.data?.data || res.data;
}

export async function fetchAdminCustomers(params: {
  search?: string;
  filter?: string;
  sort?: string;
  page?: number;
  limit?: number;
}): Promise<{
  items: any[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}> {
  const res = await axios.get(`${getStorefrontApiBaseUrl()}/admin/customers`, {
    params,
    headers: adminHeaders(),
  });
  return res.data?.data || res.data;
}

export interface AdminCustomerPayload {
  name: string;
  phone: string;
  email?: string;
  address?: string;
  city?: string;
  password?: string;
  status?: string;
}

export async function createAdminCustomer(payload: AdminCustomerPayload) {
  const res = await axios.post(`${getStorefrontApiBaseUrl()}/admin/customers`, payload, {
    headers: adminHeaders(),
  });
  return res.data?.data || res.data;
}

export async function updateAdminCustomer(customerId: string, payload: AdminCustomerPayload) {
  const res = await axios.put(`${getStorefrontApiBaseUrl()}/admin/customers/${customerId}`, payload, {
    headers: adminHeaders(),
  });
  return res.data?.data || res.data;
}

export async function updateAdminCustomerStatus(customerId: string, status: "ACTIVE" | "INACTIVE") {
  const res = await axios.patch(
    `${getStorefrontApiBaseUrl()}/admin/customers/${customerId}/status`,
    { status },
    { headers: adminHeaders() }
  );
  return res.data?.data || res.data;
}

export async function fetchAdminInquiries(params: {
  search?: string;
  sort?: string;
  page?: number;
  limit?: number;
}): Promise<{
  items: any[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}> {
  const res = await axios.get(`${getStorefrontApiBaseUrl()}/admin/inquiries`, {
    params,
    headers: adminHeaders(),
  });
  return res.data?.data || res.data;
}

export async function deleteAdminInquiry(inquiryId: string) {
  const res = await axios.delete(`${getStorefrontApiBaseUrl()}/admin/inquiries/${inquiryId}`, {
    headers: adminHeaders(),
  });
  return res.data?.data || res.data;
}

export interface DeliveryMethodSetting {
  id: string;
  name: string;
  cost: number;
  eta?: string;
}

export interface AdminStoreSettingsData {
  name: string;
  slug?: string;
  contactPhone: string;
  contactEmail: string;
  logoUrl: string;
  deliveryMethods: DeliveryMethodSetting[];
  cancelWindowMinutes: number;
}

export async function fetchAdminStoreSettings(): Promise<AdminStoreSettingsData> {
  const res = await axios.get(`${getStorefrontApiBaseUrl()}/admin/store-settings`, {
    headers: adminHeaders(),
  });
  return res.data?.data || res.data;
}

export async function updateAdminStoreSettings(payload: {
  name: string;
  contactPhone: string;
  contactEmail: string;
  logoUrl?: string;
  deliveryMethods?: DeliveryMethodSetting[];
  cancelWindowMinutes?: number;
}) {
  const res = await axios.put(`${getStorefrontApiBaseUrl()}/admin/store-settings`, payload, {
    headers: adminHeaders(),
  });
  return res.data?.data || res.data;
}

export interface AdminReviewItem {
  id: string;
  name: string;
  role?: string;
  rating: number;
  comment: string;
  productId?: string | null;
  productName?: string | null;
  status: "PENDING" | "APPROVED" | "REJECTED";
  createdAt?: string;
}

export async function fetchAdminReviews(params?: {
  search?: string;
  status?: string;
  sort?: string;
  page?: number;
  limit?: number;
}): Promise<{
  items: AdminReviewItem[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}> {
  const res = await axios.get(`${getStorefrontApiBaseUrl()}/admin/reviews`, {
    params,
    headers: adminHeaders(),
  });
  return res.data?.data || res.data;
}

export async function createAdminReview(payload: {
  name: string;
  role?: string;
  rating: number;
  comment: string;
  status?: "PENDING" | "APPROVED" | "REJECTED";
}) {
  const res = await axios.post(`${getStorefrontApiBaseUrl()}/admin/reviews`, payload, {
    headers: adminHeaders(),
  });
  return res.data?.data || res.data;
}

export async function updateAdminReview(
  reviewId: string,
  payload: Partial<{
    status: "PENDING" | "APPROVED" | "REJECTED";
    name: string;
    role: string;
    rating: number;
    comment: string;
  }>
) {
  const res = await axios.patch(`${getStorefrontApiBaseUrl()}/admin/reviews/${reviewId}`, payload, {
    headers: adminHeaders(),
  });
  return res.data?.data || res.data;
}

export async function deleteAdminReview(reviewId: string) {
  const res = await axios.delete(`${getStorefrontApiBaseUrl()}/admin/reviews/${reviewId}`, {
    headers: adminHeaders(),
  });
  return res.data?.data || res.data;
}

export interface AdminReportsData {
  summary: {
    totalRevenue: number;
    totalOrders: number;
    activeOrders: number;
    cancelledOrders: number;
    cancelledValue: number;
    avgOrderValue: number;
    uniqueCustomers: number;
  };
  dailySales: Array<{ date: string; orders: number; revenue: number; cancelled: number }>;
  statusBreakdown: Array<{ status: string; count: number; total: number }>;
  productSales: Array<{ productId: string; productName: string; unitsSold: number; revenue: number }>;
  topCustomers: Array<{ name: string; phone: string; email: string; ordersCount: number; totalSpent: number }>;
}

export async function fetchAdminReports(params?: {
  fromDate?: string;
  toDate?: string;
}): Promise<AdminReportsData> {
  const res = await axios.get(`${getStorefrontApiBaseUrl()}/admin/reports`, {
    params,
    headers: adminHeaders(),
  });
  return res.data?.data || res.data;
}
