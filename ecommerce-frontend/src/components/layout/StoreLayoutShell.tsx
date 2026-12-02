"use client";

import React from "react";
import { usePathname } from "next/navigation";
import { Lock } from "lucide-react";
import Navbar from "@/components/layout/Navbar";
import Footer from "@/components/layout/Footer";
import CartDrawer from "@/components/cart/CartDrawer";
import { useStoreConfig } from "@/context/StoreConfigContext";
import { useAuth } from "@/context/AuthContext";
import { useI18n } from "@/context/I18nContext";

import WhatsAppFloatingWidget from "@/components/common/WhatsAppFloatingWidget";

export default function StoreLayoutShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { config, loading } = useStoreConfig();
  const { adminUser, isLoading: authLoading } = useAuth();
  const { t } = useI18n();
  const hideChrome = pathname === "/setup" || pathname === "/login" || pathname.startsWith("/admin");

  const isSuperAdmin = Boolean(
    adminUser &&
      (adminUser.isSuperAdmin ||
        adminUser.email?.toLowerCase() === "admin@gmail.com" ||
        ["super admin", "superadmin", "super administrator", "system admin"].includes(
          String(adminUser.roleName || adminUser.role || "").toLowerCase()
        ))
  );

  if (!loading && !authLoading && config && config.ecommerceEnabled === false && !isSuperAdmin) {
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
