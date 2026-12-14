// Browser walkthrough against the REAL backend (seeded by the backend's sample world).
// Run: BASE=http://localhost:5173 LOG=/path/to/uvicorn.log SHOTS=/path/to/dir node e2e/journey.mjs
import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)("playwright");
import fs from "node:fs";

const BASE = process.env.BASE ?? "http://localhost:5173";
const LOG = process.env.LOG;
const SHOTS = process.env.SHOTS ?? "./shots";
const PW = "Sup3r-Secret-pw";
fs.mkdirSync(SHOTS, { recursive: true });

const findings = [];
const issue = (m) => { findings.push(m); console.log("ISSUE:", m); };
let n = 0;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const today = new Date().toISOString().slice(0, 10);
const nextYear = `${Number(today.slice(0, 4)) + 1}-${today.slice(5)}`;

const browser = await chromium.launch();
async function session(label, viewport = { width: 1280, height: 800 }) {
  const ctx = await browser.newContext({ viewport, deviceScaleFactor: 1, acceptDownloads: true });
  const page = await ctx.newPage();
  page.on("pageerror", (e) => issue(`[${label}] page error: ${e.message}`));
  page.on("console", (m) => { if (m.type() === "error") issue(`[${label}] console: ${m.text().slice(0, 200)}`); });
  page.on("response", async (r) => {
    if (r.url().includes("/api/") && r.status() >= 400) {
      const body = await r.text().catch(() => "");
      console.log(`  [${label}] ${r.status()} ${r.request().method()} ${r.url().replace(BASE, "").replace(/[0-9a-f-]{36}/g, "<id>")} ${r.request().postData() ?? ""} -> ${body.slice(0, 160)}`);
    }
  });
  return page;
}
async function shot(page, name, full = true) {
  await sleep(300);
  await page.screenshot({ path: `${SHOTS}/${String(++n).padStart(2, "0")}-${name}.png`, fullPage: full });
}
async function latestCode(email, previous) {
  for (let i = 0; i < 30; i++) {
    const log = fs.readFileSync(LOG, "utf8");
    const all = [...log.matchAll(new RegExp(`to=${email.replace(".", "\\.")}[^\\n]*\\nYour sign-in code is (\\d+)`, "g"))].map((m) => m[1]);
    if (all.length && all[all.length - 1] !== previous && all.length > (latestCode.count?.[email] ?? 0)) {
      (latestCode.count ??= {})[email] = all.length;
      return all[all.length - 1];
    }
    await sleep(300);
  }
  throw new Error("no code for " + email);
}
async function signIn(page, path, user, staff) {
  await page.goto(BASE + path);
  await page.getByLabel(staff ? /^email/i : /employee number or email/i).fill(user);
  await page.getByLabel(/^password$/i).fill(PW);
  await shot(page, `signin-${user}`, false);
  await page.getByRole("button", { name: /continue/i }).click();
  await page.getByLabel(/6-digit code/i).waitFor();
  await shot(page, `code-${user}`, false);
  const code = await latestCode(`${user}@example.com`);
  await page.getByLabel(/6-digit code/i).fill(code);
  await page.getByRole("button", { name: /^sign in$/i }).click();
  await page.getByRole("navigation", { name: /main/i }).waitFor();
}
const step = async (name, fn) => { try { await fn(); console.log("OK   ", name); } catch (e) { issue(`${name}: ${e.message.split("\n")[0]}`); } };

// ------------------------------------------------------------------ employee: browse, family, apply
const amna = await session("amna");
await step("employee signs in with password and emailed code", async () => { await signIn(amna, "/", "amna", false); await shot(amna, "employee-home"); });
await step("account menu: settings and sign out are in a drop-down", async () => {
  const btn = amna.getByRole("button", { name: /account menu/i });
  await btn.click();
  await amna.getByRole("menuitem", { name: /settings/i }).waitFor(); await amna.getByRole("menuitem", { name: /sign out/i }).waitFor();
  await shot(amna, "employee-account-menu", false);
  await amna.setViewportSize({ width: 375, height: 700 }); await amna.evaluate(() => window.scrollTo(0, 0)); if (!(await btn.isVisible())) throw new Error("account menu button is not visible on a phone"); if ((await btn.getAttribute("aria-expanded")) !== "true") await btn.click(); await amna.getByRole("menuitem", { name: /sign out/i }).waitFor(); await shot(amna, "employee-account-menu-phone", false); await amna.keyboard.press("Escape"); await amna.setViewportSize({ width: 1280, height: 800 });
  await amna.keyboard.press("Escape");
  if (await amna.getByRole("menu").count()) throw new Error("menu did not close");
  await btn.click(); await amna.getByRole("menuitem", { name: /settings/i }).click(); await amna.getByRole("heading", { name: /settings/i }).first().waitFor();
  await amna.goto(BASE + "/"); await amna.waitForLoadState("networkidle");
});
const openProduct = async (page, product) => { await page.getByRole("link", { name: /^products$/i }).click(); await page.locator("button.pcard").filter({ hasText: product }).click(); await page.getByRole("heading", { name: /choose your plan/i }).waitFor(); };
await step("home and catalogue", async () => {
  await amna.getByRole("heading", { name: /cover available to you/i }).waitFor(); await amna.locator("button.pcard").filter({ hasText: /travel sure/i }).waitFor();
  await amna.getByRole("button", { name: /^vehicle$/i }).click(); await shot(amna, "employee-home-filtered", false);
  await amna.getByRole("button", { name: /^all products$/i }).click(); await shot(amna, "employee-catalogue");
  await amna.locator("button.pcard").filter({ hasText: /travel sure/i }).click(); await amna.getByRole("heading", { name: /choose your plan/i }).waitFor(); await shot(amna, "employee-product-page");
});
await step("add a family member", async () => {
  await amna.getByRole("link", { name: /my family/i }).click();
  await amna.getByLabel(/full name/i).fill("Sana Khan"); await amna.getByLabel(/date of birth/i).fill("1991-02-03");
  await amna.getByLabel(/id number/i).fill("42101-1234567-8");
  await amna.getByRole("button", { name: /add person/i }).click();
  await amna.getByText("Sana Khan").waitFor(); await shot(amna, "employee-family");
});
await step("quote and apply: Travel (choices, family)", async () => {
  await openProduct(amna, /travel sure/i);
  await amna.getByRole("link", { name: /get a quote for majestic$/i }).first().click();
  await amna.getByLabel(/^trip/i).selectOption("single"); await amna.getByLabel(/^traveller/i).selectOption("individual");
  await amna.getByLabel(/duration days/i).selectOption("10");
  await shot(amna, "employee-quote-form");
  // the employee's own details are shown from their record and cannot be edited
  const mine = amna.getByRole("group", { name: /your details/i });
  for (const label of ["Full name", "Employee number", "Company", "Department", "Work email", "CNIC"]) {
    const box = mine.getByLabel(label);
    if (!(await box.isDisabled())) throw new Error(`${label} can be edited`);
    if (!(await box.inputValue())) throw new Error(`${label} is empty`);
  }
  await amna.getByRole("button", { name: /get quote/i }).click();
  await amna.getByText(/you pay/i).waitFor(); await shot(amna, "employee-quote");
  await amna.getByRole("radio").first().check();
  await amna.getByRole("button", { name: /send request/i }).click();
  await amna.getByRole("heading", { name: /my requests/i }).waitFor();
  await amna.getByRole("article", { name: /travel/i }).waitFor();
});
await step("quote and apply: Motor", async () => {
  await openProduct(amna, /motor comprehensive/i);
  await amna.getByRole("link", { name: /get a quote for comprehensive/i }).first().click();
  await amna.getByLabel(/^tracker/i).selectOption("Yes"); await amna.getByLabel(/vehicle value/i).fill("3200000");
  await amna.getByLabel(/registration no/i).fill("LEA-1234");
  await shot(amna, "employee-motor-form");
  await amna.getByRole("button", { name: /get quote/i }).click();
  await amna.getByText(/you pay/i).waitFor();
  await amna.getByRole("radio").first().check();
  await amna.getByRole("button", { name: /send request/i }).click();
  await amna.getByRole("heading", { name: /my requests/i }).waitFor();
  await shot(amna, "employee-requests-submitted");
});

// ------------------------------------------------------------------ underwriter
const uw = await session("uw");
await step("underwriter signs in to the staff portal", async () => { await signIn(uw, "/admin/", "uw.general", true); await shot(uw, "staff-uw-home"); });
await step("review queue", async () => { await uw.getByRole("link", { name: /^applications$/i }).click(); await uw.getByRole("row", { name: /E1001/ }).first().waitFor(); await shot(uw, "staff-review-queue"); });
await step("approve Motor", async () => {
  await uw.getByRole("row", { name: /motor/i }).getByRole("link").click();
  await uw.getByRole("button", { name: /start review/i }).click();
  await uw.getByRole("button", { name: /^approve$/i }).waitFor(); await shot(uw, "staff-review-detail");
  await uw.getByRole("button", { name: /^approve$/i }).click(); await uw.getByRole("button", { name: /yes, approve/i }).click();
  await uw.getByText(/approved/i).first().waitFor();
});
await step("ask Travel for more information", async () => {
  await uw.getByRole("link", { name: /back to requests/i }).click();
  await uw.getByLabel(/^status/i).selectOption("submitted");
  await uw.getByRole("row", { name: /travel/i }).getByRole("link").click();
  await uw.getByRole("button", { name: /start review/i }).click();
  await uw.getByRole("button", { name: /ask for information/i }).click();
  await uw.getByLabel(/note to the employee/i).fill("Please send a copy of your passport.");
  await uw.getByRole("button", { name: /send question/i }).click();
  await uw.getByText(/information requested|info requested/i).first().waitFor(); await shot(uw, "staff-info-requested");
});

// ------------------------------------------------------------------ employee: reply, consent
await step("employee replies and gives payroll consent", async () => {
  await amna.reload();
  await amna.getByRole("link", { name: /my requests/i }).click();
  await amna.getByRole("article", { name: /travel/i }).getByLabel(/your reply/i).fill("Passport number ends 4321, copy sent by email.");
  await shot(amna, "employee-info-request");
  await amna.getByRole("button", { name: /send reply/i }).click(); await amna.getByText(/reply sent/i).waitFor();
  await amna.getByRole("article", { name: /motor/i }).getByRole("button", { name: /give payroll consent/i }).click();
  await shot(amna, "employee-consent");
  await amna.getByRole("checkbox", { name: /i have read/i }).check(); await amna.getByRole("button", { name: /i agree/i }).click();
  await amna.getByText(/consent recorded/i).waitFor(); await shot(amna, "employee-consent-done");
});

// ------------------------------------------------------------------ underwriter issues
await step("issue the Motor policy", async () => {
  await uw.getByRole("link", { name: /back to requests/i }).click();
  await uw.getByLabel(/^status/i).selectOption("approved");
  await uw.getByRole("row", { name: /motor/i }).getByRole("link").click();
  await uw.getByLabel(/policy number/i).fill("POL-2026-0001"); await uw.getByLabel(/start date/i).fill(today); await uw.getByLabel(/end date/i).fill(nextYear);
  await shot(uw, "staff-issue-form");
  await uw.getByRole("button", { name: /issue policy/i }).click(); await uw.getByText(/policy issued/i).waitFor(); await shot(uw, "staff-issued");
});

// ------------------------------------------------------------------ employee: policy, renewal, claim
await step("policy wallet and renewal request", async () => {
  await amna.getByRole("link", { name: /my policies/i }).click();
  await amna.getByRole("article", { name: /motor/i }).waitFor(); await shot(amna, "employee-policies");
  await amna.getByRole("button", { name: /request renewal/i }).click(); await amna.getByText(/renewal request/i).waitFor(); await shot(amna, "employee-renewal");
});
await step("file a claim with a document", async () => {
  await amna.getByRole("link", { name: /^claims$/i }).click();
  await amna.getByRole("button", { name: /new claim/i }).click();
  await amna.getByLabel(/^policy/i).selectOption({ index: 1 });
  await amna.getByLabel(/type of claim/i).selectOption({ index: 1 });
  await amna.getByLabel(/date of incident/i).fill(today); await amna.getByLabel(/what happened/i).fill("Rear bumper damaged at a signal.");
  await shot(amna, "employee-claim-form");
  await amna.getByRole("button", { name: /submit claim/i }).click();
  const art = amna.getByRole("article", { name: /CLM-/ }); await art.waitFor();
  fs.writeFileSync("/tmp/bill.pdf", "%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF\n");
  await art.getByLabel(/add a document/i).setInputFiles("/tmp/bill.pdf");
  await amna.getByText("bill.pdf").waitFor(); await shot(amna, "employee-claim-with-document");
});

await step("open an IGI Securities account with three pictures", async () => {
  await amna.getByRole("link", { name: /^products$/i }).click();
  await amna.getByRole("link", { name: /^igi securities$/i }).click();
  await amna.getByRole("heading", { name: /open a securities account/i }).waitFor();
  const name = amna.getByLabel("Full name");
  if (!(await name.isDisabled())) issue("securities: employee name can be edited");
  const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==", "base64");
  for (const [i, label] of ["CNIC front", "CNIC back", "Cheque leaf"].entries()) {
    fs.writeFileSync(`/tmp/pic${i}.png`, Buffer.concat([png, Buffer.from(`-${i}`)]));
    await amna.getByLabel(label).setInputFiles(`/tmp/pic${i}.png`);
  }
  await shot(amna, "employee-securities-form");
  await amna.getByRole("button", { name: /send my request/i }).click();
  await amna.getByText(/we have your request/i).waitFor(); await amna.getByText(/Received, sent/).waitFor();
  if (await amna.getByLabel("CNIC front").count()) issue("securities: form still offered with an open request");
  await shot(amna, "employee-securities-sent");
});

// ------------------------------------------------------------------ claims team
await step("settings: choices are saved to the account", async () => {
  await amna.getByRole("button", { name: /account menu/i }).click();
  await amna.getByRole("menuitem", { name: /^settings$/i }).click();
  await amna.getByRole("heading", { name: /your settings/i }).waitFor();
  await shot(amna, "employee-settings-account", false);
  await amna.getByRole("tab", { name: /display/i }).click();
  await amna.getByRole("radio", { name: /^dark/i }).check();
  await amna.getByRole("radio", { name: /compact/i }).check();
  await amna.getByRole("radio", { name: /^large/i }).check();
  await amna.getByText("Saved to your account.").waitFor();
  if ((await amna.evaluate(() => document.documentElement.dataset.theme)) !== "dark") throw new Error("dark theme was not applied");
  await shot(amna, "employee-settings-display-dark", false);
  // A different device has nothing stored locally: the account's choices must come back.
  await amna.evaluate(() => localStorage.removeItem("lounge-preferences"));
  await amna.goto(BASE + "/policies");
  await amna.getByRole("heading", { name: /my policies/i }).waitFor();
  const t = await amna.evaluate(() => [document.documentElement.dataset.theme, document.documentElement.dataset.density, document.documentElement.dataset.text]);
  if (t.join() !== "dark,compact,large") throw new Error("choices did not come back from the account: " + t.join());
  await shot(amna, "employee-policies-dark", false);
  await amna.getByRole("button", { name: /account menu/i }).click();
  await amna.getByRole("menuitem", { name: /^settings$/i }).click();
  await amna.getByRole("tab", { name: /display/i }).click();
  await amna.getByRole("radio", { name: /^light/i }).check();
  await amna.getByRole("radio", { name: /comfortable/i }).check();
  await amna.getByRole("radio", { name: /^normal/i }).check();
  await amna.getByText("Saved to your account.").waitFor();
});
await step("claims desk: download document, move claim", async () => {
  await uw.getByRole("link", { name: /^claims$/i }).click();
  const card = uw.getByRole("article", { name: /CLM-/ }); await card.waitFor(); await shot(uw, "staff-claims-desk");
  const [dl] = await Promise.all([uw.waitForEvent("download"), card.getByRole("button", { name: /download bill\.pdf/i }).click()]);
  const saved = `${SHOTS}/downloaded-${dl.suggestedFilename()}`; await dl.saveAs(saved);
  if (!fs.readFileSync(saved, "utf8").startsWith("%PDF")) issue("downloaded claim document is not the uploaded file");
  await card.getByRole("button", { name: /move to under review/i }).click();
  await uw.getByText(/under review/i).first().waitFor(); await shot(uw, "staff-claim-moved");
});

const desk = await session("desk");
await step("securities desk: open the pictures, start work, mark opened", async () => {
  await signIn(desk, "/admin/", "sec.desk", true);
  const nav = desk.getByRole("navigation", { name: /main/i });
  if (await nav.getByRole("link", { name: /^claims$/i }).count()) issue("securities desk can see the claims link");
  await nav.getByRole("link", { name: /^securities$/i }).click();
  const card = desk.getByRole("article", { name: /E1001/ }); await card.waitFor(); await shot(desk, "staff-securities-desk");
  const [dl] = await Promise.all([desk.waitForEvent("download"), card.getByRole("button", { name: /open cheque leaf/i }).click()]);
  const saved = `${SHOTS}/downloaded-${dl.suggestedFilename()}`; await dl.saveAs(saved);
  if (fs.readFileSync(saved).subarray(0, 4).toString("hex") !== "89504e47") issue("downloaded cheque leaf is not the uploaded picture");
  await card.getByRole("button", { name: /start working on it/i }).click();
  await card.getByRole("button", { name: /mark account opened/i }).click();
  await desk.getByText(/no requests are waiting/i).waitFor(); await shot(desk, "staff-securities-done");
});
await step("employee sees the account was opened", async () => {
  await amna.goto(BASE + "/securities");
  await amna.getByText(/Account opened, sent/).waitFor(); await shot(amna, "employee-securities-opened");
});

// ------------------------------------------------------------------ HR with per-company rights
const hr = await session("hr");
await step("HR: per-company approve and export", async () => {
  await signIn(hr, "/admin/", "hr.both", true); await shot(hr, "staff-hr-home");
  await hr.getByRole("link", { name: /^deductions$/i }).click();
  await hr.getByLabel(/^company/i).selectOption({ label: "Packages Ltd" });
  await hr.getByRole("heading", { name: /deductions/i }).waitFor(); await sleep(800); await shot(hr, "staff-deductions-empty-month");
  await hr.getByRole("button", { name: /next month/i }).click(); await hr.getByText("Amna Khan").waitFor(); await shot(hr, "staff-deductions-ltd-can-approve");
  const approve = hr.getByRole("button", { name: /^approve /i });
  if ((await approve.count()) === 0) issue("HR should be able to approve deductions for Packages Ltd (a scheduled deduction should exist after issue)");
  else { await approve.click(); await hr.getByRole("button", { name: /yes, approve/i }).click(); await hr.getByRole("status").waitFor(); await shot(hr, "staff-deductions-approved"); }
  await hr.getByLabel(/^company/i).selectOption({ label: "Packages Lanka" }); await hr.getByRole("button", { name: /next month/i }).click(); await sleep(800); await shot(hr, "staff-deductions-lanka-no-approve");
  if ((await hr.getByRole("button", { name: /^approve /i }).count()) !== 0) issue("HR must NOT be offered approval for Packages Lanka");
  await hr.getByRole("link", { name: /^payroll$/i }).click(); await hr.getByRole("heading", { name: /payroll files/i }).waitFor();
  await hr.getByLabel(/^company/i).selectOption({ label: "Packages Ltd" }); await sleep(600);
  await shot(hr, "staff-payroll-ltd-no-export-right");
  if ((await hr.getByRole("button", { name: /generate file/i }).count()) !== 0) issue("HR must NOT see payroll generation for Packages Ltd (export is only granted for Packages Lanka)");
  await hr.getByLabel(/^company/i).selectOption({ label: "Packages Lanka" }); await sleep(600); await shot(hr, "staff-payroll-lanka-can-export");
});

await step("HR with export rights: generate and download the payroll file", async () => {
  const full = await session("hr.alpha");
  await signIn(full, "/admin/", "hr.alpha", true);
  await full.getByRole("link", { name: /^deductions$/i }).click();
  await full.getByRole("button", { name: /next month/i }).click(); await full.getByText("Amna Khan").waitFor();
  await shot(full, "staff-deductions-already-approved");  // the other HR account approved it above
  await full.getByRole("link", { name: /^payroll$/i }).click();
  await full.getByRole("button", { name: /next month/i }).click();
  await full.getByLabel(/file format/i).selectOption({ label: "Standard CSV" });
  await full.getByRole("button", { name: /generate file/i }).click(); await full.getByText(/deduction file is ready/i).waitFor();
  const [dl] = await Promise.all([full.waitForEvent("download"), full.getByRole("button", { name: /download deductions/i }).click()]);
  const saved = `${SHOTS}/downloaded-${dl.suggestedFilename()}`; await dl.saveAs(saved);
  const csv = fs.readFileSync(saved, "utf8"); console.log("  payroll file:", JSON.stringify(csv));
  if (!csv.includes("E1001")) issue("payroll file does not contain the employee");
  await shot(full, "staff-payroll-file-ready");
});

// ------------------------------------------------------------------ admin
const root = await session("root");
await step("admin: accounts and privilege editor", async () => {
  await signIn(root, "/admin/", "root", true);
  await root.getByRole("link", { name: /^accounts$/i }).click(); await root.getByRole("row", { name: /hr\.alpha/ }).waitFor(); await shot(root, "staff-accounts");
  await root.getByRole("row", { name: /hr\.alpha/ }).getByRole("link", { name: /privileges/i }).click();
  await root.getByRole("button", { name: /save privileges/i }).waitFor(); await shot(root, "staff-privilege-editor");
  const pay = root.getByRole("group", { name: /payroll: export/i }); await pay.getByLabel(/scope/i).selectOption("some");
  await pay.getByRole("checkbox", { name: /packages lanka/i }).check(); await shot(root, "staff-privilege-editor-edited", true);
  await root.getByRole("button", { name: /save privileges/i }).click(); await root.getByText(/privileges saved/i).waitFor(); await shot(root, "staff-privileges-saved");
});
await step("admin: providers mailboxes", async () => {
  await root.getByRole("link", { name: /^providers$/i }).click();
  const g = root.getByRole("group", { name: /igi general/i });
  await g.getByLabel(/underwriting email/i).fill("underwriting.general@igi.example"); await g.getByLabel(/claims email/i).fill("claims.general@igi.example");
  await g.getByRole("button", { name: /save/i }).click(); await g.getByRole("status").waitFor(); await shot(root, "staff-providers");
});
await step("admin: shared mailboxes are saved in the portal and survive a reload", async () => {
  const form = root.getByRole("form", { name: /shared mailboxes/i });
  await form.getByLabel(/securities contact/i).fill("securities.poc@igi.example");
  await form.getByLabel(/default claims email/i).fill("claims.default@igi.example");
  await form.getByRole("button", { name: /^save$/i }).click(); await form.getByRole("status").waitFor();
  if ((await form.getByLabel(/securities contact/i).inputValue()) !== "securities.poc@igi.example") issue("saved mailbox disappeared from the form");
  await shot(root, "staff-shared-mailboxes");
  await root.reload();
  const again = root.getByRole("form", { name: /shared mailboxes/i });
  await again.getByLabel(/securities contact/i).waitFor();
  if ((await again.getByLabel(/securities contact/i).inputValue()) !== "securities.poc@igi.example") issue("shared mailbox did not persist");
  if ((await again.getByLabel(/default claims email/i).inputValue()) !== "claims.default@igi.example") issue("default claims mailbox did not persist");
});
await step("admin: companies and audit chain", async () => {
  await root.getByRole("link", { name: /^companies$/i }).click(); await root.getByRole("heading", { name: /companies/i }).waitFor(); await shot(root, "staff-companies");
  await root.getByRole("link", { name: /^audit$/i }).click(); await root.getByText(/audit chain intact/i).waitFor(); await shot(root, "staff-audit");
});

// ------------------------------------------------------------------ phone-sized screens
const phone = await session("phone", { width: 390, height: 844 });
await step("phone: employee screens", async () => {
  await signIn(phone, "/", "amna", false); await shot(phone, "phone-home", false);
  await phone.getByRole("link", { name: /^products$/i }).click(); await phone.getByRole("heading", { name: /cover available to you/i }).waitFor(); await shot(phone, "phone-catalogue", false);
  await phone.getByRole("link", { name: /my policies/i }).click(); await phone.getByRole("article").first().waitFor(); await shot(phone, "phone-policies", false);
  const overflow = await phone.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
  if (overflow) issue("phone: page scrolls sideways");
});

await browser.close();
console.log("\nFINDINGS:", findings.length); findings.forEach((f) => console.log(" -", f));
