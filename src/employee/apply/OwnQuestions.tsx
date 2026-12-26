import { Field, SelectField, TextAreaField } from "../../shared/ui";
import type { Answers } from "./questions";
import type { OwnQuestion } from "./types";

function OwnQuestionField({ question: q, value, onChange }: { question: OwnQuestion; value: string; onChange: (value: string) => void }) {
  const shared = {
    id: `own-${q.key}`, value, required: q.required, label: `${q.label}${q.required ? "" : " (optional)"}`, hint: q.help || undefined,
    onChange: (e: { target: { value: string } }) => onChange(e.target.value),
  };
  if (q.type === "long_text") return <TextAreaField rows={3} maxLength={500} {...shared} />;
  if (q.type !== "choice" && q.type !== "yes_no") return <Field type={q.type} maxLength={q.type === "text" ? 120 : undefined} {...shared} />;
  const choices = q.type === "yes_no" ? [["yes", "Yes"], ["no", "No"]] : q.options.map((o) => [o, o]);
  return (
    <SelectField {...shared}>
      <option value="">Choose</option>
      {choices.map(([v, label]) => <option key={v} value={v}>{label}</option>)}
    </SelectField>
  );
}

/** The questions underwriting wrote for this plan alone. */
export function OwnQuestions({ questions, answers, onAnswer }: {
  questions: OwnQuestion[]; answers: Answers; onAnswer: (key: string, value: string) => void;
}) {
  return (
    <section className="wcard stack" aria-labelledby="own-title">
      <h2 id="own-title">More about this cover</h2>
      {questions.map((q) => <OwnQuestionField key={q.key} question={q} value={answers[q.key] ?? ""} onChange={(v) => onAnswer(q.key, v)} />)}
    </section>
  );
}
