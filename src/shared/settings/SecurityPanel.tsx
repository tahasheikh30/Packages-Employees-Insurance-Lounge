import { useState } from "react";
import { errorText } from "../api";
import { authApi } from "../auth/authApi";
import { Form } from "../Form";
import { setToken } from "../session";
import { toast } from "../toast";
import { ErrorBox, Field } from "../ui";
import { useLoad } from "../useLoad";
import { Group, Row } from "./parts";

function PasswordForm({ onChanged }: { onChanged: () => void }) {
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
      setToken(t.access_token);
      setCurrent(""); setNext(""); setAgain("");
      toast.success("Your password has been changed.");
      onChanged();
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Form className="setting-form" onValid={() => void submit()}>
      <ErrorBox>{error}</ErrorBox>
      <Field label="Current password" type="password" autoComplete="current-password" value={current} onChange={(e) => setCurrent(e.target.value)} required />
      <Field label="New password" type="password" autoComplete="new-password" value={next} onChange={(e) => setNext(e.target.value)} required />
      <Field label="Confirm new password" type="password" autoComplete="new-password" value={again} onChange={(e) => setAgain(e.target.value)} required check={again && next !== again ? "The new passwords do not match." : ""} />
      <button className="btn pri" disabled={busy}>Change password</button>
    </Form>
  );
}

function OtherDevices({ onSignedOut }: { onSignedOut: () => void }) {
  const [asking, setAsking] = useState(false);
  const [error, setError] = useState("");

  async function signOut() {
    setError("");
    try {
      setToken((await authApi.signOutOthers()).access_token);
      setAsking(false);
      toast.success("Your other devices have been signed out.");
      onSignedOut();
    } catch (err) {
      setError(errorText(err));
    }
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
const when = (iso: string) => new Date(iso).toLocaleString("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });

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
          {signIns.data?.map((s) => <li key={s.at}><Row title={when(s.at)}><span>{METHODS[s.method]}</span></Row></li>)}
        </ul>
      </Group>
    </>
  );
}
