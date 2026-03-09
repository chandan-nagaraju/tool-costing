import { createContext, useCallback, useContext, useMemo, useState } from "react";
import { setCompanyId } from "../api";

const STORAGE_KEY = "erp_user";
const ADMIN_COMPANY_KEY = "erp_admin_company_id";

function getStoredUser() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const data = JSON.parse(raw);
    const user = data.user || data;
    const companyId = data.companyId ?? user?.companyId ?? 1;
    const isAdmin = !!(user?.isAdmin ?? data.isAdmin);
    const effectiveCompanyId = isAdmin
      ? (localStorage.getItem(ADMIN_COMPANY_KEY) || String(companyId))
      : String(companyId);
    setCompanyId(effectiveCompanyId);
    return user && (user.email || user.id) ? user : null;
  } catch {
    return null;
  }
}

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(getStoredUser);
  const [selectedCompanyId, setSelectedCompanyIdState] = useState(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return null;
      const data = JSON.parse(raw);
      const isAdmin = !!(data.user?.isAdmin ?? data.isAdmin);
      if (isAdmin && localStorage.getItem(ADMIN_COMPANY_KEY))
        return Number(localStorage.getItem(ADMIN_COMPANY_KEY));
      return data.companyId ?? data.user?.companyId ?? null;
    } catch {
      return null;
    }
  });

  const login = useCallback(async (email, password) => {
    if (!email?.trim()) return Promise.reject(new Error("Email is required"));
    const res = await fetch("/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: email.trim(), password: password ?? "" }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || "Login failed");
    const u = { ...data.user, companyId: data.companyId, isAdmin: !!data.isAdmin };
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ user: u, companyId: data.companyId, isAdmin: !!data.isAdmin })
    );
    const effectiveId = data.companyId ?? 1;
    if (data.isAdmin && localStorage.getItem(ADMIN_COMPANY_KEY)) {
      const saved = Number(localStorage.getItem(ADMIN_COMPANY_KEY));
      setCompanyId(saved);
      setSelectedCompanyIdState(saved);
    } else {
      setCompanyId(effectiveId);
      setSelectedCompanyIdState(effectiveId);
    }
    setUser(u);
    return u;
  }, []);

  const signup = useCallback(async (email, password, name) => {
    if (!email?.trim()) return Promise.reject(new Error("Email is required"));
    const res = await fetch("/api/auth/signup", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: email.trim(),
        password: password ?? "",
        name: (name || "").trim() || email.split("@")[0] || "User",
      }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || "Signup failed");
    const u = { ...data.user, companyId: data.companyId, isAdmin: !!data.isAdmin };
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ user: u, companyId: data.companyId, isAdmin: !!data.isAdmin })
    );
    setCompanyId(data.companyId);
    setSelectedCompanyIdState(data.companyId);
    setUser(u);
    return u;
  }, []);

  const logout = useCallback(() => {
    localStorage.removeItem(STORAGE_KEY);
    localStorage.removeItem(ADMIN_COMPANY_KEY);
    setCompanyId(1);
    setUser(null);
    setSelectedCompanyIdState(null);
  }, []);

  const setSelectedCompanyId = useCallback((companyId) => {
    const id = companyId == null ? 1 : Number(companyId);
    setCompanyId(id);
    setSelectedCompanyIdState(id);
    localStorage.setItem(ADMIN_COMPANY_KEY, String(id));
  }, []);

  const value = useMemo(
    () => ({
      user,
      login,
      signup,
      logout,
      isAuthenticated: !!user,
      isAdmin: !!user?.isAdmin,
      selectedCompanyId: selectedCompanyId ?? user?.companyId ?? 1,
      setSelectedCompanyId: user?.isAdmin ? setSelectedCompanyId : undefined,
    }),
    [user, login, signup, logout, selectedCompanyId, setSelectedCompanyId]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
