"use client";

/**
 * Plug-and-Play POS Hardware Peripherals (100% Offline-Capable)
 * - Thermal Printers: Epson (ESC/POS) & Star Micronics (StarPRNT / Star Line)
 * - Transports: WebUSB, WebSerial (USB/Bluetooth SPP), LAN (TCP 9100), Browser Print
 * - Auto Cash Drawer Kick
 * - Weight Scale (WebSerial: CAS / Mettler Toledo / Ohaus / Generic)
 * - Customer Pole Display (2x20 VFD via WebSerial)
 */

import { axiosClient } from "@/lib/api";
import { buildEscPosBytes, type ReceiptPrintData } from "@/lib/escpos";
import { getCurrencySymbol } from "@/lib/format";

export type PrinterBrand = "epson" | "star";
export type PrinterTransport = "webusb" | "webserial" | "bluetooth" | "lan";

export interface ScaleReading {
  weight: number;
  unit: "kg" | "g" | "lb" | "oz";
  stable: boolean;
  raw: string;
}

/**
 * Builds Star Micronics StarPRNT / Star Line mode raw byte stream.
 */
export function buildStarPrntBytes(
  data: ReceiptPrintData,
  paperWidth: "80mm" | "58mm" = "80mm"
): Uint8Array {
  const enc = new TextEncoder();
  const bytes: number[] = [];
  const add = (...b: number[]) => bytes.push(...b);
  const addLine = (s: string) => {
    const encoded = enc.encode(s + "\n");
    for (let i = 0; i < encoded.length; i++) bytes.push(encoded[i]);
  };

  const colWidth = paperWidth === "58mm" ? 32 : 48;
  const divider = "-".repeat(colWidth);
  const decimals = data.decimalPlaces ?? 2;
  const sym = data.currencyCode ? `${data.currencyCode} ` : `${getCurrencySymbol()}`;

  // Star Line init: ESC @
  add(0x1B, 0x40);

  // Star cash drawer kick: BEL (0x07) or ESC 0x07
  if (data.autoKickDrawer) {
    add(0x07);
  }

  // Center align: ESC GS a 1
  add(0x1B, 0x1D, 0x61, 0x01);
  add(0x1B, 0x45); // Bold on
  addLine(data.storeName || "SALEPAY");
  add(0x1B, 0x46); // Bold off
  if (data.storeAddress) addLine(data.storeAddress);
  if (data.storePhone) addLine(`Tel: ${data.storePhone}`);
  if (data.binNumber) addLine(`VAT / BIN: ${data.binNumber}`);
  addLine(divider);

  // Left align: ESC GS a 0
  add(0x1B, 0x1D, 0x61, 0x00);
  addLine(`Invoice: ${data.invoiceNo}`);
  addLine(`Date   : ${data.dateStr}`);
  addLine(divider);

  for (const item of data.items) {
    const nm = item.name.slice(0, 20).padEnd(20);
    const qty = String(item.qty).padStart(4);
    const tot = `${sym}${item.lineTotal.toFixed(decimals)}`.padStart(10);
    addLine(`${nm} ${qty} ${tot}`);
  }
  addLine(divider);
  addLine(`TOTAL: ${sym}${data.netPayable.toFixed(decimals)}`);
  addLine(`PAID (${data.paymentMethod}): ${sym}${data.paidAmount.toFixed(decimals)}`);
  if (data.cardLast4) {
    addLine(`CARD: ${(data.cardBrand || "CARD").toUpperCase()} ****${data.cardLast4}`);
  }
  addLine(divider);
  addLine(data.footerMessage || "Thank you!");
  addLine("");
  addLine("");

  // Star partial cut: ESC d 2
  add(0x1B, 0x64, 0x02);

  return new Uint8Array(bytes);
}

/**
 * Direct WebUSB printing for Epson (0x04B8) / Star Micronics (0x0519) / USB Printer Class (0x07).
 * Works 100% offline in Chrome/Edge without backend or drivers.
 */
export async function printViaWebUSB(rawBytes: Uint8Array): Promise<{ success: boolean; message?: string }> {
  if (typeof navigator === "undefined" || !("usb" in navigator)) {
    return { success: false, message: "WebUSB is not supported in this browser." };
  }
  try {
    const usb = (navigator as any).usb;
    const device = await usb.requestDevice({
      filters: [
        { classCode: 7 }, // USB Printer Class
        { vendorId: 0x04b8 }, // Epson
        { vendorId: 0x0519 }, // Star Micronics
      ],
    });
    await device.open();
    if (device.configuration === null) {
      await device.selectConfiguration(1);
    }
    const iface = device.configuration.interfaces[0];
    await device.claimInterface(iface.interfaceNumber);
    const outEp = iface.alternate.endpoints.find((ep: any) => ep.direction === "out");
    if (!outEp) {
      await device.close();
      return { success: false, message: "No bulk OUT endpoint found on USB printer." };
    }
    await device.transferOut(outEp.endpointNumber, rawBytes);
    await device.close();
    return { success: true };
  } catch (err: any) {
    return { success: false, message: err?.message || "WebUSB print failed." };
  }
}

/**
 * Direct WebSerial / Bluetooth SPP printing (9600 or 115200 baud).
 */
export async function printViaSerialOrBluetooth(
  rawBytes: Uint8Array,
  baudRate = 9600
): Promise<{ success: boolean; message?: string }> {
  if (typeof navigator === "undefined" || !("serial" in navigator)) {
    return { success: false, message: "WebSerial is not supported in this browser." };
  }
  try {
    const port = await (navigator as any).serial.requestPort();
    await port.open({ baudRate });
    const writer = port.writable.getWriter();
    await writer.write(rawBytes);
    writer.releaseLock();
    await port.close();
    return { success: true };
  } catch (err: any) {
    return { success: false, message: err?.message || "Serial/Bluetooth print failed." };
  }
}

/**
 * LAN TCP/9100 raw printing via backend hardware bridge.
 */
export async function printViaLan(
  host: string,
  port: number,
  rawBytes: Uint8Array
): Promise<{ success: boolean; message?: string }> {
  try {
    let bin = "";
    for (let i = 0; i < rawBytes.length; i++) {
      bin += String.fromCharCode(rawBytes[i]);
    }
    const rawBase64 = btoa(bin);
    const res = await axiosClient.post("/api/v1/hardware/print/lan", {
      host,
      port,
      rawBase64,
    });
    const data = res.data?.data ?? res.data;
    return { success: Boolean(data?.sent ?? true), message: data?.message };
  } catch (err: any) {
    return { success: false, message: err?.response?.data?.detail || err?.message || "LAN print failed." };
  }
}

export async function printReceiptPlugAndPlay(
  data: ReceiptPrintData,
  opts: {
    brand?: PrinterBrand;
    transport?: PrinterTransport;
    paperWidth?: "80mm" | "58mm";
    lanHost?: string;
    lanPort?: number;
  } = {}
): Promise<{ success: boolean; message?: string }> {
  const brand = opts.brand || "epson";
  const paperWidth = opts.paperWidth || "80mm";
  const bytes =
    brand === "star" ? buildStarPrntBytes(data, paperWidth) : buildEscPosBytes(data, paperWidth);

  const transport = opts.transport || "webusb";
  if (transport === "webusb") return printViaWebUSB(bytes);
  if (transport === "webserial" || transport === "bluetooth") return printViaSerialOrBluetooth(bytes);
  if (transport === "lan") {
    return printViaLan(opts.lanHost || "192.168.1.100", opts.lanPort || 9100, bytes);
  }
  return { success: false, message: `Unsupported transport: ${transport}` };
}

/**
 * Parses common serial weight scale frames (CAS, Toledo, Ohaus, Generic):
 * e.g. "ST,GS,+  1.250 kg", "US,NT,  0.450 lb", "0.750kg"
 */
export function parseScaleReading(rawFrame: string): ScaleReading | null {
  const clean = (rawFrame || "").trim();
  if (!clean) return null;
  const match = clean.match(/([+-]?\s*\d+(?:\.\d+)?)\s*(kg|g|lb|oz)\b/i);
  if (!match) return null;
  const weight = parseFloat(match[1].replace(/\s+/g, ""));
  if (Number.isNaN(weight)) return null;
  const unit = match[2].toLowerCase() as "kg" | "g" | "lb" | "oz";
  const stable = !/\b(US|UNSTABLE|\?)\b/i.test(clean);
  return { weight, unit, stable, raw: clean };
}

/**
 * Reads one weight measurement from a connected WebSerial scale.
 */
export async function readWeightScaleOnce(baudRate = 9600): Promise<ScaleReading | null> {
  if (typeof navigator === "undefined" || !("serial" in navigator)) {
    throw new Error("WebSerial is not supported in this browser.");
  }
  const port = await (navigator as any).serial.requestPort();
  await port.open({ baudRate });
  const reader = port.readable.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  try {
    for (let i = 0; i < 8; i++) {
      const { value, done } = await reader.read();
      if (done) break;
      if (value) {
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split(/[\r\n]+/);
        for (const line of lines) {
          const parsed = parseScaleReading(line);
          if (parsed) return parsed;
        }
      }
    }
    return null;
  } finally {
    reader.releaseLock();
    await port.close();
  }
}

/**
 * Formats 2x20 VFD Customer Pole Display bytes (ESC/POS Clear + 40 chars).
 */
export function formatPoleDisplayBytes(line1: string, line2: string): Uint8Array {
  const enc = new TextEncoder();
  const l1 = (line1 || "").slice(0, 20).padEnd(20, " ");
  const l2 = (line2 || "").slice(0, 20).padEnd(20, " ");
  const body = enc.encode(l1 + l2);
  const out = new Uint8Array(1 + body.length);
  out[0] = 0x0c; // Form feed / clear VFD display
  out.set(body, 1);
  return out;
}

/**
 * Writes item + total to a physical 2x20 VFD Customer Pole Display over WebSerial.
 */
export async function writePoleDisplaySerial(
  line1: string,
  line2: string,
  baudRate = 9600
): Promise<boolean> {
  if (typeof navigator === "undefined" || !("serial" in navigator)) return false;
  try {
    const port = await (navigator as any).serial.requestPort();
    await port.open({ baudRate });
    const writer = port.writable.getWriter();
    await writer.write(formatPoleDisplayBytes(line1, line2));
    writer.releaseLock();
    await port.close();
    return true;
  } catch {
    return false;
  }
}
