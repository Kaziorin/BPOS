"use client";

import React, { useEffect, useState } from "react";
import { Printer, Scale, Monitor, RefreshCw, Wifi, WifiOff, Inbox } from "lucide-react";
import { CustomCard, CustomButton, CustomSelect, CustomInput, CustomBadge } from "@/components/custom";
import { kickCashDrawerDirect } from "@/lib/escpos";
import {
  printReceiptPlugAndPlay,
  readWeightScaleOnce,
  writePoleDisplaySerial,
  type PrinterBrand,
  type PrinterTransport,
  type ScaleReading,
} from "@/lib/hardware-peripherals";
import { syncManager, type SyncStatusInfo } from "@/lib/offline/sync";

export function HardwarePeripheralsPanel() {
  const [brand, setBrand] = useState<PrinterBrand>("epson");
  const [transport, setTransport] = useState<PrinterTransport>("webusb");
  const [paperWidth, setPaperWidth] = useState<"80mm" | "58mm">("80mm");
  const [lanHost, setLanHost] = useState("192.168.1.100");
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [scaleReading, setScaleReading] = useState<ScaleReading | null>(null);
  const [syncInfo, setSyncInfo] = useState<SyncStatusInfo>({
    online: true,
    syncing: false,
    pendingCount: 0,
    failedCount: 0,
    lastSyncAt: null,
  });

  useEffect(() => {
    const unsub = syncManager.subscribe(setSyncInfo);
    return () => unsub();
  }, []);

  const handleTestPrint = async () => {
    setStatusMsg(null);
    const res = await printReceiptPlugAndPlay(
      {
        storeName: "SALEPAY POS",
        invoiceNo: "TEST-PRINT-001",
        dateStr: new Date().toISOString().slice(0, 16).replace("T", " "),
        items: [{ name: "Test Thermal Item", qty: 1, unitPrice: 10, lineTotal: 10 }],
        subtotal: 10,
        vatAmount: 0,
        netPayable: 10,
        paidAmount: 10,
        changeAmount: 0,
        paymentMethod: "CASH",
        autoKickDrawer: true,
      },
      { brand, transport, paperWidth, lanHost }
    );
    setStatusMsg(res.success ? "Test receipt printed & cash drawer pulsed." : res.message || "Print failed");
  };

  const handleReadScale = async () => {
    setStatusMsg(null);
    try {
      const reading = await readWeightScaleOnce();
      setScaleReading(reading);
      if (!reading) setStatusMsg("No stable weight frame received from serial scale.");
    } catch (err: any) {
      setStatusMsg(err?.message || "Failed to read serial weight scale.");
    }
  };

  const handleTestPole = async () => {
    const ok = await writePoleDisplaySerial("WELCOME TO SALEPAY", "TOTAL: 0.00");
    setStatusMsg(ok ? "Pole display updated." : "Pole display WebSerial port not selected.");
  };

  return (
    <div className="space-y-4">
      <CustomCard className="p-4 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 font-semibold text-slate-900">
            <Printer className="w-4 h-4 text-brand-primary" />
            Plug-and-Play POS Hardware
          </div>
          <div className="flex items-center gap-2">
            <CustomBadge tone={syncInfo.online ? "green" : "amber"}>
              {syncInfo.online ? (
                <span className="inline-flex items-center gap-1"><Wifi className="w-3 h-3" /> Online</span>
              ) : (
                <span className="inline-flex items-center gap-1"><WifiOff className="w-3 h-3" /> Offline-First</span>
              )}
            </CustomBadge>
            <CustomBadge tone={syncInfo.pendingCount > 0 ? "amber" : "gray"}>
              Pending Sync: {syncInfo.pendingCount}
            </CustomBadge>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <CustomSelect
            label="Printer Driver"
            value={brand}
            onChange={(e) => setBrand(e.target.value as PrinterBrand)}
            options={[
              { value: "epson", label: "Epson (ESC/POS)" },
              { value: "star", label: "Star Micronics (StarPRNT)" },
            ]}
          />
          <CustomSelect
            label="Connection"
            value={transport}
            onChange={(e) => setTransport(e.target.value as PrinterTransport)}
            options={[
              { value: "webusb", label: "WebUSB (Direct Offline)" },
              { value: "webserial", label: "WebSerial (USB/RS232)" },
              { value: "bluetooth", label: "Bluetooth SPP" },
              { value: "lan", label: "LAN Network (TCP 9100)" },
            ]}
          />
          <CustomSelect
            label="Paper Width"
            value={paperWidth}
            onChange={(e) => setPaperWidth(e.target.value as "80mm" | "58mm")}
            options={[
              { value: "80mm", label: "80mm Thermal" },
              { value: "58mm", label: "58mm Thermal" },
            ]}
          />
        </div>

        {transport === "lan" && (
          <CustomInput
            label="Printer LAN IP"
            value={lanHost}
            onChange={(e) => setLanHost(e.target.value)}
            placeholder="192.168.1.100"
          />
        )}

        <div className="flex flex-wrap gap-2">
          <CustomButton size="sm" variant="primary" onClick={handleTestPrint}>
            <Printer className="w-3.5 h-3.5 me-1.5" /> Test Local Print
          </CustomButton>
          <CustomButton size="sm" variant="secondary" onClick={() => kickCashDrawerDirect()}>
            <Inbox className="w-3.5 h-3.5 me-1.5" /> Open Cash Drawer
          </CustomButton>
          <CustomButton size="sm" variant="secondary" onClick={handleReadScale}>
            <Scale className="w-3.5 h-3.5 me-1.5" /> Read Weight Scale
          </CustomButton>
          <CustomButton size="sm" variant="secondary" onClick={handleTestPole}>
            <Monitor className="w-3.5 h-3.5 me-1.5" /> Test Pole Display
          </CustomButton>
          <CustomButton size="sm" variant="ghost" onClick={() => syncManager.syncPending()} disabled={!syncInfo.online || syncInfo.syncing}>
            <RefreshCw className={`w-3.5 h-3.5 me-1.5 ${syncInfo.syncing ? "animate-spin" : ""}`} /> Sync Now
          </CustomButton>
        </div>

        {scaleReading && (
          <div className="text-xs rounded-lg bg-emerald-50 border border-emerald-200 px-3 py-2 text-emerald-800">
            Scale Reading: <strong>{scaleReading.weight} {scaleReading.unit}</strong> ({scaleReading.stable ? "Stable" : "Unstable"})
          </div>
        )}
        {statusMsg && (
          <div className="text-xs rounded-lg bg-slate-50 border border-slate-200 px-3 py-2 text-slate-700">
            {statusMsg}
          </div>
        )}
      </CustomCard>
    </div>
  );
}
