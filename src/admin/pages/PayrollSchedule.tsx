import { useState } from "react";
import type { FormEvent } from "react";
import { api, ApiError } from "../../shared/api";
import { useLoad } from "../../shared/useLoad";
import { ErrorBox, Field, Notice } from "../../shared/ui";

type Schedule = { enabled: boolean; day: number; time: string; next_send: string | null };

const DAYS = Array.from({ length: 28 }, (_, i) => i + 1);
const when = (iso: string) =>
  new Date(iso).toLocaleString("en-GB", { dateStyle: "long", timeStyle: "short", timeZone: "Asia/Karachi" });

function ScheduleForm({ saved, editable }: { saved: Schedule; editable: boolean }) {
  const [current, setCurrent] = useState(saved);
  const [form, setForm] = useState(saved);
  const [error, setError] = useState("");
  const [note, setNote] = useState("");

  function change(patch: Partial<Schedule>) {
    setNote("");
    setForm({ ...form, ...patch });
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError(""); setNote("");
    try {
      const { enabled, day, time } = form;
      const now = await api<Schedule>("/api/admin/payroll-schedule", { method: "PUT", body: { enabled, day, time } });
      setCurrent(now); setForm(now);
      setNote("Schedule saved.");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Something went wrong. Please try again.");
    }
  }

  return (
    <form className="card form-grid" aria-label="Payroll email schedule" onSubmit={submit}>
      <h2>Monthly payroll email</h2>
      <p className="hint">
        One day and time for every company. The file lists that month's deductions, including any HR has not approved yet.
      </p>
      <ErrorBox>{error}</ErrorBox>
      <Notice>{note}</Notice>
      <label className="row" style={{ justifyContent: "flex-start", minHeight: 44 }}>
        <input type="checkbox" checked={form.enabled} disabled={!editable} onChange={(e) => change({ enabled: e.target.checked })} />
        Email the payroll files every month
      </label>
      <div className="field">
        <label htmlFor="send-day">Day of the month</label>
        <select id="send-day" value={form.day} disabled={!editable} onChange={(e) => change({ day: Number(e.target.value) })}>
          {DAYS.map((d) => <option key={d} value={d}>{d}</option>)}
        </select>
      </div>
      <Field label="Time (Pakistan)" type="time" value={form.time} disabled={!editable} required onChange={(e) => change({ time: e.target.value })} />
      <p className="hint">{current.next_send ? `Next send: ${when(current.next_send)}.` : "Nothing is scheduled."}</p>
      {editable && <button className="btn pri">Save schedule</button>}
    </form>
  );
}

export function PayrollSchedule({ editable }: { editable: boolean }) {
  const { data, error } = useLoad<Schedule>("/api/admin/payroll-schedule");
  if (error) return <ErrorBox>{error}</ErrorBox>;
  return data ? <ScheduleForm saved={data} editable={editable} /> : <p role="status" className="hint">Loading…</p>;
}
