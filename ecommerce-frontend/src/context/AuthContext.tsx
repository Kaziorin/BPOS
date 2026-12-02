"use client";

import React, { createContext, useContext, useEffect, useState } from "react";
import axios from "axios";
import { StorefrontAPI } from "@/lib/api";
import toast from "react-hot-toast";

export interface CustomerUser {
  id: string;
  name: string;
  phone: string;
  email?: string;
  role?: string;
}

export interface AdminUser {
  id: string;
  name: string;
  email: string;
  role: string;
  roleName?: string;
  isSuperAdmin?: boolean;
  branchId?: string;
  tenantId?: string;
}

interface AuthContextType {
  customer: CustomerUser | null;
  adminUser: AdminUser | null;
  token: string | null;
  isAdmin: boolean;
  isLoading: boolean;
  login: (ident: string, pass: string) => Promise<boolean>;
  loginAdmin: (email: string, pass: string) => Promise<boolean>;
  register: (data: { name: string; phone: string; email?: string; password: string }) => Promise<boolean>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

function hasEcommerceEntitlement(user: any, subscription: any): boolean {
  const email = String(user?.email || "").trim().toLowerCase();
  const roleLower = String(user?.roleName || user?.role || "").trim().toLowerCase();
  if (
    user?.isSuperAdmin ||
    email === "admin@gmail.com" ||
    roleLower === "super admin" ||
    roleLower === "superadmin" ||
    roleLower === "super administrator" ||
    roleLower === "system admin"
  ) {
    return true;
  }
  const statusUpper = String(subscription?.status || "").trim().toUpperCase();
  const isActive =
    !subscription?.isExpired &&
    (statusUpper === "ACTIVE" || statusUpper === "TRIAL" || statusUpper === "TRIALING");
  if (!isActive) return false;
  const mods = new Set(
    (subscription?.enabledModules || []).map((m: string) => String(m).trim().toLowerCase())
  );
  return (
    mods.has("ecommerce") ||
    mods.has("website_builder") ||
    mods.has("ecommerce_sync") ||
    mods.has("website_module")
  );
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [customer, setCustomer] = useState<CustomerUser | null>(null);
  const [adminUser, setAdminUser] = useState<AdminUser | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let active = true;
    const initAuth = async () => {
      try {
        // Check customer session
        const savedCustomerToken = localStorage.getItem("customer_token");
        const savedCustomerUser = localStorage.getItem("customer_user");
        if (savedCustomerToken && savedCustomerUser) {
          setToken(savedCustomerToken);
          setCustomer(JSON.parse(savedCustomerUser));
        }

        const backendUrl =
          process.env.NEXT_PUBLIC_API_URL?.replace(/\/api\/v1\/storefront\/?$/, "") ||
          "http://127.0.0.1:4000";

        // Check SSO token passed via URL hash from POS Admin (:3000)
        const hash = typeof window !== "undefined" ? window.location.hash : "";
        const hashParams = new URLSearchParams(hash.startsWith("#") ? hash.slice(1) : hash);
        const ssoToken = hashParams.get("sso_token");
        if (ssoToken) {
          hashParams.delete("sso_token");
          const remainingHash = hashParams.toString();
          const cleanUrl =
            window.location.pathname +
            window.location.search +
            (remainingHash ? `#${remainingHash}` : "");
          window.history.replaceState(null, "", cleanUrl);

          try {
            const res = await axios.get(`${backendUrl}/api/auth/me`, {
              headers: { Authorization: `Bearer ${ssoToken}` },
            });
            const payload = res.data?.data || res.data;
            const meUser = payload?.user;
            if (meUser && hasEcommerceEntitlement(meUser, payload?.subscription)) {
              const userObj: AdminUser = {
                id: meUser.id,
                name: meUser.name || meUser.email,
                email: meUser.email,
                role: meUser.roleName || meUser.role || "ADMIN",
                roleName: meUser.roleName,
                isSuperAdmin: Boolean(meUser.isSuperAdmin),
                branchId: meUser.branchId,
                tenantId: meUser.tenantId,
              };
              localStorage.setItem("modernpos_token", ssoToken);
              localStorage.setItem("modernpos_user", JSON.stringify(userObj));
              if (active) setAdminUser(userObj);
              return;
            }
          } catch (err) {
            console.error("SSO token verification failed:", err);
          }
        }

        // Check admin session (from POS or Ecommerce Admin login)
        const savedAdminToken = localStorage.getItem("modernpos_token");
        const savedAdminUser = localStorage.getItem("modernpos_user");
        if (savedAdminToken && savedAdminUser) {
          const parsedAdmin = JSON.parse(savedAdminUser);
          if (active) setAdminUser(parsedAdmin);
          axios
            .get(`${backendUrl}/api/auth/me`, {
              headers: { Authorization: `Bearer ${savedAdminToken}` },
            })
            .then((res) => {
              const payload = res.data?.data || res.data;
              if (!hasEcommerceEntitlement(payload?.user || parsedAdmin, payload?.subscription)) {
                if (active) setAdminUser(null);
                localStorage.removeItem("modernpos_token");
                localStorage.removeItem("modernpos_user");
              }
            })
            .catch(() => {
              // Keep session on transient network error
            });
        }
      } catch (e) {
        console.error(e);
      } finally {
        if (active) setIsLoading(false);
      }
    };

    initAuth();
    return () => {
      active = false;
    };
  }, []);

  const attemptAdminLogin = async (
    email: string,
    pass: string,
    silentError = false
  ): Promise<"OK" | "NO_SUB" | "FAILED"> => {
    try {
      const backendUrl =
        process.env.NEXT_PUBLIC_API_URL?.replace(/\/api\/v1\/storefront\/?$/, "") ||
        "http://127.0.0.1:4000";
      const res = await axios.post(`${backendUrl}/api/auth/login`, {
        email,
        password: pass,
      });

      if (res.data?.token && res.data?.user) {
        if (!hasEcommerceEntitlement(res.data.user, res.data.subscription)) {
          toast.error("You have not subscribed to E-Commerce, so you do not have access.");
          return "NO_SUB";
        }
        const userObj: AdminUser = {
          id: res.data.user.id,
          name: res.data.user.name || res.data.user.email,
          email: res.data.user.email,
          role: res.data.user.roleName || res.data.user.role || "ADMIN",
          branchId: res.data.user.branchId,
          tenantId: res.data.user.tenantId,
        };
        setAdminUser(userObj);
        localStorage.setItem("modernpos_token", res.data.token);
        localStorage.setItem("modernpos_user", JSON.stringify(userObj));
        toast.success(`Welcome Admin / Owner: ${userObj.name}! Setup mode unlocked.`);
        return "OK";
      }
      return "FAILED";
    } catch (e: any) {
      if (!silentError) {
        toast.error(e.response?.data?.detail || e.response?.data?.error || "Admin login failed");
      }
      return "FAILED";
    }
  };

  const login = async (ident: string, pass: string) => {
    // 1. If it looks like an admin email, also try POS admin auth
    if (ident.includes("@")) {
      const adminStatus = await attemptAdminLogin(ident, pass, true);
      if (adminStatus === "OK") return true;
      if (adminStatus === "NO_SUB") return false;
    }

    // 2. Customer login
    try {
      const res = await StorefrontAPI.login(ident, pass);
      if (res.token && res.customer) {
        setToken(res.token);
        setCustomer(res.customer);
        localStorage.setItem("customer_token", res.token);
        localStorage.setItem("customer_user", JSON.stringify(res.customer));
        toast.success(`Welcome back, ${res.customer.name}!`);
        return true;
      }
      return false;
    } catch (e: any) {
      toast.error(e.response?.data?.message || "Invalid credentials");
      return false;
    }
  };

  const loginAdmin = async (email: string, pass: string) => {
    const status = await attemptAdminLogin(email, pass, false);
    return status === "OK";
  };

  const register = async (data: { name: string; phone: string; email?: string; password: string }) => {
    try {
      const res = await StorefrontAPI.register(data);
      if (res.token && res.customer) {
        setToken(res.token);
        setCustomer(res.customer);
        localStorage.setItem("customer_token", res.token);
        localStorage.setItem("customer_user", JSON.stringify(res.customer));
        toast.success("Account created successfully!");
        return true;
      }
      return false;
    } catch (e: any) {
      toast.error(e.response?.data?.message || "Registration failed");
      return false;
    }
  };

  const logout = () => {
    setToken(null);
    setCustomer(null);
    setAdminUser(null);
    localStorage.removeItem("customer_token");
    localStorage.removeItem("customer_user");
    localStorage.removeItem("modernpos_token");
    localStorage.removeItem("modernpos_user");
    toast.success("Logged out successfully");
  };

  const isAdmin = Boolean(
    adminUser &&
      (adminUser.isSuperAdmin ||
        adminUser.email?.toLowerCase() === "admin@gmail.com" ||
        adminUser.role === "SUPER_ADMIN" ||
        adminUser.role === "ADMIN" ||
        adminUser.role === "OWNER" ||
        adminUser.role === "MANAGER" ||
        adminUser.role?.toLowerCase().includes("admin") ||
        adminUser.role?.toLowerCase().includes("owner") ||
        adminUser.roleName?.toLowerCase().includes("admin") ||
        adminUser.roleName?.toLowerCase().includes("owner"))
  );

  return (
    <AuthContext.Provider
      value={{
        customer,
        adminUser,
        token,
        isAdmin,
        isLoading,
        login,
        loginAdmin,
        register,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}
