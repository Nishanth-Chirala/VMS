import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { ArrowRight } from "lucide-react";
import { api, getErrorMessage } from "../services/api";
import { useAuth } from "../context/AuthContext";
import { Button, PageTitle, Panel, Field, SelectField, TextAreaField } from "../components/ui";

export function NewVisitPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [notice, setNotice] = useState("");
  const queryClient = useQueryClient();
  const { register, handleSubmit, formState: { errors } } = useForm({
    defaultValues: { visitDate: new Date().toISOString().slice(0, 10) }
  });
  const hostsQuery = useQuery({
    queryKey: ["invitation-hosts"],
    enabled: user.role !== "employee",
    queryFn: async () => (await api.get("/public/hosts")).data.hosts
  });
  const [busy, setBusy] = useState(false);
  const submit = async (values) => {
    setNotice(""); setBusy(true);
    try {
      await api.post("/visits", values);
      queryClient.invalidateQueries({ queryKey: ["visits"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard"] });
      setNotice(user.role === "security" ? "Walk-in visitor registered and approved." : "Visit request registered and sent for host approval.");
      window.setTimeout(() => navigate("/app/visits"), 900);
    } catch (reason) {
      setNotice(getErrorMessage(reason));
    } finally {
      setBusy(false);
    }
  };
  return <><PageTitle eyebrow={user.role === "security" ? "Walk-in registration" : "Visitor management"} title={user.role === "security" ? "Register a walk-in" : "Register a visit"} description={user.role === "security" ? "Create an approved visit for a guest arriving at reception." : "Create a visit request on behalf of a visitor."} />
    <div className="max-w-3xl"><Panel title="Visitor details">{notice && <p role="status" className="mb-4 rounded-xl bg-brand-50 p-3 text-sm text-brand-700">{notice}</p>}<form onSubmit={handleSubmit(submit)} className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2"><Field label="Visitor name" required error={errors.name?.message} {...register("name", { required: "Name is required." })} /><Field label="Email" type="email" required error={errors.email?.message} {...register("email", { required: "Email is required." })} /></div>
      <div className="grid gap-4 sm:grid-cols-2"><Field label="Phone" type="tel" required error={errors.phone?.message} {...register("phone", { required: "Phone is required." })} /><Field label="Company" {...register("company")} /></div>
      {user.role !== "employee" && <SelectField label="Host employee" required error={errors.hostId?.message} {...register("hostId", { required: "Choose an employee." })}><option value="">Select a host</option>{(hostsQuery.data || []).map((host) => <option key={host._id} value={host._id}>{host.name}</option>)}</SelectField>}
      <div className="grid gap-4 sm:grid-cols-2"><Field label="Visit date" type="date" min={new Date().toISOString().slice(0, 10)} required error={errors.visitDate?.message} {...register("visitDate", { required: "Choose a visit date." })} /><TextAreaField label="Purpose" placeholder="Reason for visit" required error={errors.purpose?.message} {...register("purpose", { required: "Purpose is required.", maxLength: 500 })} /></div>
      {user.role === "security" && <p className="rounded-xl bg-amber-50 p-3 text-sm leading-5 text-amber-800">Walk-in visits are approved immediately. Confirm the visitor's identity and host before registering.</p>}
      <Button type="submit" disabled={busy}>{busy ? "Registering..." : "Register visit"}<ArrowRight size={16} /></Button>
    </form></Panel></div>
  </>;
}