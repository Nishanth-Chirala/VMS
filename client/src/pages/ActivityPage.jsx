import { useQuery } from "@tanstack/react-query";
import { api, getErrorMessage } from "../services/api";
import { ErrorMessage, Loading, PageTitle, Panel } from "../components/ui";

const dateTimeValue = (value) => value ? new Date(value).toLocaleString(undefined, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit", timeZone: "UTC" }) : "—";

export function ActivityPage() {
  const { data, isLoading, error } = useQuery({ queryKey: ["activity"], queryFn: async () => (await api.get("/admin/activity")).data });
  return <><PageTitle eyebrow="Administration" title="Activity log" description="Recent administrative and visitor workflow actions." />
  <Panel>
    {
    isLoading ? <Loading /> : 
    error ? <ErrorMessage>{getErrorMessage(error)}</ErrorMessage> :
    (data?.logs || []).length ?
    <div className="overflow-x-auto">
      <table className="w-full min-w-[600px] text-left text-sm">
        <thead>
          <tr className="border-b border-slate-100 text-xs uppercase text-slate-400">
            <th className="pb-3">Action</th><th className="pb-3">Actor</th>
            <th className="pb-3">Record</th><th className="pb-3">Time</th>
          </tr>
        </thead>
          <tbody className="divide-y divide-slate-50">{(data?.logs || []).map((log) => <tr key={log._id}>
            <td className="py-3 font-semibold text-ink">{log.action}</td>
            <td className="py-3 text-slate-600">{log.actor?.name || "System"}</td>
            <td className="py-3 text-slate-600">{log.targetType} {log.targetId ? `· ${log.targetId.slice(-7)}` : ""}</td>
            <td className="py-3 text-slate-500">{dateTimeValue(log.createdAt)}</td>
            </tr>
            )}
          </tbody>
      </table>
            </div> :
            <p className="text-sm text-muted">No audit activity recorded yet.</p>
    }
  </Panel>
  </>;
}