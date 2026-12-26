import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { authApi } from "./authApi";
import { ApiError } from "../api";
import { ErrorBox, Field, Notice } from "../ui";
import { AuthPage } from "../chrome";

type Props = { onSignedIn: (token: string, mustChangePassword: boolean) => void; staff?: boolean; onForgot?: () => void };

const say = (e: unknown) => (e instanceof ApiError ? e.message : "Something went wrong. Please try again.");

export function SignIn({ onSignedIn, staff = false, onForgot }: Props) {
  const [sso, setSso] = useState(false);
  // Employees: wait to learn whether SAP sign-in is on before showing any form, so a password form never flashes up first.
  const [known, setKnown] = useState(staff);
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [challenge, setChallenge] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (staff) return;
    authApi.methods().then((m) => setSso(m.sso)).catch(() => setSso(false)).finally(() => setKnown(true));
  }, [staff]);

  async function run(job: () => Promise<void>) {
    setBusy(true);
    setError("");
    setInfo("");
    try {
      await job();
    } catch (e) {
      setError(say(e));
    } finally {
      setBusy(false);
    }
  }

  const submitCredentials = (e: FormEvent) => {
    e.preventDefault();
    void run(async () => {
      const c = await authApi.login(identifier.trim(), password);
      if ("access_token" in c) return onSignedIn(c.access_token, c.must_change_password);
      setChallenge(c.challenge_id);
      setInfo(c.message);
    });
  };

  const submitCode = (e: FormEvent) => {
    e.preventDefault();
    void run(async () => {
      const t = await authApi.verify(challenge!, code.trim());
      onSignedIn(t.access_token, t.must_change_password);
    });
  };

  const resend = () =>
    void run(async () => {
      await authApi.resend(challenge!);
      setInfo("We sent you a new code.");
    });

  return (
    <AuthPage staff={staff} title={staff ? "Staff sign in" : sso ? "Sign in" : "Sign in with your employee email or ID"}>
        <ErrorBox>{error}</ErrorBox>
        {!known ? (
          <p className="hint" role="status">One moment.</p>
        ) : sso && !staff ? (
          // With SAP sign-in on, employees have no other way in: no password, no reset, no code.
          <div className="stack">
            <p>Sign in with your SAP account.</p>
            <a className="btn pri block" href="/api/auth/sso/login">Sign in with SAP</a>
            <p className="hint">Not an employee? <a href="/admin/">Staff sign in</a></p>
          </div>
        ) : challenge ? (
          <form onSubmit={submitCode}>
            <Notice>{info}</Notice>
            <Field label="6-digit code" inputMode="numeric" autoComplete="one-time-code" maxLength={6}
              value={code} onChange={(e) => setCode(e.target.value)} required hint="We emailed it to you." />
            <button className="btn block" disabled={busy}>Sign in</button>
            <button type="button" className="linkish" onClick={resend} disabled={busy}>Send a new code</button>
          </form>
        ) : (
          <form onSubmit={submitCredentials}>
            <Field label={staff ? "Email" : "Employee number or email"} autoComplete="username"
              value={identifier} onChange={(e) => setIdentifier(e.target.value)} required />
            <Field label="Password" type="password" autoComplete="current-password"
              value={password} onChange={(e) => setPassword(e.target.value)} required />
            <button className="btn block" disabled={busy}>Continue</button>
            {onForgot && <button type="button" className="linkish" onClick={onForgot}>Forgot your password?</button>}
          </form>
        )}
    </AuthPage>
  );
}
