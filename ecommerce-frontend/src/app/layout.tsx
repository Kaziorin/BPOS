import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import { StoreConfigProvider } from "@/context/StoreConfigContext";
import { ThemeProvider } from "@/context/ThemeContext";
import { CartProvider } from "@/context/CartContext";
import { WishlistProvider } from "@/context/WishlistContext";
import { AuthProvider } from "@/context/AuthContext";
import { I18nProvider } from "@/context/I18nContext";
import StoreLayoutShell from "@/components/layout/StoreLayoutShell";
import { Toaster } from "react-hot-toast";

const inter = Inter({ subsets: ["latin"] });

export const metadata: Metadata = {
  title: "SalePay | Dynamic Omnichannel Business Website",
  description: "Industry-tailored dynamic website with real-time stock sync, online ordering & custom branding.",
  icons: {
    icon: "/favicon.ico",
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className="h-full" suppressHydrationWarning>
      <body
        suppressHydrationWarning
        className={`${inter.className} min-h-full flex flex-col bg-slate-50 text-slate-900 antialiased`}
      >
        <I18nProvider>
          <ThemeProvider>
            <StoreConfigProvider>
              <AuthProvider>
                <CartProvider>
                  <WishlistProvider>
                    <Toaster position="top-right" toastOptions={{ duration: 3000 }} />
                    <StoreLayoutShell>{children}</StoreLayoutShell>
                  </WishlistProvider>
                </CartProvider>
              </AuthProvider>
            </StoreConfigProvider>
          </ThemeProvider>
        </I18nProvider>
      </body>
    </html>
  );
}
