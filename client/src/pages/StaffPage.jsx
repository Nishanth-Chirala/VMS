import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, Plus, X } from "lucide-react";
import { api, getErrorMessage } from "../services/api";
import { useAuth } from "../context/AuthContext";
import { Button, EmptyState, ErrorMessage, Field, Loading, PageTitle, Panel, SelectField } from "../components/ui";
import { useForm } from "react-hook-form";

export function StaffPage() {
  const queryClient = useQueryClient();
  const { user: currentUser } = useAuth();
  const [notice, setNotice] = useState("");
  const { register, handleSubmit, reset } = useForm({ defaultValues: { role: "security" } });
  const usersQuery = useQuery({ queryKey: ["admin-users"], queryFn: async () => (await api.get("/admin/users")).data.users });
  const create = useMutation({
    mutationFn: (values) => api.post("/admin/users", values),
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ["admin-users"] }); reset({ role: "security" }); setNotice("Account created."); },
    onError: (reason) => setNotice(getErrorMessage(reason))
  });
  const review = useMutation({
    mutationFn: ({ id, decision }) => api.patch(`/admin/users/${id}/registration`, { decision }),
    onSuccess: (_response, variables) => {
      queryClient.invalidateQueries({ queryKey: ["admin-users"] });
      setNotice(variables.decision === "approve" ? "Staff registration approved." : "Staff registration rejected.");
    },
    onError: (reason) => setNotice(getErrorMessage(reason))
  });
  const toggle = useMutation({
    mutationFn: ({ id, isActive }) => api.patch(`/admin/users/${id}`, { isActive }),
    onSuccess: (_response, variables) => {
      queryClient.invalidateQueries({ queryKey: ["admin-users"] });
      setNotice(variables.isActive ? "Staff account activated." : "Staff account deactivated.");
    },
    onError: (reason) => setNotice(getErrorMessage(reason))
  });
  return <><PageTitle eyebrow="Administration" title="Staff accounts" description="Review employee registrations and manage organization accounts." />
    {notice && <p role="status" className="mb-4 rounded-xl bg-brand-50 p-3 text-sm text-brand-700">{notice}</p>}
    <div className="grid gap-6 xl:grid-cols-[0.85fr_1.15fr]">
      <Panel title="Create administrator or security account">
        <form onSubmit={handleSubmit((values) => create.mutate(values))} className="space-y-4">
          <Field label="Full name" required {...register("name", { required: true })} />
          <Field label="Work email" type="email" required {...register("email", { required: true })} />
          <Field label="Temporary password (10+ characters)" type="password" minLength={10} required {...register("password", { required: true, minLength: 10 })} />
          <SelectField label="Role" {...register("role")}>
            <option value="security">Security guard</option>
            <option value="admin">Administrator</option>
          </SelectField>
          <p className="text-xs text-muted">Employee accounts are self-registered and require approval below. Change account passwords through the reset flow.</p>
          <Button type="submit" disabled={create.isPending}>
            <Plus size={16} />Create account
          </Button>
        </form>
      </Panel>
      <Panel title="Organization staff">
        {usersQuery.isLoading ? (
          <Loading />
        ) : usersQuery.error ? (
          <ErrorMessage>{getErrorMessage(usersQuery.error)}</ErrorMessage>
        ) : (usersQuery.data || []).length === 0 ? (
          <EmptyState title="No staff accounts" />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[560px] text-left text-sm">
              <thead>
                <tr className="border-b border-slate-100 text-xs uppercase text-slate-400">
                  <th className="pb-3">Name</th>
                  <th className="pb-3">Role</th>
                  <th className="pb-3">Department</th>
                  <th className="pb-3">Account status</th>
                  <th className="pb-3">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-50">
                {(usersQuery.data || []).map((item) => {
                  const isCurrentUser = String(currentUser?.id || currentUser?._id) === String(item._id);
                  const isToggling = toggle.isPending && toggle.variables?.id === item._id;
                  const isReviewing = review.isPending && review.variables?.id === item._id;
                  const status = item.approvalStatus === "pending"
                    ? "Pending approval"
                    : item.approvalStatus === "rejected"
                      ? "Registration rejected"
                      : item.isActive ? "Active" : "Inactive";
                  return (
                    <tr key={item._id}>
                      <td className="py-3">
                        <p className="font-semibold text-ink">{item.name}</p>
                        <p className="text-xs text-muted">{item.email}</p>
                      </td>
                      <td className="py-3 capitalize text-slate-600">{item.role}</td>
                      <td className="py-3 text-slate-600">{item.department?.name || "—"}</td>
                      <td className="py-3">
                        <span className={`rounded-full px-2 py-1 text-xs ${item.approvalStatus === "approved" && item.isActive ? "bg-emerald-50 text-emerald-700" : item.approvalStatus === "pending" ? "bg-amber-50 text-amber-700" : "bg-slate-100 text-slate-500"}`}>
                          {status}
                        </span>
                      </td>
                      <td className="py-3">
                        {item.approvalStatus === "pending" ? (
                          <div className="flex gap-2">
                            <Button
                              className="!px-2.5 !py-1.5 text-xs"
                              disabled={isReviewing}
                              onClick={() => review.mutate({ id: item._id, decision: "approve" })}
                              aria-label={`Approve ${item.name}`}
                            >
                              {isReviewing && review.variables?.decision === "approve" ? "Saving..." : <><Check size={14} />Approve</>}
                            </Button>
                            <Button
                              variant="danger"
                              className="!px-2.5 !py-1.5 text-xs"
                              disabled={isReviewing}
                              onClick={() => review.mutate({ id: item._id, decision: "reject" })}
                              aria-label={`Reject ${item.name}`}
                            >
                              {isReviewing && review.variables?.decision === "reject" ? "Saving..." : <><X size={14} />Reject</>}
                            </Button>
                          </div>
                        ) : item.approvalStatus === "rejected" ? (
                          <span className="text-xs text-muted">Can reapply</span>
                        ) : isCurrentUser ? (
                          <span className="text-xs text-muted">Current account</span>
                        ) : (
                          <Button
                            variant={item.isActive ? "danger" : "secondary"}
                            className="!px-2.5 !py-1.5 text-xs"
                            disabled={isToggling}
                            onClick={() => toggle.mutate({ id: item._id, isActive: !item.isActive })}
                          >
                            {isToggling ? "Saving..." : item.isActive ? "Deactivate" : "Activate"}
                          </Button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Panel>
    </div>
  </>;
}