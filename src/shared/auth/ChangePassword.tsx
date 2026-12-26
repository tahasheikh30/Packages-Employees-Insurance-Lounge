import { useState } from "react";
import { authApi } from "./authApi";
import { errorText } from "../api";
import { Form } from "../Form";
import { toast } from "../toast";
import { ErrorBox, Field } from "../ui";
import { AuthPage } from "../chrome";

export function ChangePassword({ onChanged, forced = false }: { onChanged: (token: string) => void; forced?: boolean }) {
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [again, setAgain] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit() {
    setError("");
    setBusy(true);
    try {
      const t = await authApi.change(current, next);
      toast.success("Your password has been changed.");
      onChanged(t.access_token);
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthPage title="Change your password">
      <Form onValid={() => void submit()}>
        {forced && <p className="hint">You need to choose a new password before you continue.</p>}
        <ErrorBox>{error}</ErrorBox>
        <Field label="Current password" type="password" autoComplete="current-password" value={current} onChange={(e) => setCurrent(e.target.value)} required />
        <Field label="New password" type="password" autoComplete="new-password" value={next} onChange={(e) => setNext(e.target.value)} required />
        <Field label="Confirm new password" type="password" autoComplete="new-password" value={again} onChange={(e) => setAgain(e.target.value)} required check={again && next !== again ? "The new passwords do not match." : ""} />
        <button className="btn block" disabled={busy}>Change password</button>
      </Form>
    </AuthPage>
  );
}
