import { useState } from "react";
import { authApi } from "../auth/authApi";
import { usePasswordChange } from "../auth/usePasswordChange";
import { Form } from "../Form";
import { dateTime } from "../format";
import { setToken } from "../session";
import { toast } from "../toast";
import { ErrorBox } from "../ui";
import { useAction } from "../useAction";
import { useLoad } from "../useLoad";
import { Group, Row } from "./parts";

function PasswordForm({ onChanged }: { onChanged: () => void }) {
  const { problem, busy, submit, fields } = usePasswordChange((token) => { setToken(token); onChanged(); });
  return (
    <Form className="setting-form" onValid={submit}>
      <ErrorBox>{problem}</ErrorBox>
      {fields}
      <button className="btn pri" disabled={busy}>Change password</button>
    </Form>
  );
}

function OtherDevices({ onSignedOut }: { onSignedOut: () => void }) {
  const [asking, setAsking] = useState(false);
  const { problem: error, attempt } = useAction();

  async function signOut() {
    await attempt(async () => {
      setToken((await authApi.signOutOthers()).access_token);
      setAsking(false);
      toast.success("Your other devices have been signed out.");
      onSignedOut();
    });
  }

  return (
    <Group title="Other devices" hint="Use this if you signed in on a shared computer or lost a phone. You stay signed in here.">
      <ErrorBox>{error}</ErrorBox>
      {asking ? (
        <div className="setting-actions">
          <button type="button" className="btn pri sm" onClick={() => void signOut()}>Yes, sign them out</button>
          <button type="button" className="btn ghost sm" onClick={() => setAsking(false)}>Keep them</button>
        </div>
      ) : (
        <div className="setting-actions"><button type="button" className="btn sec sm" onClick={() => setAsking(true)}>Sign out other devices</button></div>
      )}
    </Group>
  );
}

type SignIn = { at: string; method: "password" | "code" | "sap" };
const METHODS: Record<SignIn["method"], string> = { password: "Password", code: "Password and emailed code", sap: "SAP sign-in" };

export function SecurityPanel() {
  const signIns = useLoad<SignIn[]>("/api/me/sign-ins");
  return (
    <>
      <Group title="Change your password" hint="Choose a password you do not use anywhere else. Changing it signs out your other devices.">
        <PasswordForm onChanged={signIns.reload} />
      </Group>
      <OtherDevices onSignedOut={signIns.reload} />
      <Group title="Recent sign-ins" hint="If one of these was not you, change your password.">
        <ErrorBox>{signIns.error}</ErrorBox>
        <ul className="setting-list">
          {signIns.data?.map((s) => <li key={s.at}><Row title={dateTime(s.at)}><span>{METHODS[s.method]}</span></Row></li>)}
        </ul>
      </Group>
    </>
  );
}
