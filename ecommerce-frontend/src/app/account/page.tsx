"use client";

import React, { useEffect, useState, Suspense } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  User,
  MapPin,
  ClipboardList,
  Phone,
  Mail,
  Plus,
  Trash2,
  CheckCircle2,
  Package,
  ArrowRight,
  Save,
  Lock,
  Eye,
  EyeOff,
  Home,
  Briefcase,
  X,
  Calendar,
  Download,
} from "lucide-react";
import { StorefrontAPI } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import { useStoreConfig } from "@/context/StoreConfigContext";
import { downloadOrderInvoice } from "@/lib/invoice";
import FormInput from "@/components/ui/FormInput";
import ActionButton from "@/components/ui/ActionButton";
import toast from "react-hot-toast";
import { getActiveIntlLocale, getCurrencySymbol } from "@/lib/format";

type AccountTab = "profile" | "address" | "orders";

interface SavedAddress {
  id: string;
  label: string;
  recipientName: string;
  phone: string;
  district: string;
  street: string;
  isDefault?: boolean;
}

interface OrderRecord {
  id: string;
  orderNo: string;
  status: string;
  total: number;
  createdAt?: string;
  items?: Array<{
    id: string;
    productName?: string;
    qtyOrdered?: number;
    unitPrice?: number;
    lineTotal?: number;
  }>;
}

function AccountContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const tabParam = searchParams.get("tab") as AccountTab | null;

  const { customer, adminUser, isLoading: authLoading } = useAuth();
  const { storeName } = useStoreConfig();
  const [activeTab, setActiveTab] = useState<AccountTab>(
    tabParam && ["profile", "address", "orders"].includes(tabParam) ? tabParam : "profile"
  );

  const [loading, setLoading] = useState(true);
  const [savingProfile, setSavingProfile] = useState(false);
  const [savingAddress, setSavingAddress] = useState(false);

  // Profile fields
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPasswords, setShowPasswords] = useState(false);

  // Address fields
  const [addresses, setAddresses] = useState<SavedAddress[]>([]);
  const [showAddAddress, setShowAddAddress] = useState(false);
  const [addrLabel, setAddrLabel] = useState("Home");
  const [addrRecipient, setAddrRecipient] = useState("");
  const [addrPhone, setAddrPhone] = useState("");
  const [addrDistrict, setAddrDistrict] = useState("Dhaka City");
  const [addrStreet, setAddrStreet] = useState("");

  // Order history
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [cancelWindowMinutes, setCancelWindowMinutes] = useState<number>(15);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [cancellingOrderId, setCancellingOrderId] = useState<string | null>(null);

  useEffect(() => {
    if (!orders.some((o) => (o.status || "").toUpperCase() === "PENDING")) return;
    const timer = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [orders]);

  const getRemainingCancelSeconds = (createdAt?: string) => {
    if (!createdAt || cancelWindowMinutes <= 0) return 0;
    const createdMs = new Date(createdAt).getTime();
    if (Number.isNaN(createdMs)) return 0;
    return Math.max(0, Math.floor((createdMs + cancelWindowMinutes * 60 * 1000 - nowMs) / 1000));
  };

  const formatCountdown = (totalSeconds: number) => {
    const mins = Math.floor(totalSeconds / 60);
    const secs = totalSeconds % 60;
    return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
  };

  const handleCancelOrder = async (orderId: string) => {
    setCancellingOrderId(orderId);
    try {
      await StorefrontAPI.cancelOrder(orderId);
      setOrders((prev) =>
        prev.map((o) => (o.id === orderId ? { ...o, status: "CANCELLED" } : o))
      );
      toast.success("Order cancelled");
    } catch (err: any) {
      toast.error(err?.response?.data?.detail || "Could not cancel order");
    } finally {
      setCancellingOrderId(null);
    }
  };

  useEffect(() => {
    if (tabParam && ["profile", "address", "orders"].includes(tabParam)) {
      setActiveTab(tabParam);
    }
  }, [tabParam]);

  useEffect(() => {
    if (authLoading) return;
    if (!customer) {
      router.replace(adminUser ? "/admin" : "/login?redirect=/account");
      return;
    }

    setLoading(true);
    StorefrontAPI.getAccount()
      .then((data) => {
        const p = data?.profile;
        if (p) {
          setName(p.name || "");
          setPhone(p.phone || "");
          setEmail(p.email || "");
          setAddrRecipient((prev) => prev || p.name || "");
          setAddrPhone((prev) => prev || p.phone || "");
        }
        setAddresses(Array.isArray(data?.addresses) ? data.addresses : []);
        setOrders(Array.isArray(data?.orders) ? data.orders : []);
        if (typeof data?.cancelWindowMinutes === "number") {
          setCancelWindowMinutes(data.cancelWindowMinutes);
        }
      })
      .catch(() => {
        setName(customer.name || "");
        setPhone(customer.phone || "");
        setEmail(customer.email || "");
      })
      .finally(() => setLoading(false));
  }, [customer, adminUser, authLoading, router]);

  const switchTab = (next: AccountTab) => {
    setActiveTab(next);
    router.replace(`/account?tab=${next}`, { scroll: false });
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !phone.trim()) {
      toast.error("Name and phone number are required");
      return;
    }
    if (newPassword) {
      if (newPassword.length < 6) {
        toast.error("New password must be at least 6 characters");
        return;
      }
      if (newPassword !== confirmPassword) {
        toast.error("New passwords do not match");
        return;
      }
      if (!currentPassword) {
        toast.error("Please enter your current password");
        return;
      }
    }

    setSavingProfile(true);
    try {
      const updated = await StorefrontAPI.updateProfile({
        name: name.trim(),
        phone: phone.trim(),
        email: email.trim() || undefined,
        ...(newPassword ? { currentPassword, newPassword } : {}),
      });
      try {
        const raw = localStorage.getItem("customer_user");
        if (raw) {
          const parsed = JSON.parse(raw);
          localStorage.setItem(
            "customer_user",
            JSON.stringify({
              ...parsed,
              name: updated.name,
              phone: updated.phone,
              email: updated.email,
            })
          );
        }
      } catch {
        // ignore storage error
      }
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      toast.success(newPassword ? "Profile & password updated" : "Profile updated");
    } catch (err: any) {
      toast.error(err?.response?.data?.message || err?.response?.data?.error || "Failed to update profile");
    } finally {
      setSavingProfile(false);
    }
  };

  const handleAddAddress = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!addrStreet.trim() || !addrPhone.trim()) {
      toast.error("Please enter phone and street address");
      return;
    }
    const newAddr: SavedAddress = {
      id: `addr-${Date.now()}`,
      label: addrLabel.trim() || "Home",
      recipientName: addrRecipient.trim() || name || "Customer",
      phone: addrPhone.trim(),
      district: addrDistrict.trim() || "Dhaka City",
      street: addrStreet.trim(),
      isDefault: addresses.length === 0,
    };
    const nextList = [...addresses, newAddr];
    setSavingAddress(true);
    try {
      await StorefrontAPI.updateAddresses(nextList);
      setAddresses(nextList);
      setAddrStreet("");
      setShowAddAddress(false);
      toast.success("Address added");
    } catch {
      toast.error("Failed to save address");
    } finally {
      setSavingAddress(false);
    }
  };

  const handleDeleteAddress = async (id: string) => {
    const nextList = addresses.filter((a) => a.id !== id);
    if (nextList.length > 0 && !nextList.some((a) => a.isDefault)) {
      nextList[0] = { ...nextList[0], isDefault: true };
    }
    try {
      await StorefrontAPI.updateAddresses(nextList);
      setAddresses(nextList);
      toast.success("Address removed");
    } catch {
      toast.error("Failed to remove address");
    }
  };

  const handleSetDefault = async (id: string) => {
    const nextList = addresses.map((a) => ({ ...a, isDefault: a.id === id }));
    try {
      await StorefrontAPI.updateAddresses(nextList);
      setAddresses(nextList);
      toast.success("Default address updated");
    } catch {
      toast.error("Failed to update default address");
    }
  };

  if (authLoading || loading) {
    return (
      <div className="min-h-[70vh] bg-[#FAF8F5]">
        <div className="max-w-[1720px] 2xl:max-w-[1800px] mx-auto px-4 sm:px-6 md:px-8 xl:px-12 py-10 animate-pulse space-y-6">
          <div className="h-8 w-48 bg-orange-100/60 rounded-lg" />
          <div className="h-72 bg-orange-100/50 rounded-2xl" />
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-[75vh] bg-[#FAF8F5]">
      <div className="max-w-[1720px] 2xl:max-w-[1800px] mx-auto px-4 sm:px-6 md:px-8 xl:px-12 py-8 sm:py-10 space-y-6">
        {/* Clean Header (No Logout inside page) */}
        <div className="pb-4 border-b border-orange-200/70 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-2xl bg-orange-600 !text-white font-bold text-base flex items-center justify-center shadow-sm shadow-orange-600/20">
              {(name || customer?.name || "U").charAt(0).toUpperCase()}
            </div>
            <div>
              <h1 className="text-xl sm:text-2xl font-bold tracking-tight !text-stone-800">
                My <span className="text-orange-600">Account</span>
              </h1>
              <p className="text-xs !text-stone-500">
                {name || customer?.name} &middot; {phone || customer?.phone}
              </p>
            </div>
          </div>
        </div>

        {/* Layout: Sidebar + Content */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Sidebar Navigation */}
          <aside className="lg:col-span-3 bg-white rounded-2xl border border-orange-200/80 shadow-xs p-2.5 space-y-1">
            <button
              type="button"
              onClick={() => switchTab("profile")}
              className={`w-full px-3.5 py-2.5 rounded-xl text-xs sm:text-sm font-semibold flex items-center gap-2.5 transition-colors cursor-pointer ${
                activeTab === "profile"
                  ? "bg-[#FFF1E0] !text-orange-700"
                  : "!text-stone-700 hover:bg-[#FAF5EE]"
              }`}
            >
              <User className="w-4 h-4 text-orange-600" />
              <span>Profile</span>
            </button>

            <button
              type="button"
              onClick={() => switchTab("address")}
              className={`w-full px-3.5 py-2.5 rounded-xl text-xs sm:text-sm font-semibold flex items-center justify-between transition-colors cursor-pointer ${
                activeTab === "address"
                  ? "bg-[#FFF1E0] !text-orange-700"
                  : "!text-stone-700 hover:bg-[#FAF5EE]"
              }`}
            >
              <span className="inline-flex items-center gap-2.5">
                <MapPin className="w-4 h-4 text-orange-600" />
                <span>Addresses</span>
              </span>
              <span className="px-2 py-0.5 rounded-full bg-orange-600/10 text-orange-700 text-[11px] font-bold tabular-nums">
                {addresses.length}
              </span>
            </button>

            <button
              type="button"
              onClick={() => switchTab("orders")}
              className={`w-full px-3.5 py-2.5 rounded-xl text-xs sm:text-sm font-semibold flex items-center justify-between transition-colors cursor-pointer ${
                activeTab === "orders"
                  ? "bg-[#FFF1E0] !text-orange-700"
                  : "!text-stone-700 hover:bg-[#FAF5EE]"
              }`}
            >
              <span className="inline-flex items-center gap-2.5">
                <ClipboardList className="w-4 h-4 text-orange-600" />
                <span>Order History</span>
              </span>
              <span className="px-2 py-0.5 rounded-full bg-orange-600/10 text-orange-700 text-[11px] font-bold tabular-nums">
                {orders.length}
              </span>
            </button>
          </aside>

          {/* Main Content Panel */}
          <div className="lg:col-span-9">
            {/* PROFILE TAB (Edit Name, Phone, Email + Change Password) */}
            {activeTab === "profile" && (
              <form
                onSubmit={handleSaveProfile}
                className="bg-white rounded-2xl border border-orange-200/80 shadow-xs divide-y divide-orange-100 overflow-hidden"
              >
                <div className="p-5 sm:p-7 space-y-4">
                  <h2 className="text-base sm:text-lg font-bold !text-stone-800">
                    Profile Details
                  </h2>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <FormInput
                      id="profName"
                      label="Full Name *"
                      type="text"
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      leftIcon={<User className="w-4 h-4" />}
                    />
                    <FormInput
                      id="profPhone"
                      label="Phone Number *"
                      type="tel"
                      required
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      leftIcon={<Phone className="w-4 h-4" />}
                    />
                    <div className="sm:col-span-2">
                      <FormInput
                        id="profEmail"
                        label="Email Address"
                        type="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="you@example.com"
                        leftIcon={<Mail className="w-4 h-4" />}
                      />
                    </div>
                  </div>
                </div>

                {/* Change Password Section */}
                <div className="p-5 sm:p-7 space-y-4 bg-[#FAF8F5]/50">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-sm sm:text-base font-bold !text-stone-800 flex items-center gap-2">
                      <Lock className="w-4 h-4 text-orange-600" />
                      <span>Change Password</span>
                      <span className="text-xs font-normal !text-stone-500">(Optional)</span>
                    </h3>
                    <button
                      type="button"
                      onClick={() => setShowPasswords((v) => !v)}
                      className="text-xs font-semibold text-orange-600 hover:underline inline-flex items-center gap-1 cursor-pointer"
                    >
                      {showPasswords ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                      <span>{showPasswords ? "Hide" : "Show"}</span>
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <FormInput
                      id="currPw"
                      label="Current Password"
                      type={showPasswords ? "text" : "password"}
                      value={currentPassword}
                      onChange={(e) => setCurrentPassword(e.target.value)}
                      placeholder="Current password"
                      leftIcon={<Lock className="w-4 h-4" />}
                    />
                    <FormInput
                      id="newPw"
                      label="New Password"
                      type={showPasswords ? "text" : "password"}
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      placeholder="Min 6 characters"
                      leftIcon={<Lock className="w-4 h-4" />}
                    />
                    <FormInput
                      id="confPw"
                      label="Confirm New Password"
                      type={showPasswords ? "text" : "password"}
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Repeat new password"
                      leftIcon={<Lock className="w-4 h-4" />}
                    />
                  </div>
                </div>

                <div className="px-5 sm:px-7 py-4 bg-white flex justify-end">
                  <ActionButton type="submit" disabled={savingProfile}>
                    <Save className="w-4 h-4" />
                    <span>{savingProfile ? "Saving..." : "Save Profile"}</span>
                  </ActionButton>
                </div>
              </form>
            )}

            {/* ADDRESSES TAB (Clean Header + Collapsible Form + Modern Cards) */}
            {activeTab === "address" && (
              <div className="space-y-5">
                <div className="bg-white rounded-2xl border border-orange-200/80 shadow-xs p-5 sm:p-7 space-y-5">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <h2 className="text-base sm:text-lg font-bold !text-stone-800">
                      Delivery Addresses
                    </h2>
                    <ActionButton
                      type="button"
                      variant={showAddAddress ? "outline" : "primary"}
                      onClick={() => setShowAddAddress((v) => !v)}
                      className="!h-9 !px-4 !text-xs"
                    >
                      {showAddAddress ? <X className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
                      <span>{showAddAddress ? "Cancel" : "Add New Address"}</span>
                    </ActionButton>
                  </div>

                  {/* Collapsible Add Form */}
                  {showAddAddress && (
                    <form
                      onSubmit={handleAddAddress}
                      className="p-4 sm:p-5 rounded-2xl bg-[#FAF5EE] border border-orange-200/80 grid grid-cols-1 sm:grid-cols-2 gap-4"
                    >
                      <FormInput
                        id="addrLabel"
                        label="Label (Home / Office)"
                        type="text"
                        value={addrLabel}
                        onChange={(e) => setAddrLabel(e.target.value)}
                      />
                      <FormInput
                        id="addrRecipient"
                        label="Recipient Name"
                        type="text"
                        value={addrRecipient}
                        onChange={(e) => setAddrRecipient(e.target.value)}
                      />
                      <FormInput
                        id="addrPhone"
                        label="Contact Phone *"
                        type="tel"
                        required
                        value={addrPhone}
                        onChange={(e) => setAddrPhone(e.target.value)}
                      />
                      <FormInput
                        id="addrDistrict"
                        label="City / District"
                        type="text"
                        value={addrDistrict}
                        onChange={(e) => setAddrDistrict(e.target.value)}
                      />
                      <div className="sm:col-span-2">
                        <FormInput
                          id="addrStreet"
                          label="Street / House / Area *"
                          type="text"
                          required
                          placeholder="House 12, Road 5, Dhanmondi"
                          value={addrStreet}
                          onChange={(e) => setAddrStreet(e.target.value)}
                        />
                      </div>
                      <div className="sm:col-span-2 flex justify-end">
                        <ActionButton type="submit" disabled={savingAddress}>
                          <Save className="w-4 h-4" />
                          <span>{savingAddress ? "Saving..." : "Save Address"}</span>
                        </ActionButton>
                      </div>
                    </form>
                  )}

                  {addresses.length === 0 ? (
                    <div className="py-10 text-center rounded-2xl bg-[#FAF8F5] border border-dashed border-orange-200 space-y-2">
                      <MapPin className="w-8 h-8 text-orange-400 mx-auto" />
                      <p className="text-xs sm:text-sm font-medium !text-stone-600">
                        No saved delivery addresses yet.
                      </p>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {addresses.map((addr) => {
                        const isOffice = addr.label.toLowerCase().includes("office");
                        return (
                          <div
                            key={addr.id}
                            className={`p-4 rounded-2xl border transition-colors flex flex-col justify-between gap-3 ${
                              addr.isDefault
                                ? "bg-[#FFF7ED] border-orange-300"
                                : "bg-[#FAF8F5] border-orange-100 hover:border-orange-200"
                            }`}
                          >
                            <div className="space-y-2">
                              <div className="flex items-center justify-between gap-2">
                                <div className="flex items-center gap-2">
                                  <span className="w-7 h-7 rounded-lg bg-white border border-orange-200/80 text-orange-600 inline-flex items-center justify-center">
                                    {isOffice ? (
                                      <Briefcase className="w-3.5 h-3.5" />
                                    ) : (
                                      <Home className="w-3.5 h-3.5" />
                                    )}
                                  </span>
                                  <span className="text-xs font-bold !text-stone-800">{addr.label}</span>
                                </div>

                                {addr.isDefault && (
                                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-[11px] font-semibold text-emerald-700">
                                    <CheckCircle2 className="w-3 h-3" />
                                    <span>Default</span>
                                  </span>
                                )}
                              </div>

                              <div className="text-xs space-y-0.5">
                                <p className="font-semibold !text-stone-800">
                                  {addr.recipientName} &middot; {addr.phone}
                                </p>
                                <p className="!text-stone-600 leading-relaxed">
                                  {addr.street}, {addr.district}
                                </p>
                              </div>
                            </div>

                            <div className="pt-2.5 border-t border-orange-200/50 flex items-center justify-between gap-2 text-xs">
                              {!addr.isDefault ? (
                                <button
                                  type="button"
                                  onClick={() => handleSetDefault(addr.id)}
                                  className="font-semibold text-orange-600 hover:underline cursor-pointer"
                                >
                                  Set as Default
                                </button>
                              ) : (
                                <span className="text-[11px] !text-stone-500">Primary address</span>
                              )}

                              <button
                                type="button"
                                onClick={() => handleDeleteAddress(addr.id)}
                                className="p-1.5 rounded-lg text-stone-400 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                                title="Delete address"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* ORDER HISTORY TAB (Clean Structured Table + Mobile Cards) */}
            {activeTab === "orders" && (
              <div className="bg-white rounded-2xl border border-orange-200/80 shadow-xs overflow-hidden">
                <div className="px-5 sm:px-7 py-4 border-b border-orange-100 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <h2 className="text-base sm:text-lg font-bold !text-stone-800">
                      Order History
                    </h2>
                    <span className="px-2.5 py-0.5 rounded-full bg-[#FFF1E0] border border-orange-200 text-xs font-semibold text-orange-700 tabular-nums">
                      {orders.length}
                    </span>
                  </div>
                  <Link
                    href="/track-order"
                    className="text-xs font-semibold text-orange-600 hover:underline inline-flex items-center gap-1"
                  >
                    <span>Track by Order ID</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>

                {orders.length === 0 ? (
                  <div className="p-10 text-center space-y-3">
                    <Package className="w-10 h-10 text-orange-400 mx-auto" />
                    <p className="text-xs sm:text-sm !text-stone-600">
                      You haven&apos;t placed any orders yet.
                    </p>
                    <Link
                      href="/products"
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-orange-600 hover:bg-orange-700 !text-white text-xs font-semibold transition-colors"
                    >
                      <span>Start Shopping</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </Link>
                  </div>
                ) : (
                  <>
                    {/* Desktop Table */}
                    <div className="hidden md:block overflow-x-auto">
                      <table className="w-full text-left border-collapse">
                        <thead>
                          <tr className="bg-[#FAF5EE] border-b border-orange-100 text-[11px] font-semibold !text-stone-600">
                            <th className="py-3 pl-6 pr-4">Order ID</th>
                            <th className="py-3 px-4">Date</th>
                            <th className="py-3 px-4">Items</th>
                            <th className="py-3 px-4">Status</th>
                            <th className="py-3 px-4 text-right">Total</th>
                            <th className="py-3 pl-4 pr-6 text-right">Action</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-orange-100 text-xs">
                          {orders.map((ord) => {
                            const statusNorm = (ord.status || "processing").toUpperCase();
                            const badgeStyle =
                              statusNorm === "DELIVERED" || statusNorm === "COMPLETED" || statusNorm === "CONFIRMED"
                                ? "bg-emerald-50 border-emerald-200 text-emerald-700"
                                : statusNorm === "CANCELLED"
                                ? "bg-rose-50 border-rose-200 text-rose-700"
                                : "bg-[#FFF1E0] border-orange-200 text-orange-700";

                            const itemSummary =
                              ord.items && ord.items.length > 0
                                ? ord.items
                                    .map((it) => `${it.productName || "Item"} × ${it.qtyOrdered || 1}`)
                                    .join(", ")
                                : "Order items";

                            const remainingSeconds =
                              statusNorm === "PENDING" ? getRemainingCancelSeconds(ord.createdAt) : 0;

                            return (
                              <tr key={ord.id} className="hover:bg-[#FAF8F5]/80 transition-colors">
                                <td className="py-4 pl-6 pr-4 font-mono font-bold !text-stone-800 whitespace-nowrap">
                                  #{ord.orderNo}
                                </td>
                                <td className="py-4 px-4 !text-stone-500 whitespace-nowrap">
                                  {ord.createdAt
                                    ? new Date(ord.createdAt).toLocaleDateString(getActiveIntlLocale(), {
                                        month: "short",
                                        day: "numeric",
                                        year: "numeric",
                                      })
                                    : "Recent"}
                                </td>
                                <td className="py-4 px-4 !text-stone-700 max-w-xs truncate" title={itemSummary}>
                                  {itemSummary}
                                </td>
                                <td className="py-4 px-4 whitespace-nowrap">
                                  <div className="flex flex-col items-start gap-1">
                                    <span
                                      className={`px-2.5 py-0.5 rounded-full border text-[11px] font-semibold capitalize ${badgeStyle}`}
                                    >
                                      {(ord.status || "processing").toLowerCase().replace(/_/g, " ")}
                                    </span>
                                    {remainingSeconds > 0 && (
                                      <span className="text-[10px] font-semibold text-amber-700 tabular-nums">
                                        {formatCountdown(remainingSeconds)} left to cancel
                                      </span>
                                    )}
                                  </div>
                                </td>
                                <td className="py-4 px-4 text-right font-bold text-orange-600 tabular-nums whitespace-nowrap">
                                  {getCurrencySymbol()}{(ord.total || 0).toLocaleString()}
                                </td>
                                <td className="py-4 pl-4 pr-6 text-right whitespace-nowrap">
                                  <div className="inline-flex items-center gap-2">
                                    {remainingSeconds > 0 && (
                                      <button
                                        type="button"
                                        disabled={cancellingOrderId === ord.id}
                                        onClick={() => handleCancelOrder(ord.id)}
                                        className="px-2.5 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-600 border border-rose-200 hover:border-rose-600 text-xs font-semibold text-rose-700 hover:!text-white transition-colors disabled:opacity-50"
                                      >
                                        {cancellingOrderId === ord.id ? "Cancelling..." : "Cancel Order"}
                                      </button>
                                    )}
                                    <button
                                      type="button"
                                      onClick={() =>
                                        downloadOrderInvoice(
                                          {
                                            ...ord,
                                            customerName: name || customer?.name,
                                            customerPhone: phone || customer?.phone,
                                            customerEmail: email || customer?.email,
                                          },
                                          storeName
                                        )
                                      }
                                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-600 border border-emerald-200 hover:border-emerald-600 text-xs font-semibold text-emerald-700 hover:!text-white transition-colors cursor-pointer"
                                      title="Download Invoice"
                                    >
                                      <Download className="w-3 h-3" />
                                      <span>Invoice</span>
                                    </button>
                                    <Link
                                      href={`/track-order?orderNo=${encodeURIComponent(ord.orderNo)}`}
                                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#FAF5EE] hover:bg-orange-600 border border-orange-200 hover:border-orange-600 text-xs font-semibold text-orange-700 hover:!text-white transition-colors"
                                    >
                                      <span>Track</span>
                                      <ArrowRight className="w-3 h-3" />
                                    </Link>
                                  </div>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>

                    {/* Mobile Compact Cards */}
                    <div className="md:hidden divide-y divide-orange-100">
                      {orders.map((ord) => {
                        const statusNorm = (ord.status || "processing").toUpperCase();
                        const remainingSeconds =
                          statusNorm === "PENDING" ? getRemainingCancelSeconds(ord.createdAt) : 0;
                        return (
                        <div key={ord.id} className="p-4 space-y-2.5">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-mono text-xs font-bold !text-stone-800">
                              #{ord.orderNo}
                            </span>
                            <div className="flex items-center gap-2">
                              {remainingSeconds > 0 && (
                                <span className="text-[10px] font-semibold text-amber-700 tabular-nums">
                                  {formatCountdown(remainingSeconds)} left
                                </span>
                              )}
                              <span className="px-2.5 py-0.5 rounded-full bg-[#FFF1E0] border border-orange-200 text-[11px] font-semibold text-orange-700 capitalize">
                                {(ord.status || "processing").toLowerCase().replace(/_/g, " ")}
                              </span>
                            </div>
                          </div>
                          {ord.items && ord.items.length > 0 && (
                            <p className="text-xs !text-stone-600 truncate">
                              {ord.items
                                .map((it) => `${it.productName || "Item"} × ${it.qtyOrdered || 1}`)
                                .join(", ")}
                            </p>
                          )}
                          <div className="flex items-center justify-between gap-2 pt-1">
                            <span className="text-sm font-bold text-orange-600 tabular-nums">
                              {getCurrencySymbol()}{(ord.total || 0).toLocaleString()}
                            </span>
                            <div className="flex items-center gap-2">
                              {remainingSeconds > 0 && (
                                <button
                                  type="button"
                                  disabled={cancellingOrderId === ord.id}
                                  onClick={() => handleCancelOrder(ord.id)}
                                  className="px-2.5 py-1.5 rounded-lg bg-rose-50 border border-rose-200 text-xs font-semibold text-rose-700 disabled:opacity-50"
                                >
                                  {cancellingOrderId === ord.id ? "Cancelling..." : "Cancel"}
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() =>
                                  downloadOrderInvoice(
                                    {
                                      ...ord,
                                      customerName: name || customer?.name,
                                      customerPhone: phone || customer?.phone,
                                      customerEmail: email || customer?.email,
                                    },
                                    "Online Store"
                                  )
                                }
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-50 border border-emerald-200 text-xs font-semibold text-emerald-700"
                              >
                                <Download className="w-3 h-3" />
                                <span>Invoice</span>
                              </button>
                              <Link
                                href={`/track-order?orderNo=${encodeURIComponent(ord.orderNo)}`}
                                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#FAF5EE] border border-orange-200 text-xs font-semibold text-orange-700"
                              >
                                <span>Track</span>
                                <ArrowRight className="w-3 h-3" />
                              </Link>
                            </div>
                          </div>
                        </div>
                        );
                      })}
                    </div>
                  </>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export default function AccountPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-[60vh] bg-[#FAF8F5] flex items-center justify-center text-sm text-stone-500">
          Loading account...
        </div>
      }
    >
      <AccountContent />
    </Suspense>
  );
}
