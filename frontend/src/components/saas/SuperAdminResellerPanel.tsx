"use client";

import React, { useState } from "react";
import { ShieldAlert, UserCog, Globe2, RefreshCw, CheckCircle2, AlertCircle } from "lucide-react";
import { axiosClient } from "@/lib/api";
import { CustomCard, CustomTabs, CustomButton, CustomInput, CustomBadge } from "@/components/custom";

export function SuperAdminResellerPanel() {
  const [tab, setTab] = useState("enforcement");
  const [targetTenantId, setTargetTenantId] = useState("");
  const [ticketId, setTicketId] = useState("");
  const [consentCode, setConsentCode] = useState("");
  const [reason, setReason] = useState("");
  const [partnerName, setPartnerName] = useState("");
  const [partnerEmail, setPartnerEmail] = useState("");
  const [customDomain, setCustomDomain] = useState("");
  const [commissionRate, setCommissionRate] = useState("20");
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleEnforceBilling = async () => {
    setError(null);
    setStatusMsg(null);
    try {
      const res = await axiosClient.post("/api/v1/saas/billing/enforce", { graceDays: 7 });
      const d = res.data?.data ?? res.data;
      setStatusMsg(`Evaluated ${d.evaluated} subscriptions: ${d.movedToGracePeriod} Grace Period, ${d.autoSuspended} Suspended.`);
    } catch (err: any) {
      setError(err?.response?.data?.detail || err?.message || "Billing enforcement failed");
    }
  };

  const handleStartImpersonation = async () => {
    setError(null);
    setStatusMsg(null);
    try {
      const res = await axiosClient.post("/api/v1/saas/impersonate/start", {
        targetTenantId,
        ticketId,
        consentCode,
        reason,
        ttlMinutes: 30,
      });
      const d = res.data?.data ?? res.data;
      setStatusMsg(`Audited Impersonation Session started (${d.sessionId}) • Audit #${d.auditSeqNo}`);
    } catch (err: any) {
      setError(err?.response?.data?.detail || err?.message || "Impersonation failed");
    }
  };

  const handleCreateReseller = async () => {
    setError(null);
    setStatusMsg(null);
    try {
      const res = await axiosClient.post("/api/v1/resellers", {
        name: partnerName,
        email: partnerEmail,
        customDomain: customDomain || undefined,
        commissionRatePct: parseFloat(commissionRate) || 20,
      });
      const d = res.data?.data ?? res.data;
      setStatusMsg(`Reseller created: ${d.name} (${d.partnerCode}) @ ${d.commissionRatePct}% commission`);
    } catch (err: any) {
      setError(err?.response?.data?.detail || err?.message || "Reseller creation failed");
    }
  };

  return (
    <CustomCard className="p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-base font-bold text-slate-900">Super-Admin Enforcement &amp; Reseller Portal</h2>
        <CustomBadge tone="primary">Enterprise SaaS</CustomBadge>
      </div>

      <CustomTabs
        activeTab={tab}
        onChange={setTab}
        tabs={[
          { id: "enforcement", label: "Quota & Grace Enforcement", icon: <ShieldAlert className="w-3.5 h-3.5" /> },
          { id: "impersonation", label: "Audited Impersonation", icon: <UserCog className="w-3.5 h-3.5" /> },
          { id: "reseller", label: "White-Label Resellers", icon: <Globe2 className="w-3.5 h-3.5" /> },
        ]}
      />

      {tab === "enforcement" && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-200 bg-slate-50 p-4 text-xs">
          <div className="space-y-1">
            <div className="font-semibold text-slate-900">Automated Grace Period → Suspension Sweep</div>
            <div className="text-slate-600">Overdue subscriptions move to 7-day GRACE_PERIOD and then auto-SUSPENDED.</div>
          </div>
          <CustomButton variant="primary" size="sm" onClick={handleEnforceBilling}>
            <RefreshCw className="w-3.5 h-3.5 me-1.5" /> Run Billing Enforcement
          </CustomButton>
        </div>
      )}

      {tab === "impersonation" && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <CustomInput label="Target Tenant ID" value={targetTenantId} onChange={(e) => setTargetTenantId(e.target.value)} />
          <CustomInput label="Support Ticket ID" value={ticketId} onChange={(e) => setTicketId(e.target.value)} placeholder="TCK-1042" />
          <CustomInput label="Customer Consent Code" value={consentCode} onChange={(e) => setConsentCode(e.target.value)} placeholder="CONSENT-XXXX" />
          <CustomInput label="Audit Reason" value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Fix tax mapping issue" />
          <div className="sm:col-span-2 flex justify-end">
            <CustomButton variant="primary" size="sm" onClick={handleStartImpersonation}>
              Start 30m Audited Session
            </CustomButton>
          </div>
        </div>
      )}

      {tab === "reseller" && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <CustomInput label="Partner Name" value={partnerName} onChange={(e) => setPartnerName(e.target.value)} placeholder="GCC Retail Partners" />
          <CustomInput label="Partner Email" value={partnerEmail} onChange={(e) => setPartnerEmail(e.target.value)} placeholder="partner@gccpos.ae" />
          <CustomInput label="White-Label Domain" value={customDomain} onChange={(e) => setCustomDomain(e.target.value)} placeholder="pos.gccretail.ae" />
          <CustomInput label="Commission (%)" type="number" value={commissionRate} onChange={(e) => setCommissionRate(e.target.value)} />
          <div className="sm:col-span-2 flex justify-end">
            <CustomButton variant="primary" size="sm" onClick={handleCreateReseller}>
              Register White-Label Reseller
            </CustomButton>
          </div>
        </div>
      )}

      {statusMsg && (
        <div className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-800">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{statusMsg}</span>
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
