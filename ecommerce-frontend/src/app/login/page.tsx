"use client";

import React, { useEffect, useState, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import {
  User,
  Lock,
  Mail,
  Phone,
  LogIn,
  Eye,
  EyeOff,
  CheckCircle2,
  Truck,
  ShoppingBag,
  ArrowRight,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { useStoreConfig } from "@/context/StoreConfigContext";
import { useTheme } from "@/context/ThemeContext";
import { storeAssetUrl } from "@/lib/assets";
import toast from "react-hot-toast";

function LoginContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const explicitRedirect = searchParams.get("redirect");

  const { customer, adminUser, isAdmin, isLoading: authLoading, login, register } = useAuth();
  const { storeName } = useStoreConfig();
  const { theme } = useTheme();

  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);

  // Role-based redirect once authenticated
  useEffect(() => {
    if (authLoading) return;
    if (adminUser && isAdmin) {
      const adminTarget =
        explicitRedirect && !explicitRedirect.startsWith("/account")
          ? explicitRedirect
          : "/admin";
      router.replace(adminTarget);
    } else if (customer) {
      router.replace(explicitRedirect || "/");
    }
  }, [customer, adminUser, isAdmin, authLoading, explicitRedirect, router]);

  if (authLoading || (adminUser && isAdmin) || customer) {
    return (
      <div className="min-h-screen bg-[#FAF8F5] flex items-center justify-center text-sm font-medium text-stone-500">
        Redirecting...
      </div>
    );
  }

  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!identifier.trim() || !password) {
      toast.error("Please enter your email or phone and password");
      return;
    }
    setLoading(true);
    await login(identifier.trim(), password);
    setLoading(false);
  };

  const handleSignUp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !phone.trim() || !password) {
      toast.error("Please fill in all required fields");
      return;
    }
    setLoading(true);
    await register({
      name: name.trim(),
      phone: phone.trim(),
      email: email.trim() || undefined,
      password,
    });
    setLoading(false);
  };

  const activeStore = storeName || "SalePay";
  const colorfulLogo = storeAssetUrl(theme.headerLogo || "/logos/salepay-logo-blue.png");

  return (
    <div className="min-h-screen bg-[#FAF8F5] flex items-center justify-center px-4 sm:px-6 md:px-8 py-10 sm:py-14">
      <div className="w-full max-w-4xl bg-white rounded-3xl border border-orange-200/80 shadow-[0_24px_60px_-20px_rgba(234,88,12,0.16)] overflow-hidden grid grid-cols-1 lg:grid-cols-12">
        {/* Left Brand Panel */}
        <div className="hidden lg:flex lg:col-span-5 bg-[#1C1917] text-white p-9 flex-col justify-between relative overflow-hidden">
          <div className="absolute -top-24 -right-24 w-60 h-60 rounded-full bg-orange-600/20 blur-3xl pointer-events-none" />
          <div className="absolute -bottom-24 -left-24 w-60 h-60 rounded-full bg-amber-500/10 blur-3xl pointer-events-none" />

          <div className="relative space-y-6">
            <Link
              href="/"
              className="inline-flex items-center bg-white px-3 py-1.5 rounded-lg shadow-xs hover:opacity-95 transition-opacity"
              title="Go to Home"
            >
              <img
                src={colorfulLogo}
                alt={activeStore}
                className="h-8 w-auto object-contain max-w-[155px]"
              />
            </Link>

            <div className="space-y-2 pt-2">
              <h1 className="text-2xl font-bold tracking-tight leading-snug text-white">
                Shop Smarter, <span className="text-orange-400">Checkout Faster.</span>
              </h1>
              <p className="text-xs leading-relaxed text-stone-400">
                Access your orders, saved cart, and store services in one place.
              </p>
            </div>
          </div>

          <ul className="relative space-y-3 pt-6 border-t border-white/10 text-xs text-stone-300">
            <li className="flex items-center gap-3">
              <span className="w-8 h-8 rounded-xl bg-white/5 border border-white/10 text-orange-400 inline-flex items-center justify-center shrink-0">
                <Truck className="w-4 h-4" />
              </span>
              <span className="font-medium">Fast city delivery &amp; live tracking</span>
            </li>
            <li className="flex items-center gap-3">
              <span className="w-8 h-8 rounded-xl bg-white/5 border border-white/10 text-orange-400 inline-flex items-center justify-center shrink-0">
                <ShoppingBag className="w-4 h-4" />
              </span>
              <span className="font-medium">Synced cart &amp; effortless reorders</span>
            </li>
            <li className="flex items-center gap-3">
              <span className="w-8 h-8 rounded-xl bg-white/5 border border-white/10 text-orange-400 inline-flex items-center justify-center shrink-0">
                <CheckCircle2 className="w-4 h-4" />
              </span>
              <span className="font-medium">100% authentic store inventory</span>
            </li>
          </ul>
        </div>

        {/* Right Form Panel */}
        <div className="lg:col-span-7 p-6 sm:p-10 md:p-11 flex flex-col justify-center bg-white">
          <div className="max-w-sm w-full mx-auto space-y-6">
            {/* Mobile-only Clickable Logo */}
            <div className="lg:hidden">
              <Link href="/" className="inline-flex items-center" title="Go to Home">
                <img
                  src={colorfulLogo}
                  alt={activeStore}
                  className="h-9 w-auto object-contain max-w-[160px]"
                />
              </Link>
            </div>

            {/* Heading */}
            <h2 className="text-2xl font-bold tracking-tight !text-orange-600 text-center">
              {mode === "signin" ? "Sign In" : "Sign Up"}
            </h2>

            {/* Unified Sign In Form (Role-wise redirect) */}
            {mode === "signin" ? (
              <form onSubmit={handleSignIn} className="space-y-4">
                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold !text-stone-700">
                    Email or Phone Number
                  </label>
                  <div className="relative">
                    <User className="w-4 h-4 text-stone-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="text"
                      value={identifier}
                      onChange={(e) => setIdentifier(e.target.value)}
                      placeholder="you@example.com or 01700000000"
                      className="w-full h-11 pl-10 pr-3.5 rounded-xl bg-[#FAF8F5] border border-orange-200/80 text-xs sm:text-sm !text-stone-900 placeholder:text-stone-400 focus:bg-white focus:outline-hidden focus:border-orange-500 transition-colors"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold !text-stone-700">Password</label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-stone-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type={showPassword ? "text" : "password"}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Enter your password"
                      className="w-full h-11 pl-10 pr-10 rounded-xl bg-[#FAF8F5] border border-orange-200/80 text-xs sm:text-sm !text-stone-900 placeholder:text-stone-400 focus:bg-white focus:outline-hidden focus:border-orange-500 transition-colors"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-stone-400 hover:text-stone-700 cursor-pointer"
                      aria-label={showPassword ? "Hide password" : "Show password"}
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full h-11 rounded-xl bg-orange-600 hover:bg-orange-700 !text-white font-semibold text-xs sm:text-sm inline-flex items-center justify-center gap-2 shadow-sm shadow-orange-600/20 transition-colors disabled:opacity-50 cursor-pointer"
                >
                  <LogIn className="w-4 h-4" />
                  <span>{loading ? "Signing in..." : "Sign In"}</span>
                </button>
              </form>
            ) : (
              /* Customer-only Sign Up Form */
              <form onSubmit={handleSignUp} className="space-y-3.5">
                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold !text-stone-700">Full Name *</label>
                  <div className="relative">
                    <User className="w-4 h-4 text-stone-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="text"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Your full name"
                      className="w-full h-11 pl-10 pr-3.5 rounded-xl bg-[#FAF8F5] border border-orange-200/80 text-xs sm:text-sm !text-stone-900 placeholder:text-stone-400 focus:bg-white focus:outline-hidden focus:border-orange-500 transition-colors"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold !text-stone-700">Phone Number *</label>
                  <div className="relative">
                    <Phone className="w-4 h-4 text-stone-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="tel"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="017XXXXXXXX"
                      className="w-full h-11 pl-10 pr-3.5 rounded-xl bg-[#FAF8F5] border border-orange-200/80 text-xs sm:text-sm !text-stone-900 placeholder:text-stone-400 focus:bg-white focus:outline-hidden focus:border-orange-500 transition-colors"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold !text-stone-700">
                    Email <span className="!text-stone-400 font-normal">(Optional)</span>
                  </label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-stone-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@example.com"
                      className="w-full h-11 pl-10 pr-3.5 rounded-xl bg-[#FAF8F5] border border-orange-200/80 text-xs sm:text-sm !text-stone-900 placeholder:text-stone-400 focus:bg-white focus:outline-hidden focus:border-orange-500 transition-colors"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold !text-stone-700">Password *</label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-stone-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type={showPassword ? "text" : "password"}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Create a strong password"
                      className="w-full h-11 pl-10 pr-10 rounded-xl bg-[#FAF8F5] border border-orange-200/80 text-xs sm:text-sm !text-stone-900 placeholder:text-stone-400 focus:bg-white focus:outline-hidden focus:border-orange-500 transition-colors"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-stone-400 hover:text-stone-700 cursor-pointer"
                      aria-label={showPassword ? "Hide password" : "Show password"}
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full h-11 rounded-xl bg-orange-600 hover:bg-orange-700 !text-white font-semibold text-xs sm:text-sm inline-flex items-center justify-center gap-2 shadow-sm shadow-orange-600/20 transition-colors disabled:opacity-50 cursor-pointer"
                >
                  <span>{loading ? "Creating account..." : "Sign Up"}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </form>
            )}

            {/* Mode Switch Footer (Sign In <-> Sign Up) */}
            <div className="pt-4 border-t border-orange-100 text-center text-xs sm:text-sm !text-stone-600">
              {mode === "signin" ? (
                <>
                  Don&apos;t have an account?{" "}
                  <button
                    type="button"
                    onClick={() => setMode("signup")}
                    className="font-semibold text-orange-600 hover:underline cursor-pointer"
                  >
                    Sign Up
                  </button>
                </>
              ) : (
                <>
                  Already have an account?{" "}
                  <button
                    type="button"
                    onClick={() => setMode("signin")}
                    className="font-semibold text-orange-600 hover:underline cursor-pointer"
                  >
                    Sign In
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#FAF8F5] flex items-center justify-center text-sm text-stone-500">
          Loading sign in...
        </div>
      }
    >
      <LoginContent />
    </Suspense>
  );
}
