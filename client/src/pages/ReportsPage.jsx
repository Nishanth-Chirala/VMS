import { useState } from "react";
import { useForm } from "react-hook-form";
import { ArrowDownToLine, FileSpreadsheet, FileText } from "lucide-react";
import { api, getErrorMessage } from "../services/api";
import { Button, Field, PageTitle, Panel, SelectField } from "../components/ui";

export function ReportsPage() {
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [file, setFile] = useState(null);
  const { register, handleSubmit } = useForm();
  const download = async (format, values = {}) => {
    setBusy(true); setNotice("");
    try {
      const { data } = await api.get(`/admin/reports.${format}`, { params: values, responseType: "blob" });
      const url = URL.createObjectURL(data);
      const anchor = document.createElement("a");
      anchor.href = url; anchor.download = `visitor-report.${format}`; anchor.click();
      URL.revokeObjectURL(url);
    } catch (reason) { setNotice(getErrorMessage(reason)); } finally { setBusy(false); }
  };
  const submitImport = async () => {
    if (!file) return setNotice("Choose an .xlsx workbook first.");
    const body = new FormData(); body.append("workbook", file);
    setBusy(true); setNotice("");
    try {
      const { data } = await api.post("/admin/visits/import", body);
      const errors = data.errors || [];
      setNotice(`${data.imported} visits imported. ${errors.length} rows need attention${errors.length ? `: ${errors.slice(0, 3).map((row) => `row ${row.row}: ${row.message}`).join("; ")}` : "."}`);
    } catch (reason) { setNotice(getErrorMessage(reason)); } finally { setBusy(false); }
  };
  return <><PageTitle eyebrow="Administration" title="Reports & data" description="Export visit history or import scheduled visits from Excel." />
    <div className="grid gap-6 xl:grid-cols-2"><Panel title="Export visitor report"><form onSubmit={handleSubmit((values) => download(values.format, values))} className="space-y-4"><div className="grid gap-4 sm:grid-cols-2"><Field label="From date" type="date" {...register("from")} /><Field label="To date" type="date" {...register("to")} /></div><SelectField label="Status" {...register("status")}><option value="">All statuses</option>{["pending", "approved", "rejected", "checked_in", "completed", "cancelled", "expired"].map((status) => <option key={status} value={status}>{status.replace("_", " ")}</option>)}</SelectField><div className="flex flex-wrap gap-3"><Button type="button" disabled={busy} onClick={handleSubmit((values) => download("xlsx", values))}><FileSpreadsheet size={16} />Download Excel</Button><Button type="button" variant="secondary" disabled={busy} onClick={handleSubmit((values) => download("pdf", values))}><FileText size={16} />Download PDF</Button></div></form></Panel>
      <Panel title="Import visits from Excel"><p className="mb-4 text-sm leading-6 text-muted">Upload a .xlsx file with columns: <span className="font-medium text-slate-700">name, email, phone, host email, visit date, purpose</span>. Imported visits start as pending approval.</p><label className="block"><span className="mb-2 block text-sm font-medium text-slate-700">Workbook (.xlsx)</span><input type="file" accept=".xlsx" onChange={(event) => setFile(event.target.files?.[0] || null)} className="block w-full text-sm text-slate-500 file:mr-3 file:rounded-lg file:border-0 file:bg-brand-50 file:px-3 file:py-2 file:font-semibold file:text-brand-700" /></label><Button className="mt-4" disabled={busy || !file} onClick={submitImport}><ArrowDownToLine size={16} />Import workbook</Button></Panel>
    </div>{notice && <div className="mt-5"><p role="status" className="rounded-xl bg-brand-50 p-4 text-sm text-brand-700">{notice}</p></div>}
  </>;
}