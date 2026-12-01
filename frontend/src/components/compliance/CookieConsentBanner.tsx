"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ShieldCheck, Cookie } from "lucide-react";
import { axiosClient } from "@/lib/api";
import { CustomButton, CustomSwitch } from "@/components/custom";

const CONSENT_KEY = "salepay_cookie_consent_v1";

export function CookieConsentBanner() {
  const pathname = usePathname() || "";
  const [visible, setVisible] = useState(false);
  const [showPrefs, setShowPrefs] = useState(false);
  const [analytics, setAnalytics] = useState(false);
  const [marketing, setMarketing] = useState(false);
  const [ccpaOptOut, setCcpaOptOut] = useState(false);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(CONSENT_KEY);
      if (!saved) setVisible(true);
    } catch {}
  }, []);

  const persistConsent = async (prefs: { analytics: boolean; marketing: boolean; ccpaOptOut: boolean }) => {
    try {
      const visitorId = localStorage.getItem("salepay_visitor_id") || crypto.randomUUID();
      localStorage.setItem("salepay_visitor_id", visitorId);
      localStorage.setItem(CONSENT_KEY, JSON.stringify({ ...prefs, necessary: true, savedAt: new Date().toISOString() }));
      await axiosClient.post("/api/v1/compliance/cookie-consent", {
        visitorId,
        ...prefs,
      }).catch(() => {});
    } catch {}
    setVisible(false);
  };

  const isPosTerminal = pathname.includes("/pos") || pathname.includes("retail-pos") || pathname.includes("customer-display");
  if (!visible || isPosTerminal) return null;

  return (
    <div
      data-no-translate="true"
      className="fixed bottom-4 inset-x-4 z-50 mx-auto max-w-4xl rounded-xl border border-slate-200 bg-white/95 backdrop-blur p-4 shadow-xl"
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <div className="rounded-lg bg-brand-primary/10 p-2 text-brand-primary shrink-0">
            <Cookie className="w-5 h-5" />
          </div>
          <div className="text-xs text-slate-600 space-y-1">
            <div className="font-semibold text-slate-900 flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-emerald-600" />
              GDPR &amp; CCPA Privacy Preferences
            </div>
            <p>
              We use strictly necessary cookies for authentication and security. Manage optional analytics or CCPA opt-out preferences.{" "}
              <Link href="/privacy-policy" className="text-brand-primary underline">Privacy Policy</Link> ·{" "}
              <Link href="/terms" className="text-brand-primary underline">Terms</Link> ·{" "}
              <Link href="/dpa" className="text-brand-primary underline">DPA</Link>
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <CustomButton size="sm" variant="ghost" onClick={() => setShowPrefs((s) => !s)}>
            Preferences
          </CustomButton>
          <CustomButton
            size="sm"
            variant="secondary"
            onClick={() => persistConsent({ analytics: false, marketing: false, ccpaOptOut: true })}
          >
            Necessary Only
          </CustomButton>
          <CustomButton
            size="sm"
            variant="primary"
            onClick={() => persistConsent({ analytics: true, marketing: true, ccpaOptOut: false })}
          >
            Accept All
          </CustomButton>
        </div>
      </div>

      {showPrefs && (
        <div className="mt-3 pt-3 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
          <label className="flex items-center justify-between rounded-lg border border-slate-200 px-3 py-2">
            <span className="font-medium text-slate-700">Analytics</span>
            <CustomSwitch checked={analytics} onChange={setAnalytics} />
          </label>
          <label className="flex items-center justify-between rounded-lg border border-slate-200 px-3 py-2">
            <span className="font-medium text-slate-700">Marketing</span>
            <CustomSwitch checked={marketing} onChange={setMarketing} />
          </label>
          <label className="flex items-center justify-between rounded-lg border border-slate-200 px-3 py-2">
            <span className="font-medium text-slate-700">CCPA Opt-Out</span>
            <CustomSwitch checked={ccpaOptOut} onChange={setCcpaOptOut} />
          </label>
          <div className="sm:col-span-3 flex justify-end">
            <CustomButton
              size="sm"
              variant="primary"
              onClick={() => persistConsent({ analytics, marketing, ccpaOptOut })}
            >
              Save Preferences
            </CustomButton>
          </div>
        </div>
      )}
    </div>
  );
}
