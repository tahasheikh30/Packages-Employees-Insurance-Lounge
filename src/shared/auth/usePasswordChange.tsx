import { useState } from "react";
import { toast } from "../toast";
import { Field } from "../ui";
import { useAction } from "../useAction";
import { authApi } from "./authApi";

export function NewPasswordField({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  return <Field label="New password" type="password" autoComplete="new-password" value={value} onChange={(e) => onChange(e.target.value)} required />;
}

/** Changing a password while signed in: the three fields and the call. The server answers with a new sign-in token. */
export function usePasswordChange(onChanged: (token: string) => void) {
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [again, setAgain] = useState("");
  const { problem, busy, attempt } = useAction();

  const submit = () => void attempt(async () => {
    const t = await authApi.change(current, next);
    setCurrent(""); setNext(""); setAgain("");
    toast.success("Your password has been changed.");
    onChanged(t.access_token);
  });
  const fields = (
    <>
      <Field label="Current password" type="password" autoComplete="current-password" value={current} onChange={(e) => setCurrent(e.target.value)} required />
      <NewPasswordField value={next} onChange={setNext} />
      <Field label="Confirm new password" type="password" autoComplete="new-password" value={again} onChange={(e) => setAgain(e.target.value)} required check={again && next !== again ? "The new passwords do not match." : ""} />
    </>
  );
  return { problem, busy, submit, fields };
}
