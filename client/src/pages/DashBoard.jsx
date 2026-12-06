import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { ArrowRight, BarChart3, Clock3, ShieldCheck, Users } from "lucide-react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { api, getErrorMessage } from "../services/api";
import { useAuth } from "../context/AuthContext";
import { Button, ErrorMessage, Loading, PageTitle, Panel, StatusBadge } from "../components/ui";

const dateValue = (value) => value ? new Date(value).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" }) : "—";

export function DashboardPage() {
  const { user } = useAuth();
  const { data, isLoading, error } = useQuery({ queryKey: ["dashboard"], queryFn: async () => (await api.get("/dashboard")).data });
  const chart = data?.chart || [];
  const byDay = useMemo(() => {
    const days = new Map();
    for (let offset = 6; offset >= 0; offset -= 1) {
      const day = new Date();
      day.setDate(day.getDate() - offset);
      const key = day.toISOString().slice(0, 10);
      days.set(key, { day: day.toLocaleDateString(undefined, { weekday: "short", timeZone: "UTC" }), approved: 0, pending: 0, completed: 0 });
    }
    chart.forEach((item) => {
      const day = days.get(item._id.day);
      const key = item._id.status === "checked_in" ? "approved" : item._id.status;
      if (day && key in day) day[key] += item.count;
    });
    return [...days.values()];
  }, [chart]);
  if (isLoading) return <Loading />;
  if (error) return <ErrorMessage>{getErrorMessage(error)}</ErrorMessage>;
  const stats = data?.stats || { total: 0, pending: 0, today: 0, checkedIn: 0 };
  const summary = [
    { label: "Total requests", value: stats.total, icon: Users, tone: "blue" },
    { label: "Awaiting approval", value: stats.pending, icon: Clock3, tone: "amber" },
    { label: "Scheduled today", value: stats.today, icon: BarChart3, tone: "violet" },
    { label: "Currently checked in", value: stats.checkedIn, icon: ShieldCheck, tone: "green" }
  ];
  return <><PageTitle eyebrow={`${user.role} workspace`} title={`Good day, ${user.name.split(" ")[0]}`} description="Here’s what’s happening with your visitors." action={<Link to="/app/visits"><Button variant="secondary">View visitor records<ArrowRight size={15} /></Button></Link>} />
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{summary.map(({ label, value, icon: Icon, tone }) => <Panel key={label} className="p-5"><div className="flex items-start justify-between"><div><p className="text-sm font-medium text-muted">{label}</p><p className="mt-3 text-3xl font-bold tracking-tight text-ink">{value}</p></div><span className={`flex h-10 w-10 items-center justify-center rounded-xl ${tone === "blue" ? "bg-brand-50 text-brand-600" : tone === "amber" ? "bg-amber-50 text-amber-600" : tone === "violet" ? "bg-violet-50 text-violet-600" : "bg-emerald-50 text-emerald-600"}`}><Icon size={19} /></span></div></Panel>)}</div>
    <div className="mt-6 grid gap-6 xl:grid-cols-[1.4fr_1fr]"><Panel title="Visit activity"><div className="h-72"><ResponsiveContainer width="100%" height="100%"><BarChart data={byDay} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}><CartesianGrid stroke="#edf1f6" vertical={false} /><XAxis dataKey="day" axisLine={false} tickLine={false} tick={{ fill: "#8290a4", fontSize: 12 }} /><YAxis axisLine={false} tickLine={false} tick={{ fill: "#8290a4", fontSize: 12 }} allowDecimals={false} /><Tooltip cursor={{ fill: "#f6f8fb" }} /><Bar dataKey="approved" name="Approved / checked in" fill="#3478f6" radius={[5, 5, 0, 0]} /><Bar dataKey="pending" name="Pending" fill="#f3b84a" radius={[5, 5, 0, 0]} /><Bar dataKey="completed" name="Completed" fill="#7d70db" radius={[5, 5, 0, 0]} /></BarChart></ResponsiveContainer></div></Panel>
      <Panel title="Recent requests"><div className="space-y-4">{(data?.recentVisits || []).length ? (data?.recentVisits || []).slice(0, 6).map((visit) => <div key={visit._id} className="flex items-center justify-between gap-3 border-b border-slate-50 pb-3 last:border-0"><div className="min-w-0"><p className="truncate text-sm font-semibold text-ink">{visit.visitor?.name || "Visitor"}</p><p className="mt-1 truncate text-xs text-muted">{dateValue(visit.visitDate)} · {visit.host?.name}</p></div><StatusBadge status={visit.status} /></div>) : <p className="text-sm text-muted">No visits yet.</p>}</div></Panel>
    </div>
  </>;
}