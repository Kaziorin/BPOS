"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  LayoutDashboard,
  ClipboardList,
  Users,
  MessageSquare,
  Settings,
  Sliders,
  Store,
  ExternalLink,
  LogOut,
  Menu,
  X,
  RefreshCw,
  Loader2,
  Star,
  BarChart3,
  Package,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { useStoreConfig } from "@/context/StoreConfigContext";
import { useTheme } from "@/context/ThemeContext";
import { LanguageToggle, useI18n } from "@/context/I18nContext";
import { getTenantSlug } from "@/lib/api";
import { getPosAppUrl, storeAssetUrl } from "@/lib/assets";

interface AdminShellProps {
  title: string;
  tenantName?: string;
  tenantSlug?: string;
  counts?: {
    orders?: number;
    products?: number;
    customers?: number;
    inquiries?: number;
  };
  loading?: boolean;
  onRefresh?: () => void;
  children: React.ReactNode;
}

export default function AdminShell({
  title,
  tenantName,
  tenantSlug,
  counts,
  loading,
  onRefresh,
  children,
}: AdminShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const { adminUser, isAdmin, isLoading: authLoading, logout } = useAuth();
  const { storeName } = useStoreConfig();
  const { theme } = useTheme();
  const { t } = useI18n();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [navigatingTo, setNavigatingTo] = useState<string | null>(null);
  const [posAppUrl, setPosAppUrl] = useState<string>(() => getPosAppUrl());

  useEffect(() => {
    setPosAppUrl(getPosAppUrl());
  }, []);

  useEffect(() => {
    setNavigatingTo(null);
  }, [pathname]);

  useEffect(() => {
    const routes = ["/admin", "/admin/orders", "/admin/customers", "/admin/inquiries", "/admin/reviews", "/admin/reports", "/admin/settings", "/setup"];
    routes.forEach((r) => {
      if (r !== pathname) router.prefetch(r);
    });
  }, [pathname, router]);

  useEffect(() => {
    if (authLoading) return;
    if (!adminUser || !isAdmin) {
      router.replace(`/login?redirect=${encodeURIComponent(pathname || "/admin")}`);
    }
  }, [adminUser, isAdmin, authLoading, pathname, router]);

  if (authLoading || (!adminUser && !isAdmin)) {
    return (
      <div className="min-h-screen bg-[#FAF8F5] flex items-center justify-center text-sm text-stone-500">
        Loading admin panel...
      </div>
    );
  }

  const activeStore = tenantName || storeName || "SalePay";
  const activeSlug = tenantSlug || getTenantSlug();
  const logoSrc = storeAssetUrl(theme.headerLogo || "/logos/salepay-logo-blue.png");

  const navLinks: Array<{
    href: string;
    label: string;
    icon: React.ReactNode;
    badge?: number;
    external?: boolean;
  }> = [
    { href: "/admin", label: "Dashboard", icon: <LayoutDashboard className="w-4 h-4" /> },
    {
      href: "/admin/orders",
      label: "Online Orders",
      icon: <ClipboardList className="w-4 h-4" />,
      badge: counts?.orders,
    },
    {
      href: `${posAppUrl}/products${activeSlug ? `?store=${encodeURIComponent(activeSlug)}` : ""}`,
      label: "Product List",
      icon: <Package className="w-4 h-4" />,
      external: true,
    },
    {
      href: "/admin/customers",
      label: "Users",
      icon: <Users className="w-4 h-4" />,
      badge: counts?.customers,
    },
    {
      href: "/admin/inquiries",
      label: "Inquiries",
      icon: <MessageSquare className="w-4 h-4" />,
      badge: counts?.inquiries,
    },
    {
      href: "/admin/reviews",
      label: "Reviews",
      icon: <Star className="w-4 h-4" />,
    },
    {
      href: "/admin/reports",
      label: "Reports",
      icon: <BarChart3 className="w-4 h-4" />,
    },
    { href: "/admin/settings", label: "Store Settings", icon: <Settings className="w-4 h-4" /> },
  ];

  const renderSidebar = () => (
    <div className="flex flex-col h-full bg-[#1C1917] text-stone-200">
      <div className="h-16 px-5 border-b border-stone-800 flex items-center justify-between shrink-0">
        <Link href="/" className="inline-flex items-center bg-white px-2.5 py-1 rounded-lg">
          <img src={logoSrc} alt={activeStore} className="h-7 w-auto object-contain max-w-[130px]" />
        </Link>
        <button
          type="button"
          onClick={() => setSidebarOpen(false)}
          className="lg:hidden p-1.5 rounded-lg text-stone-400 hover:bg-stone-800"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <nav className="flex-1 p-3.5 space-y-1 overflow-y-auto">
        <p className="px-3 pb-1.5 text-[10px] font-semibold uppercase tracking-wider text-stone-500">
          {t("admin.sectionTitle")}
        </p>
        {navLinks.map((item) => {
          if (item.external) {
            return (
              <a
                key={item.label}
                href={item.href}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => setSidebarOpen(false)}
                className="w-full px-3.5 py-2.5 rounded-xl text-xs sm:text-sm font-medium flex items-center justify-between transition-colors text-stone-300 hover:bg-stone-800/80 hover:text-white"
              >
                <span className="inline-flex items-center gap-2.5">
                  {item.icon}
                  <span>{t(`admin.${item.label}`, item.label)}</span>
                </span>
                <ExternalLink className="w-3.5 h-3.5 opacity-60" />
              </a>
            );
          }
          const active = pathname === item.href;
          const isPending = navigatingTo === item.href;
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => {
                setSidebarOpen(false);
                if (item.href !== pathname) setNavigatingTo(item.href);
              }}
              className={`w-full px-3.5 py-2.5 rounded-xl text-xs sm:text-sm font-medium flex items-center justify-between transition-colors ${
                active || isPending
                  ? "bg-orange-600 text-white shadow-sm"
                  : "text-stone-300 hover:bg-stone-800/80 hover:text-white"
              }`}
            >
              <span className="inline-flex items-center gap-2.5">
                {item.icon}
                <span>{t(`admin.${item.label}`, item.label)}</span>
              </span>
              {isPending && <Loader2 className="w-3.5 h-3.5 animate-spin opacity-90" />}
            </Link>
          );
        })}

        <div className="pt-4 mt-4 border-t border-stone-800 space-y-1.5">
          <p className="px-3 pb-1 text-[10px] font-semibold uppercase tracking-wider text-stone-500">
            Builder &amp; POS
          </p>
          <Link
            href="/setup"
            onClick={() => {
              setSidebarOpen(false);
              if (pathname !== "/setup") setNavigatingTo("/setup");
            }}
            className="w-full px-3.5 py-2.5 rounded-xl text-xs sm:text-sm font-medium flex items-center justify-between text-orange-300 bg-orange-600/10 border border-orange-500/20 hover:bg-orange-600 hover:text-white transition-colors"
          >
            <span className="inline-flex items-center gap-2.5">
              <Sliders className="w-4 h-4" />
              <span>Visual Builder</span>
            </span>
            {navigatingTo === "/setup" ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <ExternalLink className="w-3.5 h-3.5 opacity-80" />
            )}
          </Link>

          <a
            href={`${posAppUrl}/dashboard`}
            target="_blank"
            rel="noopener noreferrer"
            className="w-full px-3.5 py-2.5 rounded-xl text-xs sm:text-sm font-medium flex items-center justify-between text-stone-300 hover:bg-stone-800/80 hover:text-white transition-colors"
          >
            <span className="inline-flex items-center gap-2.5">
              <Store className="w-4 h-4 text-emerald-400" />
              <span>{t("admin.Back to POS")}</span>
            </span>
            <ExternalLink className="w-3.5 h-3.5 opacity-70" />
          </a>
        </div>
      </nav>

      <div className="p-3.5 border-t border-stone-800 space-y-2 shrink-0">
        <div className="px-3 py-2 rounded-xl bg-stone-900/80 border border-stone-800">
          <p className="text-xs font-semibold text-white truncate">{adminUser?.name}</p>
          <p className="text-[11px] text-stone-400 truncate">{adminUser?.email}</p>
        </div>
        <button
          type="button"
          onClick={() => {
            logout();
            router.push("/login");
          }}
          className="w-full px-3.5 py-2 rounded-xl text-xs font-semibold text-rose-400 hover:bg-rose-500/10 flex items-center gap-2 transition-colors cursor-pointer"
        >
          <LogOut className="w-4 h-4" />
          <span>{t("admin.Logout")}</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#FAF8F5] flex">
      <aside className="hidden lg:block w-64 shrink-0 sticky top-0 h-screen">
        {renderSidebar()}
      </aside>

      {sidebarOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-black/50" onClick={() => setSidebarOpen(false)} />
          <div className="relative z-10 w-64 max-w-[80vw] h-full">{renderSidebar()}</div>
        </div>
      )}

      <div className="flex-1 min-w-0 flex flex-col">
        <header className="h-16 bg-white border-b border-orange-200/80 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4 sticky top-0 z-30">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden p-2 rounded-lg border border-orange-200 text-stone-700 hover:bg-orange-50"
            >
              <Menu className="w-4 h-4" />
            </button>
            <h1 className="text-base sm:text-lg font-bold !text-stone-800">{title}</h1>
          </div>

          <div className="flex items-center gap-2.5">
            <LanguageToggle />
            {onRefresh && (
              <button
                type="button"
                onClick={onRefresh}
                className="h-9 px-3 rounded-xl bg-[#FAF5EE] hover:bg-[#FFF1E0] border border-orange-200 text-xs font-semibold text-orange-700 inline-flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
                <span className="hidden sm:inline">Refresh</span>
              </button>
            )}
            <Link
              href="/setup"
              className="h-9 px-3.5 rounded-xl bg-orange-600 hover:bg-orange-700 !text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors"
            >
              <Sliders className="w-3.5 h-3.5" />
              <span>Visual Builder</span>
            </Link>
            <Link
              href="/"
              className="h-9 px-3.5 rounded-xl bg-white hover:bg-stone-50 border border-stone-200 text-xs font-semibold !text-stone-700 inline-flex items-center gap-1.5 transition-colors"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">View Store</span>
            </Link>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 space-y-6">{children}</main>

        <footer className="bg-white border-t border-orange-200/70 px-6 py-3.5 flex flex-wrap items-center justify-between gap-2 text-xs !text-stone-500">
          <span>{activeStore} Online Store Admin</span>
          <span>POS Synced &middot; Powered by SalePay</span>
        </footer>
      </div>
    </div>
  );
}
