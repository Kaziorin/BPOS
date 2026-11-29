"use client";

import React, { useEffect, useState } from "react";
import AdminShell from "@/components/admin/AdminShell";
import { AdminOverviewData, fetchAdminOverview } from "@/lib/adminApi";
import toast from "react-hot-toast";

export default function AdminInquiriesPage() {
  const [data, setData] = useState<AdminOverviewData | null>(null);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    try {
      setData(await fetchAdminOverview());
    } catch {
      toast.error("Failed to load inquiries");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const inquiries = data?.inquiries || [];
  const stats = data?.stats;

  return (
    <AdminShell
      title="Inquiries"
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
            Customer Inquiries ({inquiries.length})
          </h2>
        </div>
        {inquiries.length === 0 ? (
          <div className="p-10 text-center text-xs sm:text-sm !text-stone-500">
            No contact inquiries received yet.
          </div>
        ) : (
          <div className="divide-y divide-orange-100">
            {inquiries.map((inq) => (
              <div key={inq.id} className="p-5 space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs sm:text-sm font-bold !text-stone-800">
                    {inq.name} &middot; <span className="text-orange-600">{inq.phone}</span>
                  </span>
                  <span className="text-[11px] !text-stone-400">
                    {inq.createdAt ? new Date(inq.createdAt).toLocaleString() : ""}
                  </span>
                </div>
                {inq.email && <p className="text-xs !text-stone-500">{inq.email}</p>}
                <p className="text-xs sm:text-sm !text-stone-700 leading-relaxed">{inq.message}</p>
              </div>
            ))}
          </div>
        )}
      </div>
    </AdminShell>
  );
}
