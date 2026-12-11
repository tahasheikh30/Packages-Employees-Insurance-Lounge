import type { InputHTMLAttributes, ReactNode } from "react";
import { useId } from "react";

export function Field({ label, hint, error, ...input }: { label: string; hint?: string; error?: string } & InputHTMLAttributes<HTMLInputElement>) {
  const id = useId();
  const described = [hint && `${id}-h`, error && `${id}-e`].filter(Boolean).join(" ") || undefined;
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <input id={id} aria-describedby={described} aria-invalid={error ? true : undefined} {...input} />
      {hint && <span id={`${id}-h`} className="hint">{hint}</span>}
      {error && <span id={`${id}-e`} className="hint" style={{ color: "var(--bad)" }}>{error}</span>}
    </div>
  );
}

export function ErrorBox({ children }: { children?: ReactNode }) {
  return children ? <div role="alert" className="alert">{children}</div> : null;
}

export function Notice({ children }: { children?: ReactNode }) {
  return children ? <div role="status" className="notice">{children}</div> : null;
}
