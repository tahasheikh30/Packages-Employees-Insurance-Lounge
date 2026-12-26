import { useRef, useState } from "react";
import type { FormEvent, FormHTMLAttributes } from "react";
import { FormErrors, errorKey, problemWith, type Control } from "./formErrors";
import { toast } from "./toast";

/**
 * A form that checks itself when sent: each wrong control is marked with what to do, the first one is brought into view and
 * `onValid` runs only when nothing is wrong. The browser's own pop-up, which names one field at a time, is switched off.
 */
export function Form({ onValid, children, ...form }: { onValid: () => void } & Omit<FormHTMLAttributes<HTMLFormElement>, "onSubmit">) {
  const [errors, setErrors] = useState<Record<string, string>>({});

  const complaint = useRef(0); // the pop-up about marked fields, taken down once the form passes

  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const found: Record<string, string> = {};
    let first: Control | undefined;
    for (const el of Array.from(e.currentTarget.elements) as Control[]) {
      const problem = problemWith(el);
      if (!problem) continue;
      found[errorKey(el)] ??= problem;
      first ??= el;
    }
    setErrors(found);
    toast.dismiss(complaint.current);
    if (!first) return onValid();
    const count = Object.keys(found).length;
    complaint.current = toast.error(count === 1 ? "Please fix the field marked in red." : `Please fix the ${count} fields marked in red.`);
    first.focus();
    first.scrollIntoView?.({ block: "center" });
  }

  /** A control being changed drops its mark; it is checked again at the next send. */
  function edited(e: FormEvent<HTMLFormElement>) {
    const key = errorKey(e.target as Control);
    if (errors[key]) setErrors((all) => Object.fromEntries(Object.entries(all).filter(([k]) => k !== key)));
  }

  return (
    <FormErrors.Provider value={errors}>
      <form {...form} noValidate onSubmit={submit} onChange={edited}>{children}</form>
    </FormErrors.Provider>
  );
}
