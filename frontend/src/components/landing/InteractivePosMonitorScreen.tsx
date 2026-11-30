"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  Banknote,
  CheckCircle2,
  CreditCard,
  Minus,
  Plus,
  Printer,
  RotateCcw,
  Search,
  ShoppingBag,
  Smartphone,
  Trash2,
  X,
} from "lucide-react";
import type { DemoProduct, PosVerticalDemoSpec } from "./pos-demo-data";

interface CartLine {
  product: DemoProduct;
  qty: number;
}

type PaymentMethod = "CASH" | "CARD" | "MFS";
type CheckoutStep = "cart" | "confirm" | "done";

export function InteractivePosMonitorScreen({
  spec,
  autoPlay,
  onUserInteract,
  onCycleComplete,
}: {
  spec: PosVerticalDemoSpec;
  autoPlay: boolean;
  onUserInteract: () => void;
  onCycleComplete: () => void;
}) {
  const [searchQuery, setSearchQuery] = useState("");
  const [activeCategory, setActiveCategory] = useState("All");
  const [cart, setCart] = useState<CartLine[]>([]);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("CASH");
  const [checkoutStep, setCheckoutStep] = useState<CheckoutStep>("cart");
  const [tenderedInput, setTenderedInput] = useState("");
  const [todaySales, setTodaySales] = useState(14250);
  const [ordersCount, setOrdersCount] = useState(18);
  const [lastInvoiceNo, setLastInvoiceNo] = useState("INV-408019");
  const [lastSettledTotal, setLastSettledTotal] = useState(0);

  // Subtle animation target states when Auto-Demo runs
  const [highlightedProductId, setHighlightedProductId] = useState<string | null>(null);
  const [highlightedAction, setHighlightedAction] = useState<"process" | "confirm" | null>(null);

  const cycleCompleteRef = useRef(onCycleComplete);
  cycleCompleteRef.current = onCycleComplete;

  // Reset cart & filter when industry terminal changes
  useEffect(() => {
    setSearchQuery("");
    setActiveCategory("All");
    setCart([]);
    setCheckoutStep("cart");
    setPaymentMethod("CASH");
    setTenderedInput("");
    setHighlightedProductId(null);
    setHighlightedAction(null);
  }, [spec.id]);

  // Animated Auto-Pilot walkthrough: taps products -> opens Process Sale -> hits Confirm Sale
  useEffect(() => {
    if (!autoPlay) {
      setHighlightedProductId(null);
      setHighlightedAction(null);
      return;
    }

    const timers: number[] = [];
    const queue = (ms: number, fn: () => void) => {
      timers.push(window.setTimeout(fn, ms));
    };

    const p1 = spec.products[0];
    const p2 = spec.products[3] ?? spec.products[1];
    const p3 = spec.products[2] ?? spec.products[1];

    // Ensure fresh demo run starts cleanly in Cart view
    setCart([]);
    setCheckoutStep("cart");
    setActiveCategory("All");
    setPaymentMethod("CASH");

    if (p1) {
      queue(450, () => setHighlightedProductId(p1.id));
      queue(850, () => {
        setCart([{ product: p1, qty: 1 }]);
        setHighlightedProductId(null);
      });
    }

    if (p2) {
      queue(1500, () => setHighlightedProductId(p2.id));
      queue(1900, () => {
        setCart((prev) => {
          const exists = prev.find((c) => c.product.id === p2.id);
          if (exists) {
            return prev.map((c) =>
              c.product.id === p2.id ? { ...c, qty: c.qty + 1 } : c
            );
          }
          return [...prev, { product: p2, qty: 1 }];
        });
        setHighlightedProductId(null);
      });
    }

    if (p3) {
      queue(2550, () => setHighlightedProductId(p3.id));
      queue(2950, () => {
        setCart((prev) => {
          const exists = prev.find((c) => c.product.id === p3.id);
          if (exists) {
            return prev.map((c) =>
              c.product.id === p3.id ? { ...c, qty: c.qty + 1 } : c
            );
          }
          return [...prev, { product: p3, qty: 1 }];
        });
        setHighlightedProductId(null);
      });
    }

    // Highlight Process Sale button then open Confirm Sale panel
    queue(3650, () => setHighlightedAction("process"));
    queue(4100, () => {
      setHighlightedAction(null);
      setCheckoutStep("confirm");
    });

    // Highlight Confirm Sale button then finalize sale
    queue(5250, () => setHighlightedAction("confirm"));
    queue(5750, () => {
      setHighlightedAction(null);
      const demoTotal = (() => {
        const sub = (p1?.price ?? 0) + (p2?.price ?? 0) + (p3?.price ?? 0);
        return sub + Math.round(sub * spec.vatRate);
      })();
      setLastSettledTotal(demoTotal);
      setLastInvoiceNo(`INV-${Math.floor(408100 + Math.random() * 800)}`);
      setTodaySales((s) => s + demoTotal);
      setOrdersCount((n) => n + 1);
      setCheckoutStep("done");
    });

    // Show receipt confirmation briefly, then rotate to next POS vertical
    queue(7900, () => {
      cycleCompleteRef.current();
    });

    return () => {
      timers.forEach((t) => window.clearTimeout(t));
    };
  }, [autoPlay, spec.id, spec.products, spec.vatRate]);

  const filteredProducts = useMemo(() => {
    return spec.products.filter((prod) => {
      const catOk = activeCategory === "All" || prod.category === activeCategory;
      const q = searchQuery.trim().toLowerCase();
      const searchOk =
        !q ||
        prod.name.toLowerCase().includes(q) ||
        prod.sku.toLowerCase().includes(q);
      return catOk && searchOk;
    });
  }, [spec.products, activeCategory, searchQuery]);

  const subtotal = useMemo(
    () => cart.reduce((sum, item) => sum + item.product.price * item.qty, 0),
    [cart]
  );
  const vatAmount = Math.round(subtotal * spec.vatRate);
  const grandTotal = subtotal + vatAmount;
  const totalQty = cart.reduce((sum, item) => sum + item.qty, 0);

  const parsedTendered = Number(tenderedInput) || grandTotal;
  const changeAmount = Math.max(0, parsedTendered - grandTotal);

  const pauseAutoIfRunning = () => {
    if (autoPlay) onUserInteract();
  };

  const addProductToCart = (prod: DemoProduct) => {
    pauseAutoIfRunning();
    setCheckoutStep("cart");
    setCart((prev) => {
      const existing = prev.find((line) => line.product.id === prod.id);
      if (existing) {
        return prev.map((line) =>
          line.product.id === prod.id ? { ...line, qty: line.qty + 1 } : line
        );
      }
      return [...prev, { product: prod, qty: 1 }];
    });
  };

  const updateCartQty = (prodId: string, delta: number) => {
    pauseAutoIfRunning();
    setCart((prev) =>
      prev
        .map((line) =>
          line.product.id === prodId ? { ...line, qty: line.qty + delta } : line
        )
        .filter((line) => line.qty > 0)
    );
  };

  const handleOpenProcessSale = () => {
    if (cart.length === 0) return;
    pauseAutoIfRunning();
    setTenderedInput(String(grandTotal));
    setCheckoutStep("confirm");
  };

  const handleConfirmSale = () => {
    if (cart.length === 0) return;
    pauseAutoIfRunning();
    setLastSettledTotal(grandTotal);
    setLastInvoiceNo(`INV-${Math.floor(408100 + Math.random() * 899)}`);
    setTodaySales((s) => s + grandTotal);
    setOrdersCount((n) => n + 1);
    setCheckoutStep("done");
  };

  const handleStartNewSale = () => {
    pauseAutoIfRunning();
    setCart([]);
    setTenderedInput("");
    setCheckoutStep("cart");
  };

  const SpecIcon = spec.icon;

  return (
    <div className="relative w-full h-[380px] sm:h-[415px] bg-[#F8FAFC] text-slate-900 flex flex-col overflow-hidden select-none">
      {/* Authentic SalePay POS Top App Header */}
      <div className="flex items-center justify-between gap-2 bg-white border-b border-slate-200 px-3 py-1.5 shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/logos/salepay-logo-blue.png"
            alt="SalePay"
            className="h-5 w-auto object-contain shrink-0"
          />
          <span
            className={`hidden sm:inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider border ${spec.accentSoftBgClass} ${spec.accentTextClass} ${spec.accentBorderClass}`}
          >
            <SpecIcon size={10} />
            {spec.posBadgeText}
          </span>
        </div>

        {/* Working Search Filter */}
        <div className="relative flex-1 max-w-[230px]">
          <Search
            size={12}
            className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400"
          />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => {
              pauseAutoIfRunning();
              setSearchQuery(e.target.value);
            }}
            placeholder={`Search ${spec.shortLabel} SKU...`}
            className="w-full rounded-md border border-slate-200 bg-slate-50 pl-7 pr-2 py-1 text-[11px] text-slate-800 placeholder:text-slate-400 focus:border-sky-500 focus:bg-white focus:outline-none"
          />
        </div>

        {/* Live Telemetry counters that increment on Confirm Sale */}
        <div className="hidden md:flex items-center gap-2 shrink-0 text-[10px]">
          <div className="rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5">
            <span className="text-slate-400 mr-1">Sales:</span>
            <span className="font-bold text-slate-900 tabular-nums">
              ৳{todaySales.toLocaleString()}
            </span>
          </div>
          <div className="rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5">
            <span className="text-slate-400 mr-1">Orders:</span>
            <span className="font-bold text-slate-900 tabular-nums">
              {ordersCount}
            </span>
          </div>
        </div>
      </div>

      {/* Main Split Body: Left Product Catalog | Right Current Sale Cart */}
      <div className="flex-1 grid grid-cols-1 md:grid-cols-12 min-h-0">
        {/* LEFT 7 COLS: Categories + Interactive Product Cards */}
        <div className="md:col-span-7 p-2.5 flex flex-col gap-2 min-h-0 overflow-hidden bg-[#F4F6FA]">
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar shrink-0">
            {spec.categories.map((cat) => {
              const active = activeCategory === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => {
                    pauseAutoIfRunning();
                    setActiveCategory(cat);
                  }}
                  className={`rounded-md px-2.5 py-1 text-[10px] sm:text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                    active
                      ? `${spec.accentBgClass} text-white shadow-xs`
                      : "bg-white border border-slate-200 text-slate-600 hover:bg-slate-100"
                  }`}
                >
                  {cat}
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 flex-1 overflow-y-auto pr-0.5 content-start">
            {filteredProducts.map((prod) => {
              const inCartQty =
                cart.find((c) => c.product.id === prod.id)?.qty ?? 0;
              const isAutoTapped = highlightedProductId === prod.id;

              return (
                <motion.button
                  key={prod.id}
                  type="button"
                  onClick={() => addProductToCart(prod)}
                  animate={
                    isAutoTapped
                      ? { scale: 0.96, y: 1 }
                      : { scale: 1, y: 0 }
                  }
                  transition={{ duration: 0.16 }}
                  className={`group relative rounded-lg border bg-white p-2.5 text-left transition-all cursor-pointer flex flex-col justify-between gap-2 min-h-[104px] hover:border-slate-300 hover:shadow-sm ${
                    isAutoTapped
                      ? `ring-2 ring-offset-1 ${spec.accentBorderClass} shadow-md`
                      : inCartQty > 0
                      ? `${spec.accentBorderClass}`
                      : "border-slate-200"
                  }`}
                >
                  <div className="space-y-1">
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-[9px] font-mono text-slate-400">
                        {prod.sku}
                      </span>
                      {inCartQty > 0 ? (
                        <span
                          className={`rounded-full px-1.5 py-0.5 text-[9px] font-bold text-white ${spec.accentBgClass}`}
                        >
                          {inCartQty}×
                        </span>
                      ) : prod.badge ? (
                        <span
                          className={`rounded px-1.5 py-0.5 text-[9px] font-semibold ${spec.accentSoftBgClass} ${spec.accentTextClass}`}
                        >
                          {prod.badge}
                        </span>
                      ) : null}
                    </div>

                    <p className="text-[11px] font-bold text-slate-900 leading-tight line-clamp-2">
                      {prod.name}
                    </p>
                  </div>

                  <div className="flex items-center justify-between gap-1 pt-1 border-t border-slate-100">
                    <div>
                      <p className="text-xs font-bold text-slate-900 tabular-nums">
                        ৳{prod.price.toLocaleString()}
                      </p>
                      <p className="text-[9px] text-slate-400">
                        {prod.stock} {prod.unit}
                      </p>
                    </div>
                    <span
                      className={`flex h-6 w-6 items-center justify-center rounded-md text-white transition-transform group-hover:scale-105 ${spec.accentBgClass}`}
                    >
                      <Plus size={13} strokeWidth={2.5} />
                    </span>
                  </div>
                </motion.button>
              );
            })}
          </div>
        </div>

        {/* RIGHT 5 COLS: Live Cart + Payment + Process Sale Button */}
        <div className="md:col-span-5 bg-white border-t md:border-t-0 md:border-l border-slate-200 flex flex-col justify-between min-h-0">
          {/* Cart Header */}
          <div className="px-3 py-2 border-b border-slate-100 flex items-center justify-between gap-2 shrink-0">
            <div className="flex items-center gap-1.5">
              <ShoppingBag size={13} className={spec.accentTextClass} />
              <span className="text-xs font-bold text-slate-900">
                Current Sale
              </span>
              <span className="rounded-full bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600 tabular-nums">
                {totalQty}
              </span>
            </div>
            {cart.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  pauseAutoIfRunning();
                  setCart([]);
                }}
                className="text-[10px] font-semibold text-rose-600 hover:text-rose-700 cursor-pointer"
              >
                Clear
              </button>
            )}
          </div>

          {/* Cart Line Items */}
          <div className="flex-1 overflow-y-auto px-3 py-1.5 divide-y divide-slate-100">
            {cart.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-center py-6 px-3 text-slate-400 space-y-1">
                <ShoppingBag size={22} className="text-slate-300" />
                <p className="text-[11px] font-medium text-slate-500">
                  Cart is empty
                </p>
                <p className="text-[10px] text-slate-400">
                  Tap any item on the left to start billing
                </p>
              </div>
            ) : (
              <AnimatePresence initial={false}>
                {cart.map((line) => (
                  <motion.div
                    key={line.product.id}
                    initial={{ opacity: 0, x: 12 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -12 }}
                    transition={{ duration: 0.18 }}
                    className="py-1.5 flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="text-[11px] font-semibold text-slate-800 truncate">
                        {line.product.name}
                      </p>
                      <p className="text-[10px] text-slate-400 tabular-nums">
                        ৳{line.product.price.toLocaleString()} / {line.product.unit}
                      </p>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => updateCartQty(line.product.id, -1)}
                        aria-label="Decrease quantity"
                        className="h-5 w-5 rounded border border-slate-200 bg-slate-50 hover:bg-slate-100 flex items-center justify-center text-slate-600 cursor-pointer"
                      >
                        <Minus size={10} />
                      </button>
                      <span className="w-5 text-center text-[11px] font-bold text-slate-900 tabular-nums">
                        {line.qty}
                      </span>
                      <button
                        type="button"
                        onClick={() => updateCartQty(line.product.id, 1)}
                        aria-label="Increase quantity"
                        className="h-5 w-5 rounded border border-slate-200 bg-slate-50 hover:bg-slate-100 flex items-center justify-center text-slate-600 cursor-pointer"
                      >
                        <Plus size={10} />
                      </button>
                    </div>

                    <div className="text-right shrink-0 flex items-center gap-1">
                      <span className="text-[11px] font-bold text-slate-900 tabular-nums">
                        ৳{(line.product.price * line.qty).toLocaleString()}
                      </span>
                      <button
                        type="button"
                        onClick={() => updateCartQty(line.product.id, -line.qty)}
                        aria-label="Remove item"
                        className="text-slate-300 hover:text-rose-500 cursor-pointer"
                      >
                        <Trash2 size={11} />
                      </button>
                    </div>
                  </motion.div>
                ))}
              </AnimatePresence>
            )}
          </div>

          {/* Cart Footer: Customer + Summary + Payment Pills + Process Sale */}
          <div className="border-t border-slate-200 bg-slate-50/70 px-3 py-2 space-y-2 shrink-0">
            <div className="flex items-center justify-between text-[10px] text-slate-500">
              <span className="truncate font-medium text-slate-700">
                {spec.customerDefault}
              </span>
              <span className="font-mono">{spec.vatLabel}</span>
            </div>

            <div className="space-y-0.5 text-[11px]">
              <div className="flex justify-between text-slate-500">
                <span>Subtotal</span>
                <span className="tabular-nums">৳{subtotal.toLocaleString()}</span>
              </div>
              <div className="flex justify-between text-slate-500">
                <span>{spec.vatLabel}</span>
                <span className="tabular-nums">৳{vatAmount.toLocaleString()}</span>
              </div>
              <div className="flex justify-between text-sm font-bold text-slate-900 pt-1 border-t border-slate-200">
                <span>Grand Total</span>
                <span className={`tabular-nums ${spec.accentTextClass}`}>
                  ৳{grandTotal.toLocaleString()}
                </span>
              </div>
            </div>

            {/* Quick Payment Switch */}
            <div className="grid grid-cols-3 gap-1">
              {(
                [
                  { id: "CASH", label: "Cash", icon: Banknote },
                  { id: "CARD", label: "Card", icon: CreditCard },
                  { id: "MFS", label: "bKash", icon: Smartphone },
                ] as const
              ).map((pm) => {
                const PmIcon = pm.icon;
                const active = paymentMethod === pm.id;
                return (
                  <button
                    key={pm.id}
                    type="button"
                    onClick={() => {
                      pauseAutoIfRunning();
                      setPaymentMethod(pm.id);
                    }}
                    className={`rounded border py-1 text-[10px] font-semibold flex items-center justify-center gap-1 cursor-pointer transition-colors ${
                      active
                        ? "border-slate-900 bg-slate-900 text-white"
                        : "border-slate-200 bg-white text-slate-600 hover:bg-slate-100"
                    }`}
                  >
                    <PmIcon size={10} />
                    <span>{pm.label}</span>
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              disabled={cart.length === 0}
              onClick={handleOpenProcessSale}
              className={`w-full rounded-lg py-2 px-3 text-xs font-bold text-white transition-all flex items-center justify-between cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
                spec.accentBgClass
              } ${spec.accentHoverClass} ${
                highlightedAction === "process"
                  ? "ring-2 ring-offset-2 ring-slate-900 scale-[0.98]"
                  : ""
              }`}
            >
              <span>{spec.actionButtonLabel}</span>
              <span className="tabular-nums">
                ৳{grandTotal.toLocaleString()} →
              </span>
            </button>
          </div>
        </div>
      </div>

      {/* IN-MONITOR PROCESS SALE -> CONFIRM SALE & PRINT RECEIPT OVERLAY */}
      <AnimatePresence>
        {checkoutStep !== "cart" && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            className="absolute inset-0 z-20 bg-slate-950/55 backdrop-blur-[2px] flex items-center justify-center p-3"
          >
            {checkoutStep === "confirm" ? (
              <motion.div
                initial={{ opacity: 0, scale: 0.96, y: 10 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.96, y: 10 }}
                className="w-full max-w-sm rounded-xl border border-slate-200 bg-white p-4 shadow-2xl space-y-3.5"
              >
                <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
                  <div>
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                      Settle Counter Invoice
                    </p>
                    <h3 className="text-sm font-bold text-slate-900">
                      Confirm Sale • {spec.shortLabel} POS
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      pauseAutoIfRunning();
                      setCheckoutStep("cart");
                    }}
                    aria-label="Close checkout"
                    className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
                  >
                    <X size={15} />
                  </button>
                </div>

                <div className="rounded-lg bg-slate-50 border border-slate-200 p-3 space-y-1 text-xs">
                  <div className="flex justify-between text-slate-500">
                    <span>Items ({totalQty})</span>
                    <span className="tabular-nums">৳{subtotal.toLocaleString()}</span>
                  </div>
                  <div className="flex justify-between text-slate-500">
                    <span>{spec.vatLabel} (Mushak 6.3)</span>
                    <span className="tabular-nums">৳{vatAmount.toLocaleString()}</span>
                  </div>
                  <div className="flex justify-between text-base font-bold text-slate-900 pt-1.5 border-t border-slate-200">
                    <span>Net Payable</span>
                    <span className="text-rose-600 tabular-nums">
                      ৳{grandTotal.toLocaleString()}
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2.5 text-xs">
                  <div>
                    <label className="block text-[10px] font-semibold text-slate-500 mb-1">
                      Payment Method
                    </label>
                    <select
                      value={paymentMethod}
                      onChange={(e) => {
                        pauseAutoIfRunning();
                        setPaymentMethod(e.target.value as PaymentMethod);
                      }}
                      className="w-full rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-800"
                    >
                      <option value="CASH">Cash Counter</option>
                      <option value="CARD">POS Card</option>
                      <option value="MFS">bKash / Nagad</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-[10px] font-semibold text-slate-500 mb-1">
                      Received Amount (৳)
                    </label>
                    <input
                      type="number"
                      value={tenderedInput || grandTotal}
                      onChange={(e) => {
                        pauseAutoIfRunning();
                        setTenderedInput(e.target.value);
                      }}
                      className="w-full rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-bold text-slate-900 tabular-nums"
                    />
                  </div>
                </div>

                <div className="flex items-center justify-between text-xs px-1">
                  <span className="text-slate-500">Change Return</span>
                  <span className="font-bold text-emerald-700 tabular-nums">
                    ৳{changeAmount.toLocaleString()}
                  </span>
                </div>

                <div className="flex items-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      pauseAutoIfRunning();
                      setCheckoutStep("cart");
                    }}
                    className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                  >
                    Back
                  </button>
                  <button
                    type="button"
                    onClick={handleConfirmSale}
                    className={`flex-1 rounded-lg py-2 px-4 text-xs font-bold text-white flex items-center justify-center gap-1.5 cursor-pointer transition-all bg-emerald-600 hover:bg-emerald-700 ${
                      highlightedAction === "confirm"
                        ? "ring-2 ring-offset-2 ring-emerald-500 scale-[0.98]"
                        : ""
                    }`}
                  >
                    <Printer size={14} />
                    <span>Confirm Sale &amp; Print</span>
                  </button>
                </div>
              </motion.div>
            ) : (
              <motion.div
                initial={{ opacity: 0, scale: 0.94, y: 8 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0 }}
                className="w-full max-w-sm rounded-xl border border-emerald-200 bg-white p-5 shadow-2xl text-center space-y-3"
              >
                <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-emerald-50 border border-emerald-200 text-emerald-600">
                  <CheckCircle2 size={24} />
                </div>
                <div className="space-y-1">
                  <span className="inline-block rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-[10px] font-mono font-bold text-emerald-700">
                    {lastInvoiceNo} • {paymentMethod}
                  </span>
                  <h3 className="text-base font-bold text-slate-900">
                    {spec.confirmedHeadline}
                  </h3>
                  <p className="text-xs text-slate-500">
                    Total Paid:{" "}
                    <span className="font-bold text-slate-900 tabular-nums">
                      ৳{lastSettledTotal.toLocaleString()}
                    </span>{" "}
                    • {spec.vatLabel} synced to ledger
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleStartNewSale}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#0A1628] hover:bg-slate-800 px-4 py-2 text-xs font-semibold text-white cursor-pointer"
                >
                  <RotateCcw size={13} />
                  <span>Start New Sale</span>
                </button>
              </motion.div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
