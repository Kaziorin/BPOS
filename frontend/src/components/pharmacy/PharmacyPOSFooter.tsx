"use client";

import React from "react";
import { User, Monitor, Cloud, Clock } from "lucide-react";
import { cn } from "@/lib/cn";
import { CustomBadge, CustomButton } from "@/components/custom";
import { assetUrl } from "@/lib/assets";

export interface PharmacyPOSFooterProps {
  timeStr: string;
  dateStr: string;
  cashierName: string;
  terminalName?: string;
  online: boolean;
  lastBackupTime?: string;
  heldBillsCount?: number;
  onResumeHeldBill?: () => void;
  onSalesHistory?: () => void;
  onOpenDrawer?: () => void;
  darkMode?: boolean;
}

export function PharmacyPOSFooter({
  timeStr,
  dateStr,
  cashierName,
  terminalName = "PC-01",
  online,
  heldBillsCount = 0,
  onResumeHeldBill,
  darkMode,
}: PharmacyPOSFooterProps) {
  return (
    <footer
      className={cn(
        "flex w-full flex-none items-center justify-between gap-3 px-3.5 py-2 text-xs select-none transition overflow-x-auto no-scrollbar",
        darkMode ? "bg-slate-900 text-slate-100" : "bg-white text-slate-700",
      )}
    >
      {/* Left: Crisp Single-Row Status Pills */}
      <div className="flex items-center gap-2 shrink-0">
        {/* Time & Date Pill */}
        <div
          className={cn(
            "flex items-center gap-2 h-8 px-2.5 rounded-lg border",
            darkMode ? "border-slate-700 bg-slate-800/80" : "border-teal-200/80 bg-teal-50/60",
          )}
        >
          <Clock size={13} className="text-[#00796b] dark:text-teal-400 shrink-0" />
          <span className="text-xs font-extrabold tabular-nums text-[#00796b] dark:text-teal-300">
            {timeStr}
          </span>
          <span className="text-[10.5px] font-medium text-slate-500 dark:text-slate-400 hidden sm:inline">
            {dateStr}
          </span>
        </div>

        {/* Cashier Pill */}
        <div
          className={cn(
            "hidden sm:flex items-center gap-1.5 h-8 px-2.5 rounded-lg border",
            darkMode ? "border-slate-700 bg-slate-800/80" : "border-slate-200 bg-slate-50/70",
          )}
        >
          <User size={13} className="text-[#00796b] dark:text-teal-400 shrink-0" />
          <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">Cashier:</span>
          <span className="text-[11px] font-bold text-slate-800 dark:text-slate-100">{cashierName}</span>
        </div>

        {/* Terminal Pill */}
        <div
          className={cn(
            "hidden md:flex items-center gap-1.5 h-8 px-2.5 rounded-lg border",
            darkMode ? "border-slate-700 bg-slate-800/80" : "border-slate-200 bg-slate-50/70",
          )}
        >
          <Monitor size={13} className="text-slate-500 dark:text-slate-400 shrink-0" />
          <span className="text-[11px] font-bold text-slate-700 dark:text-slate-200">{terminalName}</span>
        </div>

        {/* Online / Offline Status Pill */}
        <div
          className={cn(
            "flex items-center gap-1.5 h-8 px-2.5 rounded-lg border text-[11px] font-semibold",
            online
              ? darkMode
                ? "border-emerald-800 bg-emerald-950/50 text-emerald-300"
                : "border-emerald-200 bg-emerald-50/80 text-emerald-700"
              : darkMode
                ? "border-amber-800 bg-amber-950/50 text-amber-300"
                : "border-amber-200 bg-amber-50/80 text-amber-700",
          )}
        >
          <Cloud size={13} className="shrink-0" />
          <span>{online ? "Online" : "Offline"}</span>
        </div>
      </div>

      {/* Right: Action Buttons */}
      <div className="flex items-center gap-2 shrink-0">
        {heldBillsCount > 0 && (
          <CustomButton
            size="xs"
            variant="outline"
            themeColor="teal"
            onClick={onResumeHeldBill}
            className="!h-8 !px-3 !rounded-lg text-[11px] font-bold cursor-pointer"
          >
            Resume Held ({heldBillsCount})
          </CustomButton>
        )}

        <CustomButton
          size="xs"
          variant="outline"
          onClick={() => window.open(assetUrl("/pharmacy/patient-display"), "_blank")}
          className={cn(
            "!h-8 !px-3 !rounded-lg text-[11px] font-bold gap-1.5 cursor-pointer",
            darkMode
              ? "text-teal-300 border-teal-800/80 bg-teal-950/40 hover:bg-teal-900/60"
              : "text-[#00796b] border-teal-200 bg-teal-50/80 hover:bg-teal-100/70",
          )}
          title="Open Patient-Facing Customer Display in new tab/window"
        >
          <Monitor size={13} />
          <span>Patient Display</span>
        </CustomButton>
      </div>
    </footer>
  );
}
