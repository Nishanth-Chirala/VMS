import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { useForm } from "react-hook-form";
import { ArrowLeft, ArrowRight, BadgeCheck, Building2, CalendarDays, CheckCircle2, Clock3, ShieldCheck } from "lucide-react";
import { api, getErrorMessage } from "../services/api";
import { Button, ErrorMessage, Field, SelectField, TextAreaField } from "../components/ui";

export function RegisterPage() {
  const { register, handleSubmit, setValue, formState: { errors, isSubmitting } } = useForm();
  const [step, setStep] = useState("details");
  const [email, setEmail] = useState("");
  const [registration, setRegistration] = useState(null);
  const [error, setError] = useState("");
  const [verifying, setVerifying] = useState(false);
  const [hosts, setHosts] = useState([]);
  const [invitation, setInvitation] = useState(null);
  const [search] = useSearchParams();
  const navigate = useNavigate();
  const invitationToken = search.get("invite") || "";
  const minDate = useMemo(() => {
    const date = new Date();
    date.setMinutes(date.getMinutes() - date.getTimezoneOffset());
    return date.toISOString().slice(0, 10);
  }, []);

  useEffect(() => {
    api.get("/public/hosts").then(({ data }) => setHosts(data.hosts)).catch((reason) => setError(getErrorMessage(reason)));
  }, []);
  useEffect(() => {
    if (!invitationToken) return;
    api.get(`/public/invitations/${encodeURIComponent(invitationToken)}`)
      .then(({ data }) => {
        setInvitation(data.invitation);
        setValue("email", data.invitation.email);
        setValue("hostId", data.invitation.hostId);
      })
      .catch((reason) => setError(getErrorMessage(reason)));
  }, [invitationToken, setValue]);

  const requestCode = async (values) => {
    setError("");
    try {
      const details = {
        ...values,
        email: values.email || invitation?.email,
        hostId: values.hostId || invitation?.hostId
      };
      await api.post("/public/visitors/request", { email: details.email });
      setRegistration(details);
      setEmail(details.email);
      setStep("verify");
    } catch (reason) {
      setError(getErrorMessage(reason));
    }
  };

  const verify = async (event) => {
    event.preventDefault();
    setError("");
    setVerifying(true);
    try {
      const body = new FormData();
      Object.entries(registration || {}).forEach(([key, value]) => {
        if (key === "email") return;
        if (value instanceof FileList) {
          if (value[0]) body.append(key, value[0]);
        } else if (value !== undefined) body.append(key, value);
      });
      body.append("email", email);
      body.append("code", event.currentTarget.code.value);
      if (invitationToken) body.append("invitationToken", invitationToken);
      await api.post("/public/visitors/verify-email", body);
      setStep("complete");
    } catch (reason) {
      setError(getErrorMessage(reason));
    } finally {
      setVerifying(false);
    }
  };

  return <div className="min-h-screen bg-[#f7f9fc]">
    <nav className="mx-auto flex max-w-7xl items-center justify-between px-5 py-5 sm:px-8">
      <Link to="/" className="flex items-center gap-3"><span className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-600 text-white"><ShieldCheck size={21} /></span><span className="font-bold text-ink">Smart VMS</span></Link>
      <Link to="/login" className="text-sm font-semibold text-slate-600 hover:text-brand-600">Staff sign in <ArrowRight className="ml-1 inline" size={15} /></Link>
    </nav>
    <main className="mx-auto grid max-w-7xl gap-10 px-5 pb-12 pt-6 sm:px-8 lg:grid-cols-[0.9fr_1.1fr] lg:items-start lg:pt-12">
      <section className="pt-4 lg:pt-12"><span className="inline-flex items-center gap-2 rounded-full bg-brand-50 px-3 py-1.5 text-xs font-semibold text-brand-700"><ShieldCheck size={14} />Secure visitor registration</span><h1 className="mt-5 max-w-xl text-4xl font-bold leading-tight tracking-tight text-ink sm:text-5xl">Your visit, <span className="text-brand-600">made simple.</span></h1><p className="mt-5 max-w-lg text-base leading-7 text-slate-500">Share a few details, verify your email, and your host will receive your visit request. No account needed.</p>
        <div className="mt-8 space-y-4">{["Choose your host and visit date", "Verify your email address", "Receive your decision and secure pass"].map((item, index) => <div key={item} className="flex items-center gap-3 text-sm font-medium text-slate-700"><span className="flex h-8 w-8 items-center justify-center rounded-full bg-white text-brand-600 shadow-card">{index === 0 ? <Building2 size={16} /> : index === 1 ? <BadgeCheck size={16} /> : <CalendarDays size={16} />}</span>{item}</div>)}</div>
      </section>
      <section className="rounded-3xl border border-slate-100 bg-white p-5 shadow-card sm:p-8">
        {step === "details" && <>
          <div className="mb-7"><p className="text-sm font-semibold text-brand-600">Visitor request</p><h2 className="mt-1 text-2xl font-bold text-ink">Tell us about your visit</h2><p className="mt-2 text-sm text-muted">Fields marked with * are required.</p></div>
          {error && <ErrorMessage>{error}</ErrorMessage>}
          <form onSubmit={handleSubmit(requestCode)} className="mt-5 space-y-4">
            <div className="grid gap-4 sm:grid-cols-2"><Field label="Full name *" placeholder="Your name" autoComplete="name" error={errors.name?.message} {...register("name", { required: "Name is required." })} /><Field label="Email *" type="email" placeholder="you@example.com" autoComplete="email" readOnly={Boolean(invitation)} error={errors.email?.message} {...register("email", { required: "Email is required." })} /></div>
            <div className="grid gap-4 sm:grid-cols-2"><Field label="Phone number *" type="tel" placeholder="+1 555 000 0000" error={errors.phone?.message} {...register("phone", { required: "Phone is required." })} /><Field label="Company" placeholder="Organization (optional)" {...register("company")} /></div>
            <div className="grid gap-4 sm:grid-cols-2"><SelectField label="Host employee *" disabled={Boolean(invitation)} error={errors.hostId?.message} {...register("hostId", { required: "Choose an employee." })}><option value="">Select a host</option>{hosts.map((host) => <option key={host._id} value={host._id}>{host.name}{host.department?.name ? ` · ${host.department.name}` : ""}</option>)}</SelectField><Field label="Visit date *" type="date" min={minDate} error={errors.visitDate?.message} {...register("visitDate", { required: "Choose a visit date." })} /></div>
            <TextAreaField label="Purpose of visit *" placeholder="Briefly tell us why you're visiting" error={errors.purpose?.message} {...register("purpose", { required: "Purpose is required.", maxLength: { value: 500, message: "Maximum 500 characters." } })} />
            <div className="grid gap-4 sm:grid-cols-2"><Field label="Photo (JPG, PNG, WebP; max 5 MB)" type="file" accept="image/jpeg,image/png,image/webp" {...register("photo")} /><Field label="ID proof (image or PDF; max 5 MB)" type="file" accept="image/jpeg,image/png,image/webp,application/pdf" {...register("idProof")} /></div>
            <p className="text-xs leading-5 text-muted">Your ID and photo are optional and stored privately. Your information is only available to staff who need it to manage your visit.</p>
            <Button type="submit" disabled={isSubmitting || !hosts.length || (Boolean(invitationToken) && !invitation)} className="w-full">{isSubmitting ? "Sending verification..." : "Continue with email verification"}<ArrowRight size={16} /></Button>
          </form>
        </>}
        {step === "verify" && <div className="py-8">
          <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-50 text-brand-600"><BadgeCheck /></span>
          <h2 className="mt-5 text-2xl font-bold text-ink">Check your inbox</h2>
          <p className="mt-2 text-sm leading-6 text-muted">We sent a six-digit verification code to <strong className="text-ink">{email}</strong>.</p>
          {error && <div className="mt-5"><ErrorMessage>{error}</ErrorMessage></div>}
          <form onSubmit={verify} className="mt-6 space-y-4">
            <Field label="Verification code" name="code" inputMode="numeric" autoComplete="one-time-code" maxLength={6} placeholder="000000" required />
            <Button type="submit" className="w-full" disabled={verifying}>{verifying ? "Verifying..." : "Verify and submit request"}<ArrowRight size={16} /></Button>
            </form>
            <button className="mt-4 text-sm font-medium text-muted hover:text-ink" onClick={() => setStep("details")}>
              <ArrowLeft className="mr-1 inline" size={14} />Back to details</button>
          </div>
        }
        {step === "complete" && <div className="py-12 text-center">
          <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-emerald-50 text-emerald-600">
            <CheckCircle2 size={28} />
            </span>
            <h2 className="mt-5 text-2xl font-bold text-ink">Request submitted</h2>
            <p className="mx-auto mt-3 max-w-sm text-sm leading-6 text-muted">Your email is verified. We’ve sent you a secure link to track the request while your host reviews it.</p>
            <Button className="mt-7" onClick={() => navigate("/")}>Done</Button>
            </div>
        }
      </section>
    </main>
    <footer className="pb-8 text-center text-xs text-slate-400">Smart VMS · Secure visitor management</footer>
  </div>;
}

export function TrackPage() {
  const { token } = useParams();
  const [visit, setVisit] = useState(null);
  const [error, setError] = useState("");
  useEffect(() => {
    api.get(`/public/track/${encodeURIComponent(token)}`).then(({ data }) => setVisit(data.visit)).catch((reason) => setError(getErrorMessage(reason)));
  }, [token]);
  const date = visit?.visitDate ? new Date(visit.visitDate).toLocaleDateString(undefined, { timeZone: "UTC" }) : "";
  return <PublicShell>
    {
    error ? 
    <ErrorMessage>{error}</ErrorMessage> :
     !visit ? 
     <p className="text-sm text-muted">Loading visit status…</p> :
      <div className="py-3">
        <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-50 text-brand-600"><Clock3 /></span>
        <h1 className="mt-5 text-2xl font-bold text-ink">Visit status</h1>
        <div className="mt-5 rounded-2xl bg-slate-50 p-5">
          <p className="text-lg font-semibold text-ink">{visit.visitor.name}</p>
          <p className="mt-1 text-sm text-muted">Host: {visit.host.name}</p>
          <p className="mt-1 text-sm text-muted">{date}</p><p className="mt-1 text-sm text-muted">{visit.purpose}</p>
          <div className="mt-4">
            <span className={`rounded-full px-3 py-1 text-xs font-bold capitalize ${visit.status === "approved" ? "bg-emerald-50 text-emerald-700" : visit.status === "rejected" ? "bg-rose-50 text-rose-700" : "bg-amber-50 text-amber-700"}`}>{visit.status.replace("_", " ")}</span>
          </div>
          {visit.rejectionReason && <p className="mt-3 text-sm text-rose-700">Reason: {visit.rejectionReason}</p>}
        </div>
        {visit.status === "approved" && <p className="mt-4 text-sm text-muted">Your visitor pass has been sent to your email.</p>}
        </div>
        }
        </PublicShell>;
}

export function PassPage() {
  const { token } = useParams();
  const [pass, setPass] = useState(null);
  const [error, setError] = useState("");
  useEffect(() => {
    api.get(`/public/pass/${encodeURIComponent(token)}`).then(({ data }) => setPass(data.pass)).catch((reason) => setError(getErrorMessage(reason)));
  }, [token]);
  return <PublicShell>{
    error ? <ErrorMessage>{error}</ErrorMessage> : 
    !pass ? <p className="text-sm text-muted">Loading visitor pass…</p> : 
    <div className="text-center">
      <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-50 text-brand-600"><BadgeCheck /></span>
      <h1 className="mt-4 text-2xl font-bold text-ink">Your visitor pass</h1>
      <p className="mt-1 text-sm text-muted">Show this QR code to security at the entrance.</p><img src={pass.qrDataUrl} alt="Visitor pass QR code" className="mx-auto my-6 h-64 w-64 rounded-2xl border border-slate-100 p-3" />
      <p className="text-lg font-bold text-ink">{pass.visitor.name}</p>
      <p className="mt-1 text-sm text-muted">Visiting {pass.host.name}</p>
      <p className="mt-1 text-sm text-muted">{new Date(pass.visitDate).toLocaleDateString(undefined, { timeZone: "UTC" })} · {pass.purpose}</p>
      <Button variant="secondary" className="mt-6" onClick={() => window.print()}>Print pass</Button>
    </div>
    }</PublicShell>;
}

function PublicShell({ children }) {
  return <div className="min-h-screen bg-canvas px-4 py-8 sm:py-14"><div className="mx-auto max-w-lg rounded-3xl border border-slate-100 bg-white p-6 shadow-card sm:p-9"><Link to="/" className="mb-8 inline-flex items-center gap-2 text-sm font-bold text-ink"><span className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-600 text-white"><ShieldCheck size={17} /></span>Smart VMS</Link>{children}</div></div>;
}
