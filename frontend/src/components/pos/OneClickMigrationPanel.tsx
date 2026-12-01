"use client";

import React, { useState } from "react";
import { UploadCloud, CheckCircle2, AlertCircle } from "lucide-react";
import { axiosClient } from "@/lib/api";
import { CustomCard, CustomButton, CustomSelect, CustomTextarea, CustomBadge } from "@/components/custom";

export function OneClickMigrationPanel() {
  const [source, setSource] = useState("shopify");
  const [entityType, setEntityType] = useState("PRODUCTS");
  const [csvText, setCsvText] = useState("");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);

  const handleImport = async () => {
    if (!csvText.trim()) {
      setError("Paste CSV data or select a CSV file first.");
      return;
    }
    setLoading(true);
    setError(null);
    setResult(null);
    try {
      const res = await axiosClient.post("/api/v1/import/one-click", {
        source,
        entityType,
        csvText,
      });
      setResult(res.data?.data ?? res.data);
    } catch (err: any) {
      setError(err?.response?.data?.detail || err?.message || "Migration import failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <CustomCard className="p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 font-semibold text-slate-900">
          <UploadCloud className="w-4 h-4 text-brand-primary" />
          1-Click POS Data Migration
        </div>
        <CustomBadge tone="primary">Shopify · Square · Lightspeed · CSV</CustomBadge>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <CustomSelect
          label="Previous POS System"
          value={source}
          onChange={(e) => setSource(e.target.value)}
          options={[
            { value: "shopify", label: "Shopify POS / Store" },
            { value: "square", label: "Square POS" },
            { value: "lightspeed", label: "Lightspeed Retail" },
            { value: "csv", label: "Excel / Generic CSV" },
          ]}
        />
        <CustomSelect
          label="Data Type"
          value={entityType}
          onChange={(e) => setEntityType(e.target.value)}
          options={[
            { value: "PRODUCTS", label: "Products & Pricing" },
            { value: "CUSTOMERS", label: "Customers" },
            { value: "STOCK", label: "Stock Quantities" },
          ]}
        />
      </div>

      <CustomTextarea
        label="Paste CSV Export"
        rows={5}
        value={csvText}
        onChange={(e) => setCsvText(e.target.value)}
        placeholder="Title,Variant SKU,Variant Price,Variant Inventory Qty"
      />

      <div className="flex justify-end">
        <CustomButton variant="primary" onClick={handleImport} disabled={loading}>
          <UploadCloud className="w-4 h-4 me-1.5" /> Import in 1 Click
        </CustomButton>
      </div>

      {result && (
        <div className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-800">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>
            Imported {result.imported} / {result.totalRows} {result.entityType} rows from {result.source.toUpperCase()}.
          </span>
        </div>
      )}

      {error && (
        <div className="flex items-center gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}
    </CustomCard>
  );
}
