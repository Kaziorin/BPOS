"use client";

import React, { createContext, useContext, useEffect, useState } from "react";
import {
  FALLBACK_ADDONS,
  FALLBACK_PLANS,
  fetchPublicPricing,
  type AddonItem,
  type PlanItem,
} from "@/lib/subscription-catalog";
import { SubscriptionCheckoutModal } from "@/components/landing/SubscriptionCheckoutModal";
import { MarketingHeader } from "./MarketingHeader";
import { MarketingFooter } from "./MarketingFooter";

export interface CheckoutTriggerOptions {
  planCode?: string;
  businessType?: string;
  billingCycle?: "MONTHLY" | "YEARLY";
  mode?: "pay" | "trial";
}

interface MarketingContextValue {
  plans: PlanItem[];
  addons: AddonItem[];
  openCheckoutModal: (opts?: CheckoutTriggerOptions) => void;
}

const MarketingContext = createContext<MarketingContextValue>({
  plans: FALLBACK_PLANS,
  addons: FALLBACK_ADDONS,
  openCheckoutModal: () => {},
});

export function useMarketingModal() {
  return useContext(MarketingContext);
}

export function MarketingShell({
  children,
  defaultBusinessType = "RESTAURANT",
}: {
  children: React.ReactNode;
  defaultBusinessType?: string;
}) {
  const [plans, setPlans] = useState<PlanItem[]>(FALLBACK_PLANS);
  const [addons, setAddons] = useState<AddonItem[]>(FALLBACK_ADDONS);
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [selectedPlanCode, setSelectedPlanCode] = useState("BUSINESS");
  const [selectedBusinessType, setSelectedBusinessType] = useState(defaultBusinessType);
  const [selectedBillingCycle, setSelectedBillingCycle] = useState<"MONTHLY" | "YEARLY">("MONTHLY");
  const [checkoutMode, setCheckoutMode] = useState<"pay" | "trial">("trial");

  useEffect(() => {
    let active = true;
    fetchPublicPricing().then((res) => {
      if (!active) return;
      setPlans(res.plans);
      setAddons(res.addons);
    });
    return () => {
      active = false;
    };
  }, []);

  const openCheckoutModal = ({
    planCode,
    businessType,
    billingCycle,
    mode = "pay",
  }: CheckoutTriggerOptions = {}) => {
    if (planCode) setSelectedPlanCode(planCode);
    if (businessType) setSelectedBusinessType(businessType);
    if (billingCycle) setSelectedBillingCycle(billingCycle);
    setCheckoutMode(mode);
    setCheckoutOpen(true);
  };

  return (
    <MarketingContext.Provider value={{ plans, addons, openCheckoutModal }}>
      <div className="min-h-screen w-full bg-white text-slate-900 flex flex-col selection:bg-sky-200 selection:text-sky-950">
        <MarketingHeader onBookDemo={() => openCheckoutModal({ mode: "trial" })} />
        <main className="flex-1 pt-20 sm:pt-[84px]">{children}</main>
        <MarketingFooter onBookDemo={() => openCheckoutModal({ mode: "trial" })} />

        {checkoutOpen && (
          <SubscriptionCheckoutModal
            open={checkoutOpen}
            onClose={() => setCheckoutOpen(false)}
            plans={plans}
            addons={addons}
            initialPlanCode={selectedPlanCode}
            initialBillingCycle={selectedBillingCycle}
            initialBusinessType={selectedBusinessType}
            initialAddons={[]}
            initialMode={checkoutMode}
          />
        )}
      </div>
    </MarketingContext.Provider>
  );
}
