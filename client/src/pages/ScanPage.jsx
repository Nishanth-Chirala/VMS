import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Scanner } from "@yudiel/react-qr-scanner";
import { ArrowRight, QrCode } from "lucide-react";
import { api, getErrorMessage } from "../services/api";
import { Button, ErrorMessage, Field, PageTitle, Panel } from "../components/ui";

export function ScanPage() {
  const queryClient = useQueryClient();
  const [action, setAction] = useState("check_in");
  const [token, setToken] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [scanning, setScanning] = useState(false);
  const scan = useMutation({
    mutationFn: (passToken) => api.post("/visits/scan", { token: passToken, action }),
    onSuccess: ({ data }) => {
      setError("");
      setMessage(data.action === "checked_in" ? `${data.visit.visitor?.name || "Visitor"} checked in successfully.` : `${data.visit.visitor?.name || "Visitor"} checked out successfully.`);
      setToken("");
      queryClient.invalidateQueries({ queryKey: ["visits"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard"] });
    },
    onError: (reason) => { setMessage(""); setError(getErrorMessage(reason)); }
  });
  const submit = (event) => {
    event.preventDefault();
    if (token.trim()) scan.mutate(token.trim());
  };
  return <><PageTitle eyebrow="Front desk" title="QR check-in" description="Verify a visitor pass and record the visit transition." />
    <div className="grid gap-6 lg:grid-cols-[1.05fr_0.95fr]"><Panel title="Scan visitor pass"><div className="mb-4 grid grid-cols-2 gap-3"><button onClick={() => setAction("check_in")} className={`rounded-xl border p-3 text-sm font-semibold ${action === "check_in" ? "border-brand-500 bg-brand-50 text-brand-700" : "border-slate-200 text-slate-500"}`}>Check in</button><button onClick={() => setAction("check_out")} className={`rounded-xl border p-3 text-sm font-semibold ${action === "check_out" ? "border-brand-500 bg-brand-50 text-brand-700" : "border-slate-200 text-slate-500"}`}>Check out</button></div>
      <div className="overflow-hidden rounded-2xl bg-slate-950">{scanning ? <Scanner onScan={(results) => { const value = results?.[0]?.rawValue; if (value) { setScanning(false); setToken(value); scan.mutate(value); } }} onError={(reason) => setError(reason?.message || "Unable to access the camera.")} constraints={{ facingMode: "environment" }} styles={{ container: { width: "100%", aspectRatio: "1 / 1" } }} /> : <div className="grid aspect-square place-items-center text-center text-white"><div><QrCode className="mx-auto text-blue-300" size={48} /><p className="mt-4 font-semibold">Camera scanner is paused</p><p className="mt-1 text-xs text-slate-400">Enable your camera to scan a visitor pass.</p><Button className="mt-5" onClick={() => { setError(""); setScanning(true); }}>Open camera</Button></div></div>}</div>
      <p className="mt-3 text-xs leading-5 text-muted">You can also scan from a printed pass. Choose check-in or check-out before scanning to avoid accidental state changes.</p>
    </Panel><div className="space-y-6"><Panel title="Enter pass token"><form onSubmit={submit} className="space-y-4"><Field label="QR token" placeholder="Paste the token from a visitor pass" value={token} onChange={(event) => setToken(event.target.value)} /><Button type="submit" disabled={!token.trim() || scan.isPending} className="w-full">{scan.isPending ? "Verifying..." : `Record ${action.replace("_", " ")}`}<ArrowRight size={16} /></Button></form>{error && <div className="mt-4"><ErrorMessage>{error}</ErrorMessage></div>}{message && <p role="status" className="mt-4 rounded-xl bg-emerald-50 p-3 text-sm text-emerald-700">{message}</p>}</Panel><Panel title="How it works"><ol className="space-y-3 text-sm text-slate-600"><li className="flex gap-3"><span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-brand-50 text-xs font-bold text-brand-700">1</span>Confirm check-in or check-out mode.</li><li className="flex gap-3"><span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-brand-50 text-xs font-bold text-brand-700">2</span>Scan the QR code or enter its token.</li><li className="flex gap-3"><span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-brand-50 text-xs font-bold text-brand-700">3</span>Verify the visitor name before confirming entry.</li></ol></Panel></div></div>
  </>;
}