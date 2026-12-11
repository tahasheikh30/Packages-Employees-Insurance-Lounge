import { useState } from "react";
import type { FormEvent } from "react";
import { api, ApiError } from "../../shared/api";
import { useSession } from "../../shared/auth/AuthGate";
import { useLoad } from "../../shared/useLoad";
import { ErrorBox, Field } from "../../shared/ui";

type Company = { id: string; code: string; name: string; is_active: boolean };

export function Companies() {
  const { can } = useSession();
  const { data, error, reload } = useLoad<Company[]>("/api/admin/companies");
  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const [problem, setProblem] = useState("");

  async function add(e: FormEvent) {
    e.preventDefault();
    setProblem("");
    try {
      await api("/api/admin/companies", { method: "POST", body: { code: code.trim().toLowerCase(), name: name.trim() } });
      setCode(""); setName(""); reload();
    } catch (err) { setProblem(err instanceof ApiError ? err.message : "Something went wrong."); }
  }
  return (
    <>
      <h1>Companies</h1>
      <ErrorBox>{error || problem}</ErrorBox>
      <table>
        <thead><tr><th>Name</th><th>Code</th><th>Status</th></tr></thead>
        <tbody>{data?.map((c) => <tr key={c.id}><td>{c.name}</td><td>{c.code}</td><td>{c.is_active ? "Active" : "Inactive"}</td></tr>)}</tbody>
      </table>
      {can("company.manage") && (
        <form className="card" style={{ marginTop: 24 }} onSubmit={add}>
          <h2>Add a company</h2>
          <Field label="Code" value={code} onChange={(e) => setCode(e.target.value)} hint="Lowercase letters, digits and dashes" required />
          <Field label="Name" value={name} onChange={(e) => setName(e.target.value)} required />
          <button className="btn">Add company</button>
        </form>
      )}
    </>
  );
}
