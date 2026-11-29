"use client";

import React, { useEffect, useState } from "react";
import AdminShell from "@/components/admin/AdminShell";
import { AdminOverviewData, fetchAdminOverview } from "@/lib/adminApi";
import toast from "react-hot-toast";

export default function AdminCustomersPage() {
  const [data, setData] = useState<AdminOverviewData | null>(null);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    try {
      setData(await fetchAdminOverview());
    } catch {
      toast.error("Failed to load customers");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const customers = data?.customers || [];
  const stats = data?.stats;

  return (
    <AdminShell
      title="Customers"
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
      <div className="bg-white rounded-2xl border border-orange-200/80 shadow-xs overflow-hidden">
        <div className="px-5 py-4 border-b border-orange-100">
          <h2 className="text-sm sm:text-base font-bold !text-stone-800">
            Customers ({customers.length})
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-[#FAF5EE] border-b border-orange-100 text-[11px] font-semibold !text-stone-600">
                <th className="py-3 pl-5 pr-4">Name</th>
                <th className="py-3 px-4">Phone</th>
                <th className="py-3 px-4">Email</th>
                <th className="py-3 pl-4 pr-5 text-right">Website Orders</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-orange-100">
              {customers.map((c) => (
                <tr key={c.id} className="hover:bg-[#FAF8F5]">
                  <td className="py-3.5 pl-5 pr-4 font-semibold !text-stone-800">{c.name}</td>
                  <td className="py-3.5 px-4 !text-stone-600">{c.phone || "-"}</td>
                  <td className="py-3.5 px-4 !text-stone-600">{c.email || "-"}</td>
                  <td className="py-3.5 pl-4 pr-5 text-right font-bold text-orange-600 tabular-nums">
                    {Number(c.orderCount || 0)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </AdminShell>
  );
}
