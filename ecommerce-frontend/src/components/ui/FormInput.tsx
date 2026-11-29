"use client";

import React from "react";

interface FormInputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  leftIcon?: React.ReactNode;
}

export default function FormInput({
  label,
  leftIcon,
  className = "",
  id,
  ...props
}: FormInputProps) {
  return (
    <div className="space-y-1.5 w-full">
      {label && (
        <label htmlFor={id} className="block text-xs font-semibold !text-stone-700">
          {label}
        </label>
      )}
      <div className="relative">
        {leftIcon && (
          <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-stone-400 pointer-events-none flex items-center">
            {leftIcon}
          </span>
        )}
        <input
          id={id}
          {...props}
          className={`w-full h-11 ${
            leftIcon ? "pl-10" : "px-3.5"
          } pr-3.5 rounded-xl bg-[#FAF8F5] border border-orange-200/80 text-xs sm:text-sm !text-stone-800 placeholder:text-stone-400 focus:bg-white focus:outline-hidden focus:border-orange-500 transition-colors ${className}`}
        />
      </div>
    </div>
  );
}
