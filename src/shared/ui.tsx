import type { InputHTMLAttributes, ReactNode, SelectHTMLAttributes, TextareaHTMLAttributes } from "react";
import { useContext, useEffect, useId, useRef } from "react";
import { FormErrors, type Control } from "./formErrors";

type Extras = {
  label: ReactNode;
  hint?: string;
  /** Wrong right now, shown at once. */
  error?: string;
  /** A rule the browser cannot know. It stops the form, and is shown when the form is sent. */
  check?: string;
};

/** What every labelled control shares: its ids, its message and how it is tied to them. */
function useControl<E extends Control>({ id, hint, error, check }: { id?: string; hint?: string; error?: string; check?: string }) {
  const own = useId();
  const key = id ?? own;
  const ref = useRef<E>(null);
  useEffect(() => { ref.current?.setCustomValidity(check ?? ""); }, [check]);
  const formError = useContext(FormErrors)[key];
  const message = error || formError;
  const described = [hint && `${key}-h`, message && `${key}-e`].filter(Boolean).join(" ") || undefined;
  return { id: key, message, props: { id: key, ref, "aria-describedby": described, "aria-invalid": message ? true : undefined } };
}

export function FieldError({ id, children }: { id: string; children?: ReactNode }) {
  return children ? <span id={`${id}-e`} className="field-error">{children}</span> : null;
}

function Labelled({ id, label, hint, message, children }: { id: string; label: ReactNode; hint?: string; message?: string; children: ReactNode }) {
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      {children}
      {hint && <span id={`${id}-h`} className="hint">{hint}</span>}
      <FieldError id={id}>{message}</FieldError>
    </div>
  );
}

export function Field({ label, hint, error, check, id, ...input }: Extras & InputHTMLAttributes<HTMLInputElement>) {
  const c = useControl<HTMLInputElement>({ id, hint, error, check });
  return <Labelled id={c.id} label={label} hint={hint} message={c.message}><input {...c.props} {...input} /></Labelled>;
}

export function SelectField({ label, hint, error, check, id, children, ...select }: Extras & SelectHTMLAttributes<HTMLSelectElement>) {
  const c = useControl<HTMLSelectElement>({ id, hint, error, check });
  return <Labelled id={c.id} label={label} hint={hint} message={c.message}><select {...c.props} {...select}>{children}</select></Labelled>;
}

export function TextAreaField({ label, hint, error, check, id, ...area }: Extras & TextareaHTMLAttributes<HTMLTextAreaElement>) {
  const c = useControl<HTMLTextAreaElement>({ id, hint, error, check });
  return <Labelled id={c.id} label={label} hint={hint} message={c.message}><textarea {...c.props} {...area} /></Labelled>;
}

/** A tick box with its sentence beside it. */
export function CheckField({ children, className = "check", id, ...input }: { children: ReactNode } & InputHTMLAttributes<HTMLInputElement>) {
  const c = useControl<HTMLInputElement>({ id });
  return (
    <>
      <label className={className} htmlFor={c.id}>
        <input type="checkbox" {...c.props} {...input} />
        <span>{children}</span>
      </label>
      <FieldError id={c.id}>{c.message}</FieldError>
    </>
  );
}

/** A failure the person has to read: it is brought into view in case the button that caused it is far from it. */
export function ErrorBox({ children }: { children?: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  // The braces matter: newer browsers return a promise here, and React would call it as the effect's clean-up.
  useEffect(() => { ref.current?.scrollIntoView?.({ block: "nearest" }); }, [children]);
  return children ? <div role="alert" className="alert" ref={ref}>{children}</div> : null;
}

export function Notice({ children }: { children?: ReactNode }) {
  return children ? <div role="status" className="notice">{children}</div> : null;
}
