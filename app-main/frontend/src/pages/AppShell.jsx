import React from "react";
import { NavLink, Outlet, useNavigate, Link } from "react-router-dom";
import { useAuth } from "../lib/auth";
import { LayoutDashboard, Megaphone, Users, BarChart3, Sparkles, CreditCard, Settings, LogOut, ShieldCheck, History } from "lucide-react";

const NAV = [
  { to: "/app/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { to: "/app/campaigns", label: "Campaigns", icon: Megaphone },
  { to: "/app/leads", label: "Leads CRM", icon: Users },
  { to: "/app/analytics", label: "Analytics", icon: BarChart3 },
  { to: "/app/ai", label: "AI Studio", icon: Sparkles },
  { to: "/app/ai-history", label: "AI History", icon: History },
  { to: "/app/billing", label: "Billing", icon: CreditCard },
  { to: "/app/settings", label: "Settings", icon: Settings },
];

export default function AppShell() {
  const { user, logout } = useAuth();
  const nav = useNavigate();

  if (user === null) return <FullScreenLoader />;
  if (user === false) { nav("/login", { replace: true }); return null; }

  return (
    <div className="min-h-screen flex bg-[#FAFAFA]">
      <aside className="w-60 shrink-0 bg-white border-r border-zinc-200 flex flex-col">
        <Link to="/" className="px-5 h-16 flex items-center gap-2 border-b border-zinc-200" data-testid="app-logo">
          <div className="w-7 h-7 bg-[#0A0A0B] text-white flex items-center justify-center font-display font-black text-sm">B</div>
          <span className="font-display font-bold text-lg">Bizleap</span>
        </Link>
        <nav className="flex-1 p-3 space-y-1">
          {NAV.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to} to={to}
              data-testid={`nav-${label.toLowerCase().replace(/ /g, "-")}`}
              className={({ isActive }) =>
                `flex items-center gap-3 px-3 py-2 text-sm transition-colors ${
                  isActive ? "bg-[#0A0A0B] text-white" : "text-zinc-700 hover:bg-zinc-100"
                }`
              }
            >
              <Icon className="w-4 h-4" /> {label}
            </NavLink>
          ))}
          {user.role === "admin" && (
            <NavLink to="/admin" className="flex items-center gap-3 px-3 py-2 text-sm text-zinc-700 hover:bg-zinc-100" data-testid="nav-admin">
              <ShieldCheck className="w-4 h-4" /> Admin
            </NavLink>
          )}
        </nav>
        <div className="p-3 border-t border-zinc-200">
          <div className="px-3 py-2 mb-2">
            <div className="text-xs font-mono text-zinc-500 truncate">{user.email}</div>
            <div className="text-xs text-zinc-700 truncate">{user.name}</div>
          </div>
          <button
            onClick={async () => { await logout(); nav("/", { replace: true }); }}
            data-testid="logout-btn"
            className="w-full flex items-center gap-3 px-3 py-2 text-sm text-zinc-700 hover:bg-zinc-100"
          >
            <LogOut className="w-4 h-4" /> Sign out
          </button>
        </div>
      </aside>
      <main className="flex-1 min-w-0">
        <Outlet />
      </main>
    </div>
  );
}

export function FullScreenLoader() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-[#FAFAFA]">
      <div className="font-mono text-xs text-zinc-500">LOADING…</div>
    </div>
  );
}

export function PageHeader({ title, subtitle, actions, eyebrow }) {
  return (
    <div className="px-8 py-6 border-b border-zinc-200 bg-white flex items-end justify-between gap-6">
      <div>
        {eyebrow && <div className="overline text-zinc-500">{eyebrow}</div>}
        <h1 className="font-display text-3xl font-black tracking-tighter mt-1">{title}</h1>
        {subtitle && <p className="text-sm text-zinc-600 mt-1">{subtitle}</p>}
      </div>
      {actions && <div className="flex items-center gap-3">{actions}</div>}
    </div>
  );
}
