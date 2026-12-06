import { useState } from "react";
import { Link } from "react-router-dom";
import { useForm } from "react-hook-form";
import { api, getErrorMessage } from "../services/api";
import { Button, ErrorMessage, Field } from "../components/ui";

export function ResetPasswordPage() {
  const [search] = useState(() => new URLSearchParams(window.location.search));
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const { register, handleSubmit } = useForm({ defaultValues: { token: search.get("token") || "" } });
  const submit = async (values) => {
    setError(""); setMessage("");
    setBusy(true);
    try { const { data } = await api.post("/auth/reset-password", values); setMessage(data.message); }
    catch (reason) { setError(getErrorMessage(reason)); }
    finally { setBusy(false); }
  };
  return <div className="grid min-h-screen place-items-center bg-canvas p-4"><div className="w-full max-w-md rounded-3xl bg-white p-7 shadow-card sm:p-9"><h1 className="text-2xl font-bold text-ink">Set a new password</h1><p className="mt-2 text-sm text-muted">Staff passwords must have at least 10 characters.</p>{error && <div className="mt-5"><ErrorMessage>{error}</ErrorMessage></div>}{message && <p className="mt-5 rounded-xl bg-emerald-50 p-3 text-sm text-emerald-700">{message}</p>}<form onSubmit={handleSubmit(submit)} className="mt-6 space-y-4"><Field label="Reset token" required {...register("token", { required: true })} /><Field label="New password" type="password" minLength={10} required {...register("password", { required: true, minLength: 10 })} /><Button type="submit" className="w-full" disabled={busy}>{busy ? "Updating..." : "Update password"}</Button></form><Link className="mt-5 inline-block text-sm font-semibold text-brand-600" to="/login">Return to sign in</Link></div></div>;
}