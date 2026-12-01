"use client";

import React, { useState } from "react";
import { Split, CreditCard, Banknote, Gift, Coins, Plus, Trash2, CheckCircle2, AlertCircle } from "lucide-react";
import { axiosClient } from "@/lib/api";
import { money } from "@/lib/format";
import { CustomModal, CustomButton, CustomSelect, CustomInput, CustomBadge } from "@/components/custom";

export interface SplitTenderLine {
  method: "CASH" | "CARD" | "GIFT_CARD" | "LOYALTY_POINTS" | "STORE_CREDIT";
  amount: string;
  reference?: string;
}

interface SplitPaymentModalProps {
  open: boolean;
  onClose: () => void;
  netPayable: number;
  currencyCode?: string;
  customerId?: string;
  onSuccess: (result: any) => void;
}

const TENDER_OPTIONS = [
  { value: "CASH", label: "Cash" },
  { value: "CARD", label: "Card / Terminal" },
  { value: "GIFT_CARD", label: "Gift Card" },
  { value: "LOYALTY_POINTS", label: "Loyalty Points" },
  { value: "STORE_CREDIT", label: "Store Credit" },
];

export function SplitPaymentModal({
  open,
  onClose,
  netPayable,
  currencyCode = "USD",
  customerId,
  onSuccess,
}: SplitPaymentModalProps) {
  const [lines, setLines] = useState<SplitTenderLine[]>([
    { method: "CASH", amount: String(netPayable || 0) },
  ]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const totalEntered = lines.reduce((sum, l) => sum + (parseFloat(l.amount) || 0), 0);
  const remaining = Math.max(0, netPayable - totalEntered);

  const addLine = () => {
    setLines((prev) => [...prev, { method: "CARD", amount: remaining > 0 ? remaining.toFixed(2) : "0" }]);
  };

  const removeLine = (idx: number) => {
    setLines((prev) => prev.filter((_, i) => i !== idx));
  };

  const updateLine = (idx: number, patch: Partial<SplitTenderLine>) => {
    setLines((prev) => prev.map((l, i) => (i === idx ? { ...l, ...patch } : l)));
  };

  const handleSubmit = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await axiosClient.post("/api/v1/pos/split-checkout", {
        netPayable,
        customerId,
        tenders: lines.map((l) => ({
          method: l.method,
          amount: parseFloat(l.amount) || 0,
          cardCode: l.method === "GIFT_CARD" ? l.reference : undefined,
          reference: l.reference,
        })),
      });
      onSuccess(res.data?.data ?? res.data);
      onClose();
    } catch (err: any) {
      setError(err?.response?.data?.detail || err?.message || "Split payment failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <CustomModal
      open={open}
      onClose={onClose}
      title="Split Payment"
      subtitle="Combine Cash, Card, Gift Card, Loyalty Points & Store Credit"
      icon={<Split className="w-5 h-5" />}
      size="lg"
    >
      <div className="space-y-4">
        <div className="grid grid-cols-3 gap-3 rounded-lg bg-slate-50 border border-slate-200 p-3 text-center text-xs">
          <div>
            <div className="text-slate-500">Net Payable</div>
            <div className="text-base font-bold text-slate-900">{money(netPayable, currencyCode)}</div>
          </div>
          <div>
            <div className="text-slate-500">Tendered</div>
            <div className="text-base font-bold text-brand-primary">{money(totalEntered, currencyCode)}</div>
          </div>
          <div>
            <div className="text-slate-500">Remaining</div>
            <div className="text-base font-bold text-amber-600">{money(remaining, currencyCode)}</div>
          </div>
        </div>

        <div className="space-y-2.5">
          {lines.map((line, idx) => (
            <div key={idx} className="grid grid-cols-12 gap-2 items-end">
              <div className="col-span-4">
                <CustomSelect
                  label={idx === 0 ? "Method" : undefined}
                  value={line.method}
                  onChange={(e) => updateLine(idx, { method: e.target.value as SplitTenderLine["method"] })}
                  options={TENDER_OPTIONS}
                />
              </div>
              <div className="col-span-3">
                <CustomInput
                  label={idx === 0 ? "Amount" : undefined}
                  type="number"
                  step="0.01"
                  value={line.amount}
                  onChange={(e) => updateLine(idx, { amount: e.target.value })}
                />
              </div>
              <div className="col-span-4">
                <CustomInput
                  label={idx === 0 ? "Card / Gift Code" : undefined}
                  value={line.reference || ""}
                  onChange={(e) => updateLine(idx, { reference: e.target.value })}
                  placeholder={line.method === "GIFT_CARD" ? "GC-XXXX" : "Optional ref"}
                />
              </div>
              <div className="col-span-1 pb-1">
                {lines.length > 1 && (
                  <CustomButton size="sm" variant="ghost" onClick={() => removeLine(idx)}>
                    <Trash2 className="w-4 h-4 text-rose-500" />
                  </CustomButton>
                )}
              </div>
            </div>
          ))}
        </div>

        <div className="flex items-center justify-between">
          <CustomButton size="sm" variant="secondary" onClick={addLine}>
            <Plus className="w-3.5 h-3.5 me-1" /> Add Tender
          </CustomButton>
          <div className="flex items-center gap-1.5 text-xs text-slate-500">
            <Banknote className="w-3.5 h-3.5" />
            <CreditCard className="w-3.5 h-3.5" />
            <Gift className="w-3.5 h-3.5" />
            <Coins className="w-3.5 h-3.5" />
            <CustomBadge tone="primary">Mixed Tenders</CustomBadge>
          </div>
        </div>

        {error && (
          <div className="flex items-center gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <div className="flex justify-end gap-2 pt-2">
          <CustomButton variant="secondary" onClick={onClose}>Cancel</CustomButton>
          <CustomButton variant="primary" onClick={handleSubmit} disabled={loading || remaining > 0.009}>
            <CheckCircle2 className="w-4 h-4 me-1.5" /> Complete Split Payment
          </CustomButton>
        </div>
      </div>
    </CustomModal>
  );
}
