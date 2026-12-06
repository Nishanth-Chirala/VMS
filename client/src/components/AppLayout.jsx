import { NavLink, Outlet, useNavigate } from "react-router-dom";
import {
  Activity, BadgeCheck, Building2, CalendarDays, ClipboardList, FileBarChart2,
  LayoutDashboard, LogOut, Menu, QrCode, Users, X,UserPlus
} from "lucide-react";
import { useState } from "react";
import { useAuth } from "../context/AuthContext";

const navItems = [
  { to: "/app", label: "Overview", icon: LayoutDashboard, roles: ["admin", "employee", "security"] },
  { to: "/app/new-visit", label: "Register a visit", icon: UserPlus, roles: ["admin", "employee", "security"] },
  { to: "/app/visits", label: "Visitor records", icon: ClipboardList, roles: ["admin", "employee", "security"] },
  { to: "/app/approvals", label: "Approvals", icon: BadgeCheck, roles: ["admin", "employee"] },
  { to: "/app/scan", label: "QR check-in", icon: QrCode, roles: ["security"] },
  { to: "/app/invitations", label: "Invitations", icon: CalendarDays, roles: ["admin", "employee"] },
  { to: "/app/staff", label: "Staff", icon: Users, roles: ["admin"] },
  { to: "/app/departments", label: "Departments", icon: Building2, roles: ["admin"] },
  { to: "/app/reports", label: "Reports", icon: FileBarChart2, roles: ["admin"] },
  { to: "/app/activity", label: "Activity log", icon: Activity, roles: ["admin"] }
];

export default function AppLayout() {
  const { user, logout } = useAuth();
  const [open, setOpen] = useState(false);
  const navigate = useNavigate();
  const items = navItems.filter((item) => item.roles.includes(user?.role));

  const signOut = () => {
    logout();
    navigate("/login");
  };

  return <div className="min-h-screen bg-canvas">
    {open && <button aria-label="Close menu" onClick={() => setOpen(false)} className="fixed inset-0 z-30 bg-slate-950/30 lg:hidden" />}
    <aside className={`fixed inset-y-0 left-0 z-40 flex w-64 flex-col border-r border-slate-100 bg-white transition-transform lg:translate-x-0 ${open ? "translate-x-0" : "-translate-x-full"}`}>
      <div className="flex h-[76px] items-center justify-between border-b border-slate-100 px-6">
        <NavLink to="/app" className="flex items-center gap-3" onClick={() => setOpen(false)}>
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-600 text-white"><QrCode size={21} /></span>
          <span><strong className="block text-sm text-ink">Smart VMS</strong><small className="text-xs text-muted">Visitor management</small></span>
        </NavLink>
        <button className="text-slate-400 lg:hidden" onClick={() => setOpen(false)}><X size={20} /></button>
      </div>
      <nav className="flex-1 space-y-1 px-3 py-5">
        <p className="px-3 pb-2 text-[10px] font-bold uppercase tracking-[0.18em] text-slate-400">Workspace</p>
        {items.map(({ to, label, icon: Icon }) => <NavLink key={to} to={to} end={to === "/app"} onClick={() => setOpen(false)} className={({ isActive }) => `flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition ${isActive ? "bg-brand-50 text-brand-700" : "text-slate-600 hover:bg-slate-50 hover:text-ink"}`}><Icon size={18} />{label}</NavLink>)}
      </nav>
      <div className="border-t border-slate-100 p-4">
        <div className="mb-3 rounded-xl bg-slate-50 p-3"><p className="truncate text-sm font-semibold text-ink">{user?.name}</p><p className="mt-0.5 truncate text-xs capitalize text-muted">{user?.role}</p></div>
        <button onClick={signOut} className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-slate-600 hover:bg-rose-50 hover:text-rose-700"><LogOut size={18} />Sign out</button>
      </div>
    </aside>
    <div className="lg:pl-64">
      <header className="sticky top-0 z-20 flex h-[76px] items-center justify-between border-b border-slate-100 bg-white/90 px-4 backdrop-blur sm:px-8">
        <button className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 lg:hidden" onClick={() => setOpen(true)} aria-label="Open menu"><Menu size={21} /></button>
        <div className="hidden text-sm text-muted sm:block">Good to see you, <span className="font-semibold text-ink">{user?.name?.split(" ")[0]}</span></div>
        <div className="ml-auto flex items-center gap-3"><span className="hidden text-xs font-medium text-muted sm:block">Secure workspace</span><span className="flex h-9 w-9 items-center justify-center rounded-full bg-brand-50 text-sm font-bold text-brand-700">{user?.name?.[0]?.toUpperCase()}</span></div>
      </header>
      <main className="mx-auto max-w-[1440px] px-4 py-7 sm:px-8 sm:py-9"><Outlet /></main>
    </div>
  </div>;
}
