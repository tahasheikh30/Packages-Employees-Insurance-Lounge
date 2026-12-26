import { useState } from "react";
import { authApi } from "./authApi";
import { Form } from "../Form";
import { toast } from "../toast";
import { ErrorBox, Field, Notice } from "../ui";
import { AuthPage } from "../chrome";
import { NewPasswordField } from "./usePasswordChange";
import { useAction } from "../useAction";

export function ForgotPassword({ onDone }: { onDone: () => void }) {
  const [identifier, setIdentifier] = useState("");
  const [code, setCode] = useState("");
  const [next, setNext] = useState("");
  const [challenge, setChallenge] = useState<string | null>(null);
  const [info, setInfo] = useState("");
  const { problem: error, busy, attempt } = useAction();

  const ask = () => {
    void attempt(async () => {
      const c = await authApi.forgot(identifier.trim());
      setChallenge(c.challenge_id);
      setInfo(c.message);
    });
  };
  const reset = () => {
    void attempt(async () => {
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
            <NewPasswordField value={next} onChange={setNext} />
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
