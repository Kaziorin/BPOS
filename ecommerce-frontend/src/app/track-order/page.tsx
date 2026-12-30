"use client";

import React, { useState, useEffect, Suspense } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  Search,
  Package,
  CheckCircle2,
  MapPin,
  Phone,
  Calendar,
  AlertCircle,
  ArrowRight,
  MessageCircle,
  ShoppingBag,
  Hash,
} from "lucide-react";
import { StorefrontAPI } from "@/lib/api";
import { storeAssetUrl } from "@/lib/assets";
import { useTheme } from "@/context/ThemeContext";
import FormInput from "@/components/ui/FormInput";
import ActionButton from "@/components/ui/ActionButton";
import toast from "react-hot-toast";
import { getActiveIntlLocale, getCurrencySymbol } from "@/lib/format";

const ORDER_STEPS = [
  { key: "PENDING", label: "Order Placed", desc: "Received in system" },
  { key: "CONFIRMED", label: "Confirmed", desc: "Verified by store" },
  { key: "PROCESSING", label: "Packed & Ready", desc: "Prepared at warehouse" },
  { key: "SHIPPED", label: "In Transit", desc: "Out for delivery" },
  { key: "DELIVERED", label: "Delivered", desc: "Completed" },
];

function TrackOrderContent() {
  const searchParams = useSearchParams();
  const initialOrderNo = searchParams.get("orderNo") || "";
  const initialPhone = searchParams.get("phone") || "";

  const { theme } = useTheme();
  const [orderNo, setOrderNo] = useState(initialOrderNo);
  const [phone, setPhone] = useState(initialPhone);
  const [loading, setLoading] = useState(false);
  const [order, setOrder] = useState<any>(null);
  const [searched, setSearched] = useState(false);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  useEffect(() => {
    if ((order?.status || "").toUpperCase() !== "PENDING") return;
    const timer = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [order?.status]);

  const cancelWindowMinutes = Number(order?.cancelWindowMinutes ?? 15);
  const remainingCancelSeconds = (() => {
    if (!order || (order.status || "").toUpperCase() !== "PENDING" || !order.createdAt || cancelWindowMinutes <= 0) {
      return 0;
    }
    const createdMs = new Date(order.createdAt).getTime();
    if (Number.isNaN(createdMs)) return 0;
    return Math.max(0, Math.floor((createdMs + cancelWindowMinutes * 60 * 1000 - nowMs) / 1000));
  })();

  const formatCountdown = (totalSeconds: number) => {
    const mins = Math.floor(totalSeconds / 60);
    const secs = totalSeconds % 60;
    return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
  };

  useEffect(() => {
    if (initialOrderNo) {
      setOrderNo(initialOrderNo);
      setPhone(initialPhone);
      executeTracking(initialOrderNo, initialPhone);
    }
  }, [initialOrderNo, initialPhone]);

  const executeTracking = async (searchNum: string, phoneNum?: string) => {
    try {
      setLoading(true);
      setSearched(true);
      const res = await StorefrontAPI.trackOrder(searchNum.trim(), phoneNum?.trim() || undefined);
      if (res && (res.id || res.orderNo)) {
        setOrder(res);
      } else {
        setOrder(null);
      }
    } catch {
      setOrder(null);
    } finally {
      setLoading(false);
    }
  };

  const handleTrack = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!orderNo.trim()) {
      toast.error("Please enter an Order ID");
      return;
    }
    executeTracking(orderNo, phone);
  };

  const getStepIndex = (status?: string) => {
    const s = (status || "PENDING").toUpperCase();
    if (s === "DELIVERED" || s === "COMPLETED") return 4;
    if (s === "SHIPPED" || s === "IN_TRANSIT" || s === "DISPATCHED") return 3;
    if (s === "PROCESSING" || s === "PACKED") return 2;
    if (s === "CONFIRMED" || s === "PAID") return 1;
    return 0;
  };

  const currentStep = getStepIndex(order?.status);

  return (
    <div className="min-h-[75vh] bg-[#FAF8F5]">
      <div className="max-w-[1720px] 2xl:max-w-[1800px] mx-auto px-4 sm:px-6 md:px-8 xl:px-12 py-8 sm:py-10 space-y-6">
        {/* Clean Page Header */}
        <div className="pb-4 border-b border-orange-200/70">
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight !text-stone-800">
            Track <span className="text-orange-600">Order</span>
          </h1>
        </div>

        {/* Search Card */}
        <div className="bg-white rounded-2xl border border-orange-200/80 shadow-xs p-5 sm:p-6">
          <form onSubmit={handleTrack} className="grid grid-cols-1 md:grid-cols-12 gap-4 items-end">
            <div className="md:col-span-6">
              <FormInput
                id="orderNo"
                label="Order ID *"
                type="text"
                required
                placeholder="e.g. ORD-2026-0001"
                value={orderNo}
                onChange={(e) => setOrderNo(e.target.value)}
                leftIcon={<Hash className="w-4 h-4" />}
                className="font-mono"
              />
            </div>

            <div className="md:col-span-4">
              <FormInput
                id="phone"
                label="Phone Number (Optional)"
                type="tel"
                placeholder="e.g. 01700000000"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                leftIcon={<Phone className="w-4 h-4" />}
              />
            </div>

            <div className="md:col-span-2">
              <ActionButton type="submit" disabled={loading} className="w-full">
                <Search className="w-4 h-4" />
                <span>{loading ? "Searching..." : "Track"}</span>
              </ActionButton>
            </div>
          </form>
        </div>

        {/* Search Results */}
        {searched && (
          <div>
            {order ? (
              <div className="space-y-6">
                {/* Order Summary & Progress */}
                <div className="bg-white rounded-2xl border border-orange-200/80 shadow-xs p-5 sm:p-6 space-y-6">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-orange-100">
                    <div>
                      <div className="flex flex-wrap items-center gap-2.5">
                        <h2 className="text-lg sm:text-xl font-bold font-mono !text-stone-800">
                          #{order.orderNo || order.id}
                        </h2>
                        <span className="px-3 py-1 rounded-full text-xs font-semibold capitalize bg-[#FFF1E0] border border-orange-200 text-orange-700">
                          {(order.status || "processing").toLowerCase().replace(/_/g, " ")}
                        </span>
                        {remainingCancelSeconds > 0 && (
                          <span className="px-2.5 py-1 rounded-full text-[11px] font-semibold bg-amber-50 border border-amber-200 text-amber-800 tabular-nums">
                            {formatCountdown(remainingCancelSeconds)} left to cancel
                          </span>
                        )}
                      </div>
                      <p className="text-xs !text-stone-500 mt-1.5 flex items-center gap-1.5">
                        <Calendar className="w-3.5 h-3.5 text-orange-600" />
                        <span>
                          Placed on{" "}
                          {order.createdAt
                            ? new Date(order.createdAt).toLocaleDateString(getActiveIntlLocale(), {
                                month: "short",
                                day: "numeric",
                                year: "numeric",
                                hour: "2-digit",
                                minute: "2-digit",
                              })
                            : "Recent"}
                        </span>
                      </p>
                    </div>

                    <a
                      href={`https://wa.me/${(theme.whatsappOrderPhone || "+8801700000000").replace(/[^0-9]/g, "")}?text=Inquiry about order ${order.orderNo || order.id}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="h-10 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 !text-white font-semibold text-xs inline-flex items-center gap-1.5 transition-colors self-start sm:self-auto"
                    >
                      <MessageCircle className="w-4 h-4" />
                      <span>Ask on WhatsApp</span>
                    </a>
                  </div>

                  {/* 5-Step Progress Timeline */}
                  <div className="py-4">
                    <div className="relative">
                      <div className="absolute top-5 -translate-y-1/2 left-[10%] right-[10%] h-1 bg-orange-100 rounded-full hidden sm:block">
                        <div
                          className="h-full bg-orange-600 rounded-full transition-all duration-500"
                          style={{
                            width: `${(currentStep / (ORDER_STEPS.length - 1)) * 100}%`,
                          }}
                        />
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-5 gap-4 relative z-10">
                        {ORDER_STEPS.map((st, i) => {
                          const isDone = i <= currentStep;
                          const isCurrent = i === currentStep;

                          return (
                            <div
                              key={st.key}
                              className="flex sm:flex-col items-center sm:text-center gap-3 sm:gap-2"
                            >
                              <div
                                className={`w-10 h-10 rounded-full flex items-center justify-center font-bold text-xs transition-all ${
                                  isDone
                                    ? "bg-orange-600 !text-white shadow-sm"
                                    : "bg-[#FAF5EE] !text-stone-400 border border-orange-200/80"
                                } ${isCurrent ? "ring-4 ring-orange-200" : ""}`}
                              >
                                {isDone ? <CheckCircle2 className="w-5 h-5" /> : i + 1}
                              </div>
                              <div>
                                <span
                                  className={`block text-xs font-semibold capitalize ${
                                    isDone ? "!text-orange-700" : "!text-stone-500"
                                  }`}
                                >
                                  {st.label}
                                </span>
                                <span className="block text-[11px] !text-stone-500">{st.desc}</span>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  </div>

                  {/* Customer & Payment Summary */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-5 border-t border-orange-100 text-xs">
                    <div className="p-4 rounded-xl bg-[#FAF8F5] border border-orange-100 space-y-1.5">
                      <span className="text-xs font-semibold !text-orange-700 capitalize block">
                        Delivery Destination
                      </span>
                      <p className="font-semibold !text-stone-700 flex items-center gap-1.5">
                        <MapPin className="w-3.5 h-3.5 text-orange-600" />
                        <span>{order.customerName || "Customer"}</span>
                      </p>
                      <p className="!text-stone-600">
                        {order.shippingAddress || order.note || "Standard Delivery Address"}
                      </p>
                      {order.customerPhone && (
                        <p className="!text-stone-500 flex items-center gap-1.5 pt-1">
                          <Phone className="w-3 h-3 text-orange-600" />
                          <span>{order.customerPhone}</span>
                        </p>
                      )}
                    </div>

                    <div className="p-4 rounded-xl bg-[#FAF8F5] border border-orange-100 space-y-2">
                      <span className="text-xs font-semibold !text-orange-700 capitalize block">
                        Payment Summary
                      </span>
                      <div className="flex items-center justify-between !text-stone-600">
                        <span>Payment Method</span>
                        <strong className="!text-stone-700 capitalize">
                          {(order.paymentMethod || "Cash on Delivery").toLowerCase()}
                        </strong>
                      </div>
                      <div className="flex items-center justify-between !text-stone-600">
                        <span>Delivery Fee</span>
                        <span className="tabular-nums">{getCurrencySymbol()}{order.shippingCost || 60}</span>
                      </div>
                      <div className="flex items-center justify-between pt-2 border-t border-orange-100 font-bold text-sm !text-stone-800">
                        <span>Total Payable</span>
                        <span className="text-orange-600 tabular-nums">
                          {getCurrencySymbol()}{(order.total ?? order.totalAmount ?? 0).toLocaleString()}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Ordered Items List */}
                {order.items && order.items.length > 0 && (
                  <div className="bg-white rounded-2xl border border-orange-200/80 shadow-xs p-5 sm:p-6">
                    <h3 className="text-sm font-bold !text-stone-800 mb-4 flex items-center gap-2">
                      <ShoppingBag className="w-4 h-4 text-orange-600" />
                      <span>Package Contents ({order.items.length} Items)</span>
                    </h3>

                    <div className="divide-y divide-orange-100">
                      {order.items.map((it: any, idx: number) => {
                        const qtyVal = it.qtyOrdered ?? it.qty ?? it.quantity ?? 1;
                        const unitPrice = it.unitPrice ?? it.price ?? 0;
                        const rawImg = it.imageUrl || it.image || "";
                        const imgSrc = storeAssetUrl(rawImg);
                        return (
                          <div key={idx} className="py-3.5 flex items-center justify-between gap-4">
                            <div className="flex items-center gap-3">
                              <div className="w-12 h-12 rounded-xl bg-[#FAF8F5] border border-orange-100 flex items-center justify-center text-orange-600 overflow-hidden shrink-0">
                                {imgSrc ? (
                                  <img
                                    src={imgSrc}
                                    alt={it.productName || it.name || "Product"}
                                    className="w-full h-full object-cover"
                                  />
                                ) : (
                                  <Package className="w-5 h-5" />
                                )}
                              </div>
                              <div>
                                <h4 className="text-xs sm:text-sm font-semibold !text-stone-800">
                                  {it.productName || it.name || `Item #${idx + 1}`}
                                </h4>
                                <span className="text-xs !text-stone-500">
                                  Qty: <strong>{qtyVal}</strong> &times; {getCurrencySymbol()}{unitPrice}
                                </span>
                              </div>
                            </div>

                            <span className="text-xs sm:text-sm font-bold !text-stone-800 tabular-nums">
                              {getCurrencySymbol()}{(it.lineTotal ?? qtyVal * unitPrice).toLocaleString()}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className="bg-white rounded-2xl border border-orange-200/80 p-10 text-center space-y-3">
                <div className="w-12 h-12 rounded-xl bg-rose-50 border border-rose-200 text-rose-600 mx-auto flex items-center justify-center">
                  <AlertCircle className="w-6 h-6" />
                </div>
                <h3 className="text-base font-bold !text-stone-800">No Order Found</h3>
                <p className="text-xs !text-stone-500 max-w-md mx-auto">
                  No active order found for <strong>&ldquo;{orderNo}&rdquo;</strong>.
                </p>
                <div className="pt-2">
                  <Link
                    href="/products"
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#FFF1E0] hover:bg-orange-100 border border-orange-200 text-xs font-semibold text-orange-700 transition-colors"
                  >
                    <span>Browse Products</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

export default function TrackOrderPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-[60vh] bg-[#FAF8F5] flex items-center justify-center text-sm text-stone-500">
          Loading tracking data...
        </div>
      }
    >
      <TrackOrderContent />
    </Suspense>
  );
}
