"use client";

import { InputHTMLAttributes, ReactNode, forwardRef, useId } from "react";
import { Check } from "lucide-react";
import { cn } from "@/lib/cn";

export interface CustomCheckboxProps extends Omit<InputHTMLAttributes<HTMLInputElement>, "type"> {
  label?: ReactNode;
  description?: string;
  containerClassName?: string;
  themeColor?: "primary" | "teal" | "orange" | "indigo" | "emerald" | "amber" | "rose" | "purple" | "blue";
  darkMode?: boolean;
}

const CHECKBOX_THEME_MAP: Record<string, { hover: string; focus: string; checked: string }> = {
  primary: {
    hover: "group-hover:border-brand-primary",
    focus: "peer-focus-visible:ring-2 peer-focus-visible:ring-brand-primary/30 peer-focus-visible:border-brand-primary",
    checked: "peer-checked:bg-brand-primary peer-checked:border-brand-primary",
  },
  blue: {
    hover: "group-hover:border-brand-primary",
    focus: "peer-focus-visible:ring-2 peer-focus-visible:ring-brand-primary/30 peer-focus-visible:border-brand-primary",
    checked: "peer-checked:bg-brand-primary peer-checked:border-brand-primary",
  },
  teal: {
    hover: "group-hover:border-brand-primary",
    focus: "peer-focus-visible:ring-2 peer-focus-visible:ring-brand-primary/30 peer-focus-visible:border-brand-primary",
    checked: "peer-checked:bg-brand-primary peer-checked:border-brand-primary",
  },
  orange: {
    hover: "group-hover:border-orange-500",
    focus: "peer-focus-visible:ring-2 peer-focus-visible:ring-orange-500/30 peer-focus-visible:border-orange-500",
    checked: "peer-checked:bg-orange-600 peer-checked:border-orange-600",
  },
  emerald: {
    hover: "group-hover:border-emerald-500",
    focus: "peer-focus-visible:ring-2 peer-focus-visible:ring-emerald-500/30 peer-focus-visible:border-emerald-500",
    checked: "peer-checked:bg-emerald-600 peer-checked:border-emerald-600",
  },
  indigo: {
    hover: "group-hover:border-indigo-500",
    focus: "peer-focus-visible:ring-2 peer-focus-visible:ring-indigo-500/30 peer-focus-visible:border-indigo-500",
    checked: "peer-checked:bg-indigo-600 peer-checked:border-indigo-600",
  },
  amber: {
    hover: "group-hover:border-amber-500",
    focus: "peer-focus-visible:ring-2 peer-focus-visible:ring-amber-500/30 peer-focus-visible:border-amber-500",
    checked: "peer-checked:bg-amber-600 peer-checked:border-amber-600",
  },
};

export const CustomCheckbox = forwardRef<HTMLInputElement, CustomCheckboxProps>(
  ({ label, description, checked, disabled, className, containerClassName, themeColor = "primary", darkMode = false, onChange, id, ...props }, ref) => {
    const autoId = useId();
    const checkboxId = id ?? autoId;
    const themeStyles = CHECKBOX_THEME_MAP[themeColor] || CHECKBOX_THEME_MAP.primary;
    const isChecked = Boolean(checked);

    const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
      if (onChange) {
        onChange(e);
      }
    };

    return (
      <label
        htmlFor={checkboxId}
        className={cn(
          "inline-flex items-start gap-2.5 select-none cursor-pointer group",
          disabled && "cursor-not-allowed opacity-60",
          containerClassName
        )}
      >
        <div className="relative flex items-center justify-center mt-0.5 shrink-0">
          <input
            ref={ref}
            id={checkboxId}
            type="checkbox"
            checked={isChecked}
            disabled={disabled}
            onChange={(e) => {
              if (onChange) {
                (onChange as any)(e);
              }
            }}
            className="peer sr-only"
            {...props}
          />
          {/* Custom Checkbox Box */}
          <div
            className={cn(
              "h-4 w-4 rounded-sm border transition-all shadow-2xs flex items-center justify-center peer-checked:text-white peer-checked:[&>svg]:opacity-100",
              darkMode ? "border-slate-600 bg-slate-900" : "border-slate-300 bg-white",
              themeStyles.hover,
              themeStyles.focus,
              themeStyles.checked
            )}
          >
            <Check
              className={cn(
                "h-3 w-3 stroke-[3.5] text-white transition-opacity",
                isChecked ? "opacity-100" : "opacity-0"
              )}
            />
          </div>
        </div>

        {(label || description) && (
          <div className="flex flex-col">
            {label && (
              <span
                className={cn(
                  "text-xs font-semibold transition",
                  darkMode ? "text-slate-200 group-hover:text-white" : "text-gray-600 group-hover:text-gray-600"
                )}
              >
                {label}
              </span>
            )}
            {description && <span className="text-[11px] text-slate-400">{description}</span>}
          </div>
        )}
      </label>
    );
  }
);

CustomCheckbox.displayName = "CustomCheckbox";
