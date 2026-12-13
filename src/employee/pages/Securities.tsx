import { useEffect, useMemo, useRef, useState } from "react";
import type { FormEvent } from "react";
import { ApiError, postForm } from "../../shared/api";
import { day, words } from "../../shared/format";
import { useLoad } from "../../shared/useLoad";
import { ErrorBox, Field, Notice } from "../../shared/ui";
import { PageHeading } from "../../shared/chrome";

type Employment = {
  id: string; company_name: string; employee_no: string; department: string | null; grade: string | null; status: string;
  full_name: string; work_email: string; mobile: string | null; cnic_last4: string;
};
type Request = { id: string; status: string; created_at: string; company_name: string; documents: { kind: string; filename: string }[] };

const KINDS = [
  { kind: "cnic_front", label: "CNIC front", hint: "A clear picture of the front of your CNIC." },
  { kind: "cnic_back", label: "CNIC back", hint: "A clear picture of the back of your CNIC." },
  { kind: "cheque_leaf", label: "Cheque leaf", hint: "A picture of a cheque leaf from the bank account you want to use." },
] as const;
type Kind = (typeof KINDS)[number]["kind"];
const TYPES = ["image/jpeg", "image/png"];
const MAX = 10 * 1024 * 1024;
const OPEN = ["submitted", "in_progress", "opened"];
const STATUS: Record<string, string> = {
  submitted: "Received", in_progress: "IGI Securities is working on it", opened: "Account opened", rejected: "Not accepted",
};

function Picture({ kind, label, hint, file, onPick }: { kind: Kind; label: string; hint: string; file: File | undefined; onPick: (f: File | undefined, why?: string) => void }) {
  const url = useMemo(() => (file && typeof URL.createObjectURL === "function" ? URL.createObjectURL(file) : ""), [file]);
  useEffect(() => () => { if (url) URL.revokeObjectURL(url); }, [url]);
  return (
    <div className="field">
      <label htmlFor={`sec-${kind}`}>{label}</label>
      <input id={`sec-${kind}`} type="file" accept=".jpg,.jpeg,.png,image/jpeg,image/png"
        onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = "";
          if (!f) return;
          if (!TYPES.includes(f.type)) return onPick(undefined, `${label}: please choose a JPEG or PNG picture.`);
          if (f.size > MAX) return onPick(undefined, `${label}: that picture is larger than 10 MB.`);
          onPick(f);
        }} />
      <span className="hint">{file ? `Chosen: ${file.name}` : hint}</span>
      {url && <img src={url} alt={`Preview of your ${label.toLowerCase()}`} style={{ maxWidth: 220, maxHeight: 140, borderRadius: 8, marginTop: 6 }} />}
    </div>
  );
}

export function Securities() {
  const jobs = useLoad<Employment[]>("/api/me/employments");
  const mine = useLoad<Request[]>("/api/securities-requests");
  const [jobId, setJobId] = useState("");
  const [files, setFiles] = useState<Partial<Record<Kind, File>>>({});
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const key = useRef(crypto.randomUUID()); // a double click or retry is the same request

  const active = (jobs.data ?? []).filter((j) => j.status === "active");
  const job = active.find((j) => j.id === jobId) ?? active[0];
  const requests = mine.data ?? [];
  const open = requests.find((r) => OPEN.includes(r.status) && (!job || r.company_name === job.company_name));
  const ready = KINDS.every((k) => files[k.kind]);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!ready || busy) return;
    setBusy(true);
    setError("");
    try {
      const form = new FormData();
      for (const k of KINDS) form.append(k.kind, files[k.kind]!);
      if (active.length > 1 && job) form.append("employment_id", job.id);
      await postForm("/api/securities-requests", form, key.current);
      setSent(true);
      setFiles({});
      key.current = crypto.randomUUID();
      mine.reload();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Something went wrong. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <PageHeading eyebrow="IGI Securities" title="Open a securities account" />
      <ErrorBox>{error || jobs.error || mine.error}</ErrorBox>
      {sent && <Notice>Thank you. We have your request and will email you. IGI Securities will contact you to finish opening the account.</Notice>}

      {requests.length > 0 && (
        <section className="wcard" aria-label="Your requests">
          <h2>Your requests</h2>
          <ul>
            {requests.map((r) => (
              <li key={r.id}><b>{STATUS[r.status] ?? words(r.status)}</b>, sent {day(r.created_at.slice(0, 10))} ({r.company_name}). Pictures: {r.documents.map((d) => words(d.kind)).join(", ")}.</li>
            ))}
          </ul>
        </section>
      )}

      {sent ? null : open ? (
        <Notice>You already have a request with IGI Securities that is still being handled, so you cannot send another one yet.</Notice>
      ) : (
        <form className="wcard stack" onSubmit={submit} aria-label="Open a securities account">
          <p className="sub">We already have your details from your employee record. All we need are three pictures.</p>
          {job && (
            <fieldset className="mine" aria-describedby="sec-mine-note">
              <legend>Your details</legend>
              <p className="hint" id="sec-mine-note">These come from your employee record and cannot be changed here. If something is wrong, ask HR to correct it.</p>
              {active.length > 1 && (
                <div className="field">
                  <label htmlFor="sec-company">Opening through</label>
                  <select id="sec-company" value={job.id} onChange={(e) => setJobId(e.target.value)}>
                    {active.map((j) => <option key={j.id} value={j.id}>{j.company_name} ({j.employee_no})</option>)}
                  </select>
                </div>
              )}
              <div className="mine-grid">
                <Field label="Full name" value={job.full_name} disabled readOnly />
                <Field label="Employee number" value={job.employee_no} disabled readOnly />
                <Field label="Company" value={job.company_name} disabled readOnly />
                <Field label="Work email" value={job.work_email} disabled readOnly />
                <Field label="Mobile" value={job.mobile ?? "Not on record"} disabled readOnly />
                <Field label="CNIC" value={`Ending in ${job.cnic_last4}`} disabled readOnly />
              </div>
            </fieldset>
          )}
          <fieldset className="pics">
            <legend>Your pictures</legend>
            <p className="hint">JPEG or PNG, up to 10 MB each. They are kept encrypted, and each one must be a different picture.</p>
            {KINDS.map((k) => (
              <Picture key={k.kind} {...k} file={files[k.kind]}
                onPick={(f, why) => { setError(why ?? ""); if (f) setFiles((s) => ({ ...s, [k.kind]: f })); }} />
            ))}
          </fieldset>
          <button className="btn pri" type="submit" disabled={!ready || busy || !job}>{busy ? "Sending..." : "Send my request"}</button>
        </form>
      )}
    </>
  );
}
