"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { ShieldCheck, ArrowLeft, FileText } from "lucide-react";
import { axiosClient } from "@/lib/api";
import { CustomCard, CustomBadge } from "@/components/custom";

interface LegalSection {
  heading: string;
  body: string;
}

interface LegalDoc {
  docType: string;
  title: string;
  version: string;
  effectiveDate: string;
  sections: LegalSection[];
}

export function LegalDocumentPage({ docType }: { docType: "privacy_policy" | "terms_of_service" | "dpa" }) {
  const [doc, setDoc] = useState<LegalDoc | null>(null);

  useEffect(() => {
    axiosClient
      .get(`/api/v1/compliance/legal/${docType}`)
      .then((res) => setDoc(res.data?.data ?? res.data))
      .catch(() => {});
  }, [docType]);

  return (
    <div className="min-h-screen bg-slate-50 py-10 px-4">
      <div className="mx-auto max-w-3xl space-y-6">
        <div className="flex items-center justify-between">
          <Link href="/" className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900">
            <ArrowLeft className="w-4 h-4" /> Back to Home
          </Link>
          <div className="flex items-center gap-2 text-xs">
            <Link href="/privacy-policy" className="text-brand-primary hover:underline">Privacy Policy</Link>
            <span>·</span>
            <Link href="/terms" className="text-brand-primary hover:underline">Terms</Link>
            <span>·</span>
            <Link href="/dpa" className="text-brand-primary hover:underline">DPA</Link>
          </div>
        </div>

        <CustomCard className="p-6 sm:p-8 space-y-6">
          <div className="flex items-start justify-between gap-4 border-b border-slate-100 pb-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-brand-primary text-xs font-semibold uppercase tracking-wider">
                <ShieldCheck className="w-4 h-4" /> Enterprise Compliance
              </div>
              <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
                <FileText className="w-5 h-5 text-slate-500" />
                {doc?.title || "Loading document..."}
              </h1>
              {doc && (
                <p className="text-xs text-slate-500">
                  Version {doc.version} · Effective {doc.effectiveDate}
                </p>
              )}
            </div>
            <CustomBadge tone="green">GDPR / CCPA</CustomBadge>
          </div>

          <div className="space-y-5">
            {(doc?.sections || []).map((s, idx) => (
              <section key={idx} className="space-y-1.5">
                <h2 className="text-base font-semibold text-slate-900">{s.heading}</h2>
                <p className="text-sm leading-relaxed text-slate-600">{s.body}</p>
              </section>
            ))}
          </div>
        </CustomCard>
      </div>
    </div>
  );
}
