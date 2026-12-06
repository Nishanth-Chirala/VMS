import { forwardRef } from "react";
import { LoaderCircle } from "lucide-react";

export function Button({ children, variant = "primary", className = "", type = "button", ...props }) {
  const styles = {
    primary: "bg-brand-600 text-white hover:bg-brand-700 focus:ring-brand-100",
    secondary: "border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 focus:ring-slate-100",
    danger: "bg-rose-50 text-rose-700 hover:bg-rose-100 focus:ring-rose-100",
    ghost: "text-slate-600 hover:bg-slate-100 focus:ring-slate-100"
  };
  return <button type={type} className={`inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition focus:outline-none focus:ring-4 disabled:cursor-not-allowed disabled:opacity-60 ${styles[variant]} ${className}`} {...props}>{children}</button>;
}

export const Field = forwardRef(function Field({ label, error, className = "", ...props }, ref) {
  return <label className={`block ${className}`}><span className="mb-1.5 block text-sm font-medium text-slate-700">{label}</span><input ref={ref} className="field" {...props} />{error && <span className="mt-1 block text-xs text-rose-600">{error}</span>}</label>;
});

export const SelectField = forwardRef(function SelectField({ label, error, children, ...props }, ref) {
  return <label className="block"><span className="mb-1.5 block text-sm font-medium text-slate-700">{label}</span><select ref={ref} className="field" {...props}>{children}</select>{error && <span className="mt-1 block text-xs text-rose-600">{error}</span>}</label>;
});

export const TextAreaField = forwardRef(function TextAreaField({ label, error, ...props }, ref) {
  return <label className="block"><span className="mb-1.5 block text-sm font-medium text-slate-700">{label}</span><textarea ref={ref} className="field min-h-24 resize-y" {...props} />{error && <span className="mt-1 block text-xs text-rose-600">{error}</span>}</label>;
});

export function PageTitle({ eyebrow, title, description, action }) {
  return <div className="mb-7 flex flex-wrap items-end justify-between gap-4"><div>{eyebrow && <p className="mb-2 text-xs font-bold uppercase tracking-[0.16em] text-brand-600">{eyebrow}</p>}<h1 className="text-2xl font-bold tracking-tight text-ink sm:text-3xl">{title}</h1>{description && <p className="mt-1.5 text-sm text-muted">{description}</p>}</div>{action}</div>;
}

export function Panel({ title, action, children, className = "" }) {
  return <section className={`rounded-2xl border border-slate-100 bg-white p-5 shadow-card sm:p-6 ${className}`}>{(title || action) && <div className="mb-5 flex items-center justify-between gap-3"><h2 className="font-semibold text-ink">{title}</h2>{action}</div>}{children}</section>;
}

export function Loading({ label = "Loading..." }) {
  return <div className="flex items-center justify-center gap-2 py-12 text-sm text-muted"><LoaderCircle className="h-4 w-4 animate-spin" />{label}</div>;
}

export function ErrorMessage({ children }) {
  return <div role="alert" className="rounded-xl border border-rose-100 bg-rose-50 px-4 py-3 text-sm text-rose-700">{children}</div>;
}

export function EmptyState({ title = "Nothing here yet", children }) {
  return <div className="rounded-xl border border-dashed border-slate-200 px-6 py-10 text-center"><p className="font-semibold text-ink">{title}</p>{children && <p className="mt-1 text-sm text-muted">{children}</p>}</div>;
}

export function StatusBadge({ status }) {
  const styles = {
    pending: "bg-amber-50 text-amber-700",
    approved: "bg-emerald-50 text-emerald-700",
    rejected: "bg-rose-50 text-rose-700",
    cancelled: "bg-slate-100 text-slate-600",
    checked_in: "bg-sky-50 text-sky-700",
    completed: "bg-violet-50 text-violet-700",
    expired: "bg-slate-100 text-slate-600"
  };
  return <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold capitalize ${styles[status] || styles.pending}`}>{String(status || "").replace("_", " ")}</span>;
}
