"use client";

import React, { useState } from "react";
import {
  Bell,
  ChevronDown,
  ShoppingBag,
  Plus,
  Minus,
  Trash2,
  ShieldCheck,
  CheckCircle2,
  AlertTriangle,
  PauseCircle,
  Wallet,
  ArrowRight,
  User,
  Pill,
  CreditCard,
  Smartphone,
  Landmark,
  Receipt,
  Leaf,
} from "lucide-react";
import { cn } from "@/lib/cn";
import { PharmacyWaveRibbons } from "./PharmacyWaveRibbons";
import { resolvePharmacyProductImage } from "./pharmacy-image-helper";
import { NotificationDropdown, ProfileDropdown, type NotificationItem } from "./PharmacyPOSModals";
import {
  CustomButton,
  CustomInput,
  CustomSelect,
  CustomBadge,
  CustomCheckbox,
  CustomSwitch,
} from "@/components/custom";
import { getCurrencySymbol } from "@/lib/format";

function CashRegisterIcon({ className = "w-5 h-5" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="6" y="4" width="12" height="5" rx="1" />
      <path d="M4 13h16" />
      <path d="M5 9h14l1 9H4l1-9z" />
      <path d="M8 12h.01M12 12h.01M16 12h.01M8 15h.01M12 15h.01M16 15h.01" strokeWidth="2.5" />
    </svg>
  );
}

export interface RxCartItem {
  productId: string;
  variantId?: string | null;
  name: string;
  sku?: string;
  qty: number;
  unitPrice: number;
  discountAmount: number;
  lineTotal: number;
  batchNo?: string | null;
  expiryDate?: string | null;
  imageUrl?: string | null;
  unitLabel?: string;
  stockQty?: number;
  drugInteraction?: string | null;
  genericName?: string | null;
}

export type PayMethod = "CASH" | "CARD" | "MOBILE" | "BANK" | "CREDIT";

export const PAY_METHODS: { id: PayMethod; label: string; Icon: React.ElementType }[] = [
  { id: "CASH", label: "Cash", Icon: Wallet },
  { id: "CARD", label: "Card", Icon: CreditCard },
  { id: "MOBILE", label: "Mobile", Icon: Smartphone },
  { id: "BANK", label: "Bank", Icon: Landmark },
  { id: "CREDIT", label: "Credit", Icon: Receipt },
];

interface PharmacyPOSRightPanelProps {
  rxMode: boolean;
  setRxMode: React.Dispatch<React.SetStateAction<boolean>>;
  cart: RxCartItem[];
  itemCount: number;
  subtotal: number;
  totalDiscount: number;
  vatAmount: number;
  total: number;
  customers: { id: string; name: string }[];
  customerId: string;
  setCustomerId: (id: string) => void;
  discountInput: string;
  setDiscountInput: (val: string) => void;
  applyDiscount: () => void;
  discountApplied?: boolean;
  note: string;
  setNote: (val: string) => void;
  payMethod: PayMethod;
  setPayMethod: (m: PayMethod) => void;
  onQty: (idx: number, qty: number) => void;
  onRemove: (idx: number) => void;
  onClearCart: () => void;
  holdBill: () => void;
  onOpenCheckout: () => void;
  submitting?: boolean;
  error?: string | null;
  cashierName?: string;
  terminalName?: string;
  onAddCustomer?: () => void;
  notifications?: NotificationItem[];
  onMarkAllReadNotifications?: () => void;
  onClearAllNotifications?: () => void;
  onDismissNotification?: (id: string | number) => void;
  onOpenHardwareSettings?: () => void;
  onFindGenerics?: (productId: string) => void;
  darkMode?: boolean;
}

export function PharmacyPOSRightPanel({
  rxMode,
  setRxMode,
  cart,
  itemCount,
  subtotal,
  totalDiscount,
  vatAmount,
  total,
  customers,
  customerId,
  setCustomerId,
  discountInput,
  setDiscountInput,
  applyDiscount,
  discountApplied = false,
  note,
  setNote,
  payMethod,
  setPayMethod,
  onQty,
  onRemove,
  onClearCart,
  holdBill,
  onOpenCheckout,
  submitting,
  error,
  cashierName = "Pharmacist",
  terminalName = "PC-01",
  onAddCustomer,
  notifications = [],
  onMarkAllReadNotifications,
  onClearAllNotifications,
  onDismissNotification,
  onOpenHardwareSettings,
  onFindGenerics,
  darkMode,
}: PharmacyPOSRightPanelProps) {
  const [safetyOpen, setSafetyOpen] = useState(true);
  const [bellOpen, setBellOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);

  const unreadCount = notifications.filter((n) => !n.read).length;

  return (
    <aside className={cn(
      "flex w-full flex-col overflow-hidden h-full transition",
      darkMode ? "bg-slate-900 text-slate-100" : "bg-white text-gray-600"
    )}>
      {/* ═══ TOP HEADER (Silky Teal Wave Gradient) ═══ */}
      <div
        className="relative z-30 flex flex-none items-center justify-between px-3 py-2.5 select-none text-white shadow-xs"
        style={{
          background: darkMode
            ? "linear-gradient(115deg, #004d40 0%, #00695c 35%, #0f766e 70%, #14b8a6 100%)"
            : "linear-gradient(115deg, #00695C 0%, #00796B 30%, #00897B 60%, #14B8A6 85%, #5EEAD4 100%)",
        }}
      >
        <div className="pointer-events-none absolute inset-0 overflow-hidden">
          <PharmacyWaveRibbons />
        </div>

        {/* Rx Mode Toggle */}
        <div className="relative z-10 flex items-center gap-2">
          <div className={cn(
            "flex items-center gap-1.5 rounded-sm border px-2.5 py-1 transition shadow-xs",
            darkMode
              ? "bg-slate-900/90 border-slate-700 text-slate-100"
              : "bg-white border-slate-200 text-gray-600"
          )}>
            <CustomSwitch
              checked={rxMode}
              onChange={(val) => setRxMode(val)}
              themeColor="teal"
              size="sm"
              id="rx-mode-switch"
            />
            <label
              htmlFor="rx-mode-switch"
              className={cn(
                "text-[11.5px] font-extrabold select-none cursor-pointer",
                darkMode ? "text-slate-100" : "text-gray-600"
              )}
            >
              Rx Mode
            </label>
          </div>
        </div>

        {/* Right Bell & Profile */}
        <div className="relative z-10 flex items-center gap-2">
          {/* Bell Icon */}
          <div className="relative">
            <button
              type="button"
              onClick={() => { setBellOpen((v) => !v); setProfileOpen(false); }}
              className={cn(
                "relative rounded-sm h-8 w-8 flex items-center justify-center border transition active:scale-95 cursor-pointer shadow-xs",
                darkMode
                  ? "bg-slate-900/90 hover:bg-slate-800 border-slate-700 text-slate-200"
                  : "bg-white hover:bg-slate-50 border-slate-200 text-gray-600 hover:text-[#00796b]"
              )}
              title="Notifications"
            >
              <Bell size={15} />
            </button>
            {unreadCount > 0 && (
              <span className="pointer-events-none absolute -top-1 -right-1 flex h-4 w-4 items-center justify-center rounded-full bg-rose-500 text-[9px] font-bold text-white shadow-xs">
                {unreadCount}
              </span>
            )}
            <NotificationDropdown
              open={bellOpen}
              onClose={() => setBellOpen(false)}
              notifications={notifications}
              onMarkAllRead={onMarkAllReadNotifications}
              onClearAll={onClearAllNotifications}
              onDismiss={onDismissNotification}
              darkMode={darkMode}
            />
          </div>

          {/* Profile Dropdown Pill */}
          <div className="relative">
            <button
              type="button"
              onClick={() => { setProfileOpen((v) => !v); setBellOpen(false); }}
              className={cn(
                "flex items-center gap-2 rounded-sm px-2.5 py-1 h-8 border transition shadow-xs cursor-pointer active:scale-95",
                darkMode
                  ? "bg-slate-900/90 hover:bg-slate-800 border-slate-700 text-slate-100"
                  : "bg-white hover:bg-slate-50 border-slate-200 text-gray-600"
              )}
            >
              <div className="flex h-6 w-6 items-center justify-center rounded-full bg-[#00796b] text-white font-bold text-[11px] shadow-xs">
                <User size={13} />
              </div>
              <div className="leading-tight text-left">
                <p className={cn("text-[11px] font-extrabold leading-none", darkMode ? "text-slate-100" : "text-gray-600")}>
                  {cashierName}
                </p>
                <p className={cn("text-[9px] font-bold leading-none mt-0.5", darkMode ? "text-slate-400" : "text-slate-500")}>
                  {terminalName}
                </p>
              </div>
              <ChevronDown size={13} className={cn("ml-0.5", darkMode ? "text-slate-400" : "text-slate-500")} />
            </button>
            <ProfileDropdown
              open={profileOpen}
              onClose={() => setProfileOpen(false)}
              cashierName={cashierName}
              terminalName={terminalName}
              onOpenSettings={onOpenHardwareSettings}
              darkMode={darkMode}
            />
          </div>
        </div>
      </div>

      {/* ═══ CART HEADER ═══ */}
      <div className={cn("flex flex-none items-center justify-between border-b px-3 py-2.5 transition", darkMode ? "border-slate-800 bg-slate-900" : "border-slate-200 bg-slate-50/60")}>
        <div className="flex items-center gap-2">
          <ShoppingBag size={16} className="text-[#00796b]" />
          <h2 className={cn("text-sm font-bold", darkMode ? "text-slate-100" : "text-slate-800")}>
            Current Order
          </h2>
          <span className={cn("px-2 py-0.5 rounded-full text-[10px] font-bold tabular-nums", darkMode ? "bg-slate-800 text-teal-400" : "bg-teal-50 text-[#00796b] border border-teal-200/80")}>
            {itemCount} {itemCount === 1 ? "item" : "items"}
          </span>
          {cart.length > 0 && (
            <button
              type="button"
              onClick={onClearCart}
              className={cn(
                "inline-flex items-center gap-1 h-7 px-2 rounded-md border text-[11px] font-semibold transition cursor-pointer",
                darkMode
                  ? "border-rose-500/40 bg-rose-500/15 text-rose-300 hover:bg-rose-500/25"
                  : "border-rose-200 bg-rose-50 text-rose-600 hover:bg-rose-100",
              )}
              title="Clear cart"
            >
              <Trash2 size={11} />
              <span>Clear</span>
            </button>
          )}
        </div>

        {/* Customer Select Dropdown */}
        <div className="flex items-center gap-1.5">
          <div className="w-[125px]">
            <CustomSelect
              value={customerId}
              onChange={(e) => setCustomerId(e.target.value)}
              darkMode={darkMode}
              themeColor="teal"
              className="!text-[11px] !font-semibold py-1 !h-7.5 !rounded-md !border-slate-200 !bg-white"
              options={[
                { label: "Walk-in", value: "" },
                ...customers.map((c) => ({ label: c.name, value: c.id })),
              ]}
            />
          </div>
          <button
            type="button"
            onClick={onAddCustomer}
            className={cn(
              "h-7.5 w-7.5 rounded-md border shrink-0 flex items-center justify-center transition cursor-pointer",
              darkMode
                ? "border-slate-700 bg-slate-800 text-teal-400 hover:bg-slate-700"
                : "border-slate-200 bg-white text-[#00796b] hover:bg-teal-50 hover:border-[#00796b]/50",
            )}
            title="Add new customer"
          >
            <Plus size={14} strokeWidth={2.4} />
          </button>
        </div>
      </div>

      {/* ═══ CART COLUMN HEADERS ═══ */}
      <div
        className={cn(
          "grid grid-cols-12 px-3 py-1.5 border-b text-[10.5px] font-semibold shrink-0",
          darkMode ? "bg-slate-900/80 border-slate-800 text-slate-400" : "bg-slate-50/70 border-slate-200 text-slate-500",
        )}
      >
        <div className="col-span-5">Item</div>
        <div className="col-span-2 text-right">Price</div>
        <div className="col-span-3 text-center">Qty</div>
        <div className="col-span-2 text-right">Total</div>
      </div>

      {/* ═══ CART BODY ═══ */}
      <div className={cn("min-h-0 flex-1 overflow-y-auto px-3 py-1 divide-y transition", darkMode ? "bg-slate-950 divide-slate-800" : "bg-white divide-slate-100")}>
        {cart.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full py-8 text-slate-400">
            <div className={cn("w-11 h-11 rounded-lg flex items-center justify-center mb-2 border", darkMode ? "bg-slate-900 border-slate-800 text-slate-500" : "bg-teal-50/70 border-teal-200/80 text-[#00796b]")}>
              <ShoppingBag size={20} />
            </div>
            <p className={cn("text-xs font-semibold", darkMode ? "text-slate-300" : "text-slate-700")}>No medicines in order</p>
            <p className="text-[10.5px] text-slate-400 mt-0.5">Select medicines from the grid to add</p>
          </div>
        ) : (
          cart.map((item, idx) => {
            const src = resolvePharmacyProductImage(item.name, item.imageUrl);
            return (
              <div key={`${item.productId}-${idx}`} className="grid grid-cols-12 items-center py-2 gap-1 group">
                <div className="col-span-5 flex items-center gap-2 min-w-0 pr-1">
                  <div className={cn("w-11 h-8 rounded-md flex items-center justify-center shrink-0 border overflow-hidden", darkMode ? "bg-slate-900 border-slate-700" : "bg-teal-50/50 border-slate-200")}>
                    {src ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={src} alt={item.name} className="w-full h-full object-cover object-center" />
                    ) : (
                      <Pill size={15} className="text-[#00796b]" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className={cn("text-xs font-bold truncate leading-tight", darkMode ? "text-slate-100" : "text-slate-800")} title={item.name}>
                      {item.name}
                    </p>
                    <div className="flex items-center gap-1.5 truncate mt-0.5">
                      <span className={cn("text-[11px] font-semibold truncate", darkMode ? "text-teal-300" : "text-[#0f766e]")}>
                        {item.genericName || item.sku || "Rx"}
                      </span>
                      {onFindGenerics && (
                        <button
                          type="button"
                          onClick={() => onFindGenerics(item.productId)}
                          className="text-emerald-600 hover:bg-emerald-50 dark:hover:bg-teal-950/60 rounded p-0.5 transition cursor-pointer shrink-0"
                          title="View generic alternatives"
                        >
                          <Leaf size={10} />
                        </button>
                      )}
                      {item.drugInteraction && (
                        <span title={item.drugInteraction} className="inline-flex shrink-0">
                          <CheckCircle2 size={10} className="text-emerald-500" />
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                <div className={cn("col-span-2 text-right text-xs font-semibold tabular-nums", darkMode ? "text-slate-300" : "text-slate-600")}>
                  {getCurrencySymbol()}{item.unitPrice.toFixed(0)}
                </div>

                <div className="col-span-3 flex items-center justify-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => onQty(idx, item.qty - 1)}
                    className={cn(
                      "w-6 h-6 rounded-md border flex items-center justify-center transition-colors active:scale-95 cursor-pointer",
                      darkMode ? "border-slate-700 bg-slate-800 text-slate-200 hover:bg-slate-700" : "border-slate-200 bg-white text-slate-700 hover:bg-teal-50 hover:text-[#00796b] hover:border-[#00796b]/50",
                    )}
                    title="Decrease quantity"
                  >
                    <Minus size={11} className="stroke-[2.5]" />
                  </button>
                  <span className={cn("w-5 text-center text-xs font-bold tabular-nums", darkMode ? "text-slate-100" : "text-slate-900")}>{item.qty}</span>
                  <button
                    type="button"
                    onClick={() => onQty(idx, item.qty + 1)}
                    className={cn(
                      "w-6 h-6 rounded-md border flex items-center justify-center transition-colors active:scale-95 cursor-pointer",
                      darkMode ? "border-slate-700 bg-slate-800 text-slate-200 hover:bg-slate-700" : "border-slate-200 bg-white text-slate-700 hover:bg-teal-50 hover:text-[#00796b] hover:border-[#00796b]/50",
                    )}
                    title="Increase quantity"
                  >
                    <Plus size={11} className="stroke-[2.5]" />
                  </button>
                </div>

                <div className="col-span-2 text-right flex items-center justify-end gap-1.5">
                  <span className={cn("text-xs font-bold tabular-nums", darkMode ? "text-slate-100" : "text-slate-900")}>
                    {getCurrencySymbol()}{item.lineTotal.toFixed(0)}
                  </span>
                  <button
                    type="button"
                    onClick={() => onRemove(idx)}
                    className="text-slate-400 hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded p-0.5 transition cursor-pointer"
                    title="Remove item"
                  >
                    <Trash2 size={12} />
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* ═══ FIXED BOTTOM CHECKOUT & TOTALS ═══ */}
      <div className={cn("flex-none border-t px-3 py-2.5 space-y-2.5 transition", darkMode ? "border-slate-800 bg-slate-900" : "border-slate-200 bg-white")}>
        {/* Pharmacy Safety Check Accordion */}
        <div className={cn(
          "rounded-lg border overflow-hidden transition",
          darkMode ? "border-emerald-900/60 bg-emerald-950/30" : "border-emerald-200/80 bg-emerald-50/50"
        )}>
          <button
            type="button"
            onClick={() => setSafetyOpen((v) => !v)}
            className={cn(
              "w-full flex items-center justify-between px-3 py-1.5 text-left transition cursor-pointer",
              darkMode ? "hover:bg-emerald-900/30 text-emerald-300" : "hover:bg-emerald-50 text-emerald-800"
            )}
          >
            <span className="inline-flex items-center gap-1.5 text-[11px] font-bold">
              <ShieldCheck size={14} className="text-emerald-600 dark:text-emerald-400" />
              <span>Pharmacy Safety Check</span>
            </span>
            <div className="flex items-center gap-1.5">
              <span className={cn("px-1.5 py-0.5 rounded text-[9.5px] font-bold", darkMode ? "bg-emerald-900/60 text-emerald-300" : "bg-emerald-100 text-emerald-700")}>
                Verified
              </span>
              <ChevronDown size={13} className={cn("text-emerald-600 dark:text-emerald-400 transition-transform", safetyOpen && "rotate-180")} />
            </div>
          </button>
          {safetyOpen && (
            <div className={cn(
              "flex flex-wrap items-center gap-x-3 gap-y-1 border-t px-3 py-1.5",
              darkMode ? "border-emerald-900/50 bg-slate-900/60" : "border-emerald-200/60 bg-white/70"
            )}>
              <div className="flex items-center gap-1 text-[10.5px] font-semibold text-emerald-600 dark:text-emerald-400">
                <CheckCircle2 size={11} /> Rx verified
              </div>
              <div className="flex items-center gap-1 text-[10.5px] font-semibold text-emerald-600 dark:text-emerald-400">
                <CheckCircle2 size={11} /> No interaction
              </div>
              {cart.some((i) => i.expiryDate) && (
                <div className="flex items-center gap-1 text-[10.5px] font-semibold text-amber-600 dark:text-amber-400">
                  <AlertTriangle size={11} /> Check expiry
                </div>
              )}
            </div>
          )}
        </div>

        {/* Discount & Sales Note */}
        <div className="grid grid-cols-2 gap-2">
          {/* Apply Discount */}
          <div>
            <label className={cn("block mb-1 text-[10px] font-semibold", darkMode ? "text-slate-400" : "text-slate-600")}>Discount (%)</label>
            <div className="flex items-center gap-1.5">
              <div className="relative flex-1">
                <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[10.5px] font-bold text-slate-400 pointer-events-none">%</span>
                <input
                  type="number"
                  min="0"
                  max="100"
                  value={discountInput}
                  onChange={(e) => setDiscountInput(e.target.value)}
                  placeholder="0"
                  className={cn(
                    "w-full h-8 pl-6 pr-2 rounded-md border text-xs font-semibold outline-none transition",
                    darkMode
                      ? "border-slate-700 bg-slate-800 text-slate-100 focus:border-teal-500"
                      : "border-slate-200 bg-slate-50/70 text-slate-800 focus:bg-white focus:border-[#00796b]",
                    discountApplied && (darkMode ? "border-emerald-700 text-emerald-400 bg-emerald-950/40" : "border-emerald-500 text-emerald-700 bg-emerald-50/60"),
                  )}
                />
              </div>
              <button
                type="button"
                onClick={applyDiscount}
                className="h-8 px-3 rounded-md bg-[#00796b] hover:bg-[#00695c] text-white text-[11px] font-bold shrink-0 cursor-pointer transition shadow-2xs"
              >
                Apply
              </button>
            </div>
          </div>

          {/* Sales Note */}
          <div>
            <label className={cn("block mb-1 text-[10px] font-semibold", darkMode ? "text-slate-400" : "text-slate-600")}>Sales Note</label>
            <input
              id="pharma-note"
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Add note..."
              className={cn(
                "w-full h-8 px-2.5 rounded-md border text-xs font-medium outline-none transition",
                darkMode
                  ? "border-slate-700 bg-slate-800 text-slate-100 placeholder:text-slate-500 focus:border-teal-500"
                  : "border-slate-200 bg-slate-50/70 text-slate-800 placeholder:text-slate-400 focus:bg-white focus:border-[#00796b]",
              )}
            />
          </div>
        </div>

        {/* Calculation Totals (2-Column Retail/Wholesale Style in Teal) */}
        <div className="grid grid-cols-2 gap-2.5 items-stretch">
          <div className="space-y-1 flex flex-col justify-center text-[11px]">
            <div className={cn("flex justify-between font-medium", darkMode ? "text-slate-400" : "text-slate-500")}>
              <span>Subtotal</span>
              <span className={cn("font-bold tabular-nums", darkMode ? "text-slate-100" : "text-slate-800")}>{getCurrencySymbol()}{subtotal.toFixed(2)}</span>
            </div>
            <div className={cn("flex justify-between font-medium", darkMode ? "text-slate-400" : "text-slate-500")}>
              <span>Discount</span>
              <span className="font-bold tabular-nums text-emerald-600">-{getCurrencySymbol()}{totalDiscount.toFixed(2)}</span>
            </div>
            <div className={cn("flex justify-between font-medium", darkMode ? "text-slate-400" : "text-slate-500")}>
              <span>VAT (15%)</span>
              <span className={cn("font-bold tabular-nums", darkMode ? "text-slate-100" : "text-slate-800")}>{getCurrencySymbol()}{vatAmount.toFixed(2)}</span>
            </div>
          </div>

          <div
            className={cn(
              "rounded-lg border px-3 py-2 flex flex-col justify-center",
              darkMode ? "border-teal-800/70 bg-teal-950/40" : "border-teal-200/80 bg-teal-50/60",
            )}
          >
            <span className={cn("text-[10.5px] font-semibold", darkMode ? "text-teal-300" : "text-teal-800/80")}>
              Total payable
            </span>
            <span className="text-[21px] font-black leading-tight tracking-tight tabular-nums text-[#00796b] dark:text-teal-400 mt-0.5">
              {getCurrencySymbol()}{total.toFixed(2)}
            </span>
          </div>
        </div>

        {/* Payment Methods */}
        <div className="grid grid-cols-5 gap-1.5">
          {PAY_METHODS.map(({ id, label, Icon }) => {
            const active = payMethod === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setPayMethod(id)}
                className={cn(
                  "flex flex-col items-center justify-center gap-1 h-11 rounded-lg border text-center transition-all cursor-pointer w-full min-w-0",
                  active
                    ? "bg-gradient-to-r from-[#00695c] to-[#00897b] text-white border-[#00796b] shadow-sm"
                    : darkMode
                      ? "border-slate-700 bg-slate-800 text-slate-300 hover:border-teal-500/60 hover:bg-slate-700"
                      : "border-slate-200 bg-white text-slate-700 hover:border-[#00796b]/50 hover:bg-teal-50/50 hover:text-[#00796b]",
                )}
              >
                <Icon size={14} className="shrink-0" />
                <span className="text-[10px] font-semibold leading-none truncate w-full px-1">{label}</span>
              </button>
            );
          })}
        </div>

        {error && (
          <p className="rounded-sm bg-rose-50 border border-rose-100 p-1.5 text-[10.5px] font-bold text-rose-600">
            {error}
          </p>
        )}

        {/* Bottom Hold & Pay Buttons */}
        <div className="flex items-center gap-2 pt-0.5">
          {/* Hold Bill */}
          <button
            type="button"
            onClick={holdBill}
            disabled={cart.length === 0}
            className={cn(
              "inline-flex items-center justify-center gap-1.5 h-11 px-4 rounded-lg border text-xs font-semibold transition cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed shrink-0",
              darkMode
                ? "border-slate-700 bg-slate-800 text-slate-200 hover:bg-slate-700"
                : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50",
            )}
          >
            <PauseCircle size={15} />
            <span>Hold Bill</span>
          </button>

          {/* Pay Now Button (Silky Teal Wave Gradient) */}
          <button
            type="button"
            disabled={cart.length === 0 || submitting}
            onClick={onOpenCheckout}
            className={cn(
              "flex-1 h-11 flex items-center justify-between px-4 rounded-lg shadow-md transition-all active:scale-[0.99] cursor-pointer select-none text-white",
              cart.length === 0 || submitting
                ? "opacity-50 pointer-events-none bg-slate-300 dark:bg-slate-800"
                : "bg-gradient-to-r from-[#00695c] via-[#00796b] to-[#14b8a6] hover:brightness-110 hover:shadow-lg hover:shadow-teal-950/20"
            )}
          >
            <div className="flex items-center gap-2">
              <CashRegisterIcon className="w-4 h-4 text-white shrink-0" />
              <span className="text-sm font-bold text-white tracking-wide">
                {submitting ? "Processing..." : "Pay Now"}
              </span>
            </div>

            <div className="flex items-center gap-1.5 text-white">
              <span className="text-sm font-extrabold tabular-nums">
                {getCurrencySymbol()}{total.toFixed(2)}
              </span>
              <ArrowRight size={15} strokeWidth={2.5} className="shrink-0" />
            </div>
          </button>
        </div>
      </div>
    </aside>
  );
}
