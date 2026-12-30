"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { DollarSign, ShoppingBag, Clock, Package } from "lucide-react";
import AdminShell from "@/components/admin/AdminShell";
import FormSelect from "@/components/ui/FormSelect";
import {
  AdminOverviewData,
  ORDER_STATUSES,
  fetchAdminOverview,
  updateAdminOrderStatus,
} from "@/lib/adminApi";
import toast from "react-hot-toast";
import { getCurrencySymbol } from "@/lib/format";

export default function AdminDashboardPage() {
  const [data, setData] = useState<AdminOverviewData | null>(null);
  const [loading, setLoading] = useState(true);
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    try {
      setData(await fetchAdminOverview());
    } catch {
      toast.error("Failed to load dashboard");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleStatusChange = async (orderId: string, nextStatus: string) => {
    setUpdatingId(orderId);
    try {
      await updateAdminOrderStatus(orderId, nextStatus);
      setData((prev) =>
        prev
          ? {
              ...prev,
              orders: prev.orders.map((o) => (o.id === orderId ? { ...o, status: nextStatus } : o)),
            }
          : prev
      );
      toast.success(`Order updated to ${nextStatus.toLowerCase()}`);
    } catch {
      toast.error("Failed to update status");
    } finally {
      setUpdatingId(null);
    }
  };

  const stats = data?.stats;
  const orders = data?.orders || [];

  return (
    <AdminShell
      title="Dashboard"
      tenantName={data?.tenant?.name}
      tenantSlug={data?.tenant?.slug}
      counts={{
        orders: stats?.totalOrders,
        products: stats?.totalProducts,
        customers: stats?.totalCustomers,
        inquiries: stats?.totalInquiries,
      }}
      loading={loading}
      onRefresh={load}
    >
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-white rounded-2xl border border-orange-200/80 p-5 flex items-center justify-between shadow-xs">
          <div>
            <span className="text-xs font-medium !text-stone-500">Online Revenue</span>
            <p className="text-2xl font-bold !text-stone-800 tabular-nums mt-1">
              {getCurrencySymbol()}{(stats?.totalRevenue || 0).toLocaleString()}
            </p>
          </div>
          <span className="w-11 h-11 rounded-2xl bg-[#FFF1E0] text-orange-600 flex items-center justify-center">
            <DollarSign className="w-5 h-5" />
          </span>
        </div>

        <div className="bg-white rounded-2xl border border-orange-200/80 p-5 flex items-center justify-between shadow-xs">
          <div>
            <span className="text-xs font-medium !text-stone-500">Website Orders</span>
            <p className="text-2xl font-bold !text-stone-800 tabular-nums mt-1">
              {stats?.totalOrders || 0}
            </p>
          </div>
          <span className="w-11 h-11 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
            <ShoppingBag className="w-5 h-5" />
          </span>
        </div>

        <div className="bg-white rounded-2xl border border-orange-200/80 p-5 flex items-center justify-between shadow-xs">
          <div>
            <span className="text-xs font-medium !text-stone-500">Active Orders</span>
            <p className="text-2xl font-bold text-orange-600 tabular-nums mt-1">
              {stats?.activeOrders || 0}
            </p>
          </div>
          <span className="w-11 h-11 rounded-2xl bg-amber-50 text-amber-600 flex items-center justify-center">
            <Clock className="w-5 h-5" />
          </span>
        </div>

        <div className="bg-white rounded-2xl border border-orange-200/80 p-5 flex items-center justify-between shadow-xs">
          <div>
            <span className="text-xs font-medium !text-stone-500">Synced POS Products</span>
            <p className="text-2xl font-bold !text-stone-800 tabular-nums mt-1">
              {stats?.totalProducts || 0}
            </p>
          </div>
          <span className="w-11 h-11 rounded-2xl bg-[#FAF5EE] text-orange-600 flex items-center justify-center">
            <Package className="w-5 h-5" />
          </span>
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-orange-200/80 shadow-xs overflow-hidden">
        <div className="px-5 py-4 border-b border-orange-100 flex items-center justify-between">
          <h2 className="text-sm sm:text-base font-bold !text-stone-800">Recent Website Orders</h2>
          <Link href="/admin/orders" className="text-xs font-semibold text-orange-600 hover:underline">
            View all orders &rarr;
          </Link>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-[#FAF5EE] border-b border-orange-100 text-[11px] font-semibold !text-stone-600">
                <th className="py-3 pl-5 pr-4">Order ID</th>
                <th className="py-3 px-4">Customer</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 pl-4 pr-5 text-right">Total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-orange-100">
              {orders.slice(0, 6).map((ord) => (
                <tr key={ord.id} className="hover:bg-[#FAF8F5]">
                  <td className="py-3.5 pl-5 pr-4 font-mono font-bold !text-stone-800">#{ord.orderNo}</td>
                  <td className="py-3.5 px-4 !text-stone-700">
                    {ord.customerName || "Customer"}
                    {ord.customerPhone ? <span className="text-stone-400 ml-1.5">({ord.customerPhone})</span> : null}
                  </td>
                  <td className="py-3.5 px-4">
                    <FormSelect
                      variant="pill"
                      ariaLabel={`Change status for order ${ord.orderNo}`}
                      value={(ord.status || "PENDING").toUpperCase()}
                      disabled={updatingId === ord.id}
                      onChange={(val) => handleStatusChange(ord.id, val)}
                      pillClassName="bg-[#FFF1E0] border-orange-200 text-orange-700"
                      options={ORDER_STATUSES.map((st) => ({
                        value: st,
                        label: st.charAt(0) + st.slice(1).toLowerCase(),
                      }))}
                    />
                  </td>
                  <td className="py-3.5 pl-4 pr-5 text-right font-bold text-orange-600 tabular-nums">
                    {getCurrencySymbol()}{(ord.total || 0).toLocaleString()}
                  </td>
                </tr>
              ))}
              {orders.length === 0 && (
                <tr>
                  <td colSpan={4} className="py-8 text-center !text-stone-500">
                    No website orders yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </AdminShell>
  );
}
