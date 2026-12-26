import { createContext } from "react";

/** What is wrong with each control of the surrounding `<Form>`, by the control's id (radio buttons: by their name). */
export const FormErrors = createContext<Record<string, string>>({});

export type Control = HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement;

export const errorKey = (el: Control) => (el.type === "radio" ? el.name : el.id);

const onDate = (iso: string) => new Date(`${iso}T00:00:00`).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });

const MISSING: Record<string, string> = {
  checkbox: "Tick this box to continue.", radio: "Choose one of these.", "select-one": "Choose an option.",
};

/** A plain sentence saying what to do about this control, or "" when there is nothing wrong with it. */
export function problemWith(el: Control): string {
  if (!el.willValidate) return "";
  const v = el.validity;
  if (v.customError) return el.validationMessage;
  if (el.type === "file") return el.required && !(el as HTMLInputElement).files?.length ? "Choose a file." : "";
  const blank = el.required && el.value !== "" && el.value.trim() === ""; // only spaces: an empty one is valueMissing
  if (v.valueMissing || blank) return MISSING[el.type] ?? "Fill in this field.";
  if (v.valid) return "";
  const { min, max, minLength } = el as HTMLInputElement;
  if (v.typeMismatch && el.type === "email") return "Enter a full email address, such as name@company.com.";
  if (v.patternMismatch) return el.title || "Check how this is written.";
  if (v.tooShort) return `Enter at least ${minLength} characters.`;
  if (v.rangeUnderflow) return el.type === "date" ? `Choose ${onDate(min)} or a later date.` : `Enter ${min} or more.`;
  if (v.rangeOverflow) return el.type === "date" ? `Choose ${onDate(max)} or an earlier date.` : `Enter ${max} or less.`;
  return "Enter a valid value.";
}
