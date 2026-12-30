"use client";

import React from "react";
import { Truck, DollarSign, PackageCheck, Layers } from "lucide-react";
import { CustomCheckbox } from "@/components/custom/CustomCheckbox";
import { getCurrencySymbol } from "@/lib/format";

export interface WholesaleTier {
  minQty: string;
  maxQty: string;
  unitPrice: string;
}

export interface WholesaleFormData {
  moq: string;
  unitsPerCarton: string;
  isCreditEligible: boolean;
  priceTiers: WholesaleTier[];
}

interface Props {
  formData: WholesaleFormData;
  onChange: (field: keyof WholesaleFormData, value: any) => void;
}

export const WholesaleProductFields: React.FC<Props> = ({ formData, onChange }) => {
  const inputClass =
    "w-full rounded-sm border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-gray-600 transition focus:border-brand-primary focus:outline-none focus:ring-1 focus:ring-brand-border placeholder:text-slate-400";
  const labelClass = "block text-xs font-semibold text-gray-600 mb-1.5 flex items-center gap-1";

  const tiers = formData.priceTiers || [
    { minQty: "1", maxQty: "10", unitPrice: "" },
    { minQty: "11", maxQty: "50", unitPrice: "" },
    { minQty: "51", maxQty: "100+", unitPrice: "" },
  ];

  const handleTierChange = (index: number, key: keyof WholesaleTier, val: string) => {
    const updated = [...tiers];
    updated[index] = { ...updated[index], [key]: val };
    onChange("priceTiers", updated);
  };

  const addTier = () => {
    const lastMax = parseInt(tiers[tiers.length - 1]?.maxQty || "0", 10);
    const newMin = (lastMax + 1).toString();
    onChange("priceTiers", [...tiers, { minQty: newMin, maxQty: (lastMax + 50).toString(), unitPrice: "" }]);
  };

  const removeTier = (index: number) => {
    if (tiers.length <= 1) return;
    onChange("priceTiers", tiers.filter((_, i) => i !== index));
  };

  return (
    <div className="rounded-sm border border-slate-200 bg-white p-4 shadow-2xs space-y-4">
      <div className="flex items-center gap-2 border-b border-slate-100 pb-2.5">
        <Truck className="h-4 w-4 text-brand-primary" />
        <div>
          <h3 className="text-xs font-bold uppercase tracking-wider text-gray-600">
            Wholesale & B2B Distribution Setup
          </h3>
          <p className="text-[11px] text-slate-500 font-normal">
            Minimum order quantity (MOQ), master carton packing ratio, and bulk volume price tiers.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
        {/* MOQ */}
        <div>
          <label className={labelClass}>
            <PackageCheck size={13} className="text-brand-primary" />
            Minimum Order Quantity (MOQ) *
          </label>
          <input
            type="number"
            min="1"
            value={formData.moq || "1"}
            onChange={(e) => onChange("moq", e.target.value)}
            placeholder="e.g. 10 Pcs"
            className={inputClass}
          />
        </div>

        {/* Master Carton Units */}
        <div>
          <label className={labelClass}>
            <Layers size={13} className="text-brand-primary" />
            Master Carton / Case Packing Unit
          </label>
          <input
            type="number"
            min="1"
            value={formData.unitsPerCarton || "24"}
            onChange={(e) => onChange("unitsPerCarton", e.target.value)}
            placeholder="e.g. 24 Pcs per Carton"
            className={inputClass}
          />
        </div>
      </div>

      {/* Bulk Quantity Price Tiers Table */}
      <div className="bg-slate-50 border border-slate-200 rounded-sm p-3 space-y-2.5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5 text-xs font-bold text-gray-600 uppercase tracking-wider">
            <DollarSign size={14} className="text-brand-primary" />
            Volume Price Break Tiers
          </div>
          <button
            type="button"
            onClick={addTier}
            className="text-xs text-brand-primary hover:text-brand-dark font-semibold underline cursor-pointer"
          >
            + Add Pricing Tier
          </button>
        </div>

        <div className="space-y-2">
          {tiers.map((tier, idx) => (
            <div key={idx} className="flex items-center gap-2">
              <span className="text-xs text-slate-500 font-mono w-16">Tier {idx + 1}:</span>
              <input
                type="number"
                placeholder="Min Qty"
                value={tier.minQty}
                onChange={(e) => handleTierChange(idx, "minQty", e.target.value)}
                className="w-24 rounded-sm border border-slate-200 bg-white px-2.5 py-1 text-xs text-gray-600"
              />
              <span className="text-xs text-slate-400">to</span>
              <input
                type="text"
                placeholder="Max Qty"
                value={tier.maxQty}
                onChange={(e) => handleTierChange(idx, "maxQty", e.target.value)}
                className="w-24 rounded-sm border border-slate-200 bg-white px-2.5 py-1 text-xs text-gray-600"
              />
              <span className="text-xs text-slate-400">=</span>
              <input
                type="number"
                placeholder={`Custom Price (${getCurrencySymbol()})`}
                value={tier.unitPrice}
                onChange={(e) => handleTierChange(idx, "unitPrice", e.target.value)}
                className="w-32 rounded-sm border border-brand-border bg-white px-2.5 py-1 text-xs text-brand-dark font-bold"
              />
              {tiers.length > 1 && (
                <button
                  type="button"
                  onClick={() => removeTier(idx)}
                  className="text-xs text-red-500 hover:text-red-700 px-1 font-bold cursor-pointer"
                >
                  ✕
                </button>
              )}
            </div>
          ))}
        </div>
      </div>

      <div className="p-3 bg-slate-50 border border-slate-200 rounded-sm">
        <CustomCheckbox
          id="isCreditEligible"
          checked={formData.isCreditEligible}
          onChange={(e: any) => onChange("isCreditEligible", e?.target ? e.target.checked : e)}
          label="Eligible for B2B Wholesale Credit Account Billing (Post-paid ledger)"
        />
      </div>
    </div>
  );
};
