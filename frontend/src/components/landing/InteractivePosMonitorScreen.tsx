"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { assetUrl } from "@/lib/assets";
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
import { getCurrencySymbol } from "@/lib/format";

interface CartLine {
  product: DemoProduct;
  qty: number;
}

interface SettledReceiptSnapshot {
  invoiceNo: string;
  items: CartLine[];
  subtotal: number;
  vat: number;
  total: number;
  tendered: number;
  change: number;
  method: PaymentMethod;
}

type PaymentMethod = "CASH" | "CARD" | "MFS";
type CheckoutStep = "cart" | "confirm" | "done";

const BARCODE_BARS = [2, 1, 3, 1, 1, 2, 3, 1, 2, 1, 2, 3, 1, 1, 2, 1, 3, 2, 1, 2];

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
  const [receipt, setReceipt] = useState<SettledReceiptSnapshot | null>(null);

  const [highlightedProductId, setHighlightedProductId] = useState<string | null>(
    null
  );
  const [highlightedAction, setHighlightedAction] = useState<
    "process" | "confirm" | null
  >(null);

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
    setReceipt(null);
    setHighlightedProductId(null);
    setHighlightedAction(null);
  }, [spec.id]);

  // Animated Auto-Pilot walkthrough: taps products -> Process Sale -> Confirm Sale -> Live Thermal Invoice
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

    setCart([]);
    setCheckoutStep("cart");
    setActiveCategory("All");
    setPaymentMethod("CASH");
    setReceipt(null);

    if (p1) {
      queue(420, () => setHighlightedProductId(p1.id));
      queue(800, () => {
        setCart([{ product: p1, qty: 1 }]);
        setHighlightedProductId(null);
      });
    }

    if (p2) {
      queue(1420, () => setHighlightedProductId(p2.id));
      queue(1800, () => {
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
      queue(2420, () => setHighlightedProductId(p3.id));
      queue(2800, () => {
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

    queue(3450, () => setHighlightedAction("process"));
    queue(3900, () => {
      setHighlightedAction(null);
      setCheckoutStep("confirm");
    });

    queue(4950, () => setHighlightedAction("confirm"));
    queue(5400, () => {
      setHighlightedAction(null);
      const demoLines: CartLine[] = [];
      for (const item of [p1, p2, p3]) {
        if (!item) continue;
        const found = demoLines.find((d) => d.product.id === item.id);
        if (found) found.qty += 1;
        else demoLines.push({ product: item, qty: 1 });
      }
      const sub = demoLines.reduce(
        (sum, line) => sum + line.product.price * line.qty,
        0
      );
      const vat = Math.round(sub * spec.vatRate);
      const total = sub + vat;
      const invoiceNo = `INV-${Math.floor(408100 + Math.random() * 800)}A`;

      setReceipt({
        invoiceNo,
        items: demoLines,
        subtotal: sub,
        vat,
        total,
        tendered: total,
        change: 0,
        method: "CASH",
      });
      setTodaySales((s) => s + total);
      setOrdersCount((n) => n + 1);
      setCheckoutStep("done");
    });

    // Display the live printed thermal invoice cleanly before moving to next vertical
    queue(8600, () => {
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
    const paid = Number(tenderedInput) || grandTotal;
    const change = Math.max(0, paid - grandTotal);
    const invoiceNo = `INV-${Math.floor(408100 + Math.random() * 899)}B`;

    setReceipt({
      invoiceNo,
      items: cart.map((line) => ({ ...line })),
      subtotal,
      vat: vatAmount,
      total: grandTotal,
      tendered: paid,
      change,
      method: paymentMethod,
    });
    setTodaySales((s) => s + grandTotal);
    setOrdersCount((n) => n + 1);
    setCheckoutStep("done");
  };

  const handleStartNewSale = () => {
    pauseAutoIfRunning();
    setCart([]);
    setTenderedInput("");
    setReceipt(null);
    setCheckoutStep("cart");
  };

  const SpecIcon = spec.icon;

  return (
    <div className="relative w-full h-[400px] sm:h-[430px] bg-[#F8FAFC] text-slate-900 flex flex-col overflow-hidden select-none">
      {/* Authentic SalePay POS Top App Header */}
      <div className="flex items-center justify-between gap-2 bg-white border-b border-slate-200 px-3 py-1.5 shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={assetUrl("/logos/salepay-logo-blue.png")}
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

        {/* Live Telemetry counters */}
        <div className="hidden md:flex items-center gap-2 shrink-0 text-[10px]">
          <div className="rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5">
            <span className="text-slate-400 mr-1">Sales:</span>
            <span className="font-bold text-slate-900 tabular-nums">
              {getCurrencySymbol()}{todaySales.toLocaleString()}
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

      {/* Main Split Body: Left Product Cards with Images | Right Current Sale Cart */}
      <div className="flex-1 grid grid-cols-1 md:grid-cols-12 min-h-0">
        {/* LEFT 7 COLS: Categories + Interactive Product Cards with Real Photos */}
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
                  className={`group relative rounded-lg border bg-white p-1.5 text-left transition-all cursor-pointer flex flex-col justify-between gap-1.5 hover:border-slate-300 hover:shadow-sm ${
                    isAutoTapped
                      ? `ring-2 ring-offset-1 ${spec.accentBorderClass} shadow-md`
                      : inCartQty > 0
                      ? `${spec.accentBorderClass}`
                      : "border-slate-200"
                  }`}
                >
                  <div>
                    {/* Real Product Photo Frame */}
                    <div className="relative h-14 sm:h-[62px] w-full rounded-md overflow-hidden bg-slate-100 border border-slate-100 mb-1.5">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={assetUrl(prod.image)}
                        alt={prod.name}
                        className="h-full w-full object-cover object-center transition-transform duration-300 group-hover:scale-105"
                      />
                      {inCartQty > 0 ? (
                        <span
                          className={`absolute top-1 right-1 rounded-full px-1.5 py-0.5 text-[9px] font-bold text-white shadow-xs ${spec.accentBgClass}`}
                        >
                          {inCartQty}×
                        </span>
                      ) : prod.badge ? (
                        <span className="absolute top-1 left-1 rounded bg-white/95 px-1.5 py-0.5 text-[8px] font-bold text-slate-800 shadow-2xs">
                          {prod.badge}
                        </span>
                      ) : null}
                    </div>

                    <p className="text-[11px] font-bold text-slate-900 leading-tight line-clamp-1 px-0.5">
                      {prod.name}
                    </p>
                    <p className="text-[9px] text-slate-400 px-0.5">
                      {prod.sku} • {prod.stock} {prod.unit}
                    </p>
                  </div>

                  <div className="flex items-center justify-between gap-1 pt-1 px-0.5 border-t border-slate-100">
                    <span className="text-[11px] font-bold text-slate-900 tabular-nums">
                      {getCurrencySymbol()}{prod.price.toLocaleString()}
                    </span>
                    <span
                      className={`flex h-5 w-5 items-center justify-center rounded text-white transition-transform group-hover:scale-105 ${spec.accentBgClass}`}
                    >
                      <Plus size={12} strokeWidth={2.5} />
                    </span>
                  </div>
                </motion.button>
              );
            })}
          </div>
        </div>

        {/* RIGHT 5 COLS: Live Cart + Payment + Process Sale Button */}
        <div className="md:col-span-5 bg-white border-t md:border-t-0 md:border-l border-slate-200 flex flex-col justify-between min-h-0">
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

          <div className="flex-1 overflow-y-auto px-3 py-1 divide-y divide-slate-100">
            {cart.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-center py-6 px-3 text-slate-400 space-y-1">
                <ShoppingBag size={22} className="text-slate-300" />
                <p className="text-[11px] font-medium text-slate-500">
                  Cart is empty
                </p>
                <p className="text-[10px] text-slate-400">
                  Tap any product card to add to cart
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
                    <div className="flex items-center gap-2 min-w-0 flex-1">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={assetUrl(line.product.image)}
                        alt=""
                        className="h-7 w-7 rounded object-cover border border-slate-200 shrink-0"
                      />
                      <div className="min-w-0">
                        <p className="text-[11px] font-semibold text-slate-800 truncate">
                          {line.product.name}
                        </p>
                        <p className="text-[10px] text-slate-400 tabular-nums">
                          {getCurrencySymbol()}{line.product.price.toLocaleString()} / {line.product.unit}
                        </p>
                      </div>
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
                      <span className="w-4 text-center text-[11px] font-bold text-slate-900 tabular-nums">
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
                        {getCurrencySymbol()}{(line.product.price * line.qty).toLocaleString()}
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
                <span className="tabular-nums">{getCurrencySymbol()}{subtotal.toLocaleString()}</span>
              </div>
              <div className="flex justify-between text-slate-500">
                <span>{spec.vatLabel}</span>
                <span className="tabular-nums">{getCurrencySymbol()}{vatAmount.toLocaleString()}</span>
              </div>
              <div className="flex justify-between text-sm font-bold text-slate-900 pt-1 border-t border-slate-200">
                <span>Grand Total</span>
                <span className={`tabular-nums ${spec.accentTextClass}`}>
                  {getCurrencySymbol()}{grandTotal.toLocaleString()}
                </span>
              </div>
            </div>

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
                {getCurrencySymbol()}{grandTotal.toLocaleString()} →
              </span>
            </button>
          </div>
        </div>
      </div>

      {/* IN-MONITOR PROCESS SALE -> CONFIRM SALE -> REAL THERMAL POS INVOICE */}
      <AnimatePresence>
        {checkoutStep !== "cart" && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            className="absolute inset-0 z-20 bg-slate-950/60 backdrop-blur-[2px] flex items-center justify-center p-2.5 sm:p-3 overflow-y-auto"
          >
            {checkoutStep === "confirm" ? (
              <motion.div
                initial={{ opacity: 0, scale: 0.96, y: 10 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.96, y: 10 }}
                className="w-full max-w-sm my-auto rounded-xl border border-slate-200 bg-white p-4 shadow-2xl space-y-3"
              >
                <div className="flex items-center justify-between border-b border-slate-100 pb-2">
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

                <div className="rounded-lg bg-slate-50 border border-slate-200 p-2.5 space-y-1 text-xs">
                  <div className="flex justify-between text-slate-500">
                    <span>Items ({totalQty})</span>
                    <span className="tabular-nums">{getCurrencySymbol()}{subtotal.toLocaleString()}</span>
                  </div>
                  <div className="flex justify-between text-slate-500">
                    <span>{spec.vatLabel} (Mushak 6.3)</span>
                    <span className="tabular-nums">{getCurrencySymbol()}{vatAmount.toLocaleString()}</span>
                  </div>
                  <div className="flex justify-between text-base font-bold text-slate-900 pt-1 border-t border-slate-200">
                    <span>Net Payable</span>
                    <span className="text-rose-600 tabular-nums">
                      {getCurrencySymbol()}{grandTotal.toLocaleString()}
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
                      className="w-full rounded-md border border-slate-200 bg-white px-2 py-1.5 text-xs font-semibold text-slate-800"
                    >
                      <option value="CASH">Cash Counter</option>
                      <option value="CARD">POS Card</option>
                      <option value="MFS">bKash / Nagad</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-[10px] font-semibold text-slate-500 mb-1">
                      Received Amount ({getCurrencySymbol()})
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
                    {getCurrencySymbol()}{changeAmount.toLocaleString()}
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
              receipt && (
                <motion.div
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  className="w-full max-w-[600px] my-auto flex flex-col sm:flex-row items-center justify-center gap-3.5"
                >
                  {/* Left: Confirmation Summary + Start New Sale */}
                  <div className="w-full sm:w-[235px] shrink-0 rounded-xl bg-white border border-emerald-200 p-4 shadow-2xl space-y-2.5 text-left">
                    <div className="flex h-9 w-9 items-center justify-center rounded-full bg-emerald-50 border border-emerald-200 text-emerald-600">
                      <CheckCircle2 size={20} />
                    </div>
                    <div className="space-y-1">
                      <span className="inline-block rounded bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-[9px] font-mono font-bold text-emerald-700">
                        {receipt.invoiceNo}
                      </span>
                      <h3 className="text-sm font-bold text-slate-900 leading-snug">
                        {spec.confirmedHeadline}
                      </h3>
                      <p className="text-[11px] text-slate-500 leading-snug">
                        Mushak 6.3 tax split &amp; inventory stock deducted automatically.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={handleStartNewSale}
                      className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#0A1628] hover:bg-slate-800 px-3 py-2 text-xs font-semibold text-white cursor-pointer"
                    >
                      <RotateCcw size={13} />
                      <span>Start New Sale</span>
                    </button>
                  </div>

                  {/* Right: Authentic Live Printed SalePay 80mm Thermal POS Invoice */}
                  <motion.div
                    initial={{ opacity: 0, y: 18 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
                    className="w-full sm:w-[335px] shrink-0 max-h-[385px] overflow-y-auto rounded-lg border border-slate-200 bg-white px-4 py-3 text-slate-900 shadow-2xl font-mono text-[10px] leading-tight"
                  >
                    <div className="text-center space-y-0.5 pb-1.5 border-b border-dashed border-slate-300">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={assetUrl("/logos/salepay-logo-blue.png")}
                        alt="SalePay"
                        className="h-4 w-auto mx-auto object-contain"
                      />
                      <p className="text-[11px] font-bold tracking-[0.18em] text-slate-900">
                        SALEPAY POS
                      </p>
                      <p className="text-[9px] text-slate-500">
                        Dhaka Flagship • BIN: 002938194-0101 • Mushak-6.3
                      </p>
                    </div>

                    <div className="py-1.5 border-b border-dashed border-slate-300 text-[9px] text-slate-600 space-y-0.5">
                      <div className="flex justify-between gap-2">
                        <span>Order: {receipt.invoiceNo}</span>
                        <span>Src: {spec.businessType}</span>
                      </div>
                      <div className="truncate">Cust: {spec.customerDefault}</div>
                    </div>

                    <div className="py-1.5 border-b border-dashed border-slate-300 space-y-1">
                      <div className="flex justify-between font-bold text-[9px] text-slate-500 border-b border-slate-200 pb-0.5">
                        <span>ITEM</span>
                        <span>QTY × RATE</span>
                        <span>TOTAL</span>
                      </div>
                      {receipt.items.map((line) => (
                        <div key={line.product.id} className="flex justify-between gap-2 text-[9.5px]">
                          <span className="truncate max-w-[135px] font-semibold text-slate-800">
                            {line.product.name}
                          </span>
                          <span className="text-slate-500 shrink-0 tabular-nums">
                            {line.qty}×{line.product.price.toLocaleString()}
                          </span>
                          <span className="font-bold text-slate-900 shrink-0 tabular-nums">
                            {getCurrencySymbol()}{(line.qty * line.product.price).toLocaleString()}
                          </span>
                        </div>
                      ))}
                    </div>

                    <div className="py-1.5 space-y-0.5 text-[9.5px] text-slate-600 border-b border-slate-300">
                      <div className="flex justify-between">
                        <span>Subtotal:</span>
                        <span className="tabular-nums">{getCurrencySymbol()}{receipt.subtotal.toLocaleString()}</span>
                      </div>
                      <div className="flex justify-between">
                        <span>{spec.vatLabel}:</span>
                        <span className="tabular-nums">{getCurrencySymbol()}{receipt.vat.toLocaleString()}</span>
                      </div>
                    </div>

                    <div className="py-1.5 flex items-center justify-between text-xs font-bold border-b border-slate-300">
                      <span>Net Payable:</span>
                      <span className="text-red-600 tabular-nums">
                        {getCurrencySymbol()}{receipt.total.toLocaleString()}
                      </span>
                    </div>

                    <div className="py-1.5 space-y-0.5 text-[9px] text-slate-600 border-b border-dashed border-slate-300">
                      <div className="flex justify-between">
                        <span>Tender Method:</span>
                        <span className="font-bold text-slate-800">{receipt.method}</span>
                      </div>
                      <div className="flex justify-between">
                        <span>Received / Paid:</span>
                        <span className="tabular-nums">{getCurrencySymbol()}{receipt.tendered.toLocaleString()}</span>
                      </div>
                      {receipt.change > 0 && (
                        <div className="flex justify-between text-emerald-700 font-bold">
                          <span>Change Return:</span>
                          <span className="tabular-nums">{getCurrencySymbol()}{receipt.change.toLocaleString()}</span>
                        </div>
                      )}
                    </div>

                    {/* Barcode & Footer Attribution */}
                    <div className="pt-1.5 text-center space-y-0.5">
                      <div className="flex items-center justify-center gap-[1.5px] h-4" aria-hidden>
                        {BARCODE_BARS.map((w, i) => (
                          <span
                            key={i}
                            className="bg-slate-900 inline-block h-full"
                            style={{ width: `${w}px` }}
                          />
                        ))}
                      </div>
                      <p className="text-[8.5px] tracking-widest text-slate-500">
                        *{receipt.invoiceNo}*
                      </p>
                      <p className="text-[9px] font-semibold text-slate-700">
                        Thank you for your business!
                      </p>
                      <p className="text-[8px] text-slate-400">
                        Software By Blue Oceans Technologies Ltd
                      </p>
                    </div>
                  </motion.div>
                </motion.div>
              )
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
