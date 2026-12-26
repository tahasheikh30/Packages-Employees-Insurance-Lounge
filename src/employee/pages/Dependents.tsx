import { useState } from "react";
import { api } from "../../shared/api";
import { day, words } from "../../shared/format";
import { useAction } from "../../shared/useAction";
import { useLoad } from "../../shared/useLoad";
import { ErrorBox, Field, SelectField } from "../../shared/ui";
import { Form } from "../../shared/Form";
import { toast } from "../../shared/toast";
import { PageHeading } from "../../shared/chrome";

type Dep = { id: string; relation: string; full_name: string; date_of_birth: string; id_number_masked: string | null };

export function Dependents() {
  const { data, error, reload } = useLoad<Dep[]>("/api/dependents");
  const [relation, setRelation] = useState("spouse");
  const [name, setName] = useState("");
  const [dob, setDob] = useState("");
  const [idn, setIdn] = useState("");
  const { problem, attempt } = useAction();
  const [removing, setRemoving] = useState<string | null>(null);

  async function run(job: () => Promise<unknown>, done: string) {
    await attempt(async () => { await job(); toast.success(done); reload(); });
  }
  const add = () =>
    void run(async () => {
      await api("/api/dependents", { method: "POST", body: { relation, full_name: name.trim(), date_of_birth: dob, ...(idn.trim() ? { id_number: idn.trim() } : {}) } });
      setName(""); setDob(""); setIdn("");
    }, `${name.trim()} was added to your family.`);

  return (
    <>
      <PageHeading eyebrow="Your family" title="My family">People you can include in a plan. ID numbers are stored securely and shown masked.</PageHeading>
      <ErrorBox>{error}</ErrorBox>
      <ul style={{ listStyle: "none", padding: 0 }}>
        {data?.map((d) => (
          <li key={d.id} className="card row" style={{ marginBottom: 8 }}>
            <span><strong>{d.full_name}</strong> · {words(d.relation)} · born {day(d.date_of_birth)} {d.id_number_masked && `· ${d.id_number_masked}`}</span>
            {removing === d.id ? (
              <span className="row">
                <button className="btn" onClick={() => { setRemoving(null); void run(() => api(`/api/dependents/${d.id}`, { method: "DELETE" }), `${d.full_name} was removed.`); }}>Yes, remove</button>
                <button className="linkish" onClick={() => setRemoving(null)}>Keep</button>
              </span>
            ) : (
              <button className="linkish" aria-label={`Remove ${d.full_name}`} onClick={() => setRemoving(d.id)}>Remove</button>
            )}
          </li>
        ))}
      </ul>
      <Form className="card" onValid={add}>
        <h2>Add a person</h2>
        <SelectField id="d-rel" label="Relation" value={relation} onChange={(e) => setRelation(e.target.value)}>
          <option value="spouse">Spouse</option><option value="child">Child</option><option value="parent">Parent</option>
        </SelectField>
        <Field label="Full name" value={name} onChange={(e) => setName(e.target.value)} required />
        <Field label="Date of birth" type="date" max={new Date().toISOString().slice(0, 10)} value={dob} onChange={(e) => setDob(e.target.value)} required />
        <Field label="ID number (optional)" pattern="[0-9 \-]*" title="Use digits, spaces and dashes only." value={idn} onChange={(e) => setIdn(e.target.value)} />
        <ErrorBox>{problem}</ErrorBox>
        <button className="btn">Add person</button>
      </Form>
    </>
  );
}
