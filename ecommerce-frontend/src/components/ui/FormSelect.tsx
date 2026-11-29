"use client";

import React, { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ChevronDown, Check, Search } from "lucide-react";

export interface SelectOption {
  value: string;
  label: string;
}

interface FormSelectProps {
  label?: string;
  value: string;
  options: SelectOption[];
  onChange: (value: string) => void;
  disabled?: boolean;
  searchable?: boolean;
  searchPlaceholder?: string;
  variant?: "field" | "pill";
  triggerClassName?: string;
  pillClassName?: string;
  className?: string;
  ariaLabel?: string;
}

export default function FormSelect({
  label,
  value,
  options,
  onChange,
  disabled = false,
  searchable = false,
  searchPlaceholder = "Search...",
  variant = "field",
  triggerClassName = "",
  pillClassName = "",
  className = "",
  ariaLabel,
}: FormSelectProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [menuPos, setMenuPos] = useState<{ top: number; left: number; width: number }>({
    top: 0,
    left: 0,
    width: 220,
  });
  const triggerRef = useRef<HTMLButtonElement>(null);

  const selected = options.find((o) => o.value === value) || options[0];

  const filteredOptions =
    searchable && query.trim()
      ? options.filter((o) => o.label.toLowerCase().includes(query.trim().toLowerCase()))
      : options;

  const updatePosition = () => {
    if (!triggerRef.current) return;
    const rect = triggerRef.current.getBoundingClientRect();
    const width = variant === "pill" ? Math.max(176, rect.width) : Math.max(200, rect.width);
    const left =
      variant === "pill" ? Math.max(8, rect.right - width) : Math.min(rect.left, window.innerWidth - width - 8);
    const spaceBelow = window.innerHeight - rect.bottom;
    const estHeight = Math.min(260, options.length * 36 + (searchable ? 48 : 16));
    const top = spaceBelow < estHeight && rect.top > estHeight ? rect.top - estHeight - 6 : rect.bottom + 6;
    setMenuPos({ top, left, width });
  };

  useEffect(() => {
    if (!open) return;
    updatePosition();
    const onResizeOrScroll = () => updatePosition();
    window.addEventListener("resize", onResizeOrScroll);
    window.addEventListener("scroll", onResizeOrScroll, true);
    return () => {
      window.removeEventListener("resize", onResizeOrScroll);
      window.removeEventListener("scroll", onResizeOrScroll, true);
    };
  }, [open]);

  const handleToggle = () => {
    if (disabled) return;
    if (!open) {
      setQuery("");
      updatePosition();
    }
    setOpen((v) => !v);
  };

  return (
    <div
      className={`relative ${variant === "field" ? "w-full space-y-1.5" : "inline-block"} ${className}`}
    >
      {label && <label className="block text-xs font-semibold !text-stone-700">{label}</label>}

      <button
        ref={triggerRef}
        type="button"
        disabled={disabled}
        aria-label={ariaLabel || label || "Select option"}
        onClick={handleToggle}
        className={
          variant === "pill"
            ? `h-8 px-3 rounded-full border text-[11px] font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50 ${pillClassName}`
            : `w-full h-11 px-3.5 rounded-xl bg-[#FAF8F5] border border-orange-200/80 hover:border-orange-300 text-xs sm:text-sm !text-stone-800 flex items-center justify-between gap-2 focus:bg-white focus:outline-hidden focus:border-orange-500 transition-colors cursor-pointer disabled:opacity-50 ${triggerClassName}`
        }
      >
        <span className="truncate">{selected?.label || value}</span>
        <ChevronDown
          className={`w-3.5 h-3.5 shrink-0 opacity-70 transition-transform ${
            open ? "rotate-180" : ""
          }`}
        />
      </button>

      {open &&
        typeof document !== "undefined" &&
        createPortal(
          <>
            <div className="fixed inset-0 z-[90]" onClick={() => setOpen(false)} />
            <div
              style={{
                position: "fixed",
                top: menuPos.top,
                left: menuPos.left,
                width: menuPos.width,
              }}
              className="rounded-xl bg-white border border-orange-200/90 shadow-xl py-1.5 z-[100] flex flex-col"
            >
              {searchable && (
                <div className="px-2 pb-1.5 mb-1 border-b border-orange-100">
                  <div className="relative">
                    <Search className="w-3.5 h-3.5 text-stone-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="text"
                      autoFocus
                      value={query}
                      onChange={(e) => setQuery(e.target.value)}
                      placeholder={searchPlaceholder}
                      className="w-full h-8 pl-8 pr-2.5 rounded-lg bg-[#FAF8F5] border border-orange-200/80 text-xs !text-stone-800 placeholder:text-stone-400 focus:bg-white focus:outline-hidden focus:border-orange-500"
                    />
                  </div>
                </div>
              )}

              <div className="max-h-52 overflow-y-auto">
                {filteredOptions.length === 0 ? (
                  <p className="px-3.5 py-2.5 text-xs !text-stone-400 text-center">No matches</p>
                ) : (
                  filteredOptions.map((opt) => {
                    const active = opt.value === value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => {
                          onChange(opt.value);
                          setOpen(false);
                        }}
                        className={`w-full px-3.5 py-2 text-left text-xs flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                          active
                            ? "bg-[#FFF1E0] !text-orange-700 font-semibold"
                            : "!text-stone-700 hover:bg-[#FAF5EE]"
                        }`}
                      >
                        <span className="truncate">{opt.label}</span>
                        {active && <Check className="w-3.5 h-3.5 text-orange-600 shrink-0" />}
                      </button>
                    );
                  })
                )}
              </div>
            </div>
          </>,
          document.body
        )}
    </div>
  );
}
