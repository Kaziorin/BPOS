"use client";

import React, { useEffect, useState } from "react";
import { Save } from "lucide-react";
import AdminShell from "@/components/admin/AdminShell";
import FormInput from "@/components/ui/FormInput";
import ActionButton from "@/components/ui/ActionButton";
import {
  AdminOverviewData,
  fetchAdminOverview,
  updateAdminStoreSettings,
} from "@/lib/adminApi";
import toast from "react-hot-toast";

export default function AdminSettingsPage() {
  const [data, setData] = useState<AdminOverviewData | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [name, setName] = useState("");
  const [contactPhone, setContactPhone] = useState("");
  const [contactEmail, setContactEmail] = useState("");

  const load = async () => {
    setLoading(true);
    try {
      const res = await fetchAdminOverview();
      setData(res);
      if (res.tenant) {
        setName(res.tenant.name || "");
        setContactPhone(res.tenant.contactPhone || "");
        setContactEmail(res.tenant.contactEmail || "");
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

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await updateAdminStoreSettings({ name, contactPhone, contactEmail });
      toast.success("Storefront settings saved");
    } catch {
      toast.error("Failed to save settings");
    } finally {
      setSaving(false);
    }
  };

  const stats = data?.stats;

  return (
    <AdminShell
      title="Store Settings"
      tenantName={data?.tenant?.name}
      tenantSlug={data?.tenant?.slug}
      counts={{
        orders: stats?.totalOrders,
        products: stats?.totalProducts,
        customers: stats?.totalCustomers,
        inquiries: stats?.totalInquiries,
      }}
      loading={loading}
      onRefresh={load}
    >
      <form
        onSubmit={handleSave}
        className="bg-white rounded-2xl border border-orange-200/80 shadow-xs p-5 sm:p-7 max-w-2xl space-y-5"
      >
        <div>
          <h2 className="text-base sm:text-lg font-bold !text-stone-800">Storefront Information</h2>
          <p className="text-xs !text-stone-500 mt-0.5">
            Update how your store name and contact details appear on the website.
          </p>
        </div>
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
        <ActionButton type="submit" disabled={saving}>
          <Save className="w-4 h-4" />
          <span>{saving ? "Saving..." : "Save Settings"}</span>
        </ActionButton>
      </form>
    </AdminShell>
  );
}
