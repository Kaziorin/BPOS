"use client";

import React, { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  TrendingUp,
  ShoppingBag,
  Package,
  Users,
  RotateCcw,
  Printer,
} from "lucide-react";
import AdminShell from "@/components/admin/AdminShell";
import DataTable, { TableColumn } from "@/components/ui/DataTable";
import FormInput from "@/components/ui/FormInput";
import { AdminReportsData, fetchAdminReports } from "@/lib/adminApi";
import toast from "react-hot-toast";

type ReportTab = "sales" | "orders" | "products" | "customers";

function ReportsContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const tabParam = (searchParams.get("tab") || "sales") as ReportTab;
  const activeTab: ReportTab = ["sales", "orders", "products", "customers"].includes(tabParam)
    ? tabParam
    : "sales";

  const [data, setData] = useState<AdminReportsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");

  const loadReports = async () => {
    setLoading(true);
    try {
      const res = await fetchAdminReports({
        fromDate: fromDate || undefined,
        toDate: toDate || undefined,
      });
      setData(res);
    } catch {
      toast.error("Failed to load reports");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadReports();
  }, [fromDate, toDate]);

  const switchTab = (tab: ReportTab) => {
    router.replace(`/admin/reports?tab=${tab}`, { scroll: false });
  };

  const summary = data?.summary || {
    totalRevenue: 0,
    totalOrders: 0,
    activeOrders: 0,
    cancelledOrders: 0,
    cancelledValue: 0,
    avgOrderValue: 0,
    uniqueCustomers: 0,
  };

  const salesColumns: TableColumn<AdminReportsData["dailySales"][number]>[] = [
    { key: "date", header: "Date", className: "font-mono font-semibold !text-stone-800", render: (r) => r.date },
    { key: "orders", header: "Total Orders", align: "center", className: "tabular-nums", render: (r) => r.orders },
    { key: "cancelled", header: "Cancelled", align: "center", className: "tabular-nums text-rose-600", render: (r) => r.cancelled },
    {
      key: "revenue",
      header: "Net Revenue",
      align: "right",
      className: "font-bold text-orange-600 tabular-nums",
      render: (r) => `৳${Number(r.revenue || 0).toLocaleString()}`,
    },
  ];

  const orderStatusColumns: TableColumn<AdminReportsData["statusBreakdown"][number]>[] = [
    {
      key: "status",
      header: "Order Status",
      render: (r) => (
        <span className="px-2.5 py-0.5 rounded-full bg-[#FFF1E0] border border-orange-200 text-orange-700 text-[11px] font-bold">
          {r.status}
        </span>
      ),
    },
    { key: "count", header: "Orders Count", align: "center", className: "font-semibold tabular-nums", render: (r) => r.count },
    {
      key: "total",
      header: "Total Value",
      align: "right",
      className: "font-bold text-orange-600 tabular-nums",
      render: (r) => `৳${Number(r.total || 0).toLocaleString()}`,
    },
  ];

  const productColumns: TableColumn<AdminReportsData["productSales"][number]>[] = [
    { key: "productName", header: "Product Name", className: "font-semibold !text-stone-800", render: (r) => r.productName },
    { key: "unitsSold", header: "Units Sold", align: "center", className: "font-semibold tabular-nums", render: (r) => r.unitsSold },
    {
      key: "revenue",
      header: "Total Revenue",
      align: "right",
      className: "font-bold text-orange-600 tabular-nums",
      render: (r) => `৳${Number(r.revenue || 0).toLocaleString()}`,
    },
  ];

  const customerColumns: TableColumn<AdminReportsData["topCustomers"][number]>[] = [
    { key: "name", header: "Customer Name", className: "font-semibold !text-stone-800", render: (r) => r.name },
    { key: "phone", header: "Phone", className: "!text-stone-600", render: (r) => r.phone },
    { key: "email", header: "Email", className: "!text-stone-500", render: (r) => r.email },
    { key: "ordersCount", header: "Orders", align: "center", className: "font-semibold tabular-nums", render: (r) => r.ordersCount },
    {
      key: "totalSpent",
      header: "Total Spent",
      align: "right",
      className: "font-bold text-orange-600 tabular-nums",
      render: (r) => `৳${Number(r.totalSpent || 0).toLocaleString()}`,
    },
  ];

  const tabs: Array<{ id: ReportTab; label: string; icon: React.ReactNode }> = [
    { id: "sales", label: "Sales Report", icon: <TrendingUp className="w-4 h-4" /> },
    { id: "orders", label: "Orders Report", icon: <ShoppingBag className="w-4 h-4" /> },
    { id: "products", label: "Product Sales", icon: <Package className="w-4 h-4" /> },
    { id: "customers", label: "Customer Report", icon: <Users className="w-4 h-4" /> },
  ];

  return (
    <AdminShell title="Store Reports" loading={loading} onRefresh={loadReports}>
      {/* Sub-Report Tabs + Date Filter */}
      <div className="bg-white rounded-2xl border border-orange-200/80 shadow-xs p-4 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-2">
            {tabs.map((t) => {
              const active = activeTab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => switchTab(t.id)}
                  className={`h-9 px-3.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                    active
                      ? "bg-orange-600 !text-white shadow-xs"
                      : "bg-[#FAF5EE] border border-orange-200/80 !text-stone-700 hover:bg-[#FFF1E0]"
                  }`}
                >
                  {t.icon}
                  <span>{t.label}</span>
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="w-36">
              <FormInput
                type="date"
                value={fromDate}
                onChange={(e) => setFromDate(e.target.value)}
                aria-label="From Date"
                className="!h-9"
              />
            </div>
            <span className="text-xs !text-stone-400">to</span>
            <div className="w-36">
              <FormInput
                type="date"
                value={toDate}
                onChange={(e) => setToDate(e.target.value)}
                aria-label="To Date"
                className="!h-9"
              />
            </div>
            {(fromDate || toDate) && (
              <button
                type="button"
                onClick={() => {
                  setFromDate("");
                  setToDate("");
                }}
                className="h-9 px-3 rounded-xl border border-orange-200 bg-[#FAF5EE] text-xs font-semibold text-orange-700 inline-flex items-center gap-1 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => window.print()}
              className="h-9 px-3.5 rounded-xl bg-stone-900 hover:bg-stone-800 !text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Print</span>
            </button>
          </div>
        </div>

        {/* Summary KPI Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 pt-1">
          <div className="p-4 rounded-xl bg-[#FAF5EE] border border-orange-200/70">
            <p className="text-[11px] font-semibold !text-stone-500">Net Revenue</p>
            <p className="text-lg sm:text-xl font-bold text-orange-600 tabular-nums mt-1">
              ৳{summary.totalRevenue.toLocaleString()}
            </p>
          </div>
          <div className="p-4 rounded-xl bg-[#FAF5EE] border border-orange-200/70">
            <p className="text-[11px] font-semibold !text-stone-500">Total Orders</p>
            <p className="text-lg sm:text-xl font-bold !text-stone-900 tabular-nums mt-1">
              {summary.totalOrders} <span className="text-xs font-normal text-rose-600">({summary.cancelledOrders} cancelled)</span>
            </p>
          </div>
          <div className="p-4 rounded-xl bg-[#FAF5EE] border border-orange-200/70">
            <p className="text-[11px] font-semibold !text-stone-500">Avg. Order Value</p>
            <p className="text-lg sm:text-xl font-bold !text-stone-900 tabular-nums mt-1">
              ৳{Math.round(summary.avgOrderValue).toLocaleString()}
            </p>
          </div>
          <div className="p-4 rounded-xl bg-[#FAF5EE] border border-orange-200/70">
            <p className="text-[11px] font-semibold !text-stone-500">Active Customers</p>
            <p className="text-lg sm:text-xl font-bold !text-stone-900 tabular-nums mt-1">
              {summary.uniqueCustomers}
            </p>
          </div>
        </div>
      </div>

      {/* Active Sub-Report Table */}
      <div className="bg-white rounded-2xl border border-orange-200/80 shadow-xs p-4 sm:p-5">
        {activeTab === "sales" && (
          <DataTable
            columns={salesColumns}
            data={data?.dailySales || []}
            rowKey={(r) => r.date}
            emptyMessage="No sales records found for the selected period."
          />
        )}
        {activeTab === "orders" && (
          <DataTable
            columns={orderStatusColumns}
            data={data?.statusBreakdown || []}
            rowKey={(r) => r.status}
            emptyMessage="No order status records found."
          />
        )}
        {activeTab === "products" && (
          <DataTable
            columns={productColumns}
            data={data?.productSales || []}
            rowKey={(r) => r.productId}
            emptyMessage="No product sales records found."
          />
        )}
        {activeTab === "customers" && (
          <DataTable
            columns={customerColumns}
            data={data?.topCustomers || []}
            rowKey={(r, i) => `${r.phone}-${i}`}
            emptyMessage="No customer records found."
          />
        )}
      </div>
    </AdminShell>
  );
}

export default function AdminReportsPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#FAF8F5] flex items-center justify-center text-xs text-stone-500">
          Loading reports...
        </div>
      }
    >
      <ReportsContent />
    </Suspense>
  );
}
