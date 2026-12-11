import { useState } from "react";
import type { FormEvent } from "react";
import { authApi } from "./authApi";
import { ApiError } from "../api";
import { ErrorBox, Field, Notice } from "../ui";

export function ForgotPassword({ onDone }: { onDone: () => void }) {
  const [identifier, setIdentifier] = useState("");
  const [code, setCode] = useState("");
  const [next, setNext] = useState("");
  const [challenge, setChallenge] = useState<string | null>(null);
  const [info, setInfo] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function run(job: () => Promise<void>) {
    setBusy(true);
    setError("");
    try {
      await job();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Something went wrong. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  const ask = (e: FormEvent) => {
    e.preventDefault();
    void run(async () => {
      const c = await authApi.forgot(identifier.trim());
      setChallenge(c.challenge_id);
      setInfo(c.message);
    });
  };
  const reset = (e: FormEvent) => {
    e.preventDefault();
    void run(async () => {
      await authApi.reset(challenge!, code.trim(), next);
      onDone();
    });
  };

  return (
    <main className="auth">
      <div className="card">
        <h1>Reset your password</h1>
        <ErrorBox>{error}</ErrorBox>
        {challenge ? (
          <form onSubmit={reset}>
            <Notice>{info}</Notice>
            <Field label="6-digit code" inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={code} onChange={(e) => setCode(e.target.value)} required />
            <Field label="New password" type="password" autoComplete="new-password" value={next} onChange={(e) => setNext(e.target.value)} required />
            <button className="btn block" disabled={busy}>Set new password</button>
          </form>
        ) : (
          <form onSubmit={ask}>
            <Field label="Employee number or email" autoComplete="username" value={identifier} onChange={(e) => setIdentifier(e.target.value)} required />
            <button className="btn block" disabled={busy}>Send code</button>
          </form>
        )}
      </div>
    </main>
  );
}
