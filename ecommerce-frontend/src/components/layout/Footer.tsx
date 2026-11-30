"use client";

import React from "react";
import Link from "next/link";
import {
  Phone,
  Mail,
  MapPin,
  Facebook,
  Instagram,
  MessageCircle,
  Youtube,
  ArrowUpRight,
  ShieldCheck,
} from "lucide-react";
import { useStoreConfig } from "@/context/StoreConfigContext";
import { useTheme } from "@/context/ThemeContext";
import { useI18n } from "@/context/I18nContext";
import { MEDIA_BASE_URL } from "@/lib/api";

const SHOP_LINKS = [
  { label: "All Products", href: "/products" },
  { label: "New Arrivals", href: "/products?sort=newest" },
  { label: "Popular Items", href: "/products?sort=popular" },
  { label: "Shopping Cart", href: "/cart" },
];

const DEFAULT_INFO_LINKS = [
  { label: "Home", href: "/" },
  { label: "About Us", href: "/about" },
  { label: "Contact Us", href: "/contact" },
  { label: "Track Order", href: "/track-order" },
  { label: "Checkout", href: "/checkout" },
];

function PaymentLogos() {
  return (
    <div className="flex items-center gap-2 flex-wrap">
      {/* bKash */}
      <div
        title="bKash"
        aria-label="bKash"
        className="h-8 px-2.5 rounded-lg bg-white border border-stone-200 shadow-xs inline-flex items-center justify-center select-none"
      >
        <img
          src="/logos/bkash.png"
          alt="bKash"
          className="h-5 w-auto object-contain"
        />
      </div>

      {/* Nagad */}
      <div
        title="Nagad"
        aria-label="Nagad"
        className="h-8 px-2.5 rounded-lg bg-white border border-stone-200 shadow-xs inline-flex items-center justify-center select-none"
      >
        <img
          src="/logos/nagad.png"
          alt="Nagad"
          className="h-5 w-auto object-contain"
        />
      </div>

      {/* Rocket */}
      <div
        title="Rocket"
        aria-label="Rocket"
        className="h-8 px-2.5 rounded-lg bg-white border border-stone-200 shadow-xs inline-flex items-center justify-center select-none"
      >
        <img
          src="/logos/rocket.png"
          alt="Rocket"
          className="h-5 w-auto object-contain"
        />
      </div>

      {/* VISA & Mastercard (Logos Only) */}
      <div
        title="Visa / Mastercard"
        aria-label="Visa and Mastercard"
        className="h-8 px-2.5 rounded-lg bg-white border border-stone-200 shadow-xs inline-flex items-center gap-2 select-none"
      >
        <svg viewBox="0 0 42 14" className="w-9 h-3.5 shrink-0" aria-hidden="true">
          <text x="0" y="12" fontSize="13" fontWeight="900" fontStyle="italic" fill="#1A1F71" fontFamily="sans-serif">VISA</text>
        </svg>
        <svg viewBox="0 0 28 18" className="w-6 h-4 shrink-0" aria-hidden="true">
          <circle cx="10" cy="9" r="7" fill="#EB001B" />
          <circle cx="18" cy="9" r="7" fill="#F79E1B" fillOpacity="0.9" />
        </svg>
      </div>

      {/* Cash on Delivery */}
      <div
        title="Cash on Delivery"
        className="h-8 px-2.5 rounded-lg bg-emerald-50 border border-emerald-200 shadow-xs inline-flex items-center gap-1.5 select-none"
      >
        <svg viewBox="0 0 24 24" className="w-4 h-4 shrink-0" aria-hidden="true">
          <rect x="2" y="6" width="20" height="12" rx="2.5" fill="#059669" />
          <circle cx="12" cy="12" r="3" fill="#ECFDF5" />
        </svg>
        <span className="text-[11px] font-bold text-emerald-800">COD</span>
      </div>
    </div>
  );
}

export default function Footer() {
  const { config, storeName } = useStoreConfig();
  const { theme } = useTheme();
  const { t } = useI18n();

  const rawBrand = theme.headerLogoText;
  const brandName = rawBrand && rawBrand !== "ShopEase" ? rawBrand : storeName || "SalePay";
  const aboutText =
    theme.footerAboutText ||
    config?.tenant?.tagline ||
    `Shop authentic essentials with live store inventory, transparent pricing, and reliable home delivery from ${brandName}.`;

  const phone = config?.tenant?.phone || theme.footerPhone || "+880 1700-000000";
  const email = config?.tenant?.email || theme.footerEmail || "support@salepay.com";
  const address = config?.tenant?.address || theme.footerAddress || "Dhaka, Bangladesh";
  const copyright =
    theme.footerCopyright || `© ${new Date().getFullYear()} ${brandName}. All rights reserved.`;

  const rawLogo = (theme.headerLogo || "").trim();
  const resolvedLogo = rawLogo
    ? rawLogo.startsWith("/")
      ? `${MEDIA_BASE_URL}${rawLogo}`
      : rawLogo
    : "/logos/salepay-logo-blue.png";

  const infoLinks =
    Array.isArray(theme.navMenus) && theme.navMenus.length > 0
      ? theme.navMenus
          .filter((m) => m.enabled !== false && m.label?.trim() && m.href?.trim())
          .slice(0, 6)
          .map((m) => ({ label: m.label, href: m.href }))
      : DEFAULT_INFO_LINKS;

  const socialItems = [
    theme.footerFacebook && {
      href: theme.footerFacebook,
      label: "Facebook",
      icon: Facebook,
      cls: "bg-[#1877F2]/15 border-[#1877F2]/30 text-[#60A5FA] hover:bg-[#1877F2] hover:border-[#1877F2]",
    },
    theme.footerInstagram && {
      href: theme.footerInstagram,
      label: "Instagram",
      icon: Instagram,
      cls: "bg-pink-500/15 border-pink-500/30 text-pink-400 hover:bg-gradient-to-tr hover:from-amber-500 hover:via-pink-600 hover:to-purple-600",
    },
    theme.footerWhatsapp && {
      href: `https://wa.me/${theme.footerWhatsapp.replace(/[^0-9]/g, "")}`,
      label: "WhatsApp",
      icon: MessageCircle,
      cls: "bg-[#25D366]/15 border-[#25D366]/30 text-[#4ADE80] hover:bg-[#25D366] hover:border-[#25D366]",
    },
    theme.footerYoutube && {
      href: theme.footerYoutube,
      label: "YouTube",
      icon: Youtube,
      cls: "bg-red-500/15 border-red-500/30 text-red-400 hover:bg-red-600 hover:border-red-600",
    },
  ].filter(Boolean) as Array<{
    href: string;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    cls: string;
  }>;

  return (
    <footer className="relative overflow-hidden bg-gradient-to-b from-[#1C1917] to-[#141210] text-stone-300 border-t-2 border-orange-500">
      {/* Warm Ambient Top Accent */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-28 left-1/2 -translate-x-1/2 w-[780px] h-52 rounded-full bg-gradient-to-r from-orange-600/15 via-amber-500/10 to-rose-500/15 blur-3xl"
      />

      {/* Main Footer Grid */}
      <div className="relative z-10 max-w-[1720px] 2xl:max-w-[1800px] mx-auto px-4 sm:px-6 md:px-8 xl:px-12 py-12 sm:py-14">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-10 lg:gap-8">
          {/* Brand Column (Logo Only, No Background or Border) */}
          <div className="md:col-span-5 space-y-4">
            <div>
              <img
                src={resolvedLogo}
                alt={brandName}
                className="h-10 max-w-[170px] object-contain"
              />
            </div>

            <p className="text-xs sm:text-[13px] !text-stone-400 leading-relaxed max-w-md">
              {aboutText}
            </p>

            {address && (
              <div className="flex items-center gap-2.5 text-xs !text-stone-300 pt-1">
                <span className="w-7 h-7 rounded-lg bg-orange-600/15 border border-orange-500/30 text-orange-400 flex items-center justify-center shrink-0">
                  <MapPin className="w-3.5 h-3.5" />
                </span>
                <span>{address}</span>
              </div>
            )}

            {socialItems.length > 0 && (
              <div className="flex items-center gap-2.5 pt-2">
                {socialItems.map(({ href, label, icon: Icon, cls }) => (
                  <a
                    key={label}
                    href={href}
                    target="_blank"
                    rel="noopener noreferrer"
                    title={label}
                    aria-label={label}
                    className={`w-9 h-9 rounded-full border hover:!text-white flex items-center justify-center transition-all ${cls}`}
                  >
                    <Icon className="w-4 h-4" />
                  </a>
                ))}
              </div>
            )}
          </div>

          {/* Shop Links */}
          <div className="md:col-span-2">
            <h4 className="text-xs font-bold uppercase tracking-wider !text-white mb-4">
              {t("navbar.shop")}
            </h4>
            <ul className="space-y-2.5 text-xs sm:text-[13px]">
              {SHOP_LINKS.map((item) => (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    className="!text-stone-400 hover:!text-orange-400 transition-colors inline-flex items-center gap-1"
                  >
                    <span>{item.label}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Information Links */}
          <div className="md:col-span-2">
            <h4 className="text-xs font-bold uppercase tracking-wider !text-white mb-4">
              {t("footer.quickLinks")}
            </h4>
            <ul className="space-y-2.5 text-xs sm:text-[13px]">
              {infoLinks.map((item) => (
                <li key={`${item.href}-${item.label}`}>
                  <Link
                    href={item.href}
                    className="!text-stone-400 hover:!text-orange-400 transition-colors inline-flex items-center gap-1"
                  >
                    <span>{item.label}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Contact & Payments */}
          <div className="md:col-span-3 space-y-5">
            <div>
              <h4 className="text-xs font-bold uppercase tracking-wider !text-white mb-4">
                {t("footer.customerService")}
              </h4>
              <ul className="space-y-3 text-xs sm:text-[13px]">
                {phone && (
                  <li className="flex items-center gap-2.5 !text-stone-300">
                    <span className="w-7 h-7 rounded-lg bg-orange-600/15 border border-orange-500/30 text-orange-400 flex items-center justify-center shrink-0">
                      <Phone className="w-3.5 h-3.5" />
                    </span>
                    <a href={`tel:${phone}`} className="hover:!text-orange-400 transition-colors">
                      {phone}
                    </a>
                  </li>
                )}
                {email && (
                  <li className="flex items-center gap-2.5 !text-stone-300">
                    <span className="w-7 h-7 rounded-lg bg-sky-500/15 border border-sky-500/30 text-sky-400 flex items-center justify-center shrink-0">
                      <Mail className="w-3.5 h-3.5" />
                    </span>
                    <a href={`mailto:${email}`} className="hover:!text-orange-400 transition-colors truncate">
                      {email}
                    </a>
                  </li>
                )}
              </ul>
            </div>

            {theme.footerShowPaymentIcons !== false && (
              <div className="pt-4 border-t border-stone-800/90">
                <span className="text-[11px] font-semibold uppercase tracking-wider !text-stone-400 flex items-center gap-1.5 mb-2.5">
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
                  <span>We Accept</span>
                </span>
                <PaymentLogos />
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Bottom Legal Bar */}
      <div className="relative z-10 border-t border-stone-800/90 bg-black/30">
        <div className="max-w-[1720px] 2xl:max-w-[1800px] mx-auto px-4 sm:px-6 md:px-8 xl:px-12 py-5 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs !text-stone-400">
          <p>{copyright}</p>
          <div className="flex items-center gap-4">
            <Link
              href="/products"
              className="inline-flex items-center gap-1 !text-orange-400 hover:!text-orange-300 font-medium transition-colors"
            >
              <span>Browse Store</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </Link>
            <span className="text-stone-700">&bull;</span>
            <span className="text-[11px]">
              Powered by <strong className="!text-orange-400 font-semibold">SalePay</strong>
            </span>
          </div>
        </div>
      </div>
    </footer>
  );
}
