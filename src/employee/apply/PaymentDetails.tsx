import { Fragment } from "react";
import { useContext } from "react";
import { FormErrors } from "../../shared/formErrors";
import { CheckField, ErrorBox, FieldError } from "../../shared/ui";
import { money, words } from "../../shared/format";
import type { Quote } from "./types";

export const amountDue = (quote: Quote) => quote.payable ?? quote.net;

function PriceBreakdown({ quote }: { quote: Quote }) {
  const charges = quote.charges ?? [];
  return (
    <dl className="facts">
      {quote.lines.map((l) => <Fragment key={l.label}><dt>{l.label}</dt><dd>{money(l.amount)}</dd></Fragment>)}
      {Number(quote.discount_percent) > 0 && <><dt>Employee discount</dt><dd>{Number(quote.discount_percent)}%</dd></>}
      {charges.length > 0 && <><dt>{quote.takaful ? "Contribution" : "Premium"}</dt><dd>{money(quote.net)}</dd></>}
      {charges.map((c) => <Fragment key={c.label}><dt>{c.label}</dt><dd>{money(c.amount)}</dd></Fragment>)}
      <dt>You pay</dt><dd><strong>{money(amountDue(quote))}</strong></dd>
      {quote.takaful && quote.wakala_fee && <><dt>Wakala fee (included)</dt><dd>{money(quote.wakala_fee)}</dd></>}
    </dl>
  );
}

function PayrollChoice({ quote, frequency, onChoose }: { quote: Quote; frequency: string; onChoose: (frequency: string) => void }) {
  const problem = useContext(FormErrors).freq;
  return (
    <fieldset aria-describedby={problem ? "freq-e" : undefined}>
      <legend>How would you like it taken from your salary?</legend>
      {quote.payroll_options.map((o) => (
        <label key={o.frequency} style={{ display: "flex", gap: 8, minHeight: 44, alignItems: "center" }}>
          <input type="radio" name="freq" value={o.frequency} checked={frequency === o.frequency} onChange={() => onChoose(o.frequency)} required />
          {o.count} {o.count === 1 ? "payment" : "payments"}, {money(o.first_amount)} {o.count > 1 ? "each" : ""}
        </label>
      ))}
      <FieldError id="freq">{problem}</FieldError>
    </fieldset>
  );
}

function PayrollConsent({ quote, frequency, agreed, onAgree }: {
  quote: Quote; frequency: string; agreed: boolean; onAgree: (agreed: boolean) => void;
}) {
  return (
    <fieldset className="consent">
      <legend>Payroll consent</legend>
      <p>
        I authorise my employer to deduct {money(amountDue(quote))} (the {quote.takaful ? "contribution" : "premium"} and any taxes and fees) for this insurance from my salary, in the
        instalments I chose ({words(frequency).toLowerCase()}), and to pay it to the insurer. I can withdraw this request
        before it is approved. (Wording version {quote.consent_text_version})
      </p>
      <CheckField className="" checked={agreed} onChange={(e) => onAgree(e.target.checked)} required>
        I have read and understood this, and I agree
      </CheckField>
    </fieldset>
  );
}

/** The price, how it is taken from the salary, the consent to that, and the button that sends the request. */
export function PaymentDetails({ quote, ready, working, frequency, onFrequency, agreed, onAgree, error, busy }: {
  quote: Quote | null; ready: boolean; working: boolean; frequency: string; onFrequency: (frequency: string) => void;
  agreed: boolean; onAgree: (agreed: boolean) => void; error: string; busy: boolean;
}) {
  return (
    <section className="wcard stack" aria-label="Payment details">
      <h2>Payment details</h2>
      <div className="stack" aria-live="polite">
        {!ready && <p className="hint">Answer the questions above and your price and payment options will appear here.</p>}
        {working && <p className="hint">Working out your price…</p>}
        {quote && (
          <>
            <PriceBreakdown quote={quote} />
            <PayrollChoice quote={quote} frequency={frequency} onChoose={onFrequency} />
            {frequency && <PayrollConsent quote={quote} frequency={frequency} agreed={agreed} onAgree={onAgree} />}
          </>
        )}
      </div>
      <ErrorBox>{error}</ErrorBox>
      <button className="btn pri lg" disabled={busy}>Get plan</button>
      <p className="hint">Underwriting reviews your request. Follow it from My requests.</p>
    </section>
  );
}
