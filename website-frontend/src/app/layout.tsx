import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import { WebsiteProvider } from "@/context/WebsiteContext";
import WebsiteShell from "@/components/layout/WebsiteShell";

const inter = Inter({ subsets: ["latin"] });

const BASE_PATH = process.env.NEXT_PUBLIC_BASE_PATH || "";

export const metadata: Metadata = {
  title: "SalePay | Dynamic Promotional Business Website",
  description: "Industry-tailored dynamic promotional website with live showcase & Admin CMS.",
  icons: {
    icon: [
      { url: `${BASE_PATH}/favicon.ico?v=2`, sizes: "any" },
      { url: `${BASE_PATH}/icon.png?v=2`, type: "image/png" },
    ],
    apple: `${BASE_PATH}/icon.png?v=2`,
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className="h-full">
      <body className={`${inter.className} min-h-full antialiased`} suppressHydrationWarning>
        <WebsiteProvider>
          <WebsiteShell>{children}</WebsiteShell>
        </WebsiteProvider>
      </body>
    </html>
  );
}
