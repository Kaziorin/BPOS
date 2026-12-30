import { getCurrencySymbol } from "@/lib/format";
/**
 * ESC/POS Thermal Receipt & Hardware Peripherals Utility
 * Supports direct WebSerial / WebUSB printing and ESC/POS raw byte stream generation.
 */

export interface ReceiptPrintData {
  storeName: string;
  storeAddress?: string;
  storePhone?: string;
  binNumber?: string;
  invoiceNo: string;
  dateStr: string;
  cashierName?: string;
  customerName?: string;
  items: Array<{
    name: string;
    qty: number;
    unitPrice: number;
    lineTotal: number;
  }>;
  subtotal: number;
  vatAmount: number;
  discountTotal?: number;
  netPayable: number;
  paidAmount: number;
  changeAmount: number;
  paymentMethod: string;
  cardLast4?: string;
  cardBrand?: string;
  authCode?: string;
  currencyCode?: string;
  decimalPlaces?: number;
  locale?: "en" | "bn" | "ar" | "es" | "fr";
  rtl?: boolean;
  footerMessage?: string;
  autoKickDrawer?: boolean;
}

const RECEIPT_LABELS: Record<string, Record<string, string>> = {
  en: {
    taxInvoice: "TAX INVOICE",
    invoice: "Invoice",
    date: "Date",
    cashier: "Cashier",
    customer: "Customer",
    item: "Item",
    qty: "Qty",
    price: "Price",
    total: "Total",
    subtotal: "Subtotal",
    vat: "VAT / Tax",
    discount: "Discount",
    netPayable: "Net Payable",
    paid: "Paid",
    change: "Change",
    method: "Method",
    card: "Card",
  },
  ar: {
    taxInvoice: "فاتورة ضريبية",
    invoice: "الفاتورة",
    date: "التاريخ",
    cashier: "أمين الصندوق",
    customer: "العميل",
    item: "الصنف",
    qty: "الكمية",
    price: "السعر",
    total: "الإجمالي",
    subtotal: "المجموع الفرعي",
    vat: "ضريبة القيمة المضافة",
    discount: "الخصم",
    netPayable: "الصافي",
    paid: "المدفوع",
    change: "الباقي",
    method: "طريقة الدفع",
    card: "بطاقة",
  },
  es: {
    taxInvoice: "FACTURA FISCAL",
    invoice: "Factura",
    date: "Fecha",
    cashier: "Cajero",
    customer: "Cliente",
    item: "Artículo",
    qty: "Cant.",
    price: "Precio",
    total: "Total",
    subtotal: "Subtotal",
    vat: "IVA",
    discount: "Descuento",
    netPayable: "Total a Pagar",
    paid: "Pagado",
    change: "Cambio",
    method: "Método",
    card: "Tarjeta",
  },
  fr: {
    taxInvoice: "FACTURE FISCALE",
    invoice: "Facture",
    date: "Date",
    cashier: "Caissier",
    customer: "Client",
    item: "Article",
    qty: "Qté",
    price: "Prix",
    total: "Total",
    subtotal: "Sous-total",
    vat: "TVA",
    discount: "Remise",
    netPayable: "Net à Payer",
    paid: "Payé",
    change: "Rendu",
    method: "Paiement",
    card: "Carte",
  },
  bn: {
    taxInvoice: "ট্যাক্স ইনভয়েস (মূসক ৬.৩)",
    invoice: "ইনভয়েস",
    date: "তারিখ",
    cashier: "ক্যাশিয়ার",
    customer: "ক্রেতা",
    item: "পণ্য",
    qty: "পরিমাণ",
    price: "দাম",
    total: "মোট",
    subtotal: "সাবটোটাল",
    vat: "ভ্যাট",
    discount: "ছাড়",
    netPayable: "সর্বমোট",
    paid: "পরিশোধ",
    change: "ফেরত",
    method: "মাধ্যম",
    card: "কার্ড",
  },
};

/**
 * Builds raw ESC/POS byte array for standard 80mm / 58mm thermal printers.
 * Supports Arabic code page selection (ESC t 22 / PC864) and RTL alignment.
 */
export function buildEscPosBytes(data: ReceiptPrintData, paperWidth: "80mm" | "58mm" = "80mm"): Uint8Array {
  const enc = new TextEncoder();
  const bytes: number[] = [];
  const loc = data.locale || "en";
  const isRtl = data.rtl ?? loc === "ar";
  const L = RECEIPT_LABELS[loc] || RECEIPT_LABELS.en;
  const decimals = data.decimalPlaces ?? (data.currencyCode === "JPY" ? 0 : ["KWD", "BHD", "OMR"].includes(data.currencyCode || "") ? 3 : 2);
  const sym = data.currencyCode ? `${data.currencyCode} ` : `${getCurrencySymbol()}`;

  const add = (...b: number[]) => bytes.push(...b);
  const addStr = (str: string) => {
    const encoded = enc.encode(str);
    for (let i = 0; i < encoded.length; i++) bytes.push(encoded[i]);
  };
  const addLine = (str: string) => {
    addStr(str + "\n");
  };

  const colWidth = paperWidth === "58mm" ? 32 : 48;
  const divider = "-".repeat(colWidth);

  // 1. Initialize printer & select Arabic code page if RTL
  add(0x1B, 0x40);
  if (isRtl) {
    // ESC t 22 -> PC864 (Arabic) for Epson/Star thermal printers
    add(0x1B, 0x74, 22);
  }

  // Optional: Kick cash drawer pulse before print
  if (data.autoKickDrawer) {
    add(0x1B, 0x70, 0x00, 0x19, 0xFA);
  }

  // 2. Center Align & Header
  add(0x1B, 0x61, 0x01); // Center align
  add(0x1B, 0x45, 0x01); // Bold on
  add(0x1D, 0x21, 0x11); // Double height & width
  addLine(data.storeName || "SALEPAY");
  add(0x1D, 0x21, 0x00); // Normal size
  add(0x1B, 0x45, 0x00); // Bold off

  if (data.storeAddress) addLine(data.storeAddress);
  if (data.storePhone) addLine(`Tel: ${data.storePhone}`);
  if (data.binNumber) addLine(`VAT / TRN / BIN: ${data.binNumber}`);
  addLine(L.taxInvoice);
  addLine(divider);

  // 3. Body alignment (Right align for RTL Arabic, Left align for LTR)
  add(0x1B, 0x61, isRtl ? 0x02 : 0x00);
  addLine(`${L.invoice} : ${data.invoiceNo}`);
  addLine(`${L.date}    : ${data.dateStr}`);
  if (data.cashierName) addLine(`${L.cashier} : ${data.cashierName}`);
  if (data.customerName && data.customerName !== "Walk-in Customer") {
    addLine(`${L.customer}: ${data.customerName}`);
  }
  addLine(divider);

  // 4. Items Table
  add(0x1B, 0x45, 0x01); // Bold headers
  if (paperWidth === "58mm") {
    addLine(`${L.item}           ${L.qty}     ${L.total}`);
  } else {
    addLine(`${L.item}                ${L.qty}   ${L.price}      ${L.total}`);
  }
  add(0x1B, 0x45, 0x00); // Bold off
  addLine(divider);

  for (const item of data.items) {
    const name = item.name.length > 20 ? item.name.substring(0, 19) + "." : item.name;
    const qtyStr = `${item.qty}`;
    const priceStr = `${sym}${item.unitPrice.toFixed(decimals)}`;
    const totalStr = `${sym}${item.lineTotal.toFixed(decimals)}`;

    if (paperWidth === "58mm") {
      const line = `${name.padEnd(14)} ${qtyStr.padStart(4)} ${totalStr.padStart(11)}`;
      addLine(line);
    } else {
      const line = `${name.padEnd(25)} ${qtyStr.padStart(4)} ${priceStr.padStart(8)} ${totalStr.padStart(9)}`;
      addLine(line);
    }
  }

  addLine(divider);

  // 5. Financial Summary (Right aligned totals)
  const padRow = (label: string, val: string) => {
    const space = colWidth - label.length - val.length;
    return label + " ".repeat(Math.max(1, space)) + val;
  };

  addLine(padRow(`${L.subtotal}:`, `${sym}${data.subtotal.toFixed(decimals)}`));
  if (data.vatAmount > 0) {
    addLine(padRow(`${L.vat}:`, `${sym}${data.vatAmount.toFixed(decimals)}`));
  }
  if (data.discountTotal && data.discountTotal > 0) {
    addLine(padRow(`${L.discount}:`, `-${sym}${data.discountTotal.toFixed(decimals)}`));
  }

  add(0x1B, 0x45, 0x01); // Bold on
  addLine(padRow(`${L.netPayable}:`, `${sym}${data.netPayable.toFixed(decimals)}`));
  add(0x1B, 0x45, 0x00); // Bold off

  addLine(padRow(`${L.paid} (${data.paymentMethod}):`, `${sym}${data.paidAmount.toFixed(decimals)}`));
  if (data.cardLast4) {
    addLine(padRow(`${L.card}:`, `${(data.cardBrand || "CARD").toUpperCase()} ****${data.cardLast4}`));
  }
  if (data.authCode) {
    addLine(padRow("Auth:", data.authCode));
  }
  if (data.changeAmount > 0) {
    addLine(padRow(`${L.change}:`, `${sym}${data.changeAmount.toFixed(decimals)}`));
  }

  addLine(divider);

  // 6. Footer & Thank You
  add(0x1B, 0x61, 0x01); // Center align
  addLine(data.footerMessage || "Thank you for shopping with us!");
  addLine("Software By Blue Oceans Technologies Ltd");
  addLine("");
  addLine("");

  // 7. Cut paper (GS V 0)
  add(0x1D, 0x56, 0x00);

  return new Uint8Array(bytes);
}

/**
 * Triggers ESC/POS solenoid cash drawer kick without printing receipt.
 */
export async function kickCashDrawerDirect(): Promise<boolean> {
  if (typeof navigator === "undefined") return false;

  // ESC p 0 25 250 (pulse 50ms to pin 2)
  const kickBytes = new Uint8Array([0x1B, 0x70, 0x00, 0x19, 0xFA]);

  try {
    // 1. Try WebSerial
    if ("serial" in navigator) {
      const port = await (navigator as any).serial.requestPort();
      await port.open({ baudRate: 9600 });
      const writer = port.writable.getWriter();
      await writer.write(kickBytes);
      writer.releaseLock();
      await port.close();
      return true;
    }
  } catch (err) {
    console.warn("Direct serial cash drawer kick error", err);
  }

  return false;
}

/**
 * Direct thermal printer execution via WebSerial
 */
export async function printDirectThermal(data: ReceiptPrintData, paperWidth: "80mm" | "58mm" = "80mm"): Promise<{ success: boolean; message?: string }> {
  if (typeof navigator === "undefined" || !("serial" in navigator)) {
    return { success: false, message: "WebSerial is not supported in this browser. Please use Google Chrome or Edge." };
  }

  try {
    const rawBytes = buildEscPosBytes(data, paperWidth);
    const port = await (navigator as any).serial.requestPort();
    await port.open({ baudRate: 9600 });
    const writer = port.writable.getWriter();
    await writer.write(rawBytes);
    writer.releaseLock();
    await port.close();
    return { success: true };
  } catch (err: any) {
    return { success: false, message: err?.message || "Failed to communicate with serial thermal printer." };
  }
}
