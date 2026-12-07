import type { Metadata } from "next";
import { Inter, Hind_Siliguri } from "next/font/google";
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
const hindSiliguri = Hind_Siliguri({
  subsets: ["bengali", "latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-bengali",
  display: "swap",
});

const BASE_PATH = process.env.NEXT_PUBLIC_BASE_PATH || "";

export const metadata: Metadata = {
  title: "SalePay | Dynamic Omnichannel Business Website",
  description: "Industry-tailored dynamic website with real-time stock sync, online ordering & custom branding.",
  icons: {
    icon: [
      { url: `${BASE_PATH}/favicon.ico?v=2`, sizes: "any" },
      { url: `${BASE_PATH}/icon.png?v=2`, type: "image/png" },
    ],
    apple: `${BASE_PATH}/icon.png?v=2`,
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className={`h-full ${hindSiliguri.variable}`} suppressHydrationWarning>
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
