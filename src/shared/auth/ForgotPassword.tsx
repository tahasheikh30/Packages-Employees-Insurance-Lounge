import { useState } from "react";
import { authApi } from "./authApi";
import { errorText } from "../api";
import { Form } from "../Form";
import { toast } from "../toast";
import { ErrorBox, Field, Notice } from "../ui";
import { AuthPage } from "../chrome";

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
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  }

  const ask = () => {
    void run(async () => {
      const c = await authApi.forgot(identifier.trim());
      setChallenge(c.challenge_id);
      setInfo(c.message);
    });
  };
  const reset = () => {
    void run(async () => {
      await authApi.reset(challenge!, code.trim(), next);
      toast.success("Your password has been reset. Sign in with the new one.");
      onDone();
    });
  };

  return (
    <AuthPage title="Reset your password">
        <ErrorBox>{error}</ErrorBox>
        {challenge ? (
          <Form onValid={reset}>
            <Notice>{info}</Notice>
            <Field label="6-digit code" inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={code} onChange={(e) => setCode(e.target.value)} required />
            <Field label="New password" type="password" autoComplete="new-password" value={next} onChange={(e) => setNext(e.target.value)} required />
            <button className="btn block" disabled={busy}>Set new password</button>
          </Form>
        ) : (
          <Form onValid={ask}>
            <Field label="Employee number or email" autoComplete="username" value={identifier} onChange={(e) => setIdentifier(e.target.value)} required />
            <button className="btn block" disabled={busy}>Send code</button>
          </Form>
        )}
    </AuthPage>
  );
}
