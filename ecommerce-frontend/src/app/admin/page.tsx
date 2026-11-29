"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import axios from "axios";
import {
  LayoutDashboard,
  ShoppingBag,
  Package,
  Users,
  Sliders,
  LogOut,
  ExternalLink,
  DollarSign,
  ClipboardList,
  Clock,
  Menu,
  X,
  RefreshCw,
} from "lucide-react";
import { API_BASE_URL, getTenantSlug } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import { useStoreConfig } from "@/context/StoreConfigContext";
import { useTheme } from "@/context/ThemeContext";
import toast from "react-hot-toast";

type AdminTab = "dashboard" | "orders" | "products" | "customers";

const ORDER_STATUSES = ["PENDING", "CONFIRMED", "PROCESSING", "SHIPPED", "DELIVERED", "CANCELLED"];

export default function AdminDashboardPage() {
  const router = useRouter();
  const { adminUser, isAdmin, isLoading: authLoading, logout } = useAuth();
  const { storeName } = useStoreConfig();
  const { theme } = useTheme();

  const [tab, setTab] = useState<AdminTab>("dashboard");
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [updatingOrderId, setUpdatingOrderId] = useState<string | null>(null);

  const [stats, setStats] = useState({
    totalOrders: 0,
    activeOrders: 0,
    totalRevenue: 0,
    totalProducts: 0,
    totalCustomers: 0,
  });
  const [orders, setOrders] = useState<any[]>([]);
  const [products, setProducts] = useState<any[]>([]);
  const [customers, setCustomers] = useState<any[]>([]);

  const fetchOverview = async () => {
    const token = typeof window !== "undefined" ? localStorage.getItem("modernpos_token") : null;
    if (!token) return;
    setLoading(true);
    try {
      const slug = getTenantSlug();
      const res = await axios.get(`${API_BASE_URL}/admin/overview`, {
        headers: {
          Authorization: `Bearer ${token}`,
          "x-tenant-id": slug,
          "x-tenant-slug": slug,
        },
      });
      const data = res.data?.data || res.data;
      if (data) {
        setStats(data.stats || stats);
        setOrders(data.orders || []);
        setProducts(data.products || []);
        setCustomers(data.customers || []);
      }
    } catch {
      toast.error("Failed to load admin overview");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (authLoading) return;
    if (!adminUser || !isAdmin) {
      router.replace("/login?redirect=/admin");
      return;
    }
    fetchOverview();
  }, [adminUser, isAdmin, authLoading, router]);

  const handleStatusChange = async (orderId: string, nextStatus: string) => {
    const token = localStorage.getItem("modernpos_token");
    if (!token) return;
    setUpdatingOrderId(orderId);
    try {
      const slug = getTenantSlug();
      await axios.put(
        `${API_BASE_URL}/admin/orders/${orderId}/status`,
        { status: nextStatus },
        {
          headers: {
            Authorization: `Bearer ${token}`,
            "x-tenant-id": slug,
            "x-tenant-slug": slug,
          },
        }
      );
      setOrders((prev) =>
        prev.map((o) => (o.id === orderId ? { ...o, status: nextStatus } : o))
      );
      toast.success(`Order updated to ${nextStatus.toLowerCase()}`);
    } catch {
      toast.error("Failed to update order status");
    } finally {
      setUpdatingOrderId(null);
    }
  };

  if (authLoading || (!adminUser && !isAdmin)) {
    return (
      <div className="min-h-screen bg-[#FAF8F5] flex items-center justify-center text-sm text-stone-500">
        Loading admin panel...
      </div>
    );
  }

  const activeStore = storeName || "SalePay";
  const logoSrc = theme.headerLogo || "/logos/salepay-logo-blue.png";

  const navItems: Array<{ id: AdminTab; label: string; icon: React.ReactNode; badge?: number }> = [
    { id: "dashboard", label: "Dashboard", icon: <LayoutDashboard className="w-4 h-4" /> },
    { id: "orders", label: "Orders", icon: <ClipboardList className="w-4 h-4" />, badge: stats.totalOrders },
    { id: "products", label: "Products", icon: <Package className="w-4 h-4" />, badge: stats.totalProducts },
    { id: "customers", label: "Customers", icon: <Users className="w-4 h-4" />, badge: stats.totalCustomers },
  ];

  const renderSidebarContent = () => (
    <div className="flex flex-col h-full bg-[#1C1917] text-stone-200">
      {/* Brand Logo */}
      <div className="h-16 px-5 border-b border-stone-800 flex items-center justify-between shrink-0">
        <Link href="/" className="inline-flex items-center bg-white px-2.5 py-1 rounded-lg">
          <img src={logoSrc} alt={activeStore} className="h-7 w-auto object-contain max-w-[130px]" />
        </Link>
        <button
          type="button"
          onClick={() => setSidebarOpen(false)}
          className="lg:hidden p-1.5 rounded-lg text-stone-400 hover:bg-stone-800"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Navigation */}
      <nav className="flex-1 p-3.5 space-y-1 overflow-y-auto">
        <p className="px-3 pb-1.5 text-[10px] font-semibold uppercase tracking-wider text-stone-500">
          Store Management
        </p>
        {navItems.map((item) => {
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setTab(item.id);
                setSidebarOpen(false);
              }}
              className={`w-full px-3.5 py-2.5 rounded-xl text-xs sm:text-sm font-medium flex items-center justify-between transition-colors cursor-pointer ${
                active
                  ? "bg-orange-600 text-white shadow-sm"
                  : "text-stone-300 hover:bg-stone-800/80 hover:text-white"
              }`}
            >
              <span className="inline-flex items-center gap-2.5">
                {item.icon}
                <span>{item.label}</span>
              </span>
              {item.badge !== undefined && (
                <span
                  className={`px-2 py-0.5 rounded-full text-[11px] font-semibold tabular-nums ${
                    active ? "bg-white/20 text-white" : "bg-stone-800 text-stone-400"
                  }`}
                >
                  {item.badge}
                </span>
              )}
            </button>
          );
        })}

        {/* Visual Builder Menu Item -> /setup */}
        <div className="pt-4 mt-4 border-t border-stone-800 space-y-1">
          <p className="px-3 pb-1.5 text-[10px] font-semibold uppercase tracking-wider text-stone-500">
            Appearance
          </p>
          <Link
            href="/setup"
            className="w-full px-3.5 py-2.5 rounded-xl text-xs sm:text-sm font-medium flex items-center justify-between text-orange-300 bg-orange-600/10 border border-orange-500/20 hover:bg-orange-600 hover:text-white transition-colors"
          >
            <span className="inline-flex items-center gap-2.5">
              <Sliders className="w-4 h-4" />
              <span>Visual Builder</span>
            </span>
            <ExternalLink className="w-3.5 h-3.5 opacity-80" />
          </Link>
        </div>
      </nav>

      {/* Bottom User & Logout */}
      <div className="p-3.5 border-t border-stone-800 space-y-2 shrink-0">
        <div className="px-3 py-2 rounded-xl bg-stone-900/80 border border-stone-800">
          <p className="text-xs font-semibold text-white truncate">{adminUser?.name}</p>
          <p className="text-[11px] text-stone-400 truncate">{adminUser?.email}</p>
        </div>
        <button
          type="button"
          onClick={() => {
            logout();
            router.push("/login");
          }}
          className="w-full px-3.5 py-2 rounded-xl text-xs font-semibold text-rose-400 hover:bg-rose-500/10 flex items-center gap-2 transition-colors cursor-pointer"
        >
          <LogOut className="w-4 h-4" />
          <span>Logout</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#FAF8F5] flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 sticky top-0 h-screen">
        {renderSidebarContent()}
      </aside>

      {/* Mobile Sidebar Drawer */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-black/50" onClick={() => setSidebarOpen(false)} />
          <div className="relative z-10 w-64 max-w-[80vw] h-full">{renderSidebarContent()}</div>
        </div>
      )}

      {/* Main Column: Header + Content + Footer */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Admin Header */}
        <header className="h-16 bg-white border-b border-orange-200/80 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4 sticky top-0 z-30">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden p-2 rounded-lg border border-orange-200 text-stone-700 hover:bg-orange-50"
            >
              <Menu className="w-4 h-4" />
            </button>
            <h1 className="text-base sm:text-lg font-bold !text-stone-800 capitalize">
              {tab}
            </h1>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={fetchOverview}
              className="h-9 px-3 rounded-xl bg-[#FAF5EE] hover:bg-[#FFF1E0] border border-orange-200 text-xs font-semibold text-orange-700 inline-flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
              <span className="hidden sm:inline">Refresh</span>
            </button>
            <Link
              href="/setup"
              className="h-9 px-3.5 rounded-xl bg-orange-600 hover:bg-orange-700 !text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors"
            >
              <Sliders className="w-3.5 h-3.5" />
              <span>Visual Builder</span>
            </Link>
            <Link
              href="/"
              className="h-9 px-3.5 rounded-xl bg-white hover:bg-stone-50 border border-stone-200 text-xs font-semibold !text-stone-700 inline-flex items-center gap-1.5 transition-colors"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">View Store</span>
            </Link>
          </div>
        </header>

        {/* Main Body */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 space-y-6">
          {/* DASHBOARD TAB */}
          {tab === "dashboard" && (
            <>
              {/* KPI Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
                <div className="bg-white rounded-2xl border border-orange-200/80 p-5 flex items-center justify-between shadow-xs">
                  <div>
                    <span className="text-xs font-medium !text-stone-500">Total Revenue</span>
                    <p className="text-2xl font-bold !text-stone-800 tabular-nums mt-1">
                      ৳{stats.totalRevenue.toLocaleString()}
                    </p>
                  </div>
                  <span className="w-11 h-11 rounded-2xl bg-[#FFF1E0] text-orange-600 flex items-center justify-center">
                    <DollarSign className="w-5 h-5" />
                  </span>
                </div>

                <div className="bg-white rounded-2xl border border-orange-200/80 p-5 flex items-center justify-between shadow-xs">
                  <div>
                    <span className="text-xs font-medium !text-stone-500">Total Orders</span>
                    <p className="text-2xl font-bold !text-stone-800 tabular-nums mt-1">
                      {stats.totalOrders}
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
                      {stats.activeOrders}
                    </p>
                  </div>
                  <span className="w-11 h-11 rounded-2xl bg-amber-50 text-amber-600 flex items-center justify-center">
                    <Clock className="w-5 h-5" />
                  </span>
                </div>

                <div className="bg-white rounded-2xl border border-orange-200/80 p-5 flex items-center justify-between shadow-xs">
                  <div>
                    <span className="text-xs font-medium !text-stone-500">Products / Customers</span>
                    <p className="text-2xl font-bold !text-stone-800 tabular-nums mt-1">
                      {stats.totalProducts} <span className="text-sm font-normal text-stone-400">/ {stats.totalCustomers}</span>
                    </p>
                  </div>
                  <span className="w-11 h-11 rounded-2xl bg-[#FAF5EE] text-orange-600 flex items-center justify-center">
                    <Users className="w-5 h-5" />
                  </span>
                </div>
              </div>

              {/* Recent Orders Card */}
              <div className="bg-white rounded-2xl border border-orange-200/80 shadow-xs overflow-hidden">
                <div className="px-5 py-4 border-b border-orange-100 flex items-center justify-between">
                  <h2 className="text-sm sm:text-base font-bold !text-stone-800">Recent Orders</h2>
                  <button
                    type="button"
                    onClick={() => setTab("orders")}
                    className="text-xs font-semibold text-orange-600 hover:underline cursor-pointer"
                  >
                    View all orders &rarr;
                  </button>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="bg-[#FAF5EE] border-b border-orange-100 text-[11px] font-semibold !text-stone-600">
                        <th className="py-3 pl-5 pr-4">Order ID</th>
                        <th className="py-3 px-4">Customer</th>
                        <th className="py-3 px-4">Status</th>
                        <th className="py-3 px-4 text-right">Total</th>
                        <th className="py-3 pl-4 pr-5 text-right">Update</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-orange-100">
                      {orders.slice(0, 6).map((ord) => (
                        <tr key={ord.id} className="hover:bg-[#FAF8F5]">
                          <td className="py-3.5 pl-5 pr-4 font-mono font-bold !text-stone-800">
                            #{ord.orderNo}
                          </td>
                          <td className="py-3.5 px-4 !text-stone-700">
                            {ord.customerName || "Walk-in"}
                            {ord.customerPhone ? (
                              <span className="text-stone-400 ml-1.5">({ord.customerPhone})</span>
                            ) : null}
                          </td>
                          <td className="py-3.5 px-4">
                            <span className="px-2.5 py-0.5 rounded-full bg-[#FFF1E0] border border-orange-200 text-[11px] font-semibold text-orange-700 capitalize">
                              {(ord.status || "pending").toLowerCase()}
                            </span>
                          </td>
                          <td className="py-3.5 px-4 text-right font-bold text-orange-600 tabular-nums">
                            ৳{(ord.total || 0).toLocaleString()}
                          </td>
                          <td className="py-3.5 pl-4 pr-5 text-right">
                            <select
                              value={(ord.status || "PENDING").toUpperCase()}
                              disabled={updatingOrderId === ord.id}
                              onChange={(e) => handleStatusChange(ord.id, e.target.value)}
                              className="h-8 px-2 rounded-lg bg-white border border-orange-200 text-xs font-medium !text-stone-700 cursor-pointer"
                            >
                              {ORDER_STATUSES.map((st) => (
                                <option key={st} value={st}>
                                  {st.charAt(0) + st.slice(1).toLowerCase()}
                                </option>
                              ))}
                            </select>
                          </td>
                        </tr>
                      ))}
                      {orders.length === 0 && (
                        <tr>
                          <td colSpan={5} className="py-8 text-center !text-stone-500">
                            No orders found yet.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </>
          )}

          {/* ORDERS TAB */}
          {tab === "orders" && (
            <div className="bg-white rounded-2xl border border-orange-200/80 shadow-xs overflow-hidden">
              <div className="px-5 py-4 border-b border-orange-100 flex items-center justify-between">
                <h2 className="text-sm sm:text-base font-bold !text-stone-800">
                  All Orders ({orders.length})
                </h2>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-[#FAF5EE] border-b border-orange-100 text-[11px] font-semibold !text-stone-600">
                      <th className="py-3 pl-5 pr-4">Order ID</th>
                      <th className="py-3 px-4">Date</th>
                      <th className="py-3 px-4">Customer</th>
                      <th className="py-3 px-4">Status</th>
                      <th className="py-3 px-4 text-right">Total</th>
                      <th className="py-3 pl-4 pr-5 text-right">Update Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-orange-100">
                    {orders.map((ord) => (
                      <tr key={ord.id} className="hover:bg-[#FAF8F5]">
                        <td className="py-3.5 pl-5 pr-4 font-mono font-bold !text-stone-800">
                          #{ord.orderNo}
                        </td>
                        <td className="py-3.5 px-4 !text-stone-500">
                          {ord.createdAt
                            ? new Date(ord.createdAt).toLocaleDateString("en-US", {
                                month: "short",
                                day: "numeric",
                                year: "numeric",
                              })
                            : "Recent"}
                        </td>
                        <td className="py-3.5 px-4 !text-stone-700">
                          {ord.customerName || "Customer"}{" "}
                          {ord.customerPhone ? (
                            <span className="text-stone-400">· {ord.customerPhone}</span>
                          ) : null}
                        </td>
                        <td className="py-3.5 px-4">
                          <span className="px-2.5 py-0.5 rounded-full bg-[#FFF1E0] border border-orange-200 text-[11px] font-semibold text-orange-700 capitalize">
                            {(ord.status || "pending").toLowerCase()}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 text-right font-bold text-orange-600 tabular-nums">
                          ৳{(ord.total || 0).toLocaleString()}
                        </td>
                        <td className="py-3.5 pl-4 pr-5 text-right">
                          <select
                            value={(ord.status || "PENDING").toUpperCase()}
                            disabled={updatingOrderId === ord.id}
                            onChange={(e) => handleStatusChange(ord.id, e.target.value)}
                            className="h-8 px-2.5 rounded-lg bg-white border border-orange-200 text-xs font-medium !text-stone-700 cursor-pointer"
                          >
                            {ORDER_STATUSES.map((st) => (
                              <option key={st} value={st}>
                                {st.charAt(0) + st.slice(1).toLowerCase()}
                              </option>
                            ))}
                          </select>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* PRODUCTS TAB */}
          {tab === "products" && (
            <div className="bg-white rounded-2xl border border-orange-200/80 shadow-xs overflow-hidden">
              <div className="px-5 py-4 border-b border-orange-100 flex items-center justify-between">
                <h2 className="text-sm sm:text-base font-bold !text-stone-800">
                  Catalog Products ({products.length})
                </h2>
                <Link
                  href="/products"
                  className="text-xs font-semibold text-orange-600 hover:underline"
                >
                  View in Storefront &rarr;
                </Link>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-[#FAF5EE] border-b border-orange-100 text-[11px] font-semibold !text-stone-600">
                      <th className="py-3 pl-5 pr-4">Product</th>
                      <th className="py-3 px-4">SKU</th>
                      <th className="py-3 px-4">Category</th>
                      <th className="py-3 px-4 text-right">Stock</th>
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
          )}

          {/* CUSTOMERS TAB */}
          {tab === "customers" && (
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
                      <th className="py-3 pl-4 pr-5 text-right">Orders</th>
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
          )}
        </main>

        {/* Admin Footer */}
        <footer className="bg-white border-t border-orange-200/70 px-6 py-3.5 flex flex-wrap items-center justify-between gap-2 text-xs !text-stone-500">
          <span>{activeStore} Admin Panel</span>
          <span>Powered by SalePay</span>
        </footer>
      </div>
    </div>
  );
}
