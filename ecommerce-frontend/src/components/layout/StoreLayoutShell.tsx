"use client";

import React, { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import { Lock, LogOut } from "lucide-react";
import Navbar from "@/components/layout/Navbar";
import Footer from "@/components/layout/Footer";
import CartDrawer from "@/components/cart/CartDrawer";
import { useStoreConfig } from "@/context/StoreConfigContext";
import { useAuth } from "@/context/AuthContext";
import { useI18n } from "@/context/I18nContext";

import WhatsAppFloatingWidget from "@/components/common/WhatsAppFloatingWidget";

export default function StoreLayoutShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { config, loading, refreshConfig } = useStoreConfig();
  const { adminUser, customer, isLoading: authLoading, logout } = useAuth();
  const { t } = useI18n();
  const hideChrome = pathname === "/setup" || pathname === "/login" || pathname.startsWith("/admin");

  const sessionKey = `${adminUser?.tenantId || ""}:${customer?.id || ""}`;
  const prevSessionKeyRef = useRef<string | null>(null);
  useEffect(() => {
    if (authLoading) return;
    if (prevSessionKeyRef.current === null) {
      prevSessionKeyRef.current = sessionKey;
      if (sessionKey !== ":") {
        refreshConfig();
      }
      return;
    }
    if (prevSessionKeyRef.current !== sessionKey) {
      prevSessionKeyRef.current = sessionKey;
      refreshConfig();
    }
  }, [authLoading, sessionKey, refreshConfig]);

  const isSuperAdmin = Boolean(
    adminUser &&
      (adminUser.isSuperAdmin ||
        adminUser.email?.toLowerCase() === "admin@gmail.com" ||
        ["super admin", "superadmin", "super administrator", "system admin"].includes(
          String(adminUser.roleName || adminUser.role || "").toLowerCase()
        ))
  );

  const isLoggedIn = Boolean(adminUser || customer);
  const hasExplicitStoreParam =
    typeof window !== "undefined" &&
    Boolean(
      new URLSearchParams(window.location.search).get("store") ||
        new URLSearchParams(window.location.search).get("tenant")
    );

  if (
    !loading &&
    !authLoading &&
    pathname !== "/login" &&
    config &&
    config.ecommerceEnabled === false &&
    !isSuperAdmin &&
    (isLoggedIn || hasExplicitStoreParam)
  ) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 px-4">
        <div className="max-w-md w-full bg-white border border-slate-200 rounded-2xl p-8 text-center shadow-sm">
          <div className="mx-auto mb-4 w-12 h-12 rounded-full bg-amber-50 border border-amber-200 text-amber-600 flex items-center justify-center">
            <Lock className="w-6 h-6" />
          </div>
          <h1 className="text-lg font-extrabold text-slate-900">
            {t("lock.unavailableTitle")}
          </h1>
          <p className="mt-2 text-sm text-slate-600 leading-relaxed">
            {t("lock.unavailableDesc")}
          </p>
          {isLoggedIn && (
            <button
              type="button"
              onClick={() => logout()}
              className="mt-5 inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-bold text-slate-700 transition-colors cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Sign Out / Switch Account</span>
            </button>
          )}
        </div>
      </div>
    );
  }

  if (hideChrome) {
    return (
      <>
        <CartDrawer />
        {children}
      </>
    );
  }

  return (
    <>
      <Navbar />
      <CartDrawer />
      <main className="flex-1">{children}</main>
      <WhatsAppFloatingWidget />
      <Footer />
    </>
  );
}
