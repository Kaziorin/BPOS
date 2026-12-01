"use client";

import React, { useState } from "react";
import { BookOpen, UtensilsCrossed, Truck, Mail, RefreshCw, CheckCircle2 } from "lucide-react";
import { axiosClient } from "@/lib/api";
import { CustomCard, CustomTabs, CustomButton, CustomSelect, CustomInput, CustomBadge } from "@/components/custom";

export function GlobalIntegrationsHub() {
  const [tab, setTab] = useState("accounting");
  const [accProvider, setAccProvider] = useState("quickbooks");
  const [syncDate, setSyncDate] = useState(new Date().toISOString().slice(0, 10));
  const [carrier, setCarrier] = useState("dhl");
  const [destCountry, setDestCountry] = useState("GB");
  const [emailProvider, setEmailProvider] = useState("aws_ses");
  const [domain, setDomain] = useState("mail.example.com");
  const [resultMsg, setResultMsg] = useState<string | null>(null);
  const [dnsRecords, setDnsRecords] = useState<any>(null);

  const handleAccountingSync = async () => {
    setResultMsg(null);
    const res = await axiosClient.post("/api/v1/integrations/accounting/sync-daily", {
      provider: accProvider,
      syncDate,
    });
    const d = res.data?.data ?? res.data;
    setResultMsg(`Synced ${d.salesCount} sales (${d.grossSales}) to ${accProvider.toUpperCase()} [Batch: ${d.externalBatchId}]`);
  };

  const handleGetShippingRates = async () => {
    setResultMsg(null);
    const res = await axiosClient.post("/api/v1/integrations/shipping/rates", {
      weightKg: 1.5,
      originCountry: "US",
      destCountry,
      currency: "USD",
    });
    const quotes = res.data?.data?.quotes ?? [];
    const chosen = quotes.find((q: any) => q.carrier === carrier) || quotes[0];
    if (chosen) {
      setResultMsg(`${chosen.carrierName}: $${chosen.amount} (${chosen.estimatedDays} days)`);
    }
  };

  const handleVerifyDomain = async () => {
    setResultMsg(null);
    const res = await axiosClient.post("/api/v1/integrations/messaging/email-domain/verify", {
      domain,
      provider: emailProvider,
      confirmDnsAdded: true,
    });
    const d = res.data?.data ?? res.data;
    setDnsRecords(d);
    setResultMsg(`SPF, DKIM & DMARC records generated & verified for ${d.domain}`);
  };

  return (
    <CustomCard className="p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-base font-bold text-slate-900">International Third-Party Integrations</h2>
        <CustomBadge tone="primary">Global Ready</CustomBadge>
      </div>

      <CustomTabs
        activeTab={tab}
        onChange={setTab}
        tabs={[
          { id: "accounting", label: "Accounting", icon: <BookOpen className="w-3.5 h-3.5" /> },
          { id: "aggregators", label: "Delivery Aggregators", icon: <UtensilsCrossed className="w-3.5 h-3.5" /> },
          { id: "shipping", label: "Shipping", icon: <Truck className="w-3.5 h-3.5" /> },
          { id: "messaging", label: "Email & WhatsApp", icon: <Mail className="w-3.5 h-3.5" /> },
        ]}
      />

      {tab === "accounting" && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
          <CustomSelect
            label="Accounting Platform"
            value={accProvider}
            onChange={(e) => setAccProvider(e.target.value)}
            options={[
              { value: "quickbooks", label: "QuickBooks Online" },
              { value: "xero", label: "Xero" },
              { value: "zoho_books", label: "Zoho Books" },
            ]}
          />
          <CustomInput label="Sync Date" type="date" value={syncDate} onChange={(e) => setSyncDate(e.target.value)} />
          <CustomButton variant="primary" onClick={handleAccountingSync}>
            <RefreshCw className="w-4 h-4 me-1.5" /> Sync Daily Sales &amp; Tax
          </CustomButton>
        </div>
      )}

      {tab === "aggregators" && (
        <div className="flex flex-wrap gap-2 text-xs">
          {["UberEats", "DoorDash", "Deliveroo", "Talabat", "Jahez"].map((p) => (
            <CustomBadge key={p} tone="green">{p} Webhook Ready</CustomBadge>
          ))}
        </div>
      )}

      {tab === "shipping" && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
          <CustomSelect
            label="Carrier"
            value={carrier}
            onChange={(e) => setCarrier(e.target.value)}
            options={[
              { value: "dhl", label: "DHL Express" },
              { value: "aramex", label: "Aramex" },
              { value: "fedex", label: "FedEx" },
              { value: "shippo", label: "Shippo" },
            ]}
          />
          <CustomInput label="Destination Country (ISO)" value={destCountry} onChange={(e) => setDestCountry(e.target.value.toUpperCase())} maxLength={2} />
          <CustomButton variant="primary" onClick={handleGetShippingRates}>
            <Truck className="w-4 h-4 me-1.5" /> Quote International Rate
          </CustomButton>
        </div>
      )}

      {tab === "messaging" && (
        <div className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
            <CustomSelect
              label="Email Provider"
              value={emailProvider}
              onChange={(e) => setEmailProvider(e.target.value)}
              options={[
                { value: "aws_ses", label: "AWS SES (SPF/DKIM/DMARC)" },
                { value: "postmark", label: "Postmark (SPF/DKIM/DMARC)" },
              ]}
            />
            <CustomInput label="Sending Domain" value={domain} onChange={(e) => setDomain(e.target.value)} />
            <CustomButton variant="primary" onClick={handleVerifyDomain}>
              <CheckCircle2 className="w-4 h-4 me-1.5" /> Verify SPF/DKIM/DMARC
            </CustomButton>
          </div>
          <div className="flex flex-wrap gap-2 text-xs">
            <CustomBadge tone="primary">Twilio SMS</CustomBadge>
            <CustomBadge tone="green">Meta WhatsApp Cloud API</CustomBadge>
          </div>
          {dnsRecords && (
            <div className="rounded-lg bg-slate-50 border border-slate-200 p-3 text-xs space-y-1 font-mono">
              <div>SPF: {dnsRecords.spfRecord}</div>
              <div>DKIM: {dnsRecords.dkimRecordName} → {dnsRecords.dkimRecordValue}</div>
              <div>DMARC: {dnsRecords.dmarcRecord}</div>
            </div>
          )}
        </div>
      )}

      {resultMsg && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-800">
          {resultMsg}
        </div>
      )}
    </CustomCard>
  );
}
