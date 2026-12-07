"use client";

import React, { useEffect, useState } from "react";
import { assetUrl } from "@/lib/assets";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  Maximize2,
  Monitor,
  Pause,
  Play,
  Sparkles,
  X,
} from "lucide-react";
import { InteractivePosMonitorScreen } from "./InteractivePosMonitorScreen";
import {
  POS_VERTICAL_SPECS,
  type PosVerticalDemoSpec,
} from "./pos-demo-data";

export type PosScreenSpec = PosVerticalDemoSpec;
export const WEB_POS_SCREENS = POS_VERTICAL_SPECS;
export const EIGHT_POS_SCREENS = POS_VERTICAL_SPECS;

const MONITOR_SLIDE_VARIANTS = {
  enter: (direction: number) => ({
    x: direction >= 0 ? "100%" : "-100%",
    opacity: 0.75,
  }),
  center: {
    x: 0,
    opacity: 1,
  },
  exit: (direction: number) => ({
    x: direction >= 0 ? "-30%" : "30%",
    opacity: 0,
  }),
};

export function DashboardShowcaseVFX({
  onSelectVertical,
  surfaceTone = "light",
}: {
  onSelectVertical?: (businessType: string) => void;
  surfaceTone?: "light" | "dark";
}) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [direction, setDirection] = useState(1);
  const [displayMode, setDisplayMode] = useState<"interactive" | "screenshots">(
    "interactive"
  );
  const [autoPlay, setAutoPlay] = useState(true);
  const [zoomOpen, setZoomOpen] = useState(false);
  const [hovered, setHovered] = useState(false);

  const isLightBackdrop = surfaceTone === "light";
  const current = POS_VERTICAL_SPECS[activeIndex];
  const CurrentIcon = current.icon;

  useEffect(() => {
    for (const screen of POS_VERTICAL_SPECS) {
      const img = new window.Image();
      img.src = screen.imageSrc;
    }
  }, []);

  // Auto-cycle static screenshots only when in "screenshots" mode & autoPlay active
  useEffect(() => {
    if (displayMode !== "screenshots" || !autoPlay || zoomOpen) return;
    const timer = window.setInterval(() => {
      setDirection(1);
      setActiveIndex((prev) => (prev + 1) % POS_VERTICAL_SPECS.length);
    }, 3800);
    return () => window.clearInterval(timer);
  }, [displayMode, autoPlay, zoomOpen]);

  const selectIndex = (nextIdx: number) => {
    if (nextIdx === activeIndex) return;
    setDirection(nextIdx > activeIndex ? 1 : -1);
    setActiveIndex(nextIdx);
  };

  const goPrev = () => {
    setDirection(-1);
    setActiveIndex(
      (prev) => (prev - 1 + POS_VERTICAL_SPECS.length) % POS_VERTICAL_SPECS.length
    );
  };

  const goNext = () => {
    setDirection(1);
    setActiveIndex((prev) => (prev + 1) % POS_VERTICAL_SPECS.length);
  };

  const isPoppedLevel = hovered || displayMode === "screenshots";

  return (
    <>
      <div className="relative w-full select-none pt-2 pb-2">
        {/* Dynamic Studio Ambience Backlight behind 3D Monitor */}
        <motion.div
          aria-hidden
          animate={{
            backgroundColor: current.accentHex,
            scale: hovered ? 1.06 : 1,
          }}
          transition={{ duration: 0.7, ease: "easeOut" }}
          className={`pointer-events-none absolute inset-x-4 top-4 bottom-24 rounded-3xl blur-3xl ${
            isLightBackdrop ? "opacity-[0.22]" : "opacity-[0.26]"
          }`}
        />

        {/* 3D Perspective Pop-Out Monitor Hardware Assembly */}
        <div
          className="relative [perspective:1400px]"
          onMouseEnter={() => setHovered(true)}
          onMouseLeave={() => setHovered(false)}
        >
          <motion.div
            initial={{ opacity: 0, y: 34, scale: 0.9, rotateX: 8, rotateY: -9 }}
            animate={
              isPoppedLevel
                ? { opacity: 1, y: -6, scale: 1.022, rotateX: 0, rotateY: 0 }
                : { opacity: 1, y: 0, scale: 1, rotateX: 2.4, rotateY: -4.2 }
            }
            transition={{
              type: "spring",
              stiffness: 200,
              damping: 22,
              mass: 0.9,
            }}
            style={{ transformStyle: "preserve-3d" }}
            className="relative"
          >
            {/* OUTER 3D EXTRUDED MONITOR HOUSING & METALLIC RIM */}
            <div
              className="relative rounded-xl sm:rounded-2xl bg-gradient-to-b from-[#283548] via-[#131C2B] to-[#0A101B] p-[7px] sm:p-[10px] pb-0 sm:pb-0 ring-1 ring-slate-500/40 transition-shadow duration-300"
              style={{
                boxShadow: isPoppedLevel
                  ? "0 8px 0 #334155, 0 10px 0 #0f172a, 0 42px 85px -16px rgba(15,23,42,0.48)"
                  : "6px 9px 0 #334155, 7px 11px 0 #0f172a, 0 32px 70px -14px rgba(15,23,42,0.42)",
              }}
            >
            {/* Top Camera Sensor Notch Dot */}
            <div
              aria-hidden
              className="mx-auto mb-1 flex items-center justify-center gap-1.5"
            >
              <span className="h-1.5 w-1.5 rounded-full bg-slate-700 ring-1 ring-slate-600/70" />
              <span className="h-1 w-1 rounded-full bg-sky-500/70" />
            </div>

            {/* INNER LCD DISPLAY PANEL */}
            <div className="relative overflow-hidden rounded-lg sm:rounded-xl bg-[#070E1A] ring-1 ring-slate-800">
              {/* Embedded Monitor Control HUD */}
              <div className="flex flex-wrap items-center justify-between gap-2 bg-[#0F1B2E] border-b border-slate-800 px-3 sm:px-4 py-1.5 text-white">
                <div className="flex items-center gap-2 min-w-0">
                  <CurrentIcon
                    size={13}
                    strokeWidth={2}
                    style={{ color: current.accentHex }}
                    className="shrink-0 transition-colors duration-300"
                  />
                  <span className="text-[11px] sm:text-xs font-semibold text-slate-100 truncate">
                    {current.terminalName}
                  </span>
                  <span className="hidden sm:inline rounded bg-slate-800 px-1.5 py-0.5 text-[10px] font-mono text-slate-400">
                    {activeIndex + 1}/10
                  </span>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  {/* Live POS vs Real Screenshots Toggle */}
                  <div className="inline-flex items-center rounded-md border border-slate-700 bg-slate-900 p-0.5 text-[10px]">
                    <button
                      type="button"
                      onClick={() => setDisplayMode("interactive")}
                      className={`rounded px-2 py-0.5 font-semibold transition-colors cursor-pointer flex items-center gap-1 ${
                        displayMode === "interactive"
                          ? "bg-sky-600 text-white"
                          : "text-slate-400 hover:text-white"
                      }`}
                    >
                      <Sparkles size={10} />
                      <span>Live POS</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setDisplayMode("screenshots")}
                      className={`rounded px-2 py-0.5 font-semibold transition-colors cursor-pointer flex items-center gap-1 ${
                        displayMode === "screenshots"
                          ? "bg-sky-600 text-white"
                          : "text-slate-400 hover:text-white"
                      }`}
                    >
                      <Monitor size={10} />
                      <span className="hidden sm:inline">Screens</span>
                    </button>
                  </div>

                  {/* Auto Demo / Manual Control Toggle */}
                  <button
                    type="button"
                    onClick={() => setAutoPlay((p) => !p)}
                    aria-label={autoPlay ? "Pause auto demo" : "Resume auto demo"}
                    className={`inline-flex items-center gap-1 h-6 rounded border px-2 text-[10px] font-semibold transition-colors cursor-pointer ${
                      autoPlay
                        ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-300 hover:bg-emerald-500/25"
                        : "border-slate-700 bg-slate-800 text-amber-300 hover:bg-slate-700"
                    }`}
                  >
                    {autoPlay ? <Pause size={10} /> : <Play size={10} />}
                    <span className="hidden sm:inline">
                      {autoPlay ? "Auto Demo" : "Interactive"}
                    </span>
                  </button>

                  {displayMode === "screenshots" && (
                    <button
                      type="button"
                      onClick={() => setZoomOpen(true)}
                      aria-label="Open full-size monitor view"
                      className="inline-flex h-6 w-6 items-center justify-center rounded border border-slate-700 bg-slate-800/80 text-slate-300 hover:bg-slate-700 hover:text-white transition-colors cursor-pointer"
                    >
                      <Maximize2 size={11} />
                    </button>
                  )}

                  {onSelectVertical && (
                    <button
                      type="button"
                      onClick={() => onSelectVertical(current.businessType)}
                      className="rounded bg-sky-600 hover:bg-sky-500 px-2.5 py-0.5 text-[10px] sm:text-[11px] font-semibold text-white transition-colors cursor-pointer"
                    >
                      Try {current.shortLabel}
                    </button>
                  )}
                </div>
              </div>

              {/* MONITOR SCREEN BODY: LIVE INTERACTIVE POS OR REAL SCREENSHOTS */}
              {displayMode === "interactive" ? (
                <InteractivePosMonitorScreen
                  spec={current}
                  autoPlay={autoPlay}
                  onUserInteract={() => setAutoPlay(false)}
                  onCycleComplete={goNext}
                />
              ) : (
                <>
                  <div className="h-[2px] w-full bg-slate-900 overflow-hidden">
                    <motion.div
                      key={`${current.id}-${autoPlay ? "live" : "paused"}`}
                      initial={{ width: "0%" }}
                      animate={{ width: !autoPlay || zoomOpen ? "30%" : "100%" }}
                      transition={{
                        duration: !autoPlay || zoomOpen ? 0.25 : 3.8,
                        ease: "linear",
                      }}
                      style={{ backgroundColor: current.accentHex }}
                      className="h-full"
                    />
                  </div>

                  <div
                    onClick={() => setZoomOpen(true)}
                    title="Click to inspect full 1:1 HD resolution"
                    className="group relative w-full h-[400px] sm:h-[430px] bg-white overflow-hidden cursor-zoom-in"
                  >
                    <AnimatePresence initial={false} custom={direction}>
                      <motion.div
                        key={current.id}
                        custom={direction}
                        variants={MONITOR_SLIDE_VARIANTS}
                        initial="enter"
                        animate="center"
                        exit="exit"
                        transition={{
                          duration: 0.45,
                          ease: [0.22, 1, 0.36, 1],
                        }}
                        className="absolute inset-0 w-full h-full bg-white"
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={assetUrl(current.imageSrc)}
                          alt={current.terminalName}
                          className="h-full w-full object-contain object-center block select-none"
                          loading="eager"
                          decoding="sync"
                        />
                      </motion.div>
                    </AnimatePresence>

                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        goPrev();
                      }}
                      aria-label="Previous POS terminal screen"
                      className="absolute left-3 top-1/2 -translate-y-1/2 z-20 h-9 w-9 rounded-full border border-white/20 bg-slate-950/75 hover:bg-slate-950 text-white flex items-center justify-center opacity-0 group-hover:opacity-100 transition-all backdrop-blur-sm shadow-lg cursor-pointer"
                    >
                      <ChevronLeft size={18} strokeWidth={1.75} />
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        goNext();
                      }}
                      aria-label="Next POS terminal screen"
                      className="absolute right-3 top-1/2 -translate-y-1/2 z-20 h-9 w-9 rounded-full border border-white/20 bg-slate-950/75 hover:bg-slate-950 text-white flex items-center justify-center opacity-0 group-hover:opacity-100 transition-all backdrop-blur-sm shadow-lg cursor-pointer"
                    >
                      <ChevronRight size={18} strokeWidth={1.75} />
                    </button>
                  </div>
                </>
              )}
            </div>

            {/* MONITOR CHIN WITH CENTERED SALEPAY LOGO & STATUS LED */}
            <div className="relative flex items-center justify-between px-3 sm:px-5 h-8 sm:h-9 text-[10px]">
              <span className="font-mono text-slate-500 hidden sm:inline max-w-[34%] truncate">
                {displayMode === "interactive"
                  ? "LIVE DEMO • Tap items or watch Auto Demo"
                  : `DISPLAY 01 • ${current.hardwareNote}`}
              </span>

              {/* Dead-center official SalePay logo aligned above monitor stand */}
              <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 flex items-center justify-center pointer-events-none">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={assetUrl("/logos/salepay-logo-white.png")}
                  alt="SalePay Enterprise"
                  className="h-4 sm:h-5 w-auto object-contain opacity-95 select-none"
                />
              </div>

              <div className="ml-auto flex items-center gap-1.5 text-slate-400">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 shadow-[0_0_8px_#34d399]" />
                <span className="font-mono text-[9px] uppercase tracking-wider">
                  {autoPlay ? "Auto" : "Manual"}
                </span>
              </div>
            </div>
          </div>

            {/* SCULPTED BRUSHED-ALUMINUM MONITOR NECK & BASE */}
            <div className="relative mx-auto flex flex-col items-center" aria-hidden>
              <div className="h-6 sm:h-8 w-20 sm:w-28 bg-gradient-to-b from-slate-700 via-slate-300 to-slate-500 border-x border-slate-400/70 shadow-inner relative">
                <div className="absolute inset-x-0 top-0 h-2 bg-slate-950/60" />
              </div>
              <div className="h-2 sm:h-2.5 w-44 sm:w-56 rounded-t-md rounded-b-sm bg-gradient-to-b from-slate-200 via-slate-400 to-slate-600 border-t border-white/70 shadow-[0_14px_28px_rgba(15,23,42,0.4)]" />
              <motion.div
                animate={{
                  scaleX: hovered ? 1.08 : 0.96,
                  opacity: isLightBackdrop
                    ? hovered
                      ? 0.34
                      : 0.22
                    : hovered
                    ? 0.65
                    : 0.45,
                }}
                transition={{ duration: 0.35 }}
                className="h-2.5 w-56 sm:w-72 rounded-full bg-slate-950 blur-md -mt-0.5"
              />
            </div>
          </motion.div>
        </div>

        {/* Sleek Monitor Switcher Pill Rail below Stand */}
        <div
          className={`mt-3 rounded-xl border p-1.5 backdrop-blur-md transition-colors ${
            isLightBackdrop
              ? "border-slate-200/90 bg-white/95 shadow-[0_10px_30px_-10px_rgba(15,23,42,0.12)]"
              : "border-slate-800 bg-[#0D192C]/90"
          }`}
        >
          <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
            {POS_VERTICAL_SPECS.map((s, idx) => {
              const active = idx === activeIndex;
              const TabIcon = s.icon;
              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => selectIndex(idx)}
                  className={`relative rounded-lg px-2.5 py-1.5 text-[11px] font-medium whitespace-nowrap transition-colors cursor-pointer shrink-0 flex items-center gap-1.5 ${
                    active
                      ? isLightBackdrop
                        ? "text-white font-semibold"
                        : "text-slate-950 font-semibold"
                      : isLightBackdrop
                      ? "text-slate-600 hover:text-slate-950"
                      : "text-slate-400 hover:text-slate-100"
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="monitor-dock-pill"
                      transition={{ type: "spring", stiffness: 380, damping: 32 }}
                      className={`absolute inset-0 rounded-lg shadow-sm ${
                        isLightBackdrop ? "bg-[#0A1628]" : "bg-white"
                      }`}
                    />
                  )}
                  <span className="relative z-10 inline-flex items-center gap-1.5">
                    <TabIcon
                      size={12}
                      strokeWidth={2}
                      style={{ color: active ? s.accentHex : "currentColor" }}
                    />
                    <span>{s.shortLabel}</span>
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Clean Footer Caption + Industry Link */}
        <div
          className={`mt-2.5 flex flex-wrap items-center justify-between gap-2 text-xs px-1 ${
            isLightBackdrop ? "text-slate-600" : "text-slate-400"
          }`}
        >
          <p className="flex items-center gap-2 truncate">
            <CurrentIcon
              size={14}
              style={{ color: current.accentHex }}
              className="shrink-0"
            />
            <span
              className={`font-semibold ${
                isLightBackdrop ? "text-[#0A1628]" : "text-slate-100"
              }`}
            >
              {current.terminalName}
            </span>
            <span className={isLightBackdrop ? "text-slate-300" : "text-slate-600"}>
              —
            </span>
            <span className="truncate">{current.tagline}</span>
          </p>

          <Link
            href={`/industries/${current.slug}`}
            className={`inline-flex items-center gap-1 text-xs font-semibold transition-colors shrink-0 ${
              isLightBackdrop
                ? "text-sky-700 hover:text-sky-800"
                : "text-sky-400 hover:text-sky-300"
            }`}
          >
            <span>Open {current.shortLabel} Page</span>
            <ArrowUpRight size={13} />
          </Link>
        </div>
      </div>

      {/* Crisp Lightbox Modal on Expand Click */}
      <AnimatePresence>
        {zoomOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={() => setZoomOpen(false)}
            className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-sm p-4 sm:p-8 flex items-center justify-center"
          >
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 8 }}
              transition={{ duration: 0.2, ease: "easeOut" }}
              onClick={(e) => e.stopPropagation()}
              className="relative w-full max-w-[1680px] rounded-2xl border border-slate-700 bg-[#0F1D32] overflow-hidden shadow-2xl"
            >
              <div className="flex items-center justify-between px-4 py-3 border-b border-slate-700 text-white">
                <div className="flex items-center gap-2">
                  <CurrentIcon size={16} style={{ color: current.accentHex }} />
                  <span className="text-sm font-semibold">{current.terminalName}</span>
                </div>
                <div className="flex items-center gap-2">
                  <Link
                    href={`/industries/${current.slug}`}
                    className="rounded-md bg-sky-600 hover:bg-sky-500 px-3 py-1.5 text-xs font-semibold text-white transition-colors"
                  >
                    Open Full Page →
                  </Link>
                  <button
                    type="button"
                    onClick={() => setZoomOpen(false)}
                    aria-label="Close preview"
                    className="rounded-md p-1.5 text-slate-300 hover:bg-slate-800 hover:text-white cursor-pointer"
                  >
                    <X size={18} />
                  </button>
                </div>
              </div>
              <div className="bg-white overflow-auto max-h-[86vh]">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={assetUrl(current.imageSrc)}
                  alt={current.terminalName}
                  className="w-full h-auto object-contain mx-auto block"
                />
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
