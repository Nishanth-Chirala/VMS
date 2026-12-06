import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { Check, Search, UserPlus, X } from "lucide-react";
import { api, getErrorMessage } from "../services/api";
import { useAuth } from "../context/AuthContext";
import { Button, EmptyState, ErrorMessage, Loading, PageTitle, Panel, StatusBadge } from "../components/ui";

const dateValue = (value) => value ? new Date(value).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" }) : "—";

export function VisitsPage({ approvalsOnly = false }) {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState(approvalsOnly ? "pending" : "");
  const [notice, setNotice] = useState("");
  const params = new URLSearchParams({ limit: "100" });
  if (search) params.set("search", search);
  if (status) params.set("status", status);
  if (user.role === "security") {
    const today = new Date();
    const date = new Date(today.getTime() - today.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
    params.set("from", date); params.set("to", date);
  }
  const { data, isLoading, error } = useQuery({
    queryKey: ["visits", search, status, user.role],
    queryFn: async () => (await api.get(`/visits?${params}`)).data
  });
  const update = useMutation({
    mutationFn: ({ id, decision }) => api.patch(`/visits/${id}/decision`, { decision }),
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ["visits"] }); queryClient.invalidateQueries({ queryKey: ["dashboard"] }); setNotice("Visit request updated."); },
    onError: (reason) => setNotice(getErrorMessage(reason))
  });
  const cancel = useMutation({
    mutationFn: (id) => api.patch(`/visits/${id}/cancel`),
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ["visits"] }); setNotice("Visit cancelled."); },
    onError: (reason) => setNotice(getErrorMessage(reason))
  });
  const openDocument = async (visitorId, kind) => {
    setNotice("");
    const popup = window.open("about:blank", "_blank");
    if (popup) popup.opener = null;
    try {
      const { data } = await api.get(`/visits/visitors/${visitorId}/documents/${kind}`, { responseType: "blob" });
      const url = URL.createObjectURL(data);
      if (popup) popup.location.href = url;
      else {
        const link = document.createElement("a");
        link.href = url;
        link.target = "_blank";
        link.rel = "noopener noreferrer";
        link.click();
      }
      window.setTimeout(() => URL.revokeObjectURL(url), 60000);
    } catch (reason) {
      popup?.close();
      setNotice(getErrorMessage(reason));
    }
  };
  const title = approvalsOnly ? "Visit approvals" : "Visitor records";
  if (isLoading) return <Loading />;
  return <><PageTitle eyebrow="Visitor management" title={title} description={approvalsOnly ? "Review the requests assigned to you." : "Search visits, review their status, and manage requests."} action={user.role !== "security" && <Link to="/app/invitations"><Button><UserPlus size={16} />Invite a visitor</Button></Link>} />
    {notice && <p role="status" className="mb-4 rounded-xl bg-brand-50 px-4 py-3 text-sm text-brand-700">{notice}<button className="float-right font-bold" onClick={() => setNotice("")}>×</button></p>}
    {error && <ErrorMessage>{getErrorMessage(error)}</ErrorMessage>}
    <Panel><div className="mb-5 flex flex-wrap gap-3"><label className="relative min-w-[220px] flex-1"><Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={17} /><input className="field pl-10" placeholder="Search visitor or company" value={search} onChange={(event) => setSearch(event.target.value)} /></label><select className="field w-auto min-w-40" value={status} onChange={(event) => setStatus(event.target.value)}><option value="">All statuses</option>{["pending", "approved", "rejected", "checked_in", "completed", "cancelled", "expired"].map((item) => <option key={item} value={item}>{item.replace("_", " ")}</option>)}</select></div>
      {(data?.visits || []).length ? <div className="overflow-x-auto"><table className="w-full min-w-[760px] text-left text-sm"><thead><tr className="border-b border-slate-100 text-xs font-semibold uppercase tracking-wide text-slate-400"><th className="pb-3 pr-4">Visitor</th><th className="pb-3 pr-4">Host</th><th className="pb-3 pr-4">Visit date</th><th className="pb-3 pr-4">Purpose</th><th className="pb-3 pr-4">Status</th><th className="pb-3">Actions</th></tr></thead><tbody className="divide-y divide-slate-50">{(data?.visits || []).map((visit) => { const updating = update.isPending && update.variables?.id === visit._id; const cancelling = cancel.isPending && cancel.variables === visit._id; return <tr key={visit._id} className="align-middle"><td className="py-4 pr-4"><p className="font-semibold text-ink">{visit.visitor?.name}</p><p className="mt-1 text-xs text-muted">{visit.visitor?.email}</p>{user.role !== "security" && <div className="mt-2 flex gap-2">{visit.visitor?.hasIdProof && <button className="text-xs font-semibold text-brand-600 hover:text-brand-700" onClick={() => openDocument(visit.visitor._id, "idProof")}>ID proof</button>}{visit.visitor?.hasPhoto && <button className="text-xs font-semibold text-brand-600 hover:text-brand-700" onClick={() => openDocument(visit.visitor._id, "photo")}>Photo</button>}</div>}</td><td className="py-4 pr-4 text-slate-600">{visit.host?.name}</td><td className="py-4 pr-4 text-slate-600">{dateValue(visit.visitDate)}</td><td className="max-w-52 py-4 pr-4 text-slate-600">{visit.purpose}</td><td className="py-4 pr-4"><StatusBadge status={visit.status} /></td><td className="py-4">{visit.status === "pending" && (user.role === "admin" || user.role === "employee") ? <div className="flex gap-2"><Button className="!px-2.5 !py-2" onClick={() => update.mutate({ id: visit._id, decision: "approved" })} disabled={updating} aria-label="Approve">{updating && update.variables?.decision === "approved" ? "..." : <Check size={15} />}</Button><Button className="!px-2.5 !py-2" variant="danger" onClick={() => update.mutate({ id: visit._id, decision: "rejected" })} disabled={updating} aria-label="Reject">{updating && update.variables?.decision === "rejected" ? "..." : <X size={15} />}</Button></div> : ["approved", "pending"].includes(visit.status) && (user.role === "admin" || String(visit.host?._id) === String(user.id || user._id)) ? <Button variant="ghost" className="!px-2 !py-1.5 text-xs" disabled={cancelling} onClick={() => cancel.mutate(visit._id)}>{cancelling ? "Cancelling..." : "Cancel"}</Button> : "—"}</td></tr>; })}</tbody></table></div> : <EmptyState title="No visits match your filters">Try changing your search or status filter.</EmptyState>}
    </Panel>
  </>;
}