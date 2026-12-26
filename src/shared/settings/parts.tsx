import { useId, type ReactNode } from "react";

export function Group({ title, hint, children }: { title: string; hint?: string; children: ReactNode }) {
  const id = useId();
  return (
    <section className="setting-group" aria-labelledby={id}>
      <h3 id={id}>{title}</h3>
      {hint && <p className="setting-hint">{hint}</p>}
      {children}
    </section>
  );
}

export function Row({ title, description, children }: { title: string; description?: string; children?: ReactNode }) {
  return (
    <div className="setting-row">
      <div><p className="setting-title">{title}</p>{description && <p className="setting-desc">{description}</p>}</div>
      {children && <div className="setting-control">{children}</div>}
    </div>
  );
}

/** A row with an on/off switch at its end. */
export function SwitchRow({ title, description, checked, onChange }: { title: string; description: string; checked: boolean; onChange: (on: boolean) => void }) {
  return (
    <Row title={title} description={description}>
      <button type="button" role="switch" aria-checked={checked} aria-label={title} className={`switch ${checked ? "on" : ""}`} onClick={() => onChange(!checked)}>
        <span className="knob" aria-hidden="true" />
      </button>
    </Row>
  );
}
