import { useState } from "react";
import type { FormEvent } from "react";
import { api, ApiError } from "../../shared/api";
import { day, words } from "../../shared/format";
import { useLoad } from "../../shared/useLoad";
import { ErrorBox, Field } from "../../shared/ui";
import { PageHeading } from "../../shared/chrome";

type Dep = { id: string; relation: string; full_name: string; date_of_birth: string; id_number_masked: string | null };

export function Dependents() {
  const { data, error, reload } = useLoad<Dep[]>("/api/dependents");
  const [relation, setRelation] = useState("spouse");
  const [name, setName] = useState("");
  const [dob, setDob] = useState("");
  const [idn, setIdn] = useState("");
  const [problem, setProblem] = useState("");
  const [removing, setRemoving] = useState<string | null>(null);

  async function run(job: () => Promise<unknown>) {
    setProblem("");
    try { await job(); reload(); } catch (e) { setProblem(e instanceof ApiError ? e.message : "Something went wrong."); }
  }
  const add = (e: FormEvent) => {
    e.preventDefault();
    void run(async () => {
      await api("/api/dependents", { method: "POST", body: { relation, full_name: name.trim(), date_of_birth: dob, ...(idn.trim() ? { id_number: idn.trim() } : {}) } });
      setName(""); setDob(""); setIdn("");
    });
  };

  return (
    <>
      <PageHeading eyebrow="Your family" title="My family">People you can include in a plan. ID numbers are stored securely and shown masked.</PageHeading>
      <ErrorBox>{error || problem}</ErrorBox>
      <ul style={{ listStyle: "none", padding: 0 }}>
        {data?.map((d) => (
          <li key={d.id} className="card row" style={{ marginBottom: 8 }}>
            <span><strong>{d.full_name}</strong> · {words(d.relation)} · born {day(d.date_of_birth)} {d.id_number_masked && `· ${d.id_number_masked}`}</span>
            {removing === d.id ? (
              <span className="row">
                <button className="btn" onClick={() => { setRemoving(null); void run(() => api(`/api/dependents/${d.id}`, { method: "DELETE" })); }}>Yes, remove</button>
                <button className="linkish" onClick={() => setRemoving(null)}>Keep</button>
              </span>
            ) : (
              <button className="linkish" aria-label={`Remove ${d.full_name}`} onClick={() => setRemoving(d.id)}>Remove</button>
            )}
          </li>
        ))}
      </ul>
      <form className="card" onSubmit={add}>
        <h2>Add a person</h2>
        <div className="field">
          <label htmlFor="d-rel">Relation</label>
          <select id="d-rel" value={relation} onChange={(e) => setRelation(e.target.value)}>
            <option value="spouse">Spouse</option><option value="child">Child</option><option value="parent">Parent</option>
          </select>
        </div>
        <Field label="Full name" value={name} onChange={(e) => setName(e.target.value)} required />
        <Field label="Date of birth" type="date" value={dob} onChange={(e) => setDob(e.target.value)} required />
        <Field label="ID number (optional)" value={idn} onChange={(e) => setIdn(e.target.value)} />
        <button className="btn">Add person</button>
      </form>
    </>
  );
}
