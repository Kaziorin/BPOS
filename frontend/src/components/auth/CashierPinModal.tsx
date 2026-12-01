"use client";

import React, { useState } from "react";
import { Lock, KeyRound, AlertCircle, Loader2, UserCheck } from "lucide-react";
import { axiosClient } from "@/lib/api";
import { CustomModal, CustomInput, CustomButton, CustomBadge } from "@/components/custom";

interface CashierPinModalProps {
  open: boolean;
  onClose: () => void;
  onSwitched: (data: { token: string; cashier: { id: string; name: string; email: string; role: string } }) => void;
}

export function CashierPinModal({ open, onClose, onSwitched }: CashierPinModalProps) {
  const [pin, setPin] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSwitch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (pin.length < 4) {
      setError("Enter 4–8 digit cashier PIN");
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await axiosClient.post("/api/v1/auth/pin/switch", { pin });
      const data = res.data?.data ?? res.data;
      setPin("");
      onSwitched(data);
      onClose();
    } catch (err: any) {
      setError(err?.response?.data?.detail || err?.message || "Invalid PIN");
    } finally {
      setLoading(false);
    }
  };

  return (
    <CustomModal
      open={open}
      onClose={onClose}
      title="Cashier PIN Switch"
      subtitle="Role-based POS lock & instant cashier switching"
      icon={<Lock className="w-5 h-5" />}
      size="sm"
    >
      <form onSubmit={handleSwitch} className="space-y-4">
        <div className="flex items-center justify-between text-xs text-slate-600">
          <span className="flex items-center gap-1.5">
            <KeyRound className="w-4 h-4 text-brand-primary" />
            Brute-force protected
          </span>
          <CustomBadge tone="primary">Role PIN</CustomBadge>
        </div>

        <CustomInput
          type="password"
          inputMode="numeric"
          maxLength={8}
          value={pin}
          onChange={(e) => setPin(e.target.value.replace(/\D/g, ""))}
          placeholder="••••"
          label="Enter Cashier PIN (4-8 digits)"
          autoFocus
        />

        {error && (
          <div className="flex items-center gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <div className="flex justify-end gap-2">
          <CustomButton type="button" variant="secondary" onClick={onClose}>
            Cancel
          </CustomButton>
          <CustomButton type="submit" variant="primary" disabled={loading}>
            {loading ? <Loader2 className="w-4 h-4 animate-spin me-1.5" /> : <UserCheck className="w-4 h-4 me-1.5" />}
            Switch Cashier
          </CustomButton>
        </div>
      </form>
    </CustomModal>
  );
}
