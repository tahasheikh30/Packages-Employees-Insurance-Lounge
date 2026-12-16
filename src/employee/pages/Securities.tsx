import { Icon } from "../../shared/Icon";

/** The registered IGI Securities account opening portal. Accounts are opened there, not in the Insurance Lounge. */
export const SECURITIES_PORTAL_URL = "https://aof.i-trade-pk.com/register";

function OpenPortal({ children = "Open an account" }: { children?: string }) {
  return (
    <a className="btn pri lg" href={SECURITIES_PORTAL_URL} target="_blank" rel="noopener noreferrer">
      {children} <span className="sr-only">(opens the IGI Securities account opening portal in a new tab)</span>
      <Icon name="arrow" size={18} />
    </a>
  );
}

const STEPS: [string, string][] = [
  ["Open the portal", "Select Open an account. The IGI Securities account opening portal opens in a new tab."],
  ["Register", "Create your registration on the portal."],
  ["Fill in and upload", "Enter your details and upload your documents as the portal asks."],
  ["Submit", "Submit your application. IGI Securities reviews it and contacts you to finish opening the account."],
];
const READY = [
  "Your CNIC, front and back, as clear pictures.",
  "A cheque leaf from the bank account you want to use.",
  "A mobile number and an email address you can use.",
];
const FAQ: [string, string][] = [
  ["Why am I leaving the Insurance Lounge?", "Securities accounts are opened on the IGI Securities account opening portal, which is registered with the government. The Insurance Lounge only points you there."],
  ["Does the Insurance Lounge see what I submit?", "No. Your details and documents go to the portal. The Insurance Lounge does not receive or store them."],
  ["Can I follow my application here?", "No. Contact IGI Securities for the status of an application."],
  ["I already have an IGI Securities account. Do I apply again?", "No. You do not need another account. Contact IGI Securities for any question about the one you have."],
];

export function Securities() {
  return (
    <>
      <div className="page-h">
        <p className="eyebrow">IGI Securities</p>
        <h1>Open a securities account</h1>
        <p className="muted" style={{ marginTop: 6 }}>Apply online on the registered IGI Securities account opening portal.</p>
      </div>

      <div className="sec-page">
        <section className="sec-start" aria-labelledby="sec-start">
          <span className="sec-icon"><Icon name="trend" size={28} /></span>
          <div>
            <h2 id="sec-start">Start your application</h2>
            <p>Account opening is done on the IGI Securities online account opening portal. Select the button and you will be taken there. Your application and documents are handled by the portal.</p>
            <div className="sec-cta"><OpenPortal /></div>
            <p className="hint">Opens aof.i-trade-pk.com in a new tab. You will leave the Insurance Lounge.</p>
          </div>
        </section>

        <section aria-labelledby="sec-ready">
          <h2 id="sec-ready">Have these ready</h2>
          <ul className="ticks">{READY.map((t) => <li key={t}><Icon name="check" size={18} /><span>{t}</span></li>)}</ul>
          <p className="hint">The portal will tell you if it needs anything else.</p>
        </section>

        <section aria-labelledby="sec-how">
          <h2 id="sec-how">How it works</h2>
          <ol className="sec-steps">
            {STEPS.map(([t, s], i) => <li key={t}><span className="n" aria-hidden="true">{i + 1}</span><b>{t}</b><span>{s}</span></li>)}
          </ol>
        </section>

        <section aria-label="Good to know">
          <ul className="sec-good">
            <li><Icon name="shield" size={22} /><span><b>Separate from your insurance</b>Your securities account is with IGI Securities. It is not part of your Insurance Lounge policies.</span></li>
            <li><Icon name="lock" size={22} /><span><b>Your details stay on the portal</b>The Insurance Lounge does not receive or store what you submit there.</span></li>
            <li><Icon name="phone" size={22} /><span><b>Need help?</b>Call the IGI call centre on <a href="tel:+9221111308308">+92-21-111-308-308</a>.</span></li>
          </ul>
        </section>

        <section aria-labelledby="sec-faq">
          <h2 id="sec-faq">Questions</h2>
          <div className="sec-faq">
            {FAQ.map(([q, a]) => (
              <details key={q} className="faq"><summary>{q}</summary><p>{a}</p></details>
            ))}
          </div>
        </section>

        <section className="sec-end" aria-label="Open an account">
          <div>
            <h2>Ready to start?</h2>
            <p className="hint">Investments in securities are subject to market risk. Read the terms on the portal before you apply.</p>
          </div>
          <OpenPortal />
        </section>
      </div>
    </>
  );
}
