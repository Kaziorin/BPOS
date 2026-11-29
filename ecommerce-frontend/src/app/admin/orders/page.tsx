"use client";

import React, { useEffect, useState } from "react";
import { Plus, Trash2, X, MapPin, Phone, Mail, Package, ShoppingBag } from "lucide-react";
import AdminShell from "@/components/admin/AdminShell";
import FormInput from "@/components/ui/FormInput";
import FormSelect from "@/components/ui/FormSelect";
import ActionButton from "@/components/ui/ActionButton";
import { StorefrontAPI } from "@/lib/api";
import {
  AdminOverviewData,
  ORDER_STATUSES,
  fetchAdminOverview,
  updateAdminOrderStatus,
} from "@/lib/adminApi";
import toast from "react-hot-toast";

const STATUS_BADGE_STYLES: Record<string, string> = {
  DELIVERED: "bg-emerald-50 border-emerald-200 text-emerald-700",
  COMPLETED: "bg-emerald-50 border-emerald-200 text-emerald-700",
  CONFIRMED: "bg-emerald-50 border-emerald-200 text-emerald-700",
  CANCELLED: "bg-rose-50 border-rose-200 text-rose-700",
  SHIPPED: "bg-sky-50 border-sky-200 text-sky-700",
  PROCESSING: "bg-amber-50 border-amber-200 text-amber-700",
  PENDING: "bg-[#FFF1E0] border-orange-200 text-orange-700",
};

function parseShippingAndPayment(note?: string) {
  if (!note) return { address: "-", payment: "COD" };
  const parts = note.split("|").map((p) => p.trim());
  let address = note;
  let payment = "COD";
  for (const part of parts) {
    if (part.toLowerCase().startsWith("shipping:")) {
      address = part.slice("shipping:".length).trim();
    } else if (part.toLowerCase().startsWith("payment:")) {
      payment = part.slice("payment:".length).trim();
    }
  }
  return { address, payment };
}

export default function AdminOrdersPage() {
  const [data, setData] = useState<AdminOverviewData | null>(null);
  const [loading, setLoading] = useState(true);
  const [updatingId, setUpdatingId] = useState<string | null>(null);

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

  const load = async () => {
    setLoading(true);
    try {
      const res = await fetchAdminOverview();
      setData(res);
      if (res.products?.length > 0 && manualItems.length === 0) {
        setManualItems([{ productId: res.products[0].id, qty: 1 }]);
      }
    } catch {
      toast.error("Failed to load orders");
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
      toast.success(`Order status updated to ${nextStatus.toLowerCase()}`);
    } catch {
      toast.error("Failed to update order status");
    } finally {
      setUpdatingId(null);
    }
  };

  const products = data?.products || [];
  const orders = data?.orders || [];
  const stats = data?.stats;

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
      toast.success(`Manual order #${res.orderNo || ""} created!`);
      setIsManualOpen(false);
      setCustName("");
      setCustPhone("");
      setCustEmail("");
      setShippingAddress("");
      setNotes("");
      if (products.length > 0) setManualItems([{ productId: products[0].id, qty: 1 }]);
      await load();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || "Failed to create manual order");
    } finally {
      setSubmittingManual(false);
    }
  };

  return (
    <AdminShell
      title="Online Orders"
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
              Online Orders ({orders.length})
            </h2>
            <p className="text-xs !text-stone-500">
              Click any order status pill directly to update fulfillment status.
            </p>
          </div>
          <ActionButton
            type="button"
            onClick={() => setIsManualOpen(true)}
            className="!h-9 !px-4 !text-xs"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Create Manual Order</span>
          </ActionButton>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-[#FAF5EE] border-b border-orange-100 text-[11px] font-semibold !text-stone-600">
                <th className="py-3 pl-5 pr-4">Order ID &amp; Date</th>
                <th className="py-3 px-4">Customer &amp; Contact</th>
                <th className="py-3 px-4">Delivery Address</th>
                <th className="py-3 px-4">Items &amp; Qty</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 pl-4 pr-5 text-right">Total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-orange-100">
              {orders.map((ord) => {
                const { address, payment } = parseShippingAndPayment(ord.note);
                const statusKey = (ord.status || "PENDING").toUpperCase();
                const statusStyle =
                  STATUS_BADGE_STYLES[statusKey] || "bg-[#FFF1E0] border-orange-200 text-orange-700";

                return (
                  <tr key={ord.id} className="hover:bg-[#FAF8F5] align-top">
                    <td className="py-4 pl-5 pr-4 whitespace-nowrap">
                      <span className="font-mono font-bold !text-stone-800 block">
                        #{ord.orderNo}
                      </span>
                      <span className="text-[11px] !text-stone-400 block mt-0.5">
                        {ord.createdAt
                          ? new Date(ord.createdAt).toLocaleDateString("en-US", {
                              month: "short",
                              day: "numeric",
                              year: "numeric",
                            })
                          : "Recent"}
                      </span>
                      <span className="inline-block mt-1 px-2 py-0.5 rounded bg-stone-100 text-[10px] font-semibold text-stone-600">
                        {payment}
                      </span>
                    </td>

                    <td className="py-4 px-4 space-y-1 min-w-[160px]">
                      <p className="font-semibold !text-stone-800">
                        {ord.customerName || "Customer"}
                      </p>
                      {ord.customerPhone && (
                        <p className="text-[11px] !text-stone-500 flex items-center gap-1">
                          <Phone className="w-3 h-3 text-orange-600" />
                          <span>{ord.customerPhone}</span>
                        </p>
                      )}
                      {ord.customerEmail && (
                        <p className="text-[11px] !text-stone-500 flex items-center gap-1">
                          <Mail className="w-3 h-3 text-orange-600" />
                          <span className="truncate max-w-[160px]">{ord.customerEmail}</span>
                        </p>
                      )}
                    </td>

                    <td className="py-4 px-4 max-w-[220px]">
                      <p className="!text-stone-600 leading-relaxed flex items-start gap-1.5">
                        <MapPin className="w-3.5 h-3.5 text-orange-600 shrink-0 mt-0.5" />
                        <span>{address}</span>
                      </p>
                    </td>

                    <td className="py-4 px-4 min-w-[200px]">
                      {ord.items && ord.items.length > 0 ? (
                        <div className="space-y-1">
                          {ord.items.map((it: any) => (
                            <div
                              key={it.id}
                              className="flex items-center justify-between gap-2 px-2.5 py-1 rounded-lg bg-[#FAF8F5] border border-orange-100"
                            >
                              <span className="!text-stone-700 truncate max-w-[150px]">
                                {it.productName || "Item"}
                              </span>
                              <span className="font-semibold text-orange-700 shrink-0 tabular-nums">
                                &times;{Number(it.qtyOrdered || 1)}
                              </span>
                            </div>
                          ))}
                          <p className="text-[11px] !text-stone-400 pt-0.5">
                            Total Qty: <strong className="!text-stone-700">{ord.totalQty || 0}</strong>
                          </p>
                        </div>
                      ) : (
                        <span className="!text-stone-400 inline-flex items-center gap-1">
                          <Package className="w-3.5 h-3.5" /> No items
                        </span>
                      )}
                    </td>

                    <td className="py-4 px-4 whitespace-nowrap">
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
                    </td>

                    <td className="py-4 pl-4 pr-5 text-right font-bold text-orange-600 tabular-nums whitespace-nowrap text-sm">
                      ৳{(ord.total || 0).toLocaleString()}
                    </td>
                  </tr>
                );
              })}

              {orders.length === 0 && (
                <tr>
                  <td colSpan={6} className="py-10 text-center !text-stone-500">
                    No website orders found yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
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
