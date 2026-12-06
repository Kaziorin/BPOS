"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Sparkles, Sliders, LayoutTemplate, Store, LogOut, ShieldAlert } from "lucide-react";
import { useAuth } from "@/context/AuthContext";

export default function AdminBar() {
  const { isAdmin, adminUser, logout } = useAuth();
  const pathname = usePathname();

  if (!isAdmin || pathname === "/setup" || pathname.startsWith("/admin")) return null;

  return (
    <div className="bg-slate-950 text-slate-300 border-b border-slate-800 px-4 py-2 z-50 sticky top-0">
      <div className="max-w-[1720px] 2xl:max-w-[1800px] mx-auto flex items-center justify-between text-xs">
        <div className="flex items-center gap-2.5">
          <span className="w-2 h-2 rounded-full bg-emerald-500" />
          <span className="bg-slate-800 text-slate-200 border border-slate-700 px-2 py-0.5 rounded text-[10px] font-medium tracking-wide">
            Admin mode
          </span>
          <span className="hidden md:inline text-slate-400">
            Logged in as <strong className="text-slate-200 font-semibold">{adminUser?.name || adminUser?.email}</strong>
          </span>
        </div>

        <div className="flex items-center gap-2.5">
          <Link
            href="/setup"
            className="inline-flex items-center gap-1.5 px-3 py-1 rounded-md bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-700 text-xs font-medium transition-colors"
          >
            <Sliders className="w-3 h-3" />
            <span>Customize store</span>
          </Link>

          <button
            type="button"
            onClick={logout}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md hover:bg-slate-800 text-slate-400 hover:text-slate-200 transition-colors"
          >
            <LogOut className="w-3 h-3" />
            <span>Logout</span>
          </button>
        </div>
      </div>
    </div>
  );
}
