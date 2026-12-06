import { useState } from "react";
import { Link } from "react-router-dom";
import { useForm } from "react-hook-form";
import { ArrowRight, ShieldCheck } from "lucide-react";
import { api, getErrorMessage } from "../services/api";
import { useAuth } from "../context/AuthContext";
import { Button, ErrorMessage, Field } from "../components/ui";

export function LoginPage() {
  const { login } = useAuth();
  const [error, setError] = useState("");
  const [forgot, setForgot] = useState(false);
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const { register, handleSubmit } = useForm();
  const submit = async ({ email, password }) => {
    setError("");
    setBusy(true);
    try { await login(email, password); } catch (reason) { setError(getErrorMessage(reason)); } finally { setBusy(false); }
  };
  const sendReset = async ({ email }) => {
    setError("");
    setBusy(true);
    try {
      await api.post("/auth/forgot-password", { email });
      setNotice("If the account exists, we’ve sent a reset token to the email.");
    } catch (reason) { setError(getErrorMessage(reason)); } finally { setBusy(false); }
  };
  return <div className="grid min-h-screen bg-white lg:grid-cols-2">
    <div className="hidden flex-col justify-between bg-ink p-12 text-white lg:flex xl:p-16"><Link to="/" className="flex items-center gap-3 text-white"><span className="flex h-11 w-11 items-center justify-center rounded-xl bg-brand-500"><ShieldCheck /></span><span className="text-lg font-bold">Smart VMS</span></Link><div><p className="mb-4 text-sm font-bold uppercase tracking-[0.18em] text-blue-300">A better arrival experience</p><h1 className="max-w-lg text-5xl font-bold leading-tight">Welcome people with confidence.</h1><p className="mt-5 max-w-md text-base leading-7 text-slate-300">One secure workspace for visitor requests, approvals, and front-desk check-ins.</p></div><p className="text-xs text-slate-400">Smart Visitor Management System</p></div>
    <div className="flex items-center justify-center px-5 py-12"><div className="w-full max-w-md"><Link to="/" className="mb-10 inline-flex items-center gap-3 font-bold text-ink lg:hidden"><span className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-600 text-white"><ShieldCheck /></span>Smart VMS</Link><p className="text-sm font-bold uppercase tracking-[0.16em] text-brand-600">Staff workspace</p><h2 className="mt-2 text-3xl font-bold tracking-tight text-ink">{forgot ? "Reset your password" : "Sign in to your account"}</h2><p className="mt-2 text-sm text-muted">{forgot ? "Enter your staff email to request a reset token." : "Use your organization credentials to continue."}</p>
      {error && <div className="mt-6"><ErrorMessage>{error}</ErrorMessage></div>}{notice && <p className="mt-5 rounded-xl bg-emerald-50 px-4 py-3 text-sm text-emerald-700">{notice}</p>}
      <form className="mt-8 space-y-5" onSubmit={handleSubmit(forgot ? sendReset : submit)}><Field label="Work email" type="email" placeholder="name@company.com" autoComplete="email" required {...register("email", { required: true })} />{!forgot && <Field label="Password" type="password" placeholder="Your password" autoComplete="current-password" required {...register("password", { required: true })} />}<Button type="submit" className="w-full" disabled={busy}>{busy ? "Please wait..." : forgot ? "Send reset instructions" : "Sign in"}<ArrowRight size={16} /></Button></form>
      <button onClick={() => { setForgot(!forgot); setError(""); setNotice(""); }} className="mt-5 text-sm font-semibold text-brand-600 hover:text-brand-700">{forgot ? "Back to sign in" : "Forgot your password?"}</button>
      <div className="mt-8 rounded-xl border border-slate-100 bg-slate-50 px-4 py-4 text-center">
        <p className="text-sm font-semibold text-ink">New staff member?</p>
        <p className="mt-1 text-sm leading-6 text-muted">Request an employee account. An administrator must approve it before you can sign in.</p>
        <Link to="/staff-signup" className="mt-3 inline-flex items-center gap-2 text-sm font-semibold text-brand-600 hover:text-brand-700">Request staff access<ArrowRight size={15} /></Link>
      </div>
      <div className="mt-6 border-t border-slate-100 pt-5 text-center"><Link to="/register" className="text-sm font-medium text-slate-500 hover:text-brand-600">Register as a visitor <ArrowRight className="ml-1 inline" size={14} /></Link></div>
    </div></div>
  </div>;
}