import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { Plus } from "lucide-react";
import { api, getErrorMessage } from "../services/api";
import { Button, ErrorMessage, Field, Loading, PageTitle, Panel, TextAreaField } from "../components/ui";

export function DepartmentsPage() {
  const queryClient = useQueryClient();
  const [notice, setNotice] = useState("");
  const { register, handleSubmit, reset } = useForm();
  const { data = [], isLoading, error } = useQuery({ queryKey: ["departments"], queryFn: async () => (await api.get("/admin/departments")).data.departments });
  const create = useMutation({
    mutationFn: (values) => api.post("/admin/departments", values),
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ["departments"] }); reset(); setNotice("Department created."); },
    onError: (reason) => setNotice(getErrorMessage(reason))
  });
  const update = useMutation({
    mutationFn: (department) => api.patch(`/admin/departments/${department._id}`, { isActive: !department.isActive }),
    onSuccess: (_response, department) => {
      queryClient.invalidateQueries({ queryKey: ["departments"] });
      setNotice(department.isActive ? "Department deactivated." : "Department activated.");
    },
    onError: (reason) => setNotice(getErrorMessage(reason))
  });
  return <><PageTitle eyebrow="Administration" title="Departments" description="Organize employee hosts by department." />{notice && <p role="status" className="mb-4 rounded-xl bg-brand-50 p-3 text-sm text-brand-700">{notice}</p>}<div className="grid gap-6 lg:grid-cols-[0.8fr_1.2fr]"><Panel title="Add department"><form onSubmit={handleSubmit((values) => create.mutate(values))} className="space-y-4"><Field label="Department name" required {...register("name", { required: true })} /><TextAreaField label="Description" {...register("description")} /><Button type="submit" disabled={create.isPending}>{create.isPending ? "Adding..." : <><Plus size={16} />Add department</>}</Button></form></Panel><Panel title="Departments">{isLoading ? <Loading /> : error ? <ErrorMessage>{getErrorMessage(error)}</ErrorMessage> : data.length ? <div className="space-y-3">{data.map((department) => {
    const isUpdating = update.isPending && update.variables?._id === department._id;
    return <div key={department._id} className="flex items-center justify-between gap-3 rounded-xl border border-slate-100 p-4"><div><p className="font-semibold text-ink">{department.name}</p><p className="mt-1 text-sm text-muted">{department.description || "No description"}</p></div><Button variant={department.isActive ? "danger" : "secondary"} className="!px-3 !py-2 text-xs" disabled={isUpdating} onClick={() => update.mutate(department)}>{isUpdating ? "Saving..." : department.isActive ? "Deactivate" : "Activate"}</Button></div>;
  })}</div> : <p className="text-sm text-muted">No departments yet.</p>}</Panel></div></>;
}