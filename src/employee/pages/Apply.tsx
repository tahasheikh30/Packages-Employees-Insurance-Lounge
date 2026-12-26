import { useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { api, errorText } from "../../shared/api";
import { money, providerName } from "../../shared/format";
import { useLoad } from "../../shared/useLoad";
import { ErrorBox } from "../../shared/ui";
import { Form } from "../../shared/Form";
import { toast } from "../../shared/toast";
import { Footer } from "../../shared/chrome";
import { Icon } from "../../shared/Icon";
import { metaFor } from "../productMeta";
import { BuyingFor, type BuyFor } from "../apply/BuyingFor";
import { slotsFor } from "../apply/DocumentUploads";
import { EmployeeRecord } from "../apply/EmployeeRecord";
import { FamilyPicker } from "../apply/FamilyPicker";
import { OwnQuestions } from "../apply/OwnQuestions";
import { PaymentDetails, amountDue } from "../apply/PaymentDetails";
import { QuestionFields } from "../apply/QuestionField";
import { FORM_SECTIONS, MainQuestions, PlanDocuments, Section } from "../apply/QuestionSections";
import { type Answers, allAnswered, formKind, groupQuestions, questionsAsked, toInputs, toOwnAnswers } from "../apply/questions";
import type { Dependent, Employment, Plan, Product, Quote } from "../apply/types";
import { useDocuments } from "../apply/useDocuments";
import { useQuote } from "../apply/useQuote";

export function Apply() {
  const { planId } = useParams();
  const products = useLoad<Product[]>("/api/catalogue/products");
  const product = products.data?.find((p) => p.plans.some((pl) => pl.id === planId));
  const plan = product?.plans.find((p) => p.id === planId);
  if (!products.data) return <ErrorBox>{products.error}</ErrorBox>;
  if (!plan || !product) return <p>This plan is not available. <Link to="/">Back to the catalogue</Link></p>;
  return <ApplyForm key={plan.id} product={product} plan={plan} />;
}

/** The purchase page. It holds the answers and sends the request; each part of the page is a component in `../apply`. */
function ApplyForm({ product, plan }: { product: Product; plan: Plan }) {
  const navigate = useNavigate();
  const deps = useLoad<Dependent[]>("/api/dependents");
  const jobs = useLoad<Employment[]>("/api/me/employments");
  const [jobId, setJobId] = useState("");
  const [answers, setAnswers] = useState<Answers>({});
  const [own, setOwn] = useState<Answers>({}); // answers to the plan's own questions
  const [members, setMembers] = useState<string[]>([]);
  const [buyFor, setBuyFor] = useState<BuyFor>("self"); // who the plan is bought for; the employee pays either way
  const [insured, setInsured] = useState("");
  const [declared, setDeclared] = useState(false); // the insured family member knows and agrees
  const [frequency, setFrequency] = useState("");
  const [agreed, setAgreed] = useState(""); // the price and instalments the consent box was ticked for
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const key = useRef(crypto.randomUUID()); // the same request on a retry or double click

  const form = formKind(plan);
  const FormSections = FORM_SECTIONS[form];
  const documents = useDocuments(plan.documents ?? slotsFor(form)); // the underwriter's own list, else the standard set
  const groups = groupQuestions(questionsAsked(plan, answers));
  const ownQuestions = plan.form ?? [];
  const activeJobs = (jobs.data ?? []).filter((j) => j.status === "active");
  const job = activeJobs.find((j) => j.id === jobId) ?? activeJobs[0];

  const forFamily = buyFor === "family" && plan.buy_for_family !== false;
  const insuredPerson = forFamily ? deps.data?.find((d) => d.id === insured) : undefined;
  const familyReady = !forFamily || (!!insuredPerson?.id_number_masked && declared);
  const ready = familyReady && allAnswered(plan, answers, own);

  const purchase = {
    plan_id: plan.id, inputs: toInputs(plan, answers), member_ids: forFamily ? [] : members,
    ...(forFamily && insured ? { insured_dependent_id: insured } : {}),
  };
  const request = JSON.stringify(purchase);
  const { quote, error: quoteError, working } = useQuote(ready ? request : null);
  const chosen = chosenFrequency(quote, frequency);
  // The tick belongs to one price and one way of paying it: change either and it has to be given again.
  const terms = `${request}|${chosen}`;

  /** Every change of an answer also clears the last error. */
  const changing = <A extends unknown[]>(change: (...args: A) => void) => (...args: A) => { change(...args); setError(""); };
  const sheet = { plan, answers, set: changing((k: string, v: string) => setAnswers((a) => ({ ...a, [k]: v }))) };

  async function send() {
    // Every control has passed its own check by now. What is left is a price that has not arrived.
    if (!quote || !chosen || agreed !== terms) {
      setError(quoteError || "Your price is not ready yet. Answer the questions above, then try again.");
      return;
    }
    setBusy(true); setError("");
    try {
      const made = await api<{ id: string }>("/api/applications", {
        method: "POST", idempotent: key.current,
        body: {
          ...purchase, frequency: chosen, consent_text_version: quote.consent_text_version,
          ...(forFamily && insured ? { insured_declaration: declared } : {}),
          ...(ownQuestions.length ? { answers: toOwnAnswers(ownQuestions, own) } : {}),
          ...(activeJobs.length > 1 && job ? { employment_id: job.id } : {}),
        },
      });
      const failed = await documents.uploadTo(made.id);
      if (failed.length) {
        setError(`Your request was sent, but these documents could not be uploaded: ${failed.join(", ")}. Press the button again to retry them.`);
        return;
      }
      // Underwriting is emailed now, with the PDF and whatever was sent. Not for plans that take no documents.
      if (documents.slots.length) await api(`/api/applications/${made.id}/documents-done`, { method: "POST" });
      toast.success("Your request was sent to underwriting.");
      navigate("/applications");
    } catch (err) { setError(errorText(err)); } finally { setBusy(false); }
  }

  const familyPicker = plan.family_cover && !forFamily && (
    <FamilyPicker people={deps.data ?? []} chosen={members}
      onToggle={changing((id: string) => setMembers((m) => (m.includes(id) ? m.filter((x) => x !== id) : [...m, id])))} />
  );

  return (
    <>
      <PageHead product={product} plan={plan} onBack={() => navigate(`/products/${product.id}`)} />
      <div className="in"><div className="wiz"><div>
      <Form className="stack" onValid={() => void send()} style={{ marginBottom: 40, gap: 24 }}>
        <Section id="details" title="Your details">
          {job && <EmployeeRecord job={job} jobs={activeJobs} form={form} onChoose={setJobId} />}
          {plan.buy_for_family !== false && (
            <BuyingFor
              buyFor={buyFor}
              insured={insured}
              dependents={deps.data}
              declared={declared}
              onBuyFor={changing((v: BuyFor) => { setBuyFor(v); setInsured(""); setDeclared(false); })}
              onInsured={changing((v: string) => { setInsured(v); setDeclared(false); })}
              onDeclared={setDeclared}
            />
          )}
          {groups.profile.length > 0 && <div className="ask-grid"><QuestionFields questions={groups.profile} sheet={sheet} /></div>}
          {form === "general" && <MainQuestions sheet={sheet} groups={groups} familyPicker={familyPicker} />}
        </Section>
        <FormSections sheet={sheet} groups={groups} documents={documents} familyPicker={familyPicker} insuredName={insuredPerson?.full_name ?? ""} />
        {ownQuestions.length > 0 && <OwnQuestions questions={ownQuestions} answers={own} onAnswer={changing((k: string, v: string) => setOwn((o) => ({ ...o, [k]: v })))} />}
        {form === "general" && <PlanDocuments documents={documents} />}
        <PaymentDetails quote={quote} ready={ready} working={working} frequency={chosen} onFrequency={setFrequency}
          agreed={agreed === terms} onAgree={(yes) => setAgreed(yes ? terms : "")} error={quoteError || error} busy={busy} />
      </Form>
      </div>
      <CoverSummary product={product} plan={plan} quote={quote} />
      </div></div>
      <Footer />
    </>
  );
}

/** A single payroll option (a monthly or per-trip plan) is chosen for the employee. */
function chosenFrequency(quote: Quote | null, picked: string): string {
  const options = (quote?.payroll_options ?? []).map((o) => o.frequency);
  if (options.includes(picked)) return picked;
  return options.length === 1 ? options[0] : "";
}

function PageHead({ product, plan, onBack }: { product: Product; plan: Plan; onBack: () => void }) {
  const meta = metaFor(product);
  return (
    <div className={`wiz-head ${meta.h}`}>
      <div className="in">
        <div className="row1">
          <button type="button" className="crumb" onClick={onBack}><Icon name="cl" size={18} /> {product.name}</button>
        </div>
        <div className="ttl"><span className="ptile"><Icon name={meta.icon} size={24} /></span><h1>{product.name}: {plan.name}</h1></div>
      </div>
    </div>
  );
}

function CoverSummary({ product, plan, quote }: { product: Product; plan: Plan; quote: Quote | null }) {
  return (
    <aside className="sum">
      <div className="box">
        <h2>Your cover</h2>
        <div className="facts">
          <div><span>Product</span><span>{product.name}</span></div>
          <div><span>Plan</span><span>{plan.name}</span></div>
          <div><span>Provider</span><span>{providerName(product.provider)}</span></div>
          {quote && <div><span>Total</span><span>{money(amountDue(quote))}</span></div>}
        </div>
      </div>
    </aside>
  );
}
