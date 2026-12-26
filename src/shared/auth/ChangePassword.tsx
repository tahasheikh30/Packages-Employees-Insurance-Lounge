import { Form } from "../Form";
import { ErrorBox } from "../ui";
import { AuthPage } from "../chrome";
import { usePasswordChange } from "./usePasswordChange";

export function ChangePassword({ onChanged, forced = false }: { onChanged: (token: string) => void; forced?: boolean }) {
  const { problem, busy, submit, fields } = usePasswordChange(onChanged);
  return (
    <AuthPage title="Change your password">
      <Form onValid={submit}>
        {forced && <p className="hint">You need to choose a new password before you continue.</p>}
        <ErrorBox>{problem}</ErrorBox>
        {fields}
        <button className="btn block" disabled={busy}>Change password</button>
      </Form>
    </AuthPage>
  );
}
