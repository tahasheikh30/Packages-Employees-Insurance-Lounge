import { useState } from "react";
import type { FormEvent } from "react";
import { authApi } from "./authApi";
import { ApiError } from "../api";
import { ErrorBox, Field } from "../ui";
import { AuthPage } from "../chrome";

export function ChangePassword({ onChanged, forced = false }: { onChanged: (token: string) => void; forced?: boolean }) {
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [again, setAgain] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError("");
    if (next !== again) return setError("The new passwords do not match.");
    setBusy(true);
    try {
      const t = await authApi.change(current, next);
      onChanged(t.access_token);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Something went wrong. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthPage title="Change your password">
      <form onSubmit={submit}>
        {forced && <p className="hint">You need to choose a new password before you continue.</p>}
        <ErrorBox>{error}</ErrorBox>
        <Field label="Current password" type="password" autoComplete="current-password" value={current} onChange={(e) => setCurrent(e.target.value)} required />
        <Field label="New password" type="password" autoComplete="new-password" value={next} onChange={(e) => setNext(e.target.value)} required />
        <Field label="Confirm new password" type="password" autoComplete="new-password" value={again} onChange={(e) => setAgain(e.target.value)} required />
        <button className="btn block" disabled={busy}>Change password</button>
      </form>
    </AuthPage>
  );
}
