import { useState } from "react";
import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { useSession } from "../../shared/auth/AuthGate";
import { useLoad } from "../../shared/useLoad";
import { ErrorBox } from "../../shared/ui";
import { PageHead } from "../ui/PageHead";
import { Segments } from "../ui/Segments";
import * as employer from "./employer";
import * as insurer from "./insurer";
import * as office from "./office";
import type { Figure, Sections, SectionView, Task } from "./types";

type Name = keyof Sections;
const VIEWS: { [N in Name]: SectionView<Sections[N]> } = { ...insurer, ...employer, ...office };

/** Sections that belong to one kind of work are shown together. Most people do one kind, and then no choice is shown. */
const AREAS: { label: string; sections: Name[] }[] = [
  { label: "Underwriting", sections: ["requests", "policies", "claims"] },
  { label: "Employees and payroll", sections: ["cover", "deductions"] },
  { label: "Securities", sections: ["securities"] },
  { label: "Administration", sections: ["accounts", "system"] },
];

/** Asks each named section for one thing it may show, in order. The one place where a section meets its own data. */
function collect<T>(data: Partial<Sections>, names: Name[], ask: <N extends Name>(view: SectionView<Sections[N]>, section: Sections[N], name: N) => T): T[] {
  const one = <N extends Name>(name: N) => { const section = data[name]; return section === undefined ? [] : [ask<N>(VIEWS[name] as SectionView<Sections[N]>, section as Sections[N], name)]; };
  return names.flatMap((n) => one(n));
}

function Tasks({ tasks }: { tasks: Task[] }) {
  return (
    <section className="tasks" aria-labelledby="tasks-h">
      <h2 id="tasks-h">Waiting for you</h2>
      {tasks.length === 0 ? <p className="panel-empty">Nothing is waiting for you.</p> : (
        <ul>
          {tasks.map((t) => (
            <li key={t.to + t.what}>
              <Link to={t.to}><b>{t.count}</b> <span>{t.what}</span>{t.detail && <small>{t.detail}</small>}</Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function Figures({ figures }: { figures: Figure[] }) {
  return (
    <dl className="figures">
      {figures.map((f) => (
        <div key={f.label}>
          <dt>{f.label}</dt>
          <dd>{f.to ? <Link to={f.to}>{f.value}</Link> : f.value}</dd>
          {f.note && <dd className="hint">{f.note}</dd>}
        </div>
      ))}
    </dl>
  );
}

export function Dashboard() {
  const { can } = useSession();
  const { data, error } = useLoad<{ as_of: string; sections: Partial<Sections> }>("/api/dashboard");
  const [chosen, setChosen] = useState("");
  if (!data) return <><PageHead title="Dashboard" /><ErrorBox>{error}</ErrorBox>{!error && <p role="status" className="hint">Loading…</p>}</>;

  const areas = AREAS.filter((a) => a.sections.some((s) => data.sections[s]));
  const area = areas.find((a) => a.label === chosen) ?? areas[0];
  const every = AREAS.flatMap((a) => a.sections);
  const tasks = collect<Task[]>(data.sections, every, (view, section) => view.tasks?.(section, can) ?? []).flat().filter((t) => t.count > 0);
  const figures = area ? collect<Figure[]>(data.sections, area.sections, (view, section) => view.figures?.(section) ?? []).flat() : [];
  const charts = area ? collect<ReactNode>(data.sections, area.sections, (view, section, name) => view.Charts && <view.Charts key={name} section={section} />) : [];

  return (
    <>
      <PageHead title="Dashboard" intro={new Date(`${data.as_of}T00:00:00`).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric" })} />
      <Tasks tasks={tasks} />
      {areas.length > 1 && <Segments label="Show figures for" value={area.label} onChange={setChosen} options={areas.map((a) => ({ value: a.label, label: a.label }))} />}
      {figures.length > 0 && <Figures figures={figures} />}
      {charts.some(Boolean) && <div className="panels">{charts}</div>}
      {areas.length === 0 && <p>There are no figures for the kind of access this account has. Use the menu to open your pages.</p>}
    </>
  );
}
