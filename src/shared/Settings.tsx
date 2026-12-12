import { useEffect, useId, useRef, useState } from "react";
import type { FormEvent, ReactNode } from "react";
import { api, ApiError } from "./api";
import { authApi } from "./auth/authApi";
import type { Me } from "./auth/AuthGate";
import { applyPreferences, clean, followDevice, remember } from "./preferences";
import type { Preferences } from "./preferences";
import { setToken } from "./session";
import { ErrorBox, Field, Notice } from "./ui";

function Switch({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button type="button" role="switch" aria-checked={checked} aria-label={label} className={`switch ${checked ? "on" : ""}`} onClick={() => onChange(!checked)}>
      <span className="knob" aria-hidden="true" />
    </button>
  );
}

function Row({ title, description, children }: { title: string; description?: string; children: ReactNode }) {
  return (
    <div className="setting-row">
      <div><p className="setting-title">{title}</p>{description && <p className="setting-desc">{description}</p>}</div>
      <div className="setting-control">{children}</div>
    </div>
  );
}

function Group({ title, hint, children }: { title: string; hint?: string; children: ReactNode }) {
  const id = useId();
  return (
    <section className="setting-group" aria-labelledby={id}>
      <h2 id={id}>{title}</h2>
      {hint && <p className="setting-hint">{hint}</p>}
      {children}
    </section>
  );
}

function Choice<T extends string>({ name, legend, value, options, onChange }: { name: string; legend: string; value: T; options: [T, string, string?][]; onChange: (v: T) => void }) {
  return (
    <fieldset className="choice">
      <legend className="sr">{legend}</legend>
      {options.map(([v, label, hint]) => (
        <label key={v} className={value === v ? "on" : ""}>
          <input type="radio" name={name} value={v} checked={value === v} onChange={() => onChange(v)} />
          <span><b>{label}</b>{hint && <small>{hint}</small>}</span>
        </label>
      ))}
    </fieldset>
  );
}

function PasswordForm() {
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [again, setAgain] = useState("");
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError("");
    setDone(false);
    if (next !== again) return setError("The new passwords do not match.");
    setBusy(true);
    try {
      const t = await authApi.change(current, next);
      setToken(t.access_token);
      setCurrent(""); setNext(""); setAgain("");
      setDone(true);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Something went wrong. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="setting-form" onSubmit={submit}>
      <ErrorBox>{error}</ErrorBox>
      <Notice>{done ? "Your password has been changed." : ""}</Notice>
      <Field label="Current password" type="password" autoComplete="current-password" value={current} onChange={(e) => setCurrent(e.target.value)} required />
      <Field label="New password" type="password" autoComplete="new-password" value={next} onChange={(e) => setNext(e.target.value)} required />
      <Field label="Confirm new password" type="password" autoComplete="new-password" value={again} onChange={(e) => setAgain(e.target.value)} required />
      <button className="btn pri" disabled={busy}>Change password</button>
    </form>
  );
}

type Tab = "account" | "display";

export function Settings({ me }: { me: Me }) {
  const [tab, setTab] = useState<Tab>("account");
  const [prefs, setPrefs] = useState<Preferences>(() => clean(me.preferences));
  const [status, setStatus] = useState<"" | "saved" | "failed">("");
  const latest = useRef(prefs);
  useEffect(() => {
    latest.current = prefs;
  });

  useEffect(() => followDevice(() => latest.current), []);

  function change(patch: Partial<Preferences>) {
    const next = { ...prefs, ...patch };
    setPrefs(next);
    applyPreferences(next);
    remember(next);
    setStatus("");
    api("/api/me/preferences", { method: "PATCH", body: patch })
      .then(() => setStatus("saved"))
      .catch(() => setStatus("failed"));
  }

  const tabs: [Tab, string][] = [["account", "Account"], ["display", "Display"]];
  return (
    <div className="in settings">
      <div className="page-h"><p className="eyebrow">Settings</p><h1>Your settings</h1><p className="muted" style={{ marginTop: 6 }}>Your choices are saved to your account and follow you to every device.</p></div>
      <div className="filters settings-tabs" role="tablist" aria-label="Settings sections">
        {tabs.map(([id, label]) => (
          <button key={id} type="button" role="tab" aria-selected={tab === id} className={tab === id ? "on" : ""} onClick={() => setTab(id)}>{label}</button>
        ))}
      </div>
      <div className="settings-pane" role="tabpanel">
        {tab === "account" && (
          <>
            <Group title="Signed in as">
              <Row title="Name"><span>{me.username}</span></Row>
              <Row title="Email"><span>{me.email}</span></Row>
              <Row title="Account type"><span>{me.kind === "staff" ? "Staff" : "Employee"}</span></Row>
            </Group>
            <Group title="Change your password" hint="Choose a password you do not use anywhere else. Other devices stay signed in until their session ends.">
              <PasswordForm />
            </Group>
          </>
        )}
        {tab === "display" && (
          <>
            <div className="setting-status" role="status" aria-live="polite">
              {status === "saved" && "Saved to your account."}
              {status === "failed" && "This choice is on for this device but could not be saved to your account. It will be saved with your next change."}
            </div>
            <Group title="Theme" hint="Choose how the portal looks. System follows your device.">
              <Choice name="theme" legend="Theme" value={prefs.theme} onChange={(theme) => change({ theme })}
                options={[["system", "System", "Matches your device"], ["light", "Light"], ["dark", "Dark"]]} />
            </Group>
            <Group title="Layout and reading">
              <Row title="Density" description="Compact fits more on the screen.">
                <Choice name="density" legend="Density" value={prefs.density} onChange={(density) => change({ density })}
                  options={[["comfortable", "Comfortable"], ["compact", "Compact"]]} />
              </Row>
              <Row title="Text size" description="Larger text is easier to read.">
                <Choice name="text" legend="Text size" value={prefs.text_size} onChange={(text_size) => change({ text_size })}
                  options={[["normal", "Normal"], ["large", "Large"]]} />
              </Row>
              <Row title="Animations" description="Turn off movement and fades.">
                <Switch label="Animations" checked={prefs.animations} onChange={(animations) => change({ animations })} />
              </Row>
            </Group>
          </>
        )}
      </div>
    </div>
  );
}
