"use client";

import React, { useState } from "react";
import { assetUrl } from "@/lib/assets";
import { CheckCircle2, Cpu, PlugZap } from "lucide-react";
import {
  HARDWARE_MACHINES,
  type HardwareMachineSpec,
} from "./marketing-data";

type HardwareFilter =
  | "ALL"
  | "POS Terminals & Screens"
  | "Printers & Labels"
  | "Scanning, Scales & Cash";

const FILTER_TABS: { id: HardwareFilter; label: string }[] = [
  { id: "ALL", label: "All 12 Machines" },
  { id: "POS Terminals & Screens", label: "POS Terminals & Screens" },
  { id: "Printers & Labels", label: "Printers & Labels" },
  { id: "Scanning, Scales & Cash", label: "Scanning, Scales & Cash" },
];

function HardwareVisual({ item }: { item: HardwareMachineSpec }) {
  const isTransparentCutout = item.image.split("?")[0].endsWith(".png");

  return (
    /* eslint-disable-next-line @next/next/no-img-element */
    <img
      src={assetUrl(item.image)}
      alt={item.name}
      loading="lazy"
      className={`max-h-full max-w-full w-auto object-contain transition-transform duration-300 group-hover:scale-[1.05] ${
        isTransparentCutout
          ? "drop-shadow-[0_16px_24px_rgba(15,23,42,0.16)]"
          : "rounded-lg mix-blend-multiply"
      }`}
    />
  );
}

function HardwareCard({ item }: { item: HardwareMachineSpec }) {
  const Icon = item.icon;

  return (
    <div className="group rounded-2xl border border-slate-200/90 bg-white overflow-hidden shadow-[0_8px_28px_-16px_rgba(15,23,42,0.12)] hover:border-sky-300 hover:shadow-[0_20px_48px_-20px_rgba(2,132,199,0.24)] hover:-translate-y-0.5 transition-all flex flex-col justify-between">
      <div>
        {/* Crisp Studio Product Stage */}
        <div className="relative aspect-[16/11] w-full bg-gradient-to-b from-[#F8FAFC] to-[#EEF4FA] border-b border-slate-200/80 p-5 flex items-center justify-center overflow-hidden">
          <span className="absolute top-3.5 left-3.5 z-10 rounded-md border border-slate-200 bg-white/95 px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider text-slate-700 shadow-2xs">
            {item.index} · {item.badge}
          </span>
          <HardwareVisual item={item} />
        </div>

        {/* Details Body */}
        <div className="p-5 sm:p-6 space-y-4">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2.5">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-sky-50 border border-sky-200/80 text-sky-700">
                <Icon size={16} strokeWidth={1.85} />
              </span>
              <div className="min-w-0">
                <h3 className="text-base sm:text-lg font-bold tracking-tight text-slate-950 truncate group-hover:text-sky-800 transition-colors">
                  {item.name}
                </h3>
                <p className="inline-flex items-center gap-1 text-[11px] font-semibold text-sky-700">
                  <PlugZap size={11} />
                  <span>{item.connection}</span>
                </p>
              </div>
            </div>

            <p className="text-xs sm:text-sm text-slate-600 leading-relaxed pt-1">
              {item.summary}
            </p>
          </div>

          {/* Step-by-Step How SalePay Runs It */}
          <div className="rounded-xl border border-slate-200/80 bg-[#F8FAFC] p-4 space-y-2.5">
            <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-sky-700">
              How it works with SalePay
            </p>
            <ul className="space-y-2">
              {item.howItWorks.map((point) => (
                <li
                  key={point.title}
                  className="flex items-start gap-2 text-xs leading-relaxed"
                >
                  <CheckCircle2
                    size={14}
                    className="mt-0.5 shrink-0 text-emerald-600"
                  />
                  <div>
                    <span className="font-semibold text-slate-900">
                      {point.title}:{" "}
                    </span>
                    <span className="text-slate-600">{point.detail}</span>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>

      {/* Bottom Compatibility Spec Chips */}
      <div className="px-5 sm:px-6 pb-5 pt-1 flex flex-wrap gap-1.5">
        {item.specs.map((spec) => (
          <span
            key={spec}
            className="rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-[10px] font-semibold text-slate-700 group-hover:border-sky-200 group-hover:bg-sky-50/70 group-hover:text-sky-800 transition-colors"
          >
            {spec}
          </span>
        ))}
      </div>
    </div>
  );
}

export function HardwareShowcaseSection({
  id = "hardware",
  surface = "tinted",
}: {
  id?: string;
  surface?: "white" | "tinted";
}) {
  const [filter, setFilter] = useState<HardwareFilter>("ALL");

  const visibleMachines =
    filter === "ALL"
      ? HARDWARE_MACHINES
      : HARDWARE_MACHINES.filter((m) => m.category === filter);

  return (
    <section
      id={id}
      className={`${
        surface === "white" ? "bg-white" : "bg-[#F8FAFC]"
      } py-20 sm:py-24 text-slate-900 border-b border-slate-200 scroll-mt-24`}
    >
      <div className="mx-auto w-full max-w-[1760px] px-4 sm:px-8 lg:px-12 space-y-10">
        {/* Header + Interactive Filter Tabs */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
          <div className="max-w-3xl space-y-3">
            <p className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.14em] text-sky-700">
              <Cpu size={14} />
              <span>POS Hardware Ecosystem · 12 Verified Devices</span>
            </p>
            <h2 className="text-3xl sm:text-4xl lg:text-[2.5rem] font-bold tracking-tight text-slate-950 leading-[1.12]">
              Every counter machine works plug-and-play with SalePay
            </h2>
            <p className="text-sm sm:text-base text-slate-600 leading-relaxed max-w-2xl">
              Zero proprietary hardware lock-in. Run SalePay on Touchscreen POS
              Terminals, Kitchen KDS Monitors, Handheld Android POS, Self-Checkout
              Kiosks, Customer Displays, Card Machines, Thermal &amp; Receipt
              Printers, Barcode Scanners, Weighing Scales, Label Rolls, and Cash
              Drawers.
            </p>
          </div>

          <div className="inline-flex flex-wrap items-center gap-1 rounded-xl border border-slate-200 bg-white p-1 self-start shadow-2xs shrink-0">
            {FILTER_TABS.map((tab) => {
              const active = filter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setFilter(tab.id)}
                  className={`rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                    active
                      ? "bg-sky-600 text-white shadow-2xs"
                      : "text-slate-600 hover:bg-sky-50 hover:text-sky-700"
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Symmetric 3-Column Individual Hardware Cards (4×3 for All 12) */}
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6 items-stretch">
          {visibleMachines.map((item) => (
            <HardwareCard key={item.id} item={item} />
          ))}
        </div>
      </div>
    </section>
  );
}
