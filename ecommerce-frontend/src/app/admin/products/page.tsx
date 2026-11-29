"use client";

import React, { useEffect, useState } from "react";
import { Store, ExternalLink } from "lucide-react";
import AdminShell from "@/components/admin/AdminShell";
import { AdminOverviewData, fetchAdminOverview } from "@/lib/adminApi";
import toast from "react-hot-toast";

const POS_APP_URL = process.env.NEXT_PUBLIC_POS_URL || "http://localhost:3000";

export default function AdminProductsPage() {
  const [data, setData] = useState<AdminOverviewData | null>(null);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    try {
      setData(await fetchAdminOverview());
    } catch {
      toast.error("Failed to load POS catalog");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const products = data?.products || [];
  const stats = data?.stats;

  return (
    <AdminShell
      title="POS Catalog (Synced)"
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
        <div className="px-5 py-4 border-b border-orange-100 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-sm sm:text-base font-bold !text-stone-800">
              POS Catalog ({products.length} synced)
            </h2>
            <p className="text-xs !text-stone-500">
              Products, stock, and pricing sync automatically from your POS inventory.
            </p>
          </div>
          <a
            href={`${POS_APP_URL}/products`}
            target="_blank"
            rel="noopener noreferrer"
            className="h-9 px-3.5 rounded-xl bg-orange-600 hover:bg-orange-700 !text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors"
          >
            <Store className="w-3.5 h-3.5" />
            <span>Manage Products in POS</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-[#FAF5EE] border-b border-orange-100 text-[11px] font-semibold !text-stone-600">
                <th className="py-3 pl-5 pr-4">Product</th>
                <th className="py-3 px-4">SKU</th>
                <th className="py-3 px-4">Category</th>
                <th className="py-3 px-4 text-right">POS Stock</th>
                <th className="py-3 pl-4 pr-5 text-right">Price</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-orange-100">
              {products.map((p) => (
                <tr key={p.id} className="hover:bg-[#FAF8F5]">
                  <td className="py-3.5 pl-5 pr-4 font-semibold !text-stone-800">{p.name}</td>
                  <td className="py-3.5 px-4 font-mono !text-stone-500">{p.sku || "-"}</td>
                  <td className="py-3.5 px-4 !text-stone-600">{p.categoryName || "General"}</td>
                  <td className="py-3.5 px-4 text-right tabular-nums !text-stone-700">
                    {Number(p.totalStock || 0)}
                  </td>
                  <td className="py-3.5 pl-4 pr-5 text-right font-bold text-orange-600 tabular-nums">
                    ৳{Number(p.sellingPrice || 0).toLocaleString()}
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
