"use client";

import React from "react";

interface ActionButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "primary" | "dark" | "outline";
}

export default function ActionButton({
  variant = "primary",
  className = "",
  children,
  ...props
}: ActionButtonProps) {
  const styles =
    variant === "dark"
      ? "bg-[#1C1917] hover:bg-stone-800 !text-white"
      : variant === "outline"
      ? "bg-white hover:bg-[#FFF1E0] border border-orange-200 hover:border-orange-400 !text-orange-700"
      : "bg-orange-600 hover:bg-orange-700 !text-white shadow-sm shadow-orange-600/20";

  return (
    <button
      {...props}
      className={`h-11 px-5 rounded-xl font-semibold text-xs sm:text-sm inline-flex items-center justify-center gap-2 transition-colors disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer ${styles} ${className}`}
    >
      {children}
    </button>
  );
}
