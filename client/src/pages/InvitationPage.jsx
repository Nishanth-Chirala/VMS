
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { ArrowRight } from "lucide-react";
import { api, getErrorMessage } from "../services/api";
import { useAuth } from "../context/AuthContext";
import { Button, ErrorMessage, Field, PageTitle, Panel, SelectField } from "../components/ui";

export function InvitationPage() {
  const { user } = useAuth();
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");
  const { register, handleSubmit } = useForm();
  const hostsQuery = useQuery({
    queryKey: ["invitation-hosts"],
    enabled: user.role === "admin",
    queryFn: async () => (await api.get("/public/hosts")).data.hosts
  });
  const [busy, setBusy] = useState(false);
  const submit = async (values) => {
    setError(""); setResult(null); setBusy(true);
    try { const { data } = await api.post("/invitations", values); setResult(data.invitation); }
    catch (reason) { setError(getErrorMessage(reason)); } finally { setBusy(false); }
  };
  return <><PageTitle eyebrow="Visitor access" title="Invite a visitor" description="Email a secure, expiring registration link to your guest." /><div className="max-w-2xl"><Panel title="Invitation details"><form onSubmit={handleSubmit(submit)} className="space-y-4"><Field label="Visitor email" type="email" required {...register("email", { required: true })} />{user.role === "admin" && <SelectField label="Host employee" required {...register("hostId", { required: true })}><option value="">Select employee</option>{(hostsQuery.data || []).map((host) => <option key={host._id} value={host._id}>{host.name}</option>)}</SelectField>}<SelectField label="Link expires in" {...register("expiresInHours")}><option value="24">24 hours</option><option value="72">3 days</option><option value="168">7 days</option></SelectField>{error && <ErrorMessage>{error}</ErrorMessage>}<Button type="submit" disabled={busy}>{busy ? "Sending invitation..." : "Send invitation"}<ArrowRight size={16} /></Button></form>{result && <div className="mt-6 rounded-xl border border-emerald-100 bg-emerald-50 p-4"><p className="font-semibold text-emerald-800">Invitation sent to {result.email}</p><p className="mt-1 text-sm text-emerald-700">Expires {new Date(result.expiresAt).toLocaleString()}</p><div className="mt-3 break-all rounded-lg bg-white p-3 text-xs text-slate-600">{result.url}</div><Button variant="secondary" className="mt-3" onClick={() => navigator.clipboard.writeText(result.url)}>Copy invitation link</Button></div>}</Panel></div></>;
}