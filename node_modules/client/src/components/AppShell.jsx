import { useEffect, useState } from "react";
import { NavLink, Outlet } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { apiGet } from "../api";
import AppFooter from "./AppFooter";

const navItems = [
  { to: "/app", end: true, label: "Dashboard" },
  { to: "/app/tool-quotation", end: false, label: "Tool Quotation" },
  { to: "/app/production", end: true, label: "Production" },
  { to: "/app/quality", end: true, label: "Quality" },
  { to: "/app/store", end: true, label: "Store" },
  { to: "/app/dispatch", end: true, label: "Dispatch" },
];

function MenuIcon({ open }) {
  return (
    <span className="app-shell__menu-icon" aria-hidden>
      {open ? (
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <line x1="18" y1="6" x2="6" y2="18" />
          <line x1="6" y1="6" x2="18" y2="18" />
        </svg>
      ) : (
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <line x1="3" y1="6" x2="21" y2="6" />
          <line x1="3" y1="12" x2="21" y2="12" />
          <line x1="3" y1="18" x2="21" y2="18" />
        </svg>
      )}
    </span>
  );
}

export default function AppShell() {
  const { user, logout, isAdmin, selectedCompanyId, setSelectedCompanyId } = useAuth();
  const [companies, setCompanies] = useState([]);
  const [sidebarOpen, setSidebarOpen] = useState(() => {
    try {
      const s = localStorage.getItem("erp_sidebar_open");
      return s !== "false";
    } catch {
      return true;
    }
  });

  const toggleSidebar = () => {
    setSidebarOpen((prev) => {
      const next = !prev;
      try {
        localStorage.setItem("erp_sidebar_open", String(next));
      } catch {}
      return next;
    });
  };

  useEffect(() => {
    if (isAdmin) {
      apiGet("/api/companies")
        .then((r) => setCompanies(r.companies || []))
        .catch(() => setCompanies([]));
    }
  }, [isAdmin]);

  return (
    <div className={"app-shell" + (sidebarOpen ? "" : " app-shell--sidebar-closed")}>
      <button
        type="button"
        className={"app-shell__menu-toggle" + (sidebarOpen ? " app-shell__menu-toggle--inside" : "")}
        onClick={toggleSidebar}
        aria-label={sidebarOpen ? "Close menu" : "Open menu"}
      >
        <MenuIcon open={sidebarOpen} />
      </button>
      <aside className={"app-shell__sidebar" + (sidebarOpen ? "" : " app-shell__sidebar--closed")}>
        <div className="app-shell__brand">
          <span className="app-shell__brand-title">Company ERP</span>
        </div>
        {isAdmin && companies.length > 0 && (
          <div className="app-shell__company-switcher">
            <label className="app-shell__company-label">View company</label>
            <select
              className="app-shell__company-select"
              value={String(selectedCompanyId ?? "")}
              onChange={(e) => setSelectedCompanyId?.(Number(e.target.value))}
            >
              {companies.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.companyName || `Company ${c.id}`}
                </option>
              ))}
            </select>
          </div>
        )}
        <nav className="app-shell__nav">
          {navItems.map(({ to, end, label }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) =>
                "app-shell__nav-link" + (isActive ? " app-shell__nav-link--active" : "")
              }
            >
              {label}
            </NavLink>
          ))}
        </nav>
        <div className="app-shell__user">
          <span className="app-shell__user-email muted">{user?.email}</span>
          <button type="button" className="app-shell__logout" onClick={logout}>
            Log out
          </button>
        </div>
      </aside>
      <div className="app-shell__main">
        <main className="app-main">
          <Outlet />
        </main>
        <AppFooter />
      </div>
    </div>
  );
}
