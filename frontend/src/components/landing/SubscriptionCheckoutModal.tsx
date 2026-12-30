"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import { useFormik } from "formik";
import * as Yup from "yup";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Building,
  Check,
  CheckCircle2,
  Clock,
  CreditCard,
  Crown,
  Eye,
  EyeOff,
  Globe,
  Layers,
  Lock,
  Mail,
  Pencil,
  Phone,
  Plus,
  Send,
  ShieldCheck,
  Store,
  User,
  X,
} from "lucide-react";
import { CustomInput } from "@/components/custom/CustomInput";
import {
  SslPaymentModal,
  type SslPaymentSuccessData,
} from "@/components/payment/SslPaymentModal";
import { ApiError, useAuth } from "@/lib/auth";
import { api } from "@/lib/api";
import {
  BUSINESS_CATEGORIES,
  formatPlanQuota,
  resolveAddonIcon,
  type AddonItem,
  type PlanItem,
} from "@/lib/subscription-catalog";
import { getCurrencySymbol } from "@/lib/format";

export interface SubscriptionCheckoutModalProps {
  open: boolean;
  onClose: () => void;
  plans: PlanItem[];
  addons: AddonItem[];
  initialPlanCode: string;
  initialBillingCycle: "MONTHLY" | "YEARLY";
  initialBusinessType: string;
  initialAddons: string[];
  initialMode?: "pay" | "trial";
}

type WizardStep = 1 | 2 | 3 | 4;

const WIZARD_STEPS: { id: WizardStep; label: string }[] = [
  { id: 1, label: "Plan" },
  { id: 2, label: "Business" },
  { id: 3, label: "Add-Ons" },
  { id: 4, label: "Payment" },
];

type BusinessVisualTheme = {
  iconGradient: string;
  topBar: string;
  softGlow: string;
  tagSelected: string;
};

const BUSINESS_VISUALS: Record<string, BusinessVisualTheme> = {
  RESTAURANT: {
    iconGradient: "from-orange-500 to-amber-500 shadow-orange-500/25",
    topBar: "from-orange-500 to-amber-400",
    softGlow: "from-orange-50/75 via-white to-white",
    tagSelected: "border-orange-200 bg-orange-50 text-orange-800",
  },
  RETAIL: {
    iconGradient: "from-violet-600 to-indigo-500 shadow-violet-500/25",
    topBar: "from-violet-600 to-indigo-500",
    softGlow: "from-violet-50/75 via-white to-white",
    tagSelected: "border-violet-200 bg-violet-50 text-violet-800",
  },
  GROCERY: {
    iconGradient: "from-emerald-600 to-teal-500 shadow-emerald-500/25",
    topBar: "from-emerald-600 to-teal-400",
    softGlow: "from-emerald-50/75 via-white to-white",
    tagSelected: "border-emerald-200 bg-emerald-50 text-emerald-800",
  },
  PHARMACY: {
    iconGradient: "from-cyan-600 to-sky-500 shadow-cyan-500/25",
    topBar: "from-cyan-600 to-sky-400",
    softGlow: "from-cyan-50/75 via-white to-white",
    tagSelected: "border-cyan-200 bg-cyan-50 text-cyan-800",
  },
  WHOLESALE: {
    iconGradient: "from-blue-600 to-sky-600 shadow-blue-500/25",
    topBar: "from-blue-600 to-sky-500",
    softGlow: "from-blue-50/75 via-white to-white",
    tagSelected: "border-blue-200 bg-blue-50 text-blue-800",
  },
  SALON: {
    iconGradient: "from-rose-500 to-pink-500 shadow-rose-500/25",
    topBar: "from-rose-500 to-pink-400",
    softGlow: "from-rose-50/75 via-white to-white",
    tagSelected: "border-rose-200 bg-rose-50 text-rose-800",
  },
  REPAIR: {
    iconGradient: "from-indigo-600 to-blue-600 shadow-indigo-500/25",
    topBar: "from-indigo-600 to-blue-500",
    softGlow: "from-indigo-50/75 via-white to-white",
    tagSelected: "border-indigo-200 bg-indigo-50 text-indigo-800",
  },
  MANUFACTURING: {
    iconGradient: "from-amber-500 to-orange-500 shadow-amber-500/25",
    topBar: "from-amber-500 to-orange-400",
    softGlow: "from-amber-50/75 via-white to-white",
    tagSelected: "border-amber-200 bg-amber-50 text-amber-800",
  },
  FRANCHISE: {
    iconGradient: "from-[#0A1628] to-sky-700 shadow-slate-900/25",
    topBar: "from-[#0A1628] to-sky-600",
    softGlow: "from-sky-50/75 via-white to-white",
    tagSelected: "border-sky-200 bg-sky-50 text-sky-800",
  },
};

const DEFAULT_VISUAL: BusinessVisualTheme = BUSINESS_VISUALS.WHOLESALE;

const checkoutSchema = Yup.object({
  businessName: Yup.string().trim().required("Store or business name is required"),
  businessType: Yup.string().required("Select a business category"),
  name: Yup.string().trim().required("Owner or manager name is required"),
  email: Yup.string()
    .trim()
    .email("Enter a valid email address")
    .required("Email is required"),
  phone: Yup.string().trim().optional(),
  password: Yup.string()
    .min(6, "Password must be at least 6 characters")
    .required("Password is required"),
});

export function SubscriptionCheckoutModal({
  open,
  onClose,
  plans,
  addons,
  initialPlanCode,
  initialBillingCycle,
  initialBusinessType,
  initialAddons,
  initialMode = "pay",
}: SubscriptionCheckoutModalProps) {
  const { user, subscription, register } = useAuth();

  const [step, setStep] = useState<WizardStep>(1);
  const [workspaceAction, setWorkspaceAction] = useState<"new" | "upgrade">("new");
  const [selectedPlanCode, setSelectedPlanCode] = useState(
    initialPlanCode || "BUSINESS"
  );
  const [billingCycle, setBillingCycle] = useState<"MONTHLY" | "YEARLY">(
    initialBillingCycle
  );
  const [selectedAddons, setSelectedAddons] = useState<string[]>(initialAddons);
  const [activationMode, setActivationMode] = useState<"pay" | "trial">(
    initialMode
  );
  const [showPassword, setShowPassword] = useState(false);

  const [trialDays, setTrialDays] = useState<7 | 14 | 30>(14);
  const [trialSuccess, setTrialSuccess] = useState(false);
  const [upgradeSuccess, setUpgradeSuccess] = useState(false);

  const [error, setError] = useState<string | null>(null);
  const [isProvisioning, setIsProvisioning] = useState(false);
  const [showSslModal, setShowSslModal] = useState(false);
  const [sslOrderId, setSslOrderId] = useState("SUB-NEW-0001");

  const formik = useFormik({
    initialValues: {
      businessName: "",
      businessType: initialBusinessType || "RESTAURANT",
      name: "",
      email: "",
      phone: "",
      password: "",
    },
    validationSchema: checkoutSchema,
    onSubmit: async () => {},
  });

  useEffect(() => {
    if (!open) return;
    setStep(1);
    setError(null);
    setTrialSuccess(false);
    setUpgradeSuccess(false);
    setSelectedPlanCode(initialPlanCode || "BUSINESS");
    setBillingCycle(initialBillingCycle);
    setSelectedAddons(initialAddons);
    setActivationMode(initialMode);
    formik.setFieldValue("businessType", initialBusinessType || "RESTAURANT");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, initialPlanCode, initialBillingCycle, initialBusinessType, initialMode]);

  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !showSslModal) onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [open, onClose, showSslModal]);

  const currentPlan = useMemo(
    () => plans.find((p) => p.code === selectedPlanCode) || plans[0],
    [plans, selectedPlanCode]
  );

  const selectedCategory = useMemo(
    () =>
      BUSINESS_CATEGORIES.find((c) => c.id === formik.values.businessType) ||
      BUSINESS_CATEGORIES[0],
    [formik.values.businessType]
  );

  const { industryAddonCodes, orderedAddons } = useMemo(() => {
    const primaryCat = selectedCategory.primaryAddonsCategory;
    const ind = addons.filter((a) => {
      if (primaryCat === "ALL") return false;
      return a.industry === primaryCat;
    });
    const uni = addons.filter((a) => a.industry === "ALL");
    return {
      industryAddonCodes: new Set(ind.map((a) => a.code)),
      orderedAddons: [...ind, ...uni],
    };
  }, [addons, selectedCategory]);

  const selectedAddonObjects = useMemo(
    () =>
      selectedAddons
        .map((code) => addons.find((a) => a.code === code))
        .filter(Boolean) as AddonItem[],
    [selectedAddons, addons]
  );

  const isYearly = billingCycle === "YEARLY";
  const planPrice = currentPlan
    ? isYearly
      ? currentPlan.yearlyPrice
      : currentPlan.monthlyPrice
    : 0;

  const addonsTotal = useMemo(() => {
    if (workspaceAction === "upgrade") return 0;
    return selectedAddonObjects.reduce(
      (sum, item) => sum + (isYearly ? item.yearlyPrice : item.monthlyPrice),
      0
    );
  }, [selectedAddonObjects, isYearly, workspaceAction]);

  const totalDue = planPrice + addonsTotal;

  const storeSlug = useMemo(() => {
    const raw = formik.values.businessName || "my-store";
    return (
      raw
        .toLowerCase()
        .trim()
        .replace(/[^a-z0-9]/g, "-")
        .replace(/-+/g, "-")
        .replace(/^-|-$/g, "") || "my-store"
    );
  }, [formik.values.businessName]);

  const handleBusinessTypeChange = (nextType: string) => {
    formik.setFieldValue("businessType", nextType);
    const nextCat = BUSINESS_CATEGORIES.find((c) => c.id === nextType);
    const allowedIndustry = nextCat?.primaryAddonsCategory || "ALL";
    setSelectedAddons((prev) =>
      prev.filter((code) => {
        const item = addons.find((a) => a.code === code);
        if (!item) return false;
        return item.industry === "ALL" || item.industry === allowedIndustry;
      })
    );
  };

  const toggleAddon = (code: string) => {
    setSelectedAddons((prev) =>
      prev.includes(code)
        ? prev.filter((item) => item !== code)
        : [...prev, code]
    );
  };

  const validateAccountForm = async () => {
    const errors = await formik.validateForm();
    if (Object.keys(errors).length > 0) {
      formik.setTouched({
        businessName: true,
        businessType: true,
        name: true,
        email: true,
        phone: true,
        password: true,
      });
      setError(
        "Please complete the required store and administrator details to continue."
      );
      return false;
    }
    return true;
  };

  const openPaymentGateway = () => {
    setSslOrderId(
      `SUB-${storeSlug.toUpperCase().slice(0, 8)}-${Date.now()
        .toString()
        .slice(-4)}`
    );
    setShowSslModal(true);
  };

  const handleNextOrSubmit = async () => {
    setError(null);

    if (workspaceAction === "upgrade" && user) {
      if (step === 1) {
        setStep(4);
        return;
      }
      openPaymentGateway();
      return;
    }

    if (step < 4) {
      setStep((prev) => (prev + 1) as WizardStep);
      return;
    }

    const valid = await validateAccountForm();
    if (!valid) return;

    if (activationMode === "pay") {
      openPaymentGateway();
      return;
    }

    setIsProvisioning(true);
    try {
      await register({
        ...formik.values,
        planCode: currentPlan?.code || selectedPlanCode,
        selectedAddons,
        requestTrial: true,
        trialNote: `Requested ${trialDays}-day free trial for ${selectedCategory.name}.`,
      });
      setTrialSuccess(true);
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : "Unable to submit trial request right now. Please try again."
      );
    } finally {
      setIsProvisioning(false);
    }
  };

  const handleBack = () => {
    setError(null);
    if (workspaceAction === "upgrade") {
      setStep(1);
      return;
    }
    if (step > 1) setStep((prev) => (prev - 1) as WizardStep);
  };

  const handlePaymentSuccess = async (paymentData: SslPaymentSuccessData) => {
    setError(null);
    setIsProvisioning(true);

    try {
      if (workspaceAction === "upgrade" && user) {
        if (currentPlan?.id) {
          await api.patch("/api/v1/saas/subscription", {
            planId: currentPlan.id,
            billingCycle,
          });
        }
        await api.post("/api/v1/saas/subscription/pay", {
          subscriptionId: subscription?.id,
          transactionId: paymentData.transactionId,
          amount: paymentData.amount,
        });

        try {
          const meRes = await api.get<{
            data?: { subscription?: unknown };
            subscription?: unknown;
          }>("/auth/me");
          const updatedSub = meRes?.data?.subscription || meRes?.subscription;
          if (updatedSub) {
            localStorage.setItem(
              "modernpos_subscription",
              JSON.stringify(updatedSub)
            );
          }
        } catch {
          // Non-fatal
        }

        setUpgradeSuccess(true);
        return;
      }

      await register({
        ...formik.values,
        planCode: currentPlan?.code || selectedPlanCode,
        selectedAddons,
        paymentDetails: {
          trxId: paymentData.transactionId,
          method: paymentData.method,
          amount: paymentData.amount,
          status: "PAID",
        },
      });
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : "Payment succeeded, but provisioning failed. Please check your email or sign in."
      );
    } finally {
      setIsProvisioning(false);
    }
  };

  if (!open) return null;

  const isNewWorkspace = workspaceAction === "new";
  const visibleSteps = isNewWorkspace
    ? WIZARD_STEPS
    : [
        { id: 1 as WizardStep, label: "Plan" },
        { id: 4 as WizardStep, label: "Payment" },
      ];

  const SelectedCategoryIcon = selectedCategory.icon;
  const selectedCategoryVisual =
    BUSINESS_VISUALS[selectedCategory.id] ?? DEFAULT_VISUAL;

  return (
    <>
      <div
        className="fixed inset-0 z-50 flex items-center justify-center p-2.5 sm:p-4 bg-slate-950/60 backdrop-blur-xs"
        onClick={(e) => {
          if (e.target === e.currentTarget && !showSslModal) onClose();
        }}
      >
        <motion.div
          initial={{ opacity: 0, y: 12, scale: 0.985 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 0.18, ease: "easeOut" }}
          className="relative w-full max-w-[1120px] max-h-[95vh] rounded-2xl border border-slate-200 bg-white shadow-[0_36px_96px_-24px_rgba(15,23,42,0.42)] overflow-hidden flex flex-col"
        >
          {/* ═══════════════════════════════════════════════════════════════ */}
          {/* SINGLE-ROW HEADER + 4-STEP CONNECTED PROGRESS RAIL              */}
          {/* ═══════════════════════════════════════════════════════════════ */}
          <div className="border-b border-slate-200/90 bg-white px-5 sm:px-6 py-3 shrink-0 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-[#0B4F8A] to-[#0284C7] text-white shadow-xs">
                {step === 1 ? (
                  <Crown size={16} />
                ) : step === 2 ? (
                  <Store size={15} />
                ) : step === 3 ? (
                  <Layers size={15} />
                ) : (
                  <CreditCard size={15} />
                )}
              </span>
              <h3 className="text-sm sm:text-base font-bold tracking-tight text-slate-950 truncate">
                {step === 1
                  ? "Select Subscription Plan"
                  : step === 2
                  ? "Select Business Type"
                  : step === 3
                  ? "Optional Add-On Modules"
                  : "Review & Payment"}
              </h3>
            </div>

            {!trialSuccess && !upgradeSuccess && (
              <div className="hidden md:flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 p-1">
                {visibleSteps.map((st, idx) => {
                  const isActive = step === st.id;
                  const isCompleted = step > st.id;
                  return (
                    <React.Fragment key={st.id}>
                      <button
                        type="button"
                        onClick={() => {
                          setStep(st.id);
                          setError(null);
                        }}
                        className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold transition-all cursor-pointer ${
                          isActive
                            ? "bg-sky-600 text-white shadow-2xs"
                            : isCompleted
                            ? "bg-emerald-50 text-emerald-800 hover:bg-emerald-100"
                            : "text-slate-500 hover:bg-sky-50 hover:text-sky-700"
                        }`}
                      >
                        <span
                          className={`flex h-4 w-4 items-center justify-center rounded-full text-[10px] font-bold ${
                            isActive
                              ? "bg-white/25 text-white"
                              : isCompleted
                              ? "bg-emerald-600 text-white"
                              : "bg-slate-200 text-slate-600"
                          }`}
                        >
                          {isCompleted ? (
                            <Check size={10} strokeWidth={3} />
                          ) : (
                            idx + 1
                          )}
                        </span>
                        <span>{st.label}</span>
                        {st.id === 3 && selectedAddons.length > 0 && (
                          <span
                            className={`rounded-full px-1.5 text-[10px] font-bold ${
                              isActive
                                ? "bg-white/20 text-sky-200"
                                : "bg-sky-100 text-sky-700"
                            }`}
                          >
                            {selectedAddons.length}
                          </span>
                        )}
                      </button>
                      {idx < visibleSteps.length - 1 && (
                        <span className="h-[1.5px] w-3 bg-slate-200" />
                      )}
                    </React.Fragment>
                  );
                })}
              </div>
            )}

            <button
              type="button"
              onClick={onClose}
              aria-label="Close modal"
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-500 hover:border-slate-300 hover:bg-slate-100 hover:text-slate-900 transition-colors cursor-pointer"
            >
              <X size={16} />
            </button>
          </div>

          {/* ═══════════════════════════════════════════════════════════════ */}
          {/* ZERO-SCROLL DESKTOP STAGE                                       */}
          {/* ═══════════════════════════════════════════════════════════════ */}
          <div className="flex-1 overflow-y-auto lg:overflow-y-visible bg-gradient-to-b from-[#F4F8FC] to-[#F8FAFC]">
            {trialSuccess ? (
              <div className="py-12 px-6 text-center max-w-md mx-auto space-y-4">
                <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-emerald-50 border border-emerald-200 text-emerald-600">
                  <CheckCircle2 size={30} />
                </div>
                <h3 className="text-xl font-bold text-slate-950">
                  Trial Request Submitted
                </h3>
                <p className="text-sm text-slate-600 leading-relaxed">
                  Workspace for{" "}
                  <span className="font-semibold text-slate-950">
                    {formik.values.businessName}
                  </span>{" "}
                  ({selectedCategory.name}) is queued on{" "}
                  <span className="font-semibold text-slate-900">
                    {currentPlan?.name}
                  </span>{" "}
                  ({trialDays}-day trial).
                </p>
                <div className="pt-2 flex flex-wrap items-center justify-center gap-3">
                  <Link
                    href="/dashboard"
                    className="inline-flex items-center gap-2 rounded-lg bg-sky-600 hover:bg-sky-700 px-5 py-2.5 text-sm font-semibold text-white transition-colors"
                  >
                    <span>Open Workspace</span>
                    <ArrowRight size={14} />
                  </Link>
                  <Link
                    href="/login"
                    className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white hover:border-sky-300 hover:bg-sky-50 hover:text-sky-700 px-5 py-2.5 text-sm font-semibold text-slate-700 transition-colors"
                  >
                    <span>Sign In</span>
                  </Link>
                </div>
              </div>
            ) : upgradeSuccess ? (
              <div className="py-12 px-6 text-center max-w-md mx-auto space-y-4">
                <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-emerald-50 border border-emerald-200 text-emerald-600">
                  <CheckCircle2 size={30} />
                </div>
                <h3 className="text-xl font-bold text-slate-950">
                  Subscription Upgraded
                </h3>
                <p className="text-sm text-slate-600">
                  Your store is now active on{" "}
                  <span className="font-semibold text-slate-950">
                    {currentPlan?.name}
                  </span>{" "}
                  ({billingCycle.toLowerCase()}).
                </p>
                <Link
                  href="/dashboard"
                  className="inline-flex items-center gap-2 rounded-lg bg-sky-600 hover:bg-sky-700 px-6 py-2.5 text-sm font-semibold text-white transition-colors"
                >
                  <span>Go to Dashboard</span>
                  <ArrowRight size={14} />
                </Link>
              </div>
            ) : (
              <div className="p-4 sm:p-5 space-y-3.5">
                {user && (
                  <div className="rounded-xl border border-sky-200/80 bg-white px-3.5 py-2 flex flex-wrap items-center justify-between gap-2 text-xs shadow-2xs">
                    <span className="font-semibold text-slate-800">
                      Signed in as {user.name || user.email} ({subscription?.planName || "Active"})
                    </span>
                    <div className="inline-flex rounded-lg border border-sky-200 bg-slate-50 p-0.5 text-[11px] font-semibold">
                      <button
                        type="button"
                        onClick={() => {
                          setWorkspaceAction("upgrade");
                          setStep(1);
                          setError(null);
                        }}
                        className={`px-2.5 py-1 rounded-md transition-colors cursor-pointer ${
                          workspaceAction === "upgrade"
                            ? "bg-sky-600 text-white"
                            : "text-slate-600 hover:text-sky-700"
                        }`}
                      >
                        Upgrade Current
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setWorkspaceAction("new");
                          setStep(1);
                          setError(null);
                        }}
                        className={`px-2.5 py-1 rounded-md transition-colors cursor-pointer ${
                          workspaceAction === "new"
                            ? "bg-sky-600 text-white"
                            : "text-slate-600 hover:text-sky-700"
                        }`}
                      >
                        New Store
                      </button>
                    </div>
                  </div>
                )}

                <AnimatePresence mode="wait">
                  {/* ─────────────────────────────────────────────────────── */}
                  {/* STEP 1: PREMIUM PLAN CARDS (ZERO SCROLL)                */}
                  {/* ─────────────────────────────────────────────────────── */}
                  {step === 1 && (
                    <motion.div
                      key="wizard-step-1"
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -6 }}
                      transition={{ duration: 0.16 }}
                      className="space-y-3.5"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="text-xs sm:text-sm font-medium text-slate-600">
                          Every plan includes{" "}
                          <span className="font-semibold text-slate-900">
                            Offline POS, Mushak 6.3 VAT &amp; Real-Time Cloud Sync
                          </span>
                          .
                        </p>
                        <div className="inline-flex items-center rounded-lg border border-slate-200 bg-white p-0.5 text-xs font-semibold shadow-2xs">
                          <button
                            type="button"
                            onClick={() => setBillingCycle("MONTHLY")}
                            className={`px-3 py-1 rounded-md transition-colors cursor-pointer ${
                              billingCycle === "MONTHLY"
                                ? "bg-sky-600 text-white"
                                : "text-slate-600 hover:bg-sky-50 hover:text-sky-700"
                            }`}
                          >
                            Monthly
                          </button>
                          <button
                            type="button"
                            onClick={() => setBillingCycle("YEARLY")}
                            className={`px-3 py-1 rounded-md transition-colors cursor-pointer flex items-center gap-1.5 ${
                              billingCycle === "YEARLY"
                                ? "bg-sky-600 text-white"
                                : "text-slate-600 hover:bg-sky-50 hover:text-sky-700"
                            }`}
                          >
                            <span>Annual</span>
                            <span className="rounded bg-emerald-100 px-1.5 py-0.5 text-[9px] font-bold text-emerald-700">
                              2 Mo Free
                            </span>
                          </button>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-stretch">
                        {plans.map((plan) => {
                          const isSelected = plan.code === currentPlan?.code;
                          const displayMonthly = isYearly
                            ? Math.round(plan.yearlyPrice / 12)
                            : plan.monthlyPrice;
                          const annualSavings =
                            plan.monthlyPrice * 12 - plan.yearlyPrice;

                          return (
                            <button
                              key={plan.code}
                              type="button"
                              onClick={() => setSelectedPlanCode(plan.code)}
                              className={`group relative overflow-hidden rounded-2xl border text-left flex flex-col justify-between transition-all duration-200 cursor-pointer ${
                                isSelected
                                  ? "border-sky-600 bg-gradient-to-b from-sky-50/75 via-white to-white ring-2 ring-sky-500/20 shadow-[0_18px_44px_-20px_rgba(2,132,199,0.34)] -translate-y-0.5"
                                  : "border-slate-200/90 bg-white shadow-[0_4px_18px_-10px_rgba(15,23,42,0.08)] hover:border-sky-300 hover:shadow-[0_14px_34px_-16px_rgba(2,132,199,0.2)] hover:-translate-y-0.5"
                              }`}
                            >
                              <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                                <div className="space-y-3">
                                  <div className="flex items-start justify-between gap-2">
                                    <div className="min-w-0">
                                      <div className="flex items-center gap-2">
                                        <h5 className="text-base font-bold text-slate-950 truncate">
                                          {plan.name}
                                        </h5>
                                        {plan.popular && (
                                          <span className="rounded-full bg-gradient-to-r from-[#0B4F8A] to-sky-600 px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider text-white shrink-0">
                                            Popular
                                          </span>
                                        )}
                                      </div>
                                      <p className="text-[11px] text-slate-500 mt-0.5 line-clamp-1">
                                        {plan.description}
                                      </p>
                                    </div>
                                    <span
                                      className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border transition-colors ${
                                        isSelected
                                          ? "border-sky-600 bg-sky-600 text-white"
                                          : "border-slate-300 bg-white group-hover:border-sky-400"
                                      }`}
                                    >
                                      {isSelected && (
                                        <Check size={11} strokeWidth={3} />
                                      )}
                                    </span>
                                  </div>

                                  <div className="rounded-xl border border-slate-100 bg-slate-50/80 px-3 py-2.5 flex items-baseline justify-between gap-2">
                                    <div className="flex items-baseline gap-1">
                                      <span className="font-mono text-2xl font-extrabold text-slate-950 tabular-nums">
                                        {getCurrencySymbol()}{displayMonthly.toLocaleString()}
                                      </span>
                                      <span className="text-[11px] text-slate-500">
                                        /mo
                                      </span>
                                    </div>
                                    <span className="text-[10px] font-semibold text-emerald-700">
                                      {isYearly
                                        ? `Save ${getCurrencySymbol()}${annualSavings.toLocaleString()}/yr`
                                        : "Monthly billing"}
                                    </span>
                                  </div>

                                  <div className="grid grid-cols-2 gap-1.5 text-[11px]">
                                    <div className="rounded-lg bg-white border border-slate-200/75 px-2.5 py-1.5 flex items-center justify-between">
                                      <span className="text-slate-500">Branches</span>
                                      <span className="font-bold text-slate-900">
                                        {formatPlanQuota(plan.maxBranches)}
                                      </span>
                                    </div>
                                    <div className="rounded-lg bg-white border border-slate-200/75 px-2.5 py-1.5 flex items-center justify-between">
                                      <span className="text-slate-500">POS</span>
                                      <span className="font-bold text-slate-900">
                                        {formatPlanQuota(plan.maxPOS)}
                                      </span>
                                    </div>
                                    <div className="rounded-lg bg-white border border-slate-200/75 px-2.5 py-1.5 flex items-center justify-between">
                                      <span className="text-slate-500">Staff</span>
                                      <span className="font-bold text-slate-900">
                                        {formatPlanQuota(plan.maxUsers)}
                                      </span>
                                    </div>
                                    <div className="rounded-lg bg-white border border-slate-200/75 px-2.5 py-1.5 flex items-center justify-between">
                                      <span className="text-slate-500">SKUs</span>
                                      <span className="font-bold text-slate-900">
                                        {formatPlanQuota(plan.maxProducts, 100000)}
                                      </span>
                                    </div>
                                  </div>

                                  <ul className="space-y-1.5 text-[11px] text-slate-700">
                                    {plan.features.slice(0, 6).map((feat) => (
                                      <li key={feat} className="flex items-start gap-2">
                                        <span className="mt-0.5 flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
                                          <Check size={9} strokeWidth={3} />
                                        </span>
                                        <span className="leading-snug line-clamp-1">
                                          {feat}
                                        </span>
                                      </li>
                                    ))}
                                  </ul>
                                </div>

                                <div
                                  className={`w-full rounded-xl py-2 text-center text-xs font-bold transition-colors ${
                                    isSelected
                                      ? "bg-gradient-to-r from-[#0B4F8A] to-[#0284C7] text-white shadow-sm"
                                      : "bg-slate-100 text-slate-700 group-hover:bg-sky-600 group-hover:text-white"
                                  }`}
                                >
                                  {isSelected ? "✓ Selected Plan" : `Choose ${plan.name}`}
                                </div>
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </motion.div>
                  )}

                  {/* ─────────────────────────────────────────────────────── */}
                  {/* STEP 2: JEWEL-CRAFT 3×3 BUSINESS TYPE CARDS (NO SCROLL) */}
                  {/* ─────────────────────────────────────────────────────── */}
                  {step === 2 && (
                    <motion.div
                      key="wizard-step-2"
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -6 }}
                      transition={{ duration: 0.16 }}
                      className="space-y-3.5"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="text-xs sm:text-sm font-medium text-slate-600">
                          Choose your trade to auto-configure your POS screen, receipt template &amp; industry add-ons.
                        </p>
                        <span className="inline-flex items-center gap-1.5 rounded-full border border-sky-200 bg-white px-3 py-1 text-xs font-bold text-sky-700 shadow-2xs">
                          <SelectedCategoryIcon size={13} />
                          <span>{selectedCategory.name}</span>
                        </span>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                        {BUSINESS_CATEGORIES.map((cat) => {
                          const Icon = cat.icon;
                          const isSelected = formik.values.businessType === cat.id;
                          const vis = BUSINESS_VISUALS[cat.id] ?? DEFAULT_VISUAL;
                          const highlightTags = cat.highlight
                            .split("+")
                            .map((t) => t.trim())
                            .filter(Boolean);

                          return (
                            <button
                              key={cat.id}
                              type="button"
                              onClick={() => handleBusinessTypeChange(cat.id)}
                              className={`group relative overflow-hidden rounded-2xl border text-left flex flex-col justify-between transition-all duration-200 cursor-pointer ${
                                isSelected
                                  ? `border-sky-600 bg-gradient-to-br ${vis.softGlow} ring-2 ring-sky-500/25 shadow-[0_14px_34px_-14px_rgba(2,132,199,0.34)] -translate-y-0.5`
                                  : "border-slate-200/90 bg-white shadow-[0_4px_16px_-10px_rgba(15,23,42,0.08)] hover:border-sky-300 hover:shadow-[0_14px_28px_-14px_rgba(2,132,199,0.22)] hover:-translate-y-0.5"
                              }`}
                            >
                              <div className="p-3.5 flex-1 flex flex-col justify-between gap-2.5">
                                <div className="space-y-2">
                                  <div className="flex items-center justify-between gap-2.5">
                                    <div className="flex items-center gap-2.5 min-w-0">
                                      {/* Vibrant 3D-Lit Gradient Icon Medallion */}
                                      <span
                                        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br ${vis.iconGradient} text-white shadow-md transition-transform duration-200 group-hover:scale-105`}
                                      >
                                        <Icon size={17} strokeWidth={2} />
                                      </span>
                                      <div className="min-w-0">
                                        <h5 className="text-sm font-bold text-slate-950 truncate group-hover:text-sky-800 transition-colors">
                                          {cat.name}
                                        </h5>
                                        <span className="block text-[10px] font-semibold text-slate-400">
                                          Dedicated {cat.shortName} POS
                                        </span>
                                      </div>
                                    </div>

                                    {isSelected ? (
                                      <span className="inline-flex items-center gap-1 rounded-full bg-sky-600 px-2 py-0.5 text-[10px] font-bold text-white shrink-0 shadow-2xs">
                                        <Check size={10} strokeWidth={3} />
                                      </span>
                                    ) : (
                                      <span className="h-4.5 w-4.5 shrink-0 rounded-full border border-slate-300 bg-slate-50 group-hover:border-sky-400 group-hover:bg-sky-50 transition-colors" />
                                    )}
                                  </div>

                                  <p className="text-[11px] text-slate-600 leading-snug line-clamp-2">
                                    {cat.description}
                                  </p>
                                </div>

                                {/* Crisp Individual Feature Micro-Pills */}
                                <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-slate-100/90">
                                  {highlightTags.map((tag) => (
                                    <span
                                      key={tag}
                                      className={`rounded-md border px-2 py-0.5 text-[10px] font-semibold transition-colors ${
                                        isSelected
                                          ? vis.tagSelected
                                          : "border-slate-200/80 bg-slate-50 text-slate-600 group-hover:border-sky-200/80 group-hover:bg-sky-50/60 group-hover:text-sky-800"
                                      }`}
                                    >
                                      {tag}
                                    </span>
                                  ))}
                                </div>
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </motion.div>
                  )}

                  {/* ─────────────────────────────────────────────────────── */}
                  {/* STEP 3: JEWEL-CRAFT 3-COL ADD-ON CARDS (NO SCROLL)      */}
                  {/* ─────────────────────────────────────────────────────── */}
                  {step === 3 && (
                    <motion.div
                      key="wizard-step-3"
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -6 }}
                      transition={{ duration: 0.16 }}
                      className="space-y-3.5"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="text-xs sm:text-sm font-medium text-slate-600">
                          Optional extensions for{" "}
                          <span className="font-semibold text-slate-900">
                            {selectedCategory.name}
                          </span>{" "}
                          — add now or skip straight to payment.
                        </p>
                        <div className="flex items-center gap-2.5 shrink-0">
                          {selectedAddons.length > 0 && (
                            <button
                              type="button"
                              onClick={() => setSelectedAddons([])}
                              className="text-xs font-semibold text-slate-500 hover:text-rose-600 transition-colors cursor-pointer"
                            >
                              Clear
                            </button>
                          )}
                          <span className="rounded-full border border-sky-200 bg-white px-3 py-1 text-xs font-bold text-sky-700 tabular-nums shadow-2xs">
                            {selectedAddons.length} selected · +{getCurrencySymbol()}
                            {addonsTotal.toLocaleString()}/{isYearly ? "yr" : "mo"}
                          </span>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                        {orderedAddons.map((addon) => {
                          const checked = selectedAddons.includes(addon.code);
                          const isRecommended = industryAddonCodes.has(addon.code);
                          const Icon = resolveAddonIcon(addon.icon);
                          const price = isYearly
                            ? addon.yearlyPrice
                            : addon.monthlyPrice;

                          return (
                            <button
                              key={addon.code}
                              type="button"
                              onClick={() => toggleAddon(addon.code)}
                              className={`group relative overflow-hidden rounded-2xl border text-left flex flex-col justify-between transition-all duration-200 cursor-pointer ${
                                checked
                                  ? "border-sky-600 bg-gradient-to-br from-sky-50/80 via-white to-white ring-2 ring-sky-500/20 shadow-[0_14px_32px_-14px_rgba(2,132,199,0.3)] -translate-y-0.5"
                                  : "border-slate-200/90 bg-white shadow-[0_4px_16px_-10px_rgba(15,23,42,0.08)] hover:border-sky-300 hover:shadow-[0_12px_26px_-14px_rgba(2,132,199,0.2)] hover:-translate-y-0.5"
                              }`}
                            >
                              <div className="p-3.5 flex-1 flex flex-col justify-between gap-2.5">
                                <div className="space-y-2">
                                  <div className="flex items-start justify-between gap-2">
                                    <div className="flex items-center gap-2.5 min-w-0">
                                      <span
                                        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl transition-all ${
                                          checked
                                            ? "bg-gradient-to-br from-[#0B4F8A] to-sky-500 text-white shadow-md shadow-sky-500/25"
                                            : isRecommended
                                            ? "bg-gradient-to-br from-sky-500 to-cyan-500 text-white shadow-sm shadow-sky-500/20"
                                            : "bg-slate-100 text-slate-600 group-hover:bg-sky-100 group-hover:text-sky-700"
                                        }`}
                                      >
                                        <Icon size={16} strokeWidth={2} />
                                      </span>
                                      <div className="min-w-0">
                                        <h5 className="text-xs font-bold text-slate-950 leading-snug line-clamp-1 group-hover:text-sky-800 transition-colors">
                                          {addon.name}
                                        </h5>
                                        {isRecommended ? (
                                          <span className="inline-block text-[9px] font-bold uppercase tracking-wider text-sky-700">
                                            Recommended for {selectedCategory.shortName}
                                          </span>
                                        ) : (
                                          <span className="inline-block text-[9px] font-semibold uppercase tracking-wider text-slate-400">
                                            {addon.badge || "Growth Module"}
                                          </span>
                                        )}
                                      </div>
                                    </div>

                                    <span
                                      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[10px] font-bold shrink-0 transition-colors ${
                                        checked
                                          ? "bg-sky-600 text-white shadow-2xs"
                                          : "bg-slate-100 text-slate-700 group-hover:bg-sky-600 group-hover:text-white"
                                      }`}
                                    >
                                      {checked ? (
                                        <>
                                          <Check size={10} strokeWidth={3} />
                                          <span>Added</span>
                                        </>
                                      ) : (
                                        <>
                                          <Plus size={10} strokeWidth={2.5} />
                                          <span>Add</span>
                                        </>
                                      )}
                                    </span>
                                  </div>

                                  <p className="text-[11px] text-slate-600 leading-snug line-clamp-2">
                                    {addon.description}
                                  </p>
                                </div>

                                <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-[11px]">
                                  <span className="text-slate-400 font-medium">
                                    {checked ? "Included in total" : "Optional add-on"}
                                  </span>
                                  <span className="font-mono text-xs font-extrabold text-slate-950 tabular-nums">
                                    +{getCurrencySymbol()}{price.toLocaleString()}
                                    <span className="font-normal text-slate-500">
                                      /{isYearly ? "yr" : "mo"}
                                    </span>
                                  </span>
                                </div>
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </motion.div>
                  )}

                  {/* ─────────────────────────────────────────────────────── */}
                  {/* STEP 4: COMPACT ACCOUNT + COMPLETE REVIEW & PAYMENT     */}
                  {/* ─────────────────────────────────────────────────────── */}
                  {step === 4 && (
                    <motion.div
                      key="wizard-step-4"
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -6 }}
                      transition={{ duration: 0.16 }}
                      className="flex flex-col lg:flex-row gap-4 items-stretch"
                    >
                      {isNewWorkspace ? (
                        <div
                          style={{ flex: "1 1 0%", minWidth: 0 }}
                          className="w-full rounded-2xl border border-slate-200/90 bg-white p-4 sm:p-5 space-y-3.5 shadow-2xs flex flex-col justify-between"
                        >
                          <div className="space-y-3.5">
                            <div className="grid grid-cols-2 gap-2.5">
                              <button
                                type="button"
                                onClick={() => {
                                  setActivationMode("pay");
                                  setError(null);
                                }}
                                className={`rounded-xl border px-3 py-2.5 text-left transition-all cursor-pointer flex items-center gap-2.5 ${
                                  activationMode === "pay"
                                    ? "border-sky-600 bg-sky-50/70 ring-1 ring-sky-600/20"
                                    : "border-slate-200 bg-white hover:border-sky-300"
                                }`}
                              >
                                <span
                                  className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${
                                    activationMode === "pay"
                                      ? "bg-sky-600 text-white"
                                      : "bg-slate-100 text-slate-500"
                                  }`}
                                >
                                  <CreditCard size={14} />
                                </span>
                                <div className="min-w-0">
                                  <p className="text-xs font-bold text-slate-950 truncate">
                                    Pay &amp; Activate Now
                                  </p>
                                  <p className="text-[10px] text-slate-500 truncate">
                                    Instant via bKash / Nagad / Card
                                  </p>
                                </div>
                              </button>

                              <button
                                type="button"
                                onClick={() => {
                                  setActivationMode("trial");
                                  setError(null);
                                }}
                                className={`rounded-xl border px-3 py-2.5 text-left transition-all cursor-pointer flex items-center gap-2.5 ${
                                  activationMode === "trial"
                                    ? "border-sky-600 bg-sky-50/70 ring-1 ring-sky-600/20"
                                    : "border-slate-200 bg-white hover:border-sky-300"
                                }`}
                              >
                                <span
                                  className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${
                                    activationMode === "trial"
                                      ? "bg-sky-600 text-white"
                                      : "bg-slate-100 text-slate-500"
                                  }`}
                                >
                                  <Clock size={14} />
                                </span>
                                <div className="min-w-0">
                                  <p className="text-xs font-bold text-slate-950 truncate">
                                    Start Free Trial ({getCurrencySymbol()}0 Today)
                                  </p>
                                  <p className="text-[10px] text-slate-500 truncate">
                                    Evaluate live for 7–30 days
                                  </p>
                                </div>
                              </button>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                              <CustomInput
                                label="Store / Business Name"
                                name="businessName"
                                required
                                darkMode={false}
                                autoComplete="organization"
                                value={formik.values.businessName}
                                onChange={formik.handleChange}
                                onBlur={formik.handleBlur}
                                error={
                                  formik.touched.businessName
                                    ? formik.errors.businessName
                                    : undefined
                                }
                                placeholder="e.g. Dhaka Fresh Mart"
                                leftIcon={<Building size={14} />}
                              />

                              <CustomInput
                                label="Owner / Manager Name"
                                name="name"
                                required
                                darkMode={false}
                                autoComplete="name"
                                value={formik.values.name}
                                onChange={formik.handleChange}
                                onBlur={formik.handleBlur}
                                error={
                                  formik.touched.name
                                    ? formik.errors.name
                                    : undefined
                                }
                                placeholder="e.g. Tariq Hasan"
                                leftIcon={<User size={14} />}
                              />

                              <CustomInput
                                label="Login Email"
                                name="email"
                                type="email"
                                required
                                darkMode={false}
                                autoComplete="off"
                                value={formik.values.email}
                                onChange={formik.handleChange}
                                onBlur={formik.handleBlur}
                                error={
                                  formik.touched.email
                                    ? formik.errors.email
                                    : undefined
                                }
                                placeholder="owner@company.com"
                                leftIcon={<Mail size={14} />}
                              />

                              <CustomInput
                                label="Phone Number"
                                name="phone"
                                type="tel"
                                darkMode={false}
                                autoComplete="off"
                                value={formik.values.phone}
                                onChange={formik.handleChange}
                                onBlur={formik.handleBlur}
                                error={
                                  formik.touched.phone
                                    ? formik.errors.phone
                                    : undefined
                                }
                                placeholder="+880 1700-000000"
                                leftIcon={<Phone size={14} />}
                              />

                              <CustomInput
                                label="Master Password"
                                name="password"
                                type={showPassword ? "text" : "password"}
                                required
                                darkMode={false}
                                autoComplete="new-password"
                                value={formik.values.password}
                                onChange={formik.handleChange}
                                onBlur={formik.handleBlur}
                                error={
                                  formik.touched.password
                                    ? formik.errors.password
                                    : undefined
                                }
                                placeholder="Minimum 6 characters"
                                leftIcon={<Lock size={14} />}
                                rightIcon={
                                  <button
                                    type="button"
                                    tabIndex={-1}
                                    onClick={() =>
                                      setShowPassword((prev) => !prev)
                                    }
                                    className="text-slate-400 hover:text-slate-600 p-0.5 cursor-pointer"
                                  >
                                    {showPassword ? (
                                      <EyeOff size={15} />
                                    ) : (
                                      <Eye size={15} />
                                    )}
                                  </button>
                                }
                              />

                              {activationMode === "trial" ? (
                                <div className="flex flex-col justify-end">
                                  <label className="text-xs font-semibold text-slate-700 mb-1.5">
                                    Trial Duration
                                  </label>
                                  <div className="grid grid-cols-3 gap-1.5 h-[42px]">
                                    {([7, 14, 30] as const).map((days) => (
                                      <button
                                        key={days}
                                        type="button"
                                        onClick={() => setTrialDays(days)}
                                        className={`rounded-lg border text-xs font-bold transition-colors cursor-pointer ${
                                          trialDays === days
                                            ? "border-sky-600 bg-sky-50 text-sky-700"
                                            : "border-slate-200 bg-white text-slate-600 hover:border-sky-300"
                                        }`}
                                      >
                                        {days}d
                                      </button>
                                    ))}
                                  </div>
                                </div>
                              ) : (
                                <div className="flex flex-col justify-end">
                                  <label className="text-xs font-semibold text-slate-700 mb-1.5">
                                    Cloud Workspace URL
                                  </label>
                                  <div className="h-[42px] rounded-lg border border-sky-200/90 bg-sky-50/60 px-3 flex items-center gap-2 font-mono text-xs font-semibold text-sky-800 truncate">
                                    <Globe size={13} className="text-sky-600 shrink-0" />
                                    <span className="truncate">
                                      {storeSlug}.salepay.io
                                    </span>
                                  </div>
                                </div>
                              )}
                            </div>
                          </div>

                          {error && (
                            <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700 flex items-center justify-between gap-2">
                              <span className="inline-flex items-center gap-1.5">
                                <AlertCircle size={14} className="shrink-0 text-rose-600" />
                                {error}
                              </span>
                              {error.toLowerCase().includes("already exists") && (
                                <Link
                                  href="/login"
                                  className="font-bold text-sky-700 hover:underline shrink-0"
                                >
                                  Sign In →
                                </Link>
                              )}
                            </div>
                          )}
                        </div>
                      ) : (
                        <div
                          style={{ flex: "1 1 0%", minWidth: 0 }}
                          className="w-full rounded-2xl border border-slate-200/90 bg-white p-5 space-y-3 shadow-2xs"
                        >
                          <h4 className="text-base font-bold text-slate-950">
                            Upgrade Active Store Plan
                          </h4>
                          <p className="text-sm text-slate-600 leading-relaxed">
                            Complete payment to immediately apply{" "}
                            <span className="font-semibold text-slate-950">
                              {currentPlan?.name}
                            </span>{" "}
                            quotas across your existing outlets and registers.
                          </p>
                          {error && (
                            <div className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-xs font-medium text-rose-700">
                              {error}
                            </div>
                          )}
                        </div>
                      )}

                      {/* RIGHT: COMPLETE SELECTION SUMMARY */}
                      <div className="w-full lg:w-[375px] shrink-0 rounded-2xl border border-slate-200/90 bg-white p-4 sm:p-5 flex flex-col justify-between gap-3 shadow-2xs">
                        <div className="space-y-2.5">
                          <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
                            <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-800">
                              <ShieldCheck size={15} className="text-sky-600" />
                              Your Selected Setup
                            </span>
                            <span className="rounded bg-sky-50 border border-sky-200 px-2 py-0.5 text-[10px] font-bold text-sky-700">
                              {isYearly ? "Annual" : "Monthly"}
                            </span>
                          </div>

                          {/* 1. Plan */}
                          <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 px-3 py-2.5 flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                                1. Plan
                              </span>
                              <p className="text-xs font-bold text-slate-950">
                                {currentPlan?.name}
                              </p>
                              {currentPlan && (
                                <p className="text-[10px] text-slate-500 mt-0.5">
                                  {formatPlanQuota(currentPlan.maxBranches)} Br ·{" "}
                                  {formatPlanQuota(currentPlan.maxPOS)} POS ·{" "}
                                  {formatPlanQuota(currentPlan.maxUsers)} Users
                                </p>
                              )}
                            </div>
                            <div className="text-right shrink-0">
                              <button
                                type="button"
                                onClick={() => setStep(1)}
                                className="inline-flex items-center gap-1 text-[10px] font-semibold text-sky-700 hover:underline cursor-pointer"
                              >
                                <Pencil size={9} /> Edit
                              </button>
                              <p className="font-mono text-xs font-bold text-slate-950 tabular-nums mt-0.5">
                                {getCurrencySymbol()}{planPrice.toLocaleString()}
                              </p>
                            </div>
                          </div>

                          {/* 2. Business Type */}
                          {isNewWorkspace && (
                            <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 px-3 py-2.5 flex items-center justify-between gap-2">
                              <div className="flex items-center gap-2.5 min-w-0">
                                <span
                                  className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br ${selectedCategoryVisual.iconGradient} text-white shadow-xs`}
                                >
                                  <SelectedCategoryIcon size={14} />
                                </span>
                                <div className="min-w-0">
                                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block leading-none">
                                    2. Business Type
                                  </span>
                                  <p className="text-xs font-bold text-slate-950 truncate mt-0.5">
                                    {selectedCategory.name}
                                  </p>
                                </div>
                              </div>
                              <button
                                type="button"
                                onClick={() => setStep(2)}
                                className="inline-flex items-center gap-1 text-[10px] font-semibold text-sky-700 hover:underline shrink-0 cursor-pointer"
                              >
                                <Pencil size={9} /> Edit
                              </button>
                            </div>
                          )}

                          {/* 3. Add-Ons */}
                          {isNewWorkspace && (
                            <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 px-3 py-2.5 space-y-1.5">
                              <div className="flex items-center justify-between">
                                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                                  3. Add-Ons ({selectedAddonObjects.length})
                                </span>
                                <button
                                  type="button"
                                  onClick={() => setStep(3)}
                                  className="inline-flex items-center gap-1 text-[10px] font-semibold text-sky-700 hover:underline cursor-pointer"
                                >
                                  <Pencil size={9} />{" "}
                                  {selectedAddonObjects.length > 0 ? "Edit" : "Add"}
                                </button>
                              </div>
                              {selectedAddonObjects.length === 0 ? (
                                <p className="text-[11px] text-slate-500">
                                  None selected (core plan included)
                                </p>
                              ) : (
                                <div className="flex flex-wrap gap-1.5">
                                  {selectedAddonObjects.map((addon) => (
                                    <span
                                      key={addon.code}
                                      className="inline-flex items-center gap-1 rounded-md border border-sky-200 bg-white px-2 py-0.5 text-[10px] font-semibold text-slate-800"
                                    >
                                      <span className="truncate max-w-[140px]">
                                        {addon.name}
                                      </span>
                                      <span className="font-mono text-sky-700">
                                        +{getCurrencySymbol()}
                                        {(isYearly
                                          ? addon.yearlyPrice
                                          : addon.monthlyPrice
                                        ).toLocaleString()}
                                      </span>
                                    </span>
                                  ))}
                                </div>
                              )}
                            </div>
                          )}
                        </div>

                        <div className="border-t border-slate-200 pt-3 space-y-2">
                          <div className="flex items-baseline justify-between">
                            <div>
                              <span className="block text-xs font-bold text-slate-800">
                                {activationMode === "trial" && isNewWorkspace
                                  ? "Due Today"
                                  : "Total Payable"}
                              </span>
                              <span className="text-[10px] text-slate-500">
                                {activationMode === "trial" && isNewWorkspace
                                  ? `Then ${getCurrencySymbol()}${totalDue.toLocaleString()}/${
                                      isYearly ? "yr" : "mo"
                                    }`
                                  : `Billed ${isYearly ? "annually" : "monthly"}`}
                              </span>
                            </div>
                            <span
                              className={`font-mono text-2xl font-extrabold tabular-nums ${
                                activationMode === "trial" && isNewWorkspace
                                  ? "text-emerald-600"
                                  : "text-slate-950"
                              }`}
                            >
                              {getCurrencySymbol()}
                              {activationMode === "trial" && isNewWorkspace
                                ? "0"
                                : totalDue.toLocaleString()}
                            </span>
                          </div>

                          <div className="flex items-center justify-between text-[10px] text-slate-500 pt-1 border-t border-slate-100">
                            <span className="inline-flex items-center gap-1">
                              <Lock size={10} className="text-slate-400" />
                              SSLCommerz · bKash · Nagad · Cards
                            </span>
                            <Link
                              href="/login"
                              className="font-semibold text-sky-700 hover:underline"
                            >
                              Sign In
                            </Link>
                          </div>
                        </div>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            )}
          </div>

          {/* ═══════════════════════════════════════════════════════════════ */}
          {/* COMPACT FIXED BOTTOM WIZARD FOOTER                              */}
          {/* ═══════════════════════════════════════════════════════════════ */}
          {!trialSuccess && !upgradeSuccess && (
            <div className="border-t border-slate-200/90 bg-white px-5 sm:px-6 py-3 shrink-0 flex flex-wrap items-center justify-between gap-3">
              <div>
                {step > 1 ? (
                  <button
                    type="button"
                    onClick={handleBack}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs sm:text-sm font-semibold text-slate-700 hover:border-sky-300 hover:bg-sky-50 hover:text-sky-700 transition-colors cursor-pointer"
                  >
                    <ArrowLeft size={14} />
                    <span>Back</span>
                  </button>
                ) : (
                  <span className="hidden sm:inline-flex items-center gap-1.5 text-xs text-slate-500">
                    <ShieldCheck size={14} className="text-emerald-600" />
                    Instant cloud provisioning · Cancel anytime
                  </span>
                )}
              </div>

              <div className="flex items-center gap-3.5 ml-auto">
                <div className="text-right">
                  <p className="text-[11px] text-slate-500 leading-none">
                    {currentPlan?.name}
                    {isNewWorkspace ? ` · ${selectedCategory.shortName}` : ""}
                    {isNewWorkspace && selectedAddons.length > 0
                      ? ` · +${selectedAddons.length}`
                      : ""}
                  </p>
                  <p className="font-mono text-sm sm:text-base font-extrabold text-slate-950 tabular-nums mt-0.5 leading-none">
                    {getCurrencySymbol()}{totalDue.toLocaleString()}
                    <span className="text-[11px] font-medium text-slate-500">
                      /{isYearly ? "yr" : "mo"}
                    </span>
                  </p>
                </div>

                {step === 3 && selectedAddons.length === 0 && (
                  <button
                    type="button"
                    onClick={() => setStep(4)}
                    className="text-xs font-semibold text-slate-500 hover:text-sky-700 transition-colors cursor-pointer"
                  >
                    Skip
                  </button>
                )}

                <button
                  type="button"
                  disabled={isProvisioning}
                  onClick={handleNextOrSubmit}
                  className="inline-flex items-center gap-2 rounded-lg bg-gradient-to-r from-[#0B4F8A] to-[#0284C7] hover:from-[#094173] hover:to-[#0369A1] disabled:opacity-60 px-5 py-2.5 text-xs sm:text-sm font-semibold text-white shadow-md shadow-sky-600/20 transition-all cursor-pointer"
                >
                  {step === 1 ? (
                    <>
                      <span>
                        {isNewWorkspace ? "Next: Business Type" : "Next: Payment"}
                      </span>
                      <ArrowRight size={14} />
                    </>
                  ) : step === 2 ? (
                    <>
                      <span>Next: Add-Ons</span>
                      <ArrowRight size={14} />
                    </>
                  ) : step === 3 ? (
                    <>
                      <span>Next: Review &amp; Pay</span>
                      <ArrowRight size={14} />
                    </>
                  ) : workspaceAction === "upgrade" ? (
                    <>
                      <Crown size={14} />
                      <span>Pay {getCurrencySymbol()}{totalDue.toLocaleString()} &amp; Upgrade</span>
                    </>
                  ) : activationMode === "pay" ? (
                    <>
                      <CreditCard size={14} />
                      <span>
                        {isProvisioning
                          ? "Activating..."
                          : `Pay ${getCurrencySymbol()}${totalDue.toLocaleString()} & Activate`}
                      </span>
                    </>
                  ) : (
                    <>
                      <Send size={13} />
                      <span>
                        {isProvisioning
                          ? "Submitting..."
                          : `Start ${trialDays}-Day Free Trial`}
                      </span>
                    </>
                  )}
                </button>
              </div>
            </div>
          )}
        </motion.div>
      </div>

      <SslPaymentModal
        open={showSslModal}
        onClose={() => setShowSslModal(false)}
        amount={totalDue}
        orderId={sslOrderId}
        customerName={
          workspaceAction === "upgrade" && user
            ? user.name || user.email
            : formik.values.name ||
              formik.values.businessName ||
              "New Merchant"
        }
        customerEmail={
          workspaceAction === "upgrade" && user
            ? user.email
            : formik.values.email || "merchant@salepay.io"
        }
        customerPhone={formik.values.phone || "01700000000"}
        onSuccess={handlePaymentSuccess}
      />
    </>
  );
}
