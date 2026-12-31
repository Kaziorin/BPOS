import type { Metadata } from "next";
import { Noto_Sans_Bengali } from "next/font/google";
import { AuthProvider } from "@/lib/auth";
import { ThemeProvider } from "@/components/theme/ThemeProvider";
import { I18nProvider } from "@/lib/i18n";
import { CookieConsentBanner } from "@/components/compliance/CookieConsentBanner";
import { siteConfig } from "@/config/site";
import "./globals.css";

const notoSansBengali = Noto_Sans_Bengali({
  subsets: ["bengali", "latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-bengali",
  display: "swap",
});

const BASE_PATH = process.env.NEXT_PUBLIC_BASE_PATH || "";

export const metadata: Metadata = {
  title: siteConfig.name,
  description: siteConfig.description,
  other: {
    google: "notranslate",
  },
  icons: {
    icon: [
      { url: `${BASE_PATH}/favicon.ico?v=2`, sizes: "any" },
      { url: `${BASE_PATH}/icons/icon-192.png?v=2`, sizes: "192x192", type: "image/png" },
    ],
    apple: `${BASE_PATH}/icons/icon-192.png?v=2`,
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" translate="no" className={`notranslate h-full antialiased ${notoSansBengali.variable}`} suppressHydrationWarning>
      <body
        className="min-h-full flex flex-col bg-background text-foreground"
        suppressHydrationWarning
      >
        <I18nProvider>
          <ThemeProvider>
            <AuthProvider>
              {children}
              <CookieConsentBanner />
            </AuthProvider>
          </ThemeProvider>
        </I18nProvider>
      </body>
    </html>
  );
}

