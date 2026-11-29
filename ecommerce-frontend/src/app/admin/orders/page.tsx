"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  Plus,
  Trash2,
  X,
  ShoppingBag,
  Search,
  RotateCcw,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
} from "lucide-react";
import AdminShell from "@/components/admin/AdminShell";
import DataTable, { TableColumn } from "@/components/ui/DataTable";
import FormInput from "@/components/ui/FormInput";
import FormSelect from "@/components/ui/FormSelect";
import ActionButton from "@/components/ui/ActionButton";
import { StorefrontAPI } from "@/lib/api";
import {
  AdminOverviewData,
  ORDER_STATUSES,
  fetchAdminOverview,
  fetchAdminOrders,
  updateAdminOrderStatus,
  deleteAdminOrder,
} from "@/lib/adminApi";
import toast from "react-hot-toast";

const PAGE_LIMIT = 10;

const STATUS_BADGE_STYLES: Record<string, string> = {
  DELIVERED: "bg-emerald-50 border-emerald-200 text-emerald-700",
  COMPLETED: "bg-emerald-50 border-emerald-200 text-emerald-700",
  CONFIRMED: "bg-emerald-50 border-emerald-200 text-emerald-700",
  CANCELLED: "bg-rose-50 border-rose-200 text-rose-700",
  SHIPPED: "bg-sky-50 border-sky-200 text-sky-700",
  PROCESSING: "bg-amber-50 border-amber-200 text-amber-700",
  PENDING: "bg-[#FFF1E0] border-orange-200 text-orange-700",
};

function parseShippingAddress(note?: string) {
  if (!note) return "-";
  const parts = note.split("|").map((p) => p.trim());
  for (const part of parts) {
    if (part.toLowerCase().startsWith("shipping:")) {
      return part.slice("shipping:".length).trim() || "-";
    }
  }
  return note;
}

export default function AdminOrdersPage() {
  const [meta, setMeta] = useState<AdminOverviewData | null>(null);
  const [orders, setOrders] = useState<any[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);

  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  // Server-side Search, Filter, Sort, Pagination
  const [searchQuery, setSearchQuery] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [sortOrder, setSortOrder] = useState("newest");
  const [page, setPage] = useState(1);

  // Manual Order Modal State
  const [isManualOpen, setIsManualOpen] = useState(false);
  const [submittingManual, setSubmittingManual] = useState(false);
  const [custName, setCustName] = useState("");
  const [custPhone, setCustPhone] = useState("");
  const [custEmail, setCustEmail] = useState("");
  const [shippingAddress, setShippingAddress] = useState("");
  const [paymentMethod, setPaymentMethod] = useState("COD");
  const [shippingCost, setShippingCost] = useState("60");
  const [notes, setNotes] = useState("");
  const [manualItems, setManualItems] = useState<Array<{ productId: string; qty: number }>>([]);

  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedSearch(searchQuery);
      setPage(1);
    }, 300);
    return () => clearTimeout(t);
  }, [searchQuery]);

  const loadMeta = async () => {
    try {
      const res = await fetchAdminOverview();
      setMeta(res);
      if (res.products?.length > 0 && manualItems.length === 0) {
        setManualItems([{ productId: res.products[0].id, qty: 1 }]);
      }
    } catch {
      // ignore meta error
    }
  };

  const loadOrders = async () => {
    setLoading(true);
    try {
      const res = await fetchAdminOrders({
        search: debouncedSearch,
        status: statusFilter,
        sort: sortOrder,
        page,
        limit: PAGE_LIMIT,
      });
      setOrders(res.items || []);
      setTotalCount(res.total || 0);
      setTotalPages(res.totalPages || 1);
    } catch {
      toast.error("Failed to load orders");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadMeta();
  }, []);

  useEffect(() => {
    loadOrders();
  }, [debouncedSearch, statusFilter, sortOrder, page]);

  const handleStatusChange = async (orderId: string, nextStatus: string) => {
    setUpdatingId(orderId);
    try {
      await updateAdminOrderStatus(orderId, nextStatus);
      setOrders((prev) =>
        prev.map((o) => (o.id === orderId ? { ...o, status: nextStatus } : o))
      );
      toast.success(`Order status updated to ${nextStatus.toLowerCase()}`);
    } catch {
      toast.error("Failed to update order status");
    } finally {
      setUpdatingId(null);
    }
  };

  const handleDeleteOrder = async (orderId: string, orderNo: string) => {
    setDeletingId(orderId);
    try {
      await deleteAdminOrder(orderId);
      toast.success(`Order #${orderNo} deleted`);
      await Promise.all([loadOrders(), loadMeta()]);
    } catch {
      toast.error("Failed to delete order");
    } finally {
      setDeletingId(null);
    }
  };

  const products = meta?.products || [];
  const stats = meta?.stats;

  const manualSubtotal = manualItems.reduce((sum, item) => {
    const prod = products.find((p) => p.id === item.productId);
    return sum + Number(prod?.sellingPrice || 0) * Math.max(1, item.qty);
  }, 0);
  const deliveryFee = Math.max(0, Number(shippingCost) || 0);
  const manualGrandTotal = manualSubtotal + deliveryFee;

  const handleAddManualRow = () => {
    if (products.length === 0) return;
    setManualItems((prev) => [...prev, { productId: products[0].id, qty: 1 }]);
  };

  const handleCreateManualOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!custName.trim() || !custPhone.trim() || !shippingAddress.trim()) {
      toast.error("Customer name, phone, and shipping address are required");
      return;
    }
    if (manualItems.length === 0) {
      toast.error("Please add at least one product");
      return;
    }

    setSubmittingManual(true);
    try {
      const res = await StorefrontAPI.checkout({
        customerName: custName.trim(),
        customerPhone: custPhone.trim(),
        customerEmail: custEmail.trim() || undefined,
        shippingAddress: shippingAddress.trim(),
        paymentMethod,
        shippingCost: deliveryFee,
        notes: notes.trim() || undefined,
        items: manualItems.map((it) => ({
          productId: it.productId,
          qty: Math.max(1, it.qty),
        })),
      });
      toast.success(`Order #${res.orderNo || ""} created!`);
      setIsManualOpen(false);
      setCustName("");
      setCustPhone("");
      setCustEmail("");
      setShippingAddress("");
      setNotes("");
      if (products.length > 0) setManualItems([{ productId: products[0].id, qty: 1 }]);
      setPage(1);
      await Promise.all([loadOrders(), loadMeta()]);
    } catch (err: any) {
      toast.error(err?.response?.data?.message || "Failed to create manual order");
    } finally {
      setSubmittingManual(false);
    }
  };

  const columns: TableColumn<any>[] = [
    {
      key: "orderNo",
      header: "Order ID",
      className: "font-mono font-bold !text-stone-800 whitespace-nowrap",
      render: (ord) => `#${ord.orderNo}`,
    },
    {
      key: "customerName",
      header: "Customer Name",
      align: "center",
      className: "font-semibold !text-stone-800 whitespace-nowrap",
      render: (ord) => ord.customerName || "Customer",
    },
    {
      key: "contact",
      header: "Phone & Email",
      align: "center",
      className: "!text-stone-600 whitespace-nowrap",
      render: (ord) => (
        <div className="space-y-0.5">
          <div className="font-medium !text-stone-700">{ord.customerPhone || "-"}</div>
          {ord.customerEmail && <div className="text-[11px] !text-stone-500">{ord.customerEmail}</div>}
        </div>
      ),
    },
    {
      key: "address",
      header: "Delivery Address",
      align: "center",
      className: "!text-stone-600 max-w-[200px]",
      render: (ord) => (
        <span className="line-clamp-2 leading-relaxed mx-auto">{parseShippingAddress(ord.note)}</span>
      ),
    },
    {
      key: "product",
      header: "Product",
      align: "center",
      className: "!text-stone-700 max-w-[200px]",
      render: (ord) =>
        ord.items && ord.items.length > 0 ? (
          <div className="space-y-0.5">
            {ord.items.map((it: any) => (
              <div key={it.id} className="truncate font-medium">
                {it.productName || "Item"}
              </div>
            ))}
          </div>
        ) : (
          "-"
        ),
    },
    {
      key: "quantity",
      header: "Quantity",
      align: "center",
      className: "font-semibold !text-stone-700 tabular-nums whitespace-nowrap",
      render: (ord) =>
        ord.items && ord.items.length > 0 ? (
          <div className="space-y-0.5">
            {ord.items.map((it: any) => (
              <div key={it.id}>{Number(it.qtyOrdered || 1)}</div>
            ))}
          </div>
        ) : (
          Number(ord.totalQty || 0)
        ),
    },
    {
      key: "status",
      header: "Status",
      align: "center",
      className: "whitespace-nowrap",
      render: (ord) => {
        const statusKey = (ord.status || "PENDING").toUpperCase();
        const statusStyle =
          STATUS_BADGE_STYLES[statusKey] || "bg-[#FFF1E0] border-orange-200 text-orange-700";
        return (
          <FormSelect
            variant="pill"
            ariaLabel={`Change status for order ${ord.orderNo}`}
            value={statusKey}
            disabled={updatingId === ord.id}
            onChange={(val) => handleStatusChange(ord.id, val)}
            pillClassName={statusStyle}
            options={ORDER_STATUSES.map((st) => ({
              value: st,
              label: st.charAt(0) + st.slice(1).toLowerCase(),
            }))}
          />
        );
      },
    },
    {
      key: "total",
      header: "Total",
      align: "center",
      className: "font-bold text-orange-600 tabular-nums whitespace-nowrap text-sm",
      render: (ord) => `৳${(ord.total || 0).toLocaleString()}`,
    },
    {
      key: "action",
      header: "Action",
      align: "center",
      className: "whitespace-nowrap",
      render: (ord) => (
        <div className="inline-flex items-center gap-1.5">
          <Link
            href={`/track-order?orderNo=${encodeURIComponent(ord.orderNo)}`}
            target="_blank"
            title="View Order Tracking"
            className="p-1.5 rounded-lg text-stone-500 hover:text-orange-600 hover:bg-orange-50 transition-colors"
          >
            <ExternalLink className="w-4 h-4" />
          </Link>
          <button
            type="button"
            disabled={deletingId === ord.id}
            onClick={() => handleDeleteOrder(ord.id, ord.orderNo)}
            title="Delete Order"
            className="p-1.5 rounded-lg text-stone-400 hover:text-rose-600 hover:bg-rose-50 transition-colors disabled:opacity-40 cursor-pointer"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      ),
    },
  ];

  const startItem = totalCount === 0 ? 0 : (page - 1) * PAGE_LIMIT + 1;
  const endItem = Math.min(totalCount, (page - 1) * PAGE_LIMIT + orders.length);

  return (
    <AdminShell
      title="Order List"
      tenantName={meta?.tenant?.name}
      tenantSlug={meta?.tenant?.slug}
      counts={{
        orders: stats?.totalOrders,
        products: stats?.totalProducts,
        customers: stats?.totalCustomers,
        inquiries: stats?.totalInquiries,
      }}
      loading={loading}
      onRefresh={loadOrders}
    >
      <div className="bg-white rounded-2xl border border-orange-200/80 shadow-xs overflow-hidden">
        <div className="px-5 py-4 border-b border-orange-100 flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-sm sm:text-base font-bold !text-stone-800">Order List</h2>
          <ActionButton
            type="button"
            onClick={() => setIsManualOpen(true)}
            className="!h-9 !px-4 !text-xs"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Create Manual Order</span>
          </ActionButton>
        </div>

        {/* Uniform Height API Search, Status Filter & Sort Bar */}
        <div className="px-5 py-3.5 border-b border-orange-100 bg-[#FAF8F5]/60 flex flex-wrap items-center gap-3">
          <div className="flex-1 min-w-[220px] max-w-md">
            <FormInput
              id="orderSearch"
              type="text"
              placeholder="Search Order ID, name, phone, product..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              leftIcon={<Search className="w-4 h-4" />}
              className="!h-10 bg-white"
            />
          </div>

          <div className="w-44">
            <FormSelect
              ariaLabel="Filter by status"
              value={statusFilter}
              onChange={(val) => {
                setStatusFilter(val);
                setPage(1);
              }}
              triggerClassName="!h-10 !bg-white"
              options={[
                { value: "ALL", label: "All Statuses" },
                ...ORDER_STATUSES.map((st) => ({
                  value: st,
                  label: st.charAt(0) + st.slice(1).toLowerCase(),
                })),
              ]}
            />
          </div>

          <div className="w-44">
            <FormSelect
              ariaLabel="Sort orders"
              value={sortOrder}
              onChange={(val) => {
                setSortOrder(val);
                setPage(1);
              }}
              triggerClassName="!h-10 !bg-white"
              options={[
                { value: "newest", label: "Newest First" },
                { value: "oldest", label: "Oldest First" },
                { value: "total_desc", label: "Total: High → Low" },
                { value: "total_asc", label: "Total: Low → High" },
              ]}
            />
          </div>

          {(searchQuery || statusFilter !== "ALL" || sortOrder !== "newest") && (
            <button
              type="button"
              onClick={() => {
                setSearchQuery("");
                setDebouncedSearch("");
                setStatusFilter("ALL");
                setSortOrder("newest");
                setPage(1);
              }}
              className="h-10 px-3.5 rounded-xl bg-white hover:bg-[#FFF1E0] border border-orange-200 text-xs font-semibold text-orange-700 inline-flex items-center gap-1.5 transition-colors cursor-pointer shrink-0"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset</span>
            </button>
          )}
        </div>

        <DataTable
          columns={columns}
          data={orders}
          rowKey={(ord) => ord.id}
          emptyMessage="No orders match your search or filter."
        />

        {/* Server-Side Numbered Pagination */}
        {totalCount > 0 && (
          <div className="px-5 py-3.5 border-t border-orange-100 flex flex-col sm:flex-row items-center justify-between gap-3 bg-[#FAF8F5]/50">
            <p className="text-xs !text-stone-500 tabular-nums">
              Showing <strong className="!text-stone-800">{startItem}–{endItem}</strong> of{" "}
              <strong className="!text-stone-800">{totalCount}</strong> orders
            </p>
            {totalPages > 1 && (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="h-8 px-2.5 rounded-lg bg-white border border-stone-200 text-xs font-medium !text-stone-700 hover:border-orange-400 hover:!text-orange-600 inline-flex items-center gap-1 disabled:opacity-40 cursor-pointer"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                  <span>Prev</span>
                </button>
                {Array.from({ length: totalPages }, (_, i) => i + 1).map((pNum) => (
                  <button
                    key={pNum}
                    type="button"
                    onClick={() => setPage(pNum)}
                    className={`w-8 h-8 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                      pNum === page
                        ? "bg-orange-600 border-orange-600 !text-white"
                        : "bg-white border-stone-200 !text-stone-700 hover:border-orange-400"
                    }`}
                  >
                    {pNum}
                  </button>
                ))}
                <button
                  type="button"
                  disabled={page >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  className="h-8 px-2.5 rounded-lg bg-white border border-stone-200 text-xs font-medium !text-stone-700 hover:border-orange-400 hover:!text-orange-600 inline-flex items-center gap-1 disabled:opacity-40 cursor-pointer"
                >
                  <span>Next</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Create Manual Order Modal */}
      {isManualOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs">
          <div className="bg-white rounded-2xl border border-orange-200/80 shadow-2xl w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden">
            <div className="px-6 py-4 border-b border-orange-100 flex items-center justify-between bg-[#FAF5EE]">
              <div className="flex items-center gap-2">
                <ShoppingBag className="w-4 h-4 text-orange-600" />
                <h3 className="text-base font-bold !text-stone-800">Create Manual Order</h3>
              </div>
              <button
                type="button"
                onClick={() => setIsManualOpen(false)}
                className="p-1.5 rounded-lg text-stone-500 hover:bg-orange-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreateManualOrder} className="p-6 overflow-y-auto space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <FormInput
                  id="mCustName"
                  label="Customer Name *"
                  type="text"
                  required
                  placeholder="Customer full name"
                  value={custName}
                  onChange={(e) => setCustName(e.target.value)}
                />
                <FormInput
                  id="mCustPhone"
                  label="Phone Number *"
                  type="tel"
                  required
                  placeholder="017XXXXXXXX"
                  value={custPhone}
                  onChange={(e) => setCustPhone(e.target.value)}
                />
                <FormInput
                  id="mCustEmail"
                  label="Email (Optional)"
                  type="email"
                  placeholder="customer@email.com"
                  value={custEmail}
                  onChange={(e) => setCustEmail(e.target.value)}
                />
                <FormSelect
                  label="Payment Method"
                  value={paymentMethod}
                  onChange={setPaymentMethod}
                  options={[
                    { value: "COD", label: "Cash on Delivery (COD)" },
                    { value: "BKASH", label: "bKash" },
                    { value: "NAGAD", label: "Nagad" },
                    { value: "CARD", label: "Card" },
                  ]}
                />
                <div className="sm:col-span-2">
                  <FormInput
                    id="mAddress"
                    label="Delivery Address *"
                    type="text"
                    required
                    placeholder="House, Road, Area, City"
                    value={shippingAddress}
                    onChange={(e) => setShippingAddress(e.target.value)}
                  />
                </div>
              </div>

              {/* Order Products Picker */}
              <div className="space-y-3 pt-2 border-t border-orange-100">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold !text-stone-800">Products</span>
                  <button
                    type="button"
                    onClick={handleAddManualRow}
                    className="text-xs font-semibold text-orange-600 hover:underline inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add Product</span>
                  </button>
                </div>

                <div className="space-y-2.5">
                  {manualItems.map((row, idx) => (
                    <div key={idx} className="flex items-center gap-2.5">
                      <div className="flex-1 min-w-0">
                        <FormSelect
                          searchable
                          searchPlaceholder="Search product..."
                          ariaLabel="Select product"
                          value={row.productId}
                          onChange={(val) =>
                            setManualItems((prev) =>
                              prev.map((it, i) => (i === idx ? { ...it, productId: val } : it))
                            )
                          }
                          options={products.map((p) => ({
                            value: p.id,
                            label: `${p.name} — ৳${Number(p.sellingPrice || 0).toLocaleString()}`,
                          }))}
                        />
                      </div>

                      <div className="w-24 shrink-0">
                        <FormInput
                          type="number"
                          min={1}
                          value={row.qty}
                          onChange={(e) =>
                            setManualItems((prev) =>
                              prev.map((it, i) =>
                                i === idx
                                  ? { ...it, qty: Math.max(1, Number(e.target.value) || 1) }
                                  : it
                              )
                            )
                          }
                          className="text-center font-semibold"
                        />
                      </div>

                      {manualItems.length > 1 && (
                        <button
                          type="button"
                          onClick={() =>
                            setManualItems((prev) => prev.filter((_, i) => i !== idx))
                          }
                          className="p-2 rounded-lg text-rose-500 hover:bg-rose-50 cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              {/* Delivery Fee & Summary */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-orange-100 items-end">
                <FormInput
                  id="mShipping"
                  label="Delivery Fee (৳)"
                  type="number"
                  min={0}
                  value={shippingCost}
                  onChange={(e) => setShippingCost(e.target.value)}
                />
                <FormInput
                  id="mNotes"
                  label="Notes (Optional)"
                  type="text"
                  placeholder="Any special instruction"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                />
              </div>

              <div className="p-4 rounded-xl bg-[#FAF5EE] border border-orange-200/70 flex items-center justify-between text-xs sm:text-sm">
                <span className="!text-stone-600">
                  Subtotal: <strong>৳{manualSubtotal.toLocaleString()}</strong> + Delivery:{" "}
                  <strong>৳{deliveryFee.toLocaleString()}</strong>
                </span>
                <span className="text-base font-bold text-orange-600 tabular-nums">
                  Total: ৳{manualGrandTotal.toLocaleString()}
                </span>
              </div>

              <div className="flex justify-end gap-3 pt-1">
                <ActionButton
                  type="button"
                  variant="outline"
                  onClick={() => setIsManualOpen(false)}
                >
                  Cancel
                </ActionButton>
                <ActionButton type="submit" disabled={submittingManual}>
                  <Plus className="w-4 h-4" />
                  <span>{submittingManual ? "Creating..." : "Create Order"}</span>
                </ActionButton>
              </div>
            </form>
          </div>
        </div>
      )}
    </AdminShell>
  );
}
