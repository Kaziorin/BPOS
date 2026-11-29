import axios from "axios";
import { API_BASE_URL, getTenantSlug } from "@/lib/api";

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
  const res = await axios.get(`${API_BASE_URL}/admin/overview`, {
    headers: adminHeaders(),
  });
  return res.data?.data || res.data;
}

export async function updateAdminOrderStatus(orderId: string, status: string) {
  const res = await axios.put(
    `${API_BASE_URL}/admin/orders/${orderId}/status`,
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
  const res = await axios.get(`${API_BASE_URL}/admin/orders`, {
    params,
    headers: adminHeaders(),
  });
  return res.data?.data || res.data;
}

export async function deleteAdminOrder(orderId: string) {
  const res = await axios.delete(`${API_BASE_URL}/admin/orders/${orderId}`, {
    headers: adminHeaders(),
  });
  return res.data?.data || res.data;
}

export async function updateAdminStoreSettings(payload: {
  name: string;
  contactPhone: string;
  contactEmail: string;
}) {
  const res = await axios.put(`${API_BASE_URL}/admin/store-settings`, payload, {
    headers: adminHeaders(),
  });
  return res.data?.data || res.data;
}
