import type { Answers } from "./questions";
import type { OwnQuestion } from "./types";

function OwnQuestionField({ question: q, value, onChange }: { question: OwnQuestion; value: string; onChange: (value: string) => void }) {
  const id = `own-${q.key}`;
  const shared = {
    id, value, "aria-describedby": q.help ? `${id}-h` : undefined,
    onChange: (e: { target: { value: string } }) => onChange(e.target.value),
  };
  const choices = q.type === "yes_no" ? [["yes", "Yes"], ["no", "No"]] : q.options.map((o) => [o, o]);
  return (
    <div className="field">
      <label htmlFor={id}>{q.label}{q.required ? "" : " (optional)"}</label>
      {q.type === "long_text" ? <textarea rows={3} maxLength={500} {...shared} />
        : q.type === "choice" || q.type === "yes_no" ? (
          <select {...shared}>
            <option value="">Choose</option>
            {choices.map(([v, label]) => <option key={v} value={v}>{label}</option>)}
          </select>
        ) : <input type={q.type} maxLength={q.type === "text" ? 120 : undefined} {...shared} />}
      {q.help && <p className="hint" id={`${id}-h`}>{q.help}</p>}
    </div>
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
