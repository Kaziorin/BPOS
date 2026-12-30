"use client";

import { ScanLine, Trash2, Plus, Minus, X, Package, UserPlus, Banknote, CreditCard, Smartphone, Landmark, Wallet } from "lucide-react";
import { cn } from "@/lib/cn";
import { CustomButton } from "@/components/custom";
import type { DiscountMode, WsCartItem } from "./wholesale-pos-types";
import type { WsCheckoutPayMethod } from "./WholesaleCheckoutModal";
import { resolveWholesaleProductImage } from "./wholesale-image-helper";
import { getActiveIntlLocale, getCurrencySymbol } from "@/lib/format";

function fmt(n: number) {
  return `${getCurrencySymbol()}${n.toLocaleString(getActiveIntlLocale(), { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

interface WholesalePOSRightPanelProps {
  cart: WsCartItem[];
  subtotal: number;
  discountMode: DiscountMode;
  setDiscountMode: (m: DiscountMode) => void;
  discountInput: string;
  setDiscountInput: (v: string) => void;
  discountAmount: number;
  taxAmount: number;
  taxRate: number;
  shipping: number;
  setShipping: (n: number) => void;
  total: number;
  onQty: (idx: number, qty: number) => void;
  onRemove: (idx: number) => void;
  onClearCart: () => void;
  onScanItem?: () => void;
  onSelectCustomer?: () => void;
  customerName?: string;
  payMethod?: WsCheckoutPayMethod;
  onChangePayMethod?: (m: WsCheckoutPayMethod) => void;
  onHold?: () => void;
  onProceed?: () => void;
  note?: string;
  setNote?: (v: string) => void;
  submitting?: boolean;
  darkMode?: boolean;
}

export function WholesalePOSRightPanel({
  cart,
  subtotal,
  discountMode,
  setDiscountMode,
  discountInput,
  setDiscountInput,
  discountAmount,
  taxAmount,
  taxRate,
  shipping,
  setShipping,
  total,
  onQty,
  onRemove,
  onClearCart,
  onScanItem,
  onSelectCustomer,
  customerName,
  payMethod = "CREDIT",
  onChangePayMethod,
  onHold,
  onProceed,
  note = "",
  setNote,
  submitting = false,
  darkMode = false,
}: WholesalePOSRightPanelProps) {
  const iceBlue = "#146EF5";
  const darkText = "#10213D";
  const mutedText = "#64748B";
  const iceBorder = "#DCE8F2";
  const iceCard = "#FFFFFF";

  const darkField =
    "!bg-slate-800 !border-slate-700 !text-slate-100 placeholder:!text-slate-500";

  return (
    <aside
      className={cn(
        "flex h-full min-h-0 w-full flex-col overflow-hidden rounded-lg border transition-all",
        darkMode
          ? "border-slate-700 bg-slate-900/95 shadow-[0_8px_40px_rgba(0,0,0,0.4)]"
          : "border-slate-200 bg-white shadow-xs",
      )}
    >
      <div
        className={cn(
          "flex shrink-0 items-center justify-between gap-2 border-b px-3.5 py-2.5",
          darkMode ? "border-slate-800" : "border-slate-200 bg-white",
        )}
      >
        <div className="flex items-center gap-2 min-w-0">
          <h2
            className={cn(
              "text-sm font-bold whitespace-nowrap",
              darkMode ? "text-slate-100" : "text-slate-800",
            )}
          >
            Current Order
          </h2>
          <span
            className={cn(
              "px-2 py-0.5 rounded-full text-[10px] font-bold tabular-nums",
              darkMode ? "bg-slate-800 text-sky-400" : "bg-blue-50 text-brand-primary border border-blue-200/80",
            )}
          >
            {cart.length} {cart.length === 1 ? "item" : "items"}
          </span>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          {onSelectCustomer && (
            <CustomButton
              type="button"
              size="xs"
              variant="outline"
              darkMode={darkMode}
              onClick={onSelectCustomer}
              leftIcon={<UserPlus size={12} />}
              className={cn(
                "!h-7 !rounded-md !px-2.5 !text-[11px] !font-semibold cursor-pointer max-w-[130px] truncate",
                darkMode
                  ? "!border-slate-700 !bg-slate-800 !text-slate-200 hover:!bg-slate-700"
                  : "!border-slate-200 !bg-white !text-slate-700 hover:!bg-slate-50",
              )}
              title={customerName || "Add Customer"}
            >
              <span className="truncate">{customerName && customerName !== "No Customer Selected" ? customerName : "Add Customer"}</span>
            </CustomButton>
          )}
          {cart.length > 0 && (
            <CustomButton
              variant="outline"
              size="xs"
              darkMode={darkMode}
              onClick={onClearCart}
              title="Clear entire cart"
              className={cn(
                "!h-7 rounded-md px-2 text-[11px] font-semibold gap-1",
                darkMode
                  ? "!border-rose-500/40 !bg-rose-500/15 !text-rose-300 hover:!bg-rose-500/25"
                  : "!border-rose-200 !bg-rose-50 !text-rose-600 hover:!bg-rose-100",
              )}
            >
              <Trash2 size={12} />
              <span>Clear Cart</span>
            </CustomButton>
          )}
        </div>
      </div>

      {/* Column Headers (exact match to Retail POS) */}
      <div
        className={cn(
          "grid grid-cols-12 px-3.5 py-1.5 border-b text-[11px] font-semibold shrink-0",
          darkMode ? "bg-slate-900/80 border-slate-800 text-slate-400" : "bg-slate-50/50 border-slate-200 text-slate-500",
        )}
      >
        <div className="col-span-5">Item</div>
        <div className="col-span-2 text-right">Price</div>
        <div className="col-span-3 text-center">Qty</div>
        <div className="col-span-2 text-right">Total</div>
      </div>

      <div className={cn("min-h-0 flex-1 overflow-y-auto px-3.5 py-1 divide-y no-scrollbar", darkMode ? "divide-slate-800" : "divide-slate-100")}>
        {cart.length === 0 ? (
          <div
            className={cn(
              "flex h-full min-h-[160px] flex-col items-center justify-center gap-2 text-center",
              darkMode ? "text-slate-500" : "text-slate-400",
            )}
          >
            <div
              className={cn(
                "flex h-11 w-11 items-center justify-center rounded-lg border",
                darkMode ? "bg-slate-800 border-slate-700 text-slate-400" : "bg-blue-50 border-blue-200/80 text-brand-primary",
              )}
            >
              <Package size={20} />
            </div>
            <p className={cn("text-xs font-semibold mt-1", darkMode ? "text-slate-300" : "text-slate-700")}>
              No items in order
            </p>
            <p className={cn("text-[11px] max-w-[190px]", darkMode ? "text-slate-500" : "text-slate-400")}>
              Select products from the grid or scan barcodes to add
            </p>
          </div>
        ) : (
          cart.map((item, idx) => {
            const src = resolveWholesaleProductImage(item.name, item.imageUrl);
            return (
              <div key={`${item.productId}-${idx}`} className="grid grid-cols-12 items-center py-2.5 gap-1 group">
                <div className="col-span-5 flex items-center gap-2.5 min-w-0 pr-1">
                  <div
                    className={cn(
                      "w-12 h-9 rounded-md flex items-center justify-center shrink-0 border overflow-hidden",
                      darkMode ? "bg-slate-950 border-slate-700 text-slate-500" : "bg-slate-100 border-slate-200/80 text-slate-400",
                    )}
                  >
                    {src ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={src} alt={item.name} className="w-full h-full object-cover object-center" />
                    ) : (
                      <Package size={16} />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p
                      className={cn(
                        "text-xs font-bold truncate leading-tight",
                        darkMode ? "text-slate-100" : "text-gray-600",
                      )}
                      title={item.name}
                    >
                      {item.name}
                    </p>
                    <div className="flex items-center gap-1.5 truncate mt-0.5">
                      <span
                        className={cn(
                          "text-[10px] font-mono px-1.5 py-0.2 rounded truncate",
                          darkMode ? "bg-slate-800 text-slate-400" : "bg-slate-100 text-slate-500",
                        )}
                      >
                        {item.sku || item.productId?.slice(0, 9)}
                      </span>
                    </div>
                  </div>
                </div>

                <div
                  className={cn(
                    "col-span-2 text-right text-xs font-semibold tabular-nums",
                    darkMode ? "text-slate-300" : "text-slate-700",
                  )}
                >
                  {fmt(item.unitPrice)}
                </div>

                <div className="col-span-3 flex items-center justify-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => onQty(idx, item.qty - 1)}
                    className={cn(
                      "w-6 h-6 rounded-md border flex items-center justify-center transition-colors active:scale-95 cursor-pointer",
                      darkMode
                        ? "border-slate-700 bg-slate-800 text-slate-200 hover:bg-slate-700"
                        : "border-slate-200 bg-white hover:bg-blue-50 hover:text-brand-primary hover:border-brand-primary/50 text-slate-700",
                    )}
                  >
                    <Minus size={12} className="stroke-[2.5]" />
                  </button>
                  <span
                    className={cn(
                      "text-xs font-semibold w-5 text-center tabular-nums",
                      darkMode ? "text-slate-100" : "text-slate-900",
                    )}
                  >
                    {item.qty}
                  </span>
                  <button
                    type="button"
                    onClick={() => onQty(idx, item.qty + 1)}
                    className={cn(
                      "w-6 h-6 rounded-md border flex items-center justify-center transition-colors active:scale-95 cursor-pointer",
                      darkMode
                        ? "border-slate-700 bg-slate-800 text-slate-200 hover:bg-slate-700"
                        : "border-slate-200 bg-white hover:bg-blue-50 hover:text-brand-primary hover:border-brand-primary/50 text-slate-700",
                    )}
                  >
                    <Plus size={12} className="stroke-[2.5]" />
                  </button>
                </div>

                <div className="col-span-2 text-right flex items-center justify-end gap-1.5">
                  <span
                    className={cn(
                      "text-xs font-semibold tabular-nums",
                      darkMode ? "text-slate-100" : "text-slate-900",
                    )}
                  >
                    {fmt(item.lineTotal)}
                  </span>
                  <button
                    type="button"
                    onClick={() => onRemove(idx)}
                    className="text-slate-400 hover:text-rose-500 hover:bg-rose-50 rounded-sm p-1 transition-all cursor-pointer active:scale-85"
                    title="Remove item"
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>

      <div
        className={cn(
          "shrink-0 space-y-2.5 border-t px-3.5 py-3 transition-colors",
          darkMode ? "border-slate-700 bg-slate-900" : "border-slate-200 bg-white",
        )}
      >
        <div className="grid grid-cols-2 gap-3 items-stretch">
          <div className="space-y-1 flex flex-col justify-center text-xs">
            <Row label="Subtotal" value={fmt(subtotal)} darkMode={darkMode} />
            <Row
              label="Discount"
              value={`-${fmt(discountAmount)}`}
              valueClass="text-emerald-600"
              darkMode={darkMode}
            />
            <Row label={`Tax (${Math.round(taxRate * 100)}%)`} value={fmt(taxAmount)} darkMode={darkMode} />
          </div>

          <div
            className={cn(
              "rounded-lg border px-3 py-2 flex flex-col justify-center",
              darkMode ? "border-slate-700 bg-slate-800/70" : "border-blue-200/80 bg-blue-50/70",
            )}
          >
            <span className={cn("text-[10.5px] font-semibold", darkMode ? "text-slate-400" : "text-slate-500")}>
              Total payable
            </span>
            <span className="text-[22px] font-black leading-tight tracking-tight tabular-nums text-brand-primary mt-0.5">
              {fmt(total)}
            </span>
          </div>
        </div>

        {/* 5-Tile Payment Method Selector (matching Retail POS) */}
        {onChangePayMethod && (
          <div className="grid grid-cols-5 gap-1.5">
            {([
              { id: "CASH" as WsCheckoutPayMethod, label: "Cash", Icon: Banknote },
              { id: "CARD" as WsCheckoutPayMethod, label: "Card", Icon: Wallet },
              { id: "MOBILE" as WsCheckoutPayMethod, label: "Mobile", Icon: Smartphone },
              { id: "BANK" as WsCheckoutPayMethod, label: "Bank", Icon: Landmark },
              { id: "CREDIT" as WsCheckoutPayMethod, label: "Credit", Icon: CreditCard },
            ]).map((pm) => {
              const active = payMethod === pm.id;
              return (
                <button
                  key={pm.id}
                  type="button"
                  onClick={() => onChangePayMethod(pm.id)}
                  className={cn(
                    "flex flex-col items-center justify-center gap-1 p-1.5 rounded-md border text-center transition-all cursor-pointer h-12",
                    active
                      ? "bg-brand-gradient text-white border-brand-primary shadow-brand-button"
                      : darkMode
                        ? "bg-slate-800 text-slate-300 border-slate-700 hover:border-brand-primary"
                        : "bg-white text-slate-700 border-slate-200 hover:bg-blue-50/70 hover:border-brand-primary/50 hover:text-brand-primary",
                  )}
                >
                  <pm.Icon size={15} />
                  <span className="text-[10px] font-semibold leading-none">{pm.label}</span>
                </button>
              );
            })}
          </div>
        )}

        <div className="flex items-center gap-2 pt-0.5">
          <CustomButton
            type="button"
            variant="outline"
            size="lg"
            darkMode={darkMode}
            onClick={onHold}
            disabled={cart.length === 0}
            className={cn(
              "flex-1 !h-11 !rounded-md !text-xs font-semibold cursor-pointer transition-all",
              darkMode
                ? "!bg-slate-900 !border-slate-700 !text-slate-300 hover:!bg-slate-800"
                : "!bg-white !border-slate-200 !text-slate-700 hover:!bg-slate-50",
            )}
          >
            Hold Order
          </CustomButton>

          <CustomButton
            type="button"
            variant="primary"
            size="lg"
            darkMode={darkMode}
            disabled={cart.length === 0 || submitting}
            onClick={onProceed}
            className="flex-[1.5] !h-11 !rounded-md !px-4 !text-xs !font-bold shadow-brand-button cursor-pointer"
          >
            {submitting ? "Wait…" : `Pay Now · ${fmt(total)}`}
          </CustomButton>
        </div>
      </div>
    </aside>
  );
}

function Row({
  label,
  value,
  valueClass,
  darkMode = false,
  iceBlueColor,
  darkTextColor,
  mutedTextColor,
}: {
  label: string;
  value: string;
  valueClass?: string;
  darkMode?: boolean;
  iceBlueColor?: string;
  darkTextColor?: string;
  mutedTextColor?: string;
}) {
  return (
    <div className="flex items-center justify-between">
      <span
        className={cn(
          "text-[12px] font-semibold",
          darkMode ? "text-slate-400" : "",
        )}
        style={darkMode ? undefined : { color: mutedTextColor || "#64748B" }}
      >
        {label}
      </span>
      <span
        className={cn(
          "text-[12px] font-bold tabular-nums",
          darkMode ? "text-slate-100" : "",
          valueClass,
        )}
        style={darkMode ? undefined : { color: darkTextColor || "#10213D" }}
      >
        {value}
      </span>
    </div>
  );
}
