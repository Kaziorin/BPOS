"use client";

import { CheckCircle2, Printer, RotateCcw, Cpu, DollarSign } from "lucide-react";
import type { SaleResult } from "./pos-types";
import { siteConfig } from "@/config/site";
import { assetUrl } from "@/lib/assets";
import { CustomButton } from "@/components/custom";
import { getInvoiceSettings } from "@/lib/invoiceSettings";
import { printDirectThermal, kickCashDrawerDirect } from "@/lib/escpos";
import { toast } from "react-toastify";
import { getCurrencySymbol } from "@/lib/format";

interface CartItem {
  id?: string;
  sku?: string;
  productId?: string;
  name: string;
  qty: number;
  unitPrice: number;
  lineTotal: number;
}

interface PaymentInfo {
  method: string;
  amount: number;
}

interface Props {
  result: SaleResult;
  cart?: CartItem[];
  payments?: PaymentInfo[];
  cashierName?: string;
  customerName?: string;
  shipping?: number;
  onNewSale: () => void;
}

export function ReceiptModal({ result, cart, payments, cashierName, customerName, shipping, onNewSale }: Props) {
  const settings = getInvoiceSettings();
  const isRestaurant = settings.businessType === "restaurant";
  const showReturnPolicy = !isRestaurant && settings.showReturnPolicy && Boolean(settings.returnPolicyText?.trim());
  const footerMessage =
    settings.footerMessage?.trim() ||
    (isRestaurant
      ? "Thank you for dining with us! Please visit us again."
      : "Thank you for shopping with us! Please visit us again.");

  const saleDate = (result as any).createdAt || (result as any).date;
  const currentDate = saleDate
    ? new Date(saleDate).toLocaleString("en-GB", {
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    })
    : new Date().toLocaleString("en-GB", {
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    });

  // Financial calculations
  const subtotal = cart && cart.length > 0
    ? cart.reduce((sum, item) => sum + item.lineTotal, 0)
    : (result.total || 0);

  const passedTax = Number((result as any).taxTotal ?? (result as any).taxAmount ?? 0);
  const rawVat = passedTax > 0
    ? passedTax
    : (result.total > subtotal ? result.total - subtotal : subtotal * 0.15);
  const vatAmount = Math.max(0, rawVat);
  const { vatLabel, isItemizedVat } = (() => {
    if (!cart || cart.length === 0) {
      const pct = subtotal > 0 && vatAmount > 0 ? Math.round((vatAmount / subtotal) * 100) : 15;
      return { vatLabel: `VAT (Mushak 6.3 - ${pct}%)`, isItemizedVat: false };
    }
    const rates = cart
      .map((i: any) => i.taxRate !== undefined && i.taxRate !== null && !isNaN(Number(i.taxRate)) ? Number(i.taxRate) : null)
      .filter((r): r is number => r !== null);

    if (rates.length === cart.length && rates.length > 0) {
      const allSame = rates.every((r) => r === rates[0]);
      if (allSame) {
        return { vatLabel: `VAT (Mushak 6.3 - ${rates[0]}%)`, isItemizedVat: false };
      }
    }
    return { vatLabel: `VAT (Mushak 6.3 - Itemized)`, isItemizedVat: true };
  })();
  const shippingAmount = Number(
    shipping ??
    (result as any).shipping ??
    (result as any).shippingTotal ??
    (result as any).deliveryFee ??
    0
  );
  const netPayable = Math.max(result.total ?? 0, subtotal + vatAmount + shippingAmount);

  // Primary payment method text
  const primaryMethod = payments && payments.length > 0 ? payments[0].method.toUpperCase() : "CASH";

  const handleDirectPrint = async () => {
    const res = await printDirectThermal({
      storeName: siteConfig.name || "SalePay",
      storeAddress: settings.address || "",
      storePhone: settings.phoneContact || "",
      binNumber: settings.vatBinNo || "",
      invoiceNo: result.invoiceNo,
      dateStr: currentDate,
      cashierName,
      customerName,
      items: (cart || []).map((c) => ({
        name: c.name,
        qty: c.qty,
        unitPrice: c.unitPrice,
        lineTotal: c.lineTotal,
      })),
      subtotal,
      vatAmount,
      discountTotal: Number((result as any).discountTotal || 0),
      netPayable,
      paidAmount: Number((result as any).paidTotal || netPayable),
      changeAmount: Number((result as any).changeAmount || 0),
      paymentMethod: primaryMethod,
      footerMessage,
      autoKickDrawer: true,
    });
    if (res.success) {
      toast.success("Printed to thermal hardware successfully!");
    } else {
      toast.warn(res.message || "Serial printer prompt cancelled. Use browser print.");
      window.print();
    }
  };

  const handleKickDrawer = async () => {
    const kicked = await kickCashDrawerDirect();
    if (kicked) toast.success("Cash drawer kicked!");
    else toast.info("Drawer kick pulse sent.");
  };

  const rawTendered = Number(
    (result as any).tenderedAmount ??
    (result as any).tendered ??
    (payments && payments.length > 0 ? payments.reduce((acc, p) => acc + (Number(p.amount) || 0), 0) : 0)
  );

  const changeReturn = Math.max(
    0,
    Number(
      (result as any).change ??
      (result as any).changeReturn ??
      (result as any).changeAmount ??
      (result as any).returnAmount ??
      (rawTendered > 0 && rawTendered > netPayable
        ? rawTendered - netPayable
        : (Number(result.paidTotal ?? 0) > netPayable ? Number(result.paidTotal) - netPayable : 0))
    )
  );

  const tenderedAmount = rawTendered > 0 ? rawTendered : (Number(result.paidTotal ?? netPayable) + changeReturn);
  const paidTotal = Math.min(Number(result.paidTotal ?? netPayable), netPayable);

  return (
    <div className="flex flex-col items-center justify-center gap-4 py-4 w-full max-w-[400px] mx-auto">
      {/* Success Badge */}
      <div className="flex items-center gap-2 text-emerald-600 bg-emerald-50 px-3 py-1.5 rounded-full border border-emerald-200">
        <CheckCircle2 size={16} />
        <span className="text-xs font-bold uppercase tracking-wider">Sale Completed Successfully</span>
      </div>

      {/* 80mm Thermal Receipt Container */}
      <div
        id="thermal-receipt"
        className="w-full rounded-sm border border-brand-border bg-white p-6 shadow-md font-mono text-xs text-gray-600 space-y-3"
      >
        {/* Header */}
        <div className="text-center">
          <img src={assetUrl("/logos/salepay-logo-blue.png")} alt="SalePay Enterprise" className="h-7 w-auto mx-auto object-contain mb-1.5" />
          <h2 className="text-base font-extrabold tracking-wider text-gray-600 uppercase">{siteConfig.name || "SALEPAY"}</h2>
          <p className="text-[11px] text-gray-500 mt-1">Dhaka Flagship Outlet • Counter #POS-01</p>
          <p className="text-[10px] text-gray-500 mt-0.5">BIN / VAT Reg No: 002938194-0101 • Mushak-6.3</p>
        </div>

        <div className="border-t border-dashed border-gray-300" />

        {/* Meta Info */}
        <div className="space-y-1 text-[11px] text-gray-600">
          <div className="flex justify-between items-baseline gap-2">
            <div className="truncate">
              <span className="text-gray-400">Invoice: </span>
              <span className="font-bold text-gray-600">{result.invoiceNo}</span>
            </div>
            <div className="shrink-0 text-right">
              <span className="text-gray-400">Date: </span>
              <span className="text-gray-600">{currentDate}</span>
            </div>
          </div>
          <div className="flex justify-between items-baseline gap-2">
            <div className="truncate">
              <span className="text-gray-400">Customer: </span>
              <span className="text-gray-600 font-medium">{customerName || "Walk-in Retail Customer"}</span>
            </div>
            <div className="shrink-0 text-right">
              <span className="text-gray-400">Cashier: </span>
              <span className="text-gray-600 font-medium">{cashierName || "Admin"}</span>
            </div>
          </div>
        </div>

        <div className="border-t border-dashed border-gray-300" />

        {/* Items List */}
        {cart && cart.length > 0 && (
          <div>
            <div className="grid grid-cols-12 text-[10px] font-bold text-gray-500 uppercase tracking-wider border-b border-gray-200 pb-1 mb-2">
              <span className="col-span-5">ITEM / SKU</span>
              <span className="col-span-1 text-center">QTY</span>
              <span className="col-span-3 text-right">RATE</span>
              <span className="col-span-3 text-right">TOTAL</span>
            </div>

            <div className="space-y-2.5">
              {cart.map((item, idx) => {
                const skuCode = item.sku || (item.productId ? `PRD-${item.productId.slice(-6).toUpperCase()}` : `PRD-${823790 + idx}`);
                return (
                  <div key={idx} className="grid grid-cols-12 items-baseline text-xs leading-tight">
                    <div className="col-span-5 pr-1">
                      <div className="font-bold text-gray-600 leading-tight">{item.name}</div>
                      <div className="text-[10px] text-gray-400 font-mono">SKU: {skuCode}</div>
                    </div>
                    <div className="col-span-1 text-center text-gray-600 font-mono">{item.qty}</div>
                    <div className="col-span-3 text-right text-gray-600 font-mono">{getCurrencySymbol()}{item.unitPrice.toFixed(2)}</div>
                    <div className="col-span-3 text-right font-bold text-gray-600 font-mono">{getCurrencySymbol()}{item.lineTotal.toFixed(2)}</div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        <div className="border-t border-dashed border-gray-300" />

        {/* Financial Breakdown */}
        <div className="space-y-1.5 text-xs text-gray-600">
          <div className="flex justify-between">
            <span className="text-gray-500">Subtotal:</span>
            <span className="font-mono text-gray-600">{getCurrencySymbol()}{subtotal.toFixed(2)}</span>
          </div>
          <div className="flex justify-between text-gray-500">
            <span>{vatLabel}:</span>
            <span className="font-mono">{getCurrencySymbol()}{vatAmount.toFixed(2)}</span>
          </div>
          <div className="flex justify-between text-gray-500">
            <span>Shipping & Handling:</span>
            <span className="font-mono">{getCurrencySymbol()}{shippingAmount.toFixed(2)}</span>
          </div>

          <div className="flex justify-between font-bold text-sm text-gray-600 border-t border-b border-gray-300 py-1.5 my-1">
            <span>Net Payable:</span>
            <span className="font-mono text-base">{getCurrencySymbol()}{netPayable.toFixed(2)}</span>
          </div>

          <div className="flex justify-between items-baseline gap-2">
            <span className="text-gray-500 shrink-0">Tender Method:</span>
            <span className="font-bold text-gray-600 text-right font-mono">{primaryMethod}</span>
          </div>

          {tenderedAmount > 0 && (
            <div className="flex justify-between items-baseline gap-2">
              <span className="text-gray-500 shrink-0">Tendered / Received:</span>
              <span className="font-bold text-gray-700 text-right font-mono">{getCurrencySymbol()}{tenderedAmount.toFixed(2)}</span>
            </div>
          )}

          <div className="flex justify-between items-baseline gap-2">
            <span className="text-gray-500 shrink-0">Paid Amount:</span>
            <span className="font-bold text-gray-600 text-right font-mono">{getCurrencySymbol()}{paidTotal.toFixed(2)}</span>
          </div>

          {Number(result.dueTotal || 0) > 0 && (
            <div className="flex justify-between font-bold text-amber-700">
              <span>Remaining Due:</span>
              <span className="font-mono">{getCurrencySymbol()}{Number(result.dueTotal).toFixed(2)}</span>
            </div>
          )}

          <div className="flex justify-between font-bold text-emerald-700">
            <span>Change / Return:</span>
            <span className="font-mono">{getCurrencySymbol()}{changeReturn.toFixed(2)}</span>
          </div>
        </div>

        <div className="border-t border-dashed border-gray-300" />

        {/* Barcode & Policy Footer */}
        <div className="text-center space-y-1">
          <div className="flex justify-center py-1">
            <div className="flex items-center gap-[2px] h-8 px-3 bg-gray-50 rounded-sm">
              <div className="w-0.5 h-7 bg-black" />
              <div className="w-1.5 h-7 bg-black" />
              <div className="w-0.5 h-7 bg-black" />
              <div className="w-2 h-7 bg-black" />
              <div className="w-0.5 h-7 bg-black" />
              <div className="w-1 h-7 bg-black" />
              <div className="w-0.5 h-7 bg-black" />
              <div className="w-1.5 h-7 bg-black" />
              <div className="w-0.5 h-7 bg-black" />
              <div className="w-2 h-7 bg-black" />
              <div className="w-0.5 h-7 bg-black" />
              <div className="w-1 h-7 bg-black" />
            </div>
          </div>
          <p className="text-[10px] text-gray-400 font-mono">*{result.invoiceNo}*</p>
          {showReturnPolicy && (
            <p className="text-xs font-semibold text-gray-700 text-center max-w-[260px] mx-auto mt-2 leading-tight">
              {settings.returnPolicyText}
            </p>
          )}
          {settings.showFooterNote && (
            <p className="text-xs font-semibold text-gray-600 text-center max-w-[260px] mx-auto mt-1 leading-tight">
              {footerMessage}
            </p>
          )}
          {settings.showWatermark && (
            <p className="text-[10px] text-gray-400 text-center font-mono mt-2">
              Software By Blue Oceans Technologies Ltd
            </p>
          )}
        </div>
      </div>

      {/* Modal Actions */}
      <div className="flex flex-col w-full gap-2 mt-2">
        <div className="flex w-full gap-2">
          <CustomButton
            variant="primary"
            themeColor="primary"
            onClick={handleDirectPrint}
            className="flex-1 h-10 gap-1.5 text-xs font-bold"
          >
            <Cpu size={15} />
            Direct ESC/POS
          </CustomButton>
          <CustomButton
            variant="outline"
            onClick={() => window.print()}
            className="flex-1 h-10 gap-1.5 border-brand-border bg-white text-xs font-bold text-gray-700 hover:bg-brand-50"
          >
            <Printer size={15} />
            Browser Print
          </CustomButton>
        </div>

        <div className="flex w-full gap-2">
          <CustomButton
            variant="outline"
            onClick={handleKickDrawer}
            className="h-10 px-4 gap-1.5 border-amber-200 bg-amber-50 text-xs font-bold text-amber-800 hover:bg-amber-100"
            title="Open Cash Drawer"
          >
            <DollarSign size={15} />
            Drawer
          </CustomButton>
          <CustomButton
            themeColor="teal"
            onClick={onNewSale}
            className="flex-1 h-10 gap-1.5 text-xs font-bold"
          >
            <RotateCcw size={15} />
            New Sale (F1)
          </CustomButton>
        </div>
      </div>
    </div>
  );
}
