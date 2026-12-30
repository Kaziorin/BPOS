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
  Search,
  Calendar,
  DollarSign,
} from "lucide-react";
import AdminShell from "@/components/admin/AdminShell";
import DataTable, { TableColumn } from "@/components/ui/DataTable";
import FormInput from "@/components/ui/FormInput";
import ActionButton from "@/components/ui/ActionButton";
import { AdminReportsData, fetchAdminReports } from "@/lib/adminApi";
import { useStoreConfig } from "@/context/StoreConfigContext";
import { useTheme } from "@/context/ThemeContext";
import { storeAssetUrl } from "@/lib/assets";
import toast from "react-hot-toast";
import { getActiveIntlLocale, getCurrencySymbol } from "@/lib/format";

type ReportTab = "sales" | "orders" | "products" | "customers";

function ReportsContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { storeName } = useStoreConfig();
  const { theme } = useTheme();
  const tabParam = (searchParams.get("tab") || "sales") as ReportTab;
  const activeTab: ReportTab = ["sales", "orders", "products", "customers"].includes(tabParam)
    ? tabParam
    : "sales";

  const [data, setData] = useState<AdminReportsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [searchText, setSearchText] = useState("");

  const loadReports = async (overrideFrom?: string, overrideTo?: string) => {
    setLoading(true);
    try {
      const f = overrideFrom !== undefined ? overrideFrom : fromDate;
      const t = overrideTo !== undefined ? overrideTo : toDate;
      const res = await fetchAdminReports({
        fromDate: f || undefined,
        toDate: t || undefined,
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
  }, []);

  const handleFilterSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    loadReports();
  };

  const handleReset = () => {
    setFromDate("");
    setToDate("");
    setSearchText("");
    loadReports("", "");
  };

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

  const q = searchText.trim().toLowerCase();
  const filteredDailySales = (data?.dailySales || []).filter(
    (r) => !q || r.date.toLowerCase().includes(q)
  );
  const filteredStatus = (data?.statusBreakdown || []).filter(
    (r) => !q || r.status.toLowerCase().includes(q)
  );
  const filteredProducts = (data?.productSales || []).filter(
    (r) => !q || r.productName.toLowerCase().includes(q)
  );
  const filteredCustomers = (data?.topCustomers || []).filter(
    (r) =>
      !q ||
      r.name.toLowerCase().includes(q) ||
      r.phone.toLowerCase().includes(q) ||
      r.email.toLowerCase().includes(q)
  );

  const salesColumns: TableColumn<AdminReportsData["dailySales"][number]>[] = [
    { key: "date", header: "Date", className: "font-mono font-semibold !text-stone-800", render: (r) => r.date },
    { key: "orders", header: "Total Orders", align: "center", className: "tabular-nums font-medium", render: (r) => r.orders },
    { key: "cancelled", header: "Cancelled", align: "center", className: "tabular-nums text-rose-600 font-medium", render: (r) => r.cancelled },
    {
      key: "revenue",
      header: "Net Revenue",
      align: "right",
      className: "font-bold text-orange-600 tabular-nums",
      render: (r) => `${getCurrencySymbol()}${Number(r.revenue || 0).toLocaleString()}`,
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
      render: (r) => `${getCurrencySymbol()}${Number(r.total || 0).toLocaleString()}`,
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
      render: (r) => `${getCurrencySymbol()}${Number(r.revenue || 0).toLocaleString()}`,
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
      render: (r) => `${getCurrencySymbol()}${Number(r.totalSpent || 0).toLocaleString()}`,
    },
  ];

  const tabs: Array<{ id: ReportTab; label: string; icon: React.ReactNode }> = [
    { id: "sales", label: "Sales Report", icon: <TrendingUp className="w-4 h-4" /> },
    { id: "orders", label: "Orders Report", icon: <ShoppingBag className="w-4 h-4" /> },
    { id: "products", label: "Product Sales", icon: <Package className="w-4 h-4" /> },
    { id: "customers", label: "Customer Report", icon: <Users className="w-4 h-4" /> },
  ];

  const activeCount =
    activeTab === "sales"
      ? filteredDailySales.length
      : activeTab === "orders"
      ? filteredStatus.length
      : activeTab === "products"
      ? filteredProducts.length
      : filteredCustomers.length;

  const handlePrintReport = () => {
    if (typeof window === "undefined") return;
    const reportTitle = tabs.find((t) => t.id === activeTab)?.label || "Store Report";
    const dateRangeLabel =
      fromDate || toDate
        ? `${fromDate || "Start"} to ${toDate || "Today"}`
        : "All Dates";
    const rawLogo = (theme.headerLogo || "").trim();
    const logoUrl = rawLogo ? storeAssetUrl(rawLogo) : "";

    const esc = (v: unknown) =>
      String(v ?? "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;");

    let headHtml = "";
    let bodyHtml = "";

    if (activeTab === "sales") {
      headHtml = `<tr><th>Date</th><th style="text-align:center;">Total Orders</th><th style="text-align:center;">Cancelled</th><th style="text-align:right;">Net Revenue</th></tr>`;
      bodyHtml = filteredDailySales
        .map(
          (r) =>
            `<tr><td>${esc(r.date)}</td><td style="text-align:center;">${r.orders}</td><td style="text-align:center;">${r.cancelled}</td><td style="text-align:right;font-weight:700;">${getCurrencySymbol()}${Number(r.revenue || 0).toLocaleString()}</td></tr>`
        )
        .join("");
    } else if (activeTab === "orders") {
      headHtml = `<tr><th>Order Status</th><th style="text-align:center;">Orders Count</th><th style="text-align:right;">Total Value</th></tr>`;
      bodyHtml = filteredStatus
        .map(
          (r) =>
            `<tr><td style="font-weight:700;">${esc(r.status)}</td><td style="text-align:center;">${r.count}</td><td style="text-align:right;font-weight:700;">${getCurrencySymbol()}${Number(r.total || 0).toLocaleString()}</td></tr>`
        )
        .join("");
    } else if (activeTab === "products") {
      headHtml = `<tr><th>Product Name</th><th style="text-align:center;">Units Sold</th><th style="text-align:right;">Total Revenue</th></tr>`;
      bodyHtml = filteredProducts
        .map(
          (r) =>
            `<tr><td style="font-weight:600;">${esc(r.productName)}</td><td style="text-align:center;">${r.unitsSold}</td><td style="text-align:right;font-weight:700;">${getCurrencySymbol()}${Number(r.revenue || 0).toLocaleString()}</td></tr>`
        )
        .join("");
    } else {
      headHtml = `<tr><th>Customer Name</th><th>Phone</th><th>Email</th><th style="text-align:center;">Orders</th><th style="text-align:right;">Total Spent</th></tr>`;
      bodyHtml = filteredCustomers
        .map(
          (r) =>
            `<tr><td style="font-weight:600;">${esc(r.name)}</td><td>${esc(r.phone)}</td><td>${esc(r.email)}</td><td style="text-align:center;">${r.ordersCount}</td><td style="text-align:right;font-weight:700;">${getCurrencySymbol()}${Number(r.totalSpent || 0).toLocaleString()}</td></tr>`
        )
        .join("");
    }

    const html = `<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <title>${esc(reportTitle)} - ${esc(storeName)}</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; color: #1c1917; margin: 0; padding: 28px; }
    .header { display: flex; justify-content: space-between; align-items: center; border-bottom: 2px solid #ea580c; padding-bottom: 14px; margin-bottom: 20px; }
    .brand-wrap { display: flex; align-items: center; gap: 12px; }
    .brand-logo { height: 40px; max-width: 140px; object-fit: contain; }
    .brand-name { font-size: 20px; font-weight: 800; color: #1c1917; }
    .report-meta { text-align: right; font-size: 12px; color: #57534e; }
    .report-title { font-size: 17px; font-weight: 800; color: #ea580c; }
    table { width: 100%; border-collapse: collapse; font-size: 12px; margin-top: 10px; }
    th { background: #fff7ed; color: #9a3412; text-align: left; padding: 10px 12px; border-bottom: 1px solid #fed7aa; font-size: 11px; text-transform: uppercase; }
    td { padding: 10px 12px; border-bottom: 1px solid #f5ebe0; }
    tr:nth-child(even) td { background: #fcfaf7; }
    .footer { margin-top: 24px; padding-top: 12px; border-top: 1px solid #f5ebe0; font-size: 11px; color: #78716c; display: flex; justify-content: space-between; }
    @media print { body { padding: 0; } }
  </style>
</head>
<body>
  <div class="header">
    <div class="brand-wrap">
      ${logoUrl ? `<img src="${esc(logoUrl)}" alt="${esc(storeName)}" class="brand-logo" />` : ""}
      <div class="brand-name">${esc(storeName)}</div>
    </div>
    <div class="report-meta">
      <div class="report-title">${esc(reportTitle)}</div>
      <div>Period: <strong>${esc(dateRangeLabel)}</strong></div>
      <div>Printed: ${esc(new Date().toLocaleDateString(getActiveIntlLocale(), { month: "short", day: "numeric", year: "numeric" }))}</div>
    </div>
  </div>
  <table>
    <thead>${headHtml}</thead>
    <tbody>${bodyHtml || `<tr><td colspan="5" style="text-align:center;padding:18px;color:#78716c;">No records found</td></tr>`}</tbody>
  </table>
  <div class="footer">
    <span>${esc(storeName)} &bull; ${esc(reportTitle)}</span>
    <span>Total Records: ${activeCount}</span>
  </div>
  <script>window.onload = function() { window.focus(); window.print(); };</script>
</body>
</html>`;

    const win = window.open("", "_blank", "width=900,height=700");
    if (!win) return;
    win.document.open();
    win.document.write(html);
    win.document.close();
  };

  return (
    <AdminShell title="Store Reports" loading={loading} onRefresh={() => loadReports()}>
      {/* Top Tabs & Print */}
      <div className="bg-white rounded-2xl border border-orange-200/80 shadow-xs p-4 sm:p-5 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-orange-100">
          <div className="flex flex-wrap gap-2">
            {tabs.map((t) => {
              const active = activeTab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => switchTab(t.id)}
                  className={`h-10 px-4 rounded-xl text-xs font-semibold inline-flex items-center gap-2 transition-all cursor-pointer ${
                    active
                      ? "bg-orange-600 !text-white shadow-sm"
                      : "bg-[#FAF5EE] border border-orange-200/80 !text-stone-700 hover:bg-[#FFF1E0]"
                  }`}
                >
                  {t.icon}
                  <span>{t.label}</span>
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={handlePrintReport}
            className="h-10 px-4 rounded-xl bg-stone-900 hover:bg-stone-800 !text-white text-xs font-semibold inline-flex items-center gap-2 cursor-pointer transition-colors"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Print Report</span>
          </button>
        </div>

        {/* Filter Bar: Search Input + Date Range + Search Button + Reset */}
        <form onSubmit={handleFilterSubmit} className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
          <div className="md:col-span-4 relative">
            <label className="block text-[11px] font-semibold !text-stone-600 mb-1">
              Quick Search
            </label>
            <div className="relative">
              <Search className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <FormInput
                placeholder="Search date, product, customer..."
                value={searchText}
                onChange={(e) => setSearchText(e.target.value)}
                className="!pl-9 !h-10"
              />
            </div>
          </div>

          <div className="md:col-span-3">
            <label className="block text-[11px] font-semibold !text-stone-600 mb-1">
              From Date
            </label>
            <FormInput
              type="date"
              value={fromDate}
              onChange={(e) => setFromDate(e.target.value)}
              aria-label="From Date"
              className="!h-10"
            />
          </div>

          <div className="md:col-span-3">
            <label className="block text-[11px] font-semibold !text-stone-600 mb-1">
              To Date
            </label>
            <FormInput
              type="date"
              value={toDate}
              onChange={(e) => setToDate(e.target.value)}
              aria-label="To Date"
              className="!h-10"
            />
          </div>

          <div className="md:col-span-2 flex items-center gap-2">
            <ActionButton type="submit" disabled={loading} className="flex-1 !h-10">
              <Search className="w-3.5 h-3.5" />
              <span>Search</span>
            </ActionButton>
            {(fromDate || toDate || searchText) && (
              <button
                type="button"
                onClick={handleReset}
                title="Reset Filters"
                className="h-10 px-3 rounded-xl border border-orange-200 bg-[#FAF5EE] hover:bg-[#FFF1E0] text-xs font-semibold text-orange-700 inline-flex items-center justify-center cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </form>

        {/* Summary KPI Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 pt-1">
          <div className="p-4 rounded-2xl bg-gradient-to-br from-[#FFF8F1] to-[#FAF5EE] border border-orange-200/80 flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-xl bg-orange-600 !text-white flex items-center justify-center shrink-0 shadow-xs">
              <DollarSign className="w-5 h-5" />
            </div>
            <div>
              <p className="text-[11px] font-semibold !text-stone-500">Net Revenue</p>
              <p className="text-lg sm:text-xl font-bold text-orange-600 tabular-nums">
                {getCurrencySymbol()}{summary.totalRevenue.toLocaleString()}
              </p>
            </div>
          </div>

          <div className="p-4 rounded-2xl bg-[#FAF8F5] border border-orange-200/70 flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-xl bg-[#FFF1E0] border border-orange-200 text-orange-600 flex items-center justify-center shrink-0">
              <ShoppingBag className="w-5 h-5" />
            </div>
            <div>
              <p className="text-[11px] font-semibold !text-stone-500">Total Orders</p>
              <p className="text-lg sm:text-xl font-bold !text-stone-900 tabular-nums">
                {summary.totalOrders}
              </p>
              <p className="text-[10px] text-rose-600 font-medium">
                {summary.cancelledOrders} cancelled
              </p>
            </div>
          </div>

          <div className="p-4 rounded-2xl bg-[#FAF8F5] border border-orange-200/70 flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-xl bg-[#FFF1E0] border border-orange-200 text-orange-600 flex items-center justify-center shrink-0">
              <TrendingUp className="w-5 h-5" />
            </div>
            <div>
              <p className="text-[11px] font-semibold !text-stone-500">Avg. Order Value</p>
              <p className="text-lg sm:text-xl font-bold !text-stone-900 tabular-nums">
                {getCurrencySymbol()}{Math.round(summary.avgOrderValue).toLocaleString()}
              </p>
            </div>
          </div>

          <div className="p-4 rounded-2xl bg-[#FAF8F5] border border-orange-200/70 flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-xl bg-[#FFF1E0] border border-orange-200 text-orange-600 flex items-center justify-center shrink-0">
              <Users className="w-5 h-5" />
            </div>
            <div>
              <p className="text-[11px] font-semibold !text-stone-500">Active Customers</p>
              <p className="text-lg sm:text-xl font-bold !text-stone-900 tabular-nums">
                {summary.uniqueCustomers}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Active Sub-Report Table */}
      <div className="bg-white rounded-2xl border border-orange-200/80 shadow-xs overflow-hidden">
        <div className="px-5 py-3.5 border-b border-orange-100 bg-[#FAF5EE]/60 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Calendar className="w-4 h-4 text-orange-600" />
            <h2 className="text-sm font-bold !text-stone-800">
              {tabs.find((t) => t.id === activeTab)?.label}
            </h2>
          </div>
          <span className="px-2.5 py-0.5 rounded-full bg-[#FFF1E0] border border-orange-200 text-[11px] font-semibold text-orange-700 tabular-nums">
            {activeCount} records
          </span>
        </div>

        <div className="p-4 sm:p-5">
          {activeTab === "sales" && (
            <DataTable
              columns={salesColumns}
              data={filteredDailySales}
              rowKey={(r) => r.date}
              emptyMessage="No sales records found for the selected period."
            />
          )}
          {activeTab === "orders" && (
            <DataTable
              columns={orderStatusColumns}
              data={filteredStatus}
              rowKey={(r) => r.status}
              emptyMessage="No order status records found."
            />
          )}
          {activeTab === "products" && (
            <DataTable
              columns={productColumns}
              data={filteredProducts}
              rowKey={(r) => r.productId}
              emptyMessage="No product sales records found."
            />
          )}
          {activeTab === "customers" && (
            <DataTable
              columns={customerColumns}
              data={filteredCustomers}
              rowKey={(r, i) => `${r.phone}-${i}`}
              emptyMessage="No customer records found."
            />
          )}
        </div>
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
