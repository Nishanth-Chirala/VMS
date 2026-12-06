import { useState } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { ArrowLeft, ArrowRight, ShieldCheck } from "lucide-react";
import { api, getErrorMessage } from "../services/api";
import { Button, ErrorMessage, Field, Loading, SelectField } from "../components/ui";

export function StaffSignupPage() {
  const [step, setStep] = useState("details");
  const [email, setEmail] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [registrationDetails, setRegistrationDetails] = useState(null);
  const departmentsQuery = useQuery({
    queryKey: ["public-departments"],
    queryFn: async () => (await api.get("/public/departments")).data.departments
  });
  const detailsForm = useForm();
  const codeForm = useForm();

  const requestCode = async (values) => {
    setError("");
    setBusy(true);
    const registration = {
      name: values.name,
      email: values.email,
      password: values.password,
      department: values.department
    };
    try {
      const { data } = await api.post("/auth/staff-signup/request-code", registration);
      setRegistrationDetails(registration);
      setEmail(data.email);
      setStep("verify");
    } catch (reason) {
      setError(getErrorMessage(reason));
    } finally {
      setBusy(false);
    }
  };

  const verifyCode = async ({ code }) => {
    setError("");
    setBusy(true);
    try {
      await api.post("/auth/staff-signup/verify-code", { email, code });
      setRegistrationDetails(null);
      setStep("complete");
    } catch (reason) {
      setError(getErrorMessage(reason));
    } finally {
      setBusy(false);
    }
  };

  const resendCode = () => {
    if (registrationDetails) requestCode(registrationDetails);
  };

  return <div className="grid min-h-screen place-items-center bg-canvas p-4">
    <div className="w-full max-w-xl rounded-3xl bg-white p-7 shadow-card sm:p-9">
      <Link to="/login" className="mb-8 inline-flex items-center gap-2 text-sm font-bold text-ink">
        <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-600 text-white"><ShieldCheck size={17} /></span>
        Smart VMS
      </Link>
      {step === "details" && <>
        <p className="text-sm font-bold uppercase tracking-[0.16em] text-brand-600">Staff access</p>
        <h1 className="mt-2 text-2xl font-bold text-ink">Request an employee account</h1>
        <p className="mt-2 text-sm leading-6 text-muted">Verify your work email and select your department. An administrator must approve your account before you can sign in.</p>
        {error && <div className="mt-5"><ErrorMessage>{error}</ErrorMessage></div>}
        <form onSubmit={detailsForm.handleSubmit(requestCode)} className="mt-6 space-y-4">
          <Field label="Full name" autoComplete="name" required error={detailsForm.formState.errors.name?.message} {...detailsForm.register("name", { required: "Name is required." })} />
          <Field label="Work email" type="email" autoComplete="email" required error={detailsForm.formState.errors.email?.message} {...detailsForm.register("email", { required: "Email is required." })} />
          <Field label="Password (at least 10 characters)" type="password" autoComplete="new-password" minLength={10} required error={detailsForm.formState.errors.password?.message} {...detailsForm.register("password", { required: "Password is required.", minLength: { value: 10, message: "Use at least 10 characters." } })} />
          <Field label="Confirm password" type="password" autoComplete="new-password" required error={detailsForm.formState.errors.confirmPassword?.message} {...detailsForm.register("confirmPassword", {
            required: "Confirm your password.",
            validate: (value) => value === detailsForm.getValues("password") || "Passwords do not match."
          })} />
          {departmentsQuery.isLoading ? <Loading label="Loading departments..." /> : departmentsQuery.error ? (
            <ErrorMessage>{getErrorMessage(departmentsQuery.error)}</ErrorMessage>
          ) : (departmentsQuery.data || []).length === 0 ? (
            <ErrorMessage>No active departments are available. Contact an administrator.</ErrorMessage>
          ) : (
            <SelectField label="Department" required error={detailsForm.formState.errors.department?.message} {...detailsForm.register("department", { required: "Choose your department." })}>
              <option value="">Select department</option>
              {departmentsQuery.data.map((department) => <option key={department._id} value={department._id}>{department.name}</option>)}
            </SelectField>
          )}
          <Button type="submit" className="w-full" disabled={busy || departmentsQuery.isLoading || !departmentsQuery.data?.length}>
            {busy ? "Sending verification code..." : "Continue with email verification"}<ArrowRight size={16} />
          </Button>
        </form>
      </>}
      {step === "verify" && <>
        <p className="text-sm font-bold uppercase tracking-[0.16em] text-brand-600">Verify your email</p>
        <h1 className="mt-2 text-2xl font-bold text-ink">Check your inbox</h1>
        <p className="mt-2 text-sm leading-6 text-muted">Enter the six-digit code sent to <strong className="text-ink">{email}</strong>. The code expires shortly.</p>
        {error && <div className="mt-5"><ErrorMessage>{error}</ErrorMessage></div>}
        <form onSubmit={codeForm.handleSubmit(verifyCode)} className="mt-6 space-y-4">
          <Field label="Verification code" inputMode="numeric" autoComplete="one-time-code" maxLength={6} required error={codeForm.formState.errors.code?.message} {...codeForm.register("code", { required: "Enter the verification code.", pattern: { value: /^\d{6}$/, message: "Enter the six-digit code." } })} />
          <Button type="submit" className="w-full" disabled={busy}>{busy ? "Verifying..." : "Verify and submit request"}<ArrowRight size={16} /></Button>
        </form>
        <button type="button" className="mt-4 text-sm font-medium text-brand-600 hover:text-brand-700" disabled={busy} onClick={resendCode}>Resend verification code</button>
        <p className="mt-1 text-xs text-muted">You can request another code after one minute.</p>
        <button type="button" className="mt-4 block text-sm font-medium text-muted hover:text-ink" onClick={() => { setStep("details"); setError(""); }}>
          <ArrowLeft className="mr-1 inline" size={14} />Edit registration details
        </button>
      </>}
      {step === "complete" && <>
        <h1 className="mt-2 text-2xl font-bold text-ink">Registration submitted</h1>
        <p className="mt-3 text-sm leading-6 text-muted">Your email is verified and your employee account request is awaiting administrator approval. You can sign in after it is approved.</p>
        <Link to="/login" className="mt-6 inline-flex items-center gap-2 text-sm font-semibold text-brand-600 hover:text-brand-700">Return to sign in<ArrowRight size={16} /></Link>
      </>}
      {step !== "complete" && <p className="mt-7 border-t border-slate-100 pt-5 text-center text-sm text-muted">Already have an account? <Link to="/login" className="font-semibold text-brand-600 hover:text-brand-700">Sign in</Link></p>}
    </div>
  </div>;
}
