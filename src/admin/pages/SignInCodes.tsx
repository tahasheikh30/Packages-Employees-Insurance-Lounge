import { useState } from "react";
import type { FormEvent } from "react";
import { api, ApiError } from "../../shared/api";
import { Choice } from "../../shared/Choice";
import { useLoad } from "../../shared/useLoad";
import { ErrorBox, Notice } from "../../shared/ui";
import { PageHead } from "../ui/PageHead";

type Codes = { employees: boolean; staff: boolean };
type State = "on" | "off";

const GROUPS: { key: keyof Codes; title: string; hint: string }[] = [
  { key: "employees", title: "Employees", hint: "Has no effect on employees who sign in with SAP." },
  { key: "staff", title: "Staff members", hint: "This includes administrators, so your own account." },
];

function CodesForm({ saved }: { saved: Codes }) {
  const [before, setBefore] = useState(saved);
  const [codes, setCodes] = useState(saved);
  const [error, setError] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const changed = GROUPS.some((g) => codes[g.key] !== before[g.key]);
  const anyOff = GROUPS.some((g) => !codes[g.key]);

  async function save(e: FormEvent) {
    e.preventDefault();
    setError(""); setNote(""); setBusy(true);
    try {
      const now = await api<Codes>("/api/admin/sign-in-codes", { method: "PUT", body: codes });
      setBefore(now); setCodes(now);
      setNote("Saved. It applies from the next sign-in.");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Something went wrong. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="setting-form" aria-label="Sign-in codes" onSubmit={save}>
      <ErrorBox>{error}</ErrorBox>
      <Notice>{note}</Notice>
      {GROUPS.map((g) => (
        <section className="setting-group" key={g.key} aria-labelledby={`${g.key}-h`}>
          <h2 id={`${g.key}-h`}>{g.title}</h2>
          <p className="setting-hint">{g.hint}</p>
          <Choice<State> name={g.key} legend={`Sign-in code for ${g.title.toLowerCase()}`} value={codes[g.key] ? "on" : "off"}
            onChange={(v) => { setNote(""); setCodes({ ...codes, [g.key]: v === "on" }); }}
            options={[["on", "On", "Password and emailed code"], ["off", "Off", "Password only"]]} />
        </section>
      ))}
      {anyOff && <p className="hint">With the code off, anyone who learns a password can sign in with it.</p>}
      <button className="btn pri" disabled={busy || !changed}>Save</button>
    </form>
  );
}

export function SignInCodes() {
  const { data, error } = useLoad<Codes>("/api/admin/sign-in-codes");
  return (
    <>
      <PageHead title="Sign-in codes" intro="Choose who is emailed a one-time code after typing their password." />
      <ErrorBox>{error}</ErrorBox>
      {!data && !error && <p role="status" className="hint">Loading…</p>}
      {data && <CodesForm saved={data} />}
    </>
  );
}
