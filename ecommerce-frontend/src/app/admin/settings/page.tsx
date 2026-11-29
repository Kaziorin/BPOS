"use client";

import React, { useEffect, useState } from "react";
import { Save, Plus, Trash2, Truck, Clock, Store } from "lucide-react";
import AdminShell from "@/components/admin/AdminShell";
import FormInput from "@/components/ui/FormInput";
import FileUploader from "@/components/ui/FileUploader";
import ActionButton from "@/components/ui/ActionButton";
import {
  DeliveryMethodSetting,
  fetchAdminStoreSettings,
  updateAdminStoreSettings,
} from "@/lib/adminApi";
import { useTheme } from "@/context/ThemeContext";
import toast from "react-hot-toast";

export default function AdminSettingsPage() {
  const { refreshTheme } = useTheme();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [name, setName] = useState("");
  const [contactPhone, setContactPhone] = useState("");
  const [contactEmail, setContactEmail] = useState("");
  const [logoUrl, setLogoUrl] = useState("");
  const [cancelWindowMinutes, setCancelWindowMinutes] = useState("15");
  const [deliveryMethods, setDeliveryMethods] = useState<DeliveryMethodSetting[]>([
    { id: "INSIDE_DHAKA", name: "Inside Dhaka", cost: 60, eta: "1-2 Days" },
    { id: "OUTSIDE_DHAKA", name: "Outside Dhaka", cost: 120, eta: "2-4 Days" },
  ]);

  const load = async () => {
    setLoading(true);
    try {
      const res = await fetchAdminStoreSettings();
      setName(res.name || "");
      setContactPhone(res.contactPhone || "");
      setContactEmail(res.contactEmail || "");
      setLogoUrl(res.logoUrl || "");
      setCancelWindowMinutes(String(res.cancelWindowMinutes ?? 15));
      if (Array.isArray(res.deliveryMethods) && res.deliveryMethods.length > 0) {
        setDeliveryMethods(res.deliveryMethods);
      }
    } catch {
      toast.error("Failed to load settings");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleAddDeliveryMethod = () => {
    setDeliveryMethods((prev) => [
      ...prev,
      { id: `DELIVERY_${Date.now()}`, name: "", cost: 0, eta: "" },
    ]);
  };

  const handleRemoveDeliveryMethod = (idx: number) => {
    if (deliveryMethods.length <= 1) {
      toast.error("At least one delivery method is required");
      return;
    }
    setDeliveryMethods((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanedMethods = deliveryMethods
      .filter((m) => m.name.trim())
      .map((m, idx) => ({
        id: m.id || `DELIVERY_${idx + 1}`,
        name: m.name.trim(),
        cost: Math.max(0, Number(m.cost) || 0),
        eta: (m.eta || "").trim(),
      }));

    if (cleanedMethods.length === 0) {
      toast.error("Please add at least one delivery type");
      return;
    }

    setSaving(true);
    try {
      await updateAdminStoreSettings({
        name: name.trim(),
        contactPhone: contactPhone.trim(),
        contactEmail: contactEmail.trim(),
        logoUrl: logoUrl.trim(),
        deliveryMethods: cleanedMethods,
        cancelWindowMinutes: Math.max(0, Number(cancelWindowMinutes) || 0),
      });
      await refreshTheme();
      toast.success("Store settings saved");
    } catch {
      toast.error("Failed to save settings");
    } finally {
      setSaving(false);
    }
  };

  return (
    <AdminShell title="Store Settings" loading={loading} onRefresh={load}>
      <form onSubmit={handleSave} className="space-y-6 max-w-4xl">
        {/* 1. Store Branding & Logo */}
        <div className="bg-white rounded-2xl border border-orange-200/80 shadow-xs p-5 sm:p-7 space-y-5">
          <div className="flex items-center gap-2.5 pb-3 border-b border-orange-100">
            <Store className="w-4 h-4 text-orange-600" />
            <h2 className="text-base font-bold !text-stone-800">Store Information &amp; Logo</h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5 items-start">
            <div className="space-y-4">
              <FormInput
                id="storeName"
                label="Store Name *"
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
              <FormInput
                id="storePhone"
                label="Contact Phone"
                type="tel"
                value={contactPhone}
                onChange={(e) => setContactPhone(e.target.value)}
              />
              <FormInput
                id="storeEmail"
                label="Contact Email"
                type="email"
                value={contactEmail}
                onChange={(e) => setContactEmail(e.target.value)}
              />
            </div>

            <FileUploader
              label="Storefront Logo"
              value={logoUrl}
              onChange={setLogoUrl}
            />
          </div>
        </div>

        {/* 2. Delivery Types & Pricing */}
        <div className="bg-white rounded-2xl border border-orange-200/80 shadow-xs p-5 sm:p-7 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-orange-100">
            <div className="flex items-center gap-2.5">
              <Truck className="w-4 h-4 text-orange-600" />
              <h2 className="text-base font-bold !text-stone-800">Delivery Types &amp; Pricing</h2>
            </div>
            <ActionButton
              type="button"
              variant="outline"
              onClick={handleAddDeliveryMethod}
              className="!h-9 !px-3.5 !text-xs"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Delivery Type</span>
            </ActionButton>
          </div>

          <div className="space-y-3">
            {deliveryMethods.map((m, idx) => (
              <div
                key={m.id || idx}
                className="p-3.5 rounded-xl bg-[#FAF8F5] border border-orange-100 grid grid-cols-1 sm:grid-cols-12 gap-3 items-end"
              >
                <div className="sm:col-span-5">
                  <FormInput
                    label="Delivery Type *"
                    type="text"
                    required
                    placeholder="e.g. Inside Dhaka"
                    value={m.name}
                    onChange={(e) =>
                      setDeliveryMethods((prev) =>
                        prev.map((item, i) =>
                          i === idx ? { ...item, name: e.target.value } : item
                        )
                      )
                    }
                    className="bg-white !h-10"
                  />
                </div>
                <div className="sm:col-span-3">
                  <FormInput
                    label="Price (৳) *"
                    type="number"
                    min={0}
                    required
                    value={m.cost}
                    onChange={(e) =>
                      setDeliveryMethods((prev) =>
                        prev.map((item, i) =>
                          i === idx ? { ...item, cost: Math.max(0, Number(e.target.value) || 0) } : item
                        )
                      )
                    }
                    className="bg-white !h-10"
                  />
                </div>
                <div className="sm:col-span-3">
                  <FormInput
                    label="Estimated Time"
                    type="text"
                    placeholder="e.g. 1-2 Days"
                    value={m.eta || ""}
                    onChange={(e) =>
                      setDeliveryMethods((prev) =>
                        prev.map((item, i) =>
                          i === idx ? { ...item, eta: e.target.value } : item
                        )
                      )
                    }
                    className="bg-white !h-10"
                  />
                </div>
                <div className="sm:col-span-1 flex justify-end">
                  <button
                    type="button"
                    onClick={() => handleRemoveDeliveryMethod(idx)}
                    title="Remove"
                    className="h-10 w-10 rounded-xl border border-rose-200 bg-white text-rose-500 hover:bg-rose-50 inline-flex items-center justify-center transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* 3. Order Cancellation Timer */}
        <div className="bg-white rounded-2xl border border-orange-200/80 shadow-xs p-5 sm:p-7 space-y-4">
          <div className="flex items-center gap-2.5 pb-3 border-b border-orange-100">
            <Clock className="w-4 h-4 text-orange-600" />
            <h2 className="text-base font-bold !text-stone-800">Order Cancellation Window</h2>
          </div>

          <div className="max-w-xs">
            <FormInput
              id="cancelMinutes"
              label="Cancel Window (Minutes)"
              type="number"
              min={0}
              value={cancelWindowMinutes}
              onChange={(e) => setCancelWindowMinutes(e.target.value)}
            />
          </div>
          <p className="text-xs !text-stone-500">
            Customers can cancel their order only while status is <strong>Pending</strong> and within{" "}
            <strong>{cancelWindowMinutes || 0} minutes</strong> of placing the order. Once moved past Pending, only Admin can cancel.
          </p>
        </div>

        <div className="flex justify-end">
          <ActionButton type="submit" disabled={saving}>
            <Save className="w-4 h-4" />
            <span>{saving ? "Saving..." : "Save All Settings"}</span>
          </ActionButton>
        </div>
      </form>
    </AdminShell>
  );
}
