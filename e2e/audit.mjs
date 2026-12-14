/* global axe */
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

const browser = await chromium.launch();
const axeSrc = fs.readFileSync(createRequire(import.meta.url).resolve("axe-core/axe.min.js"), "utf8");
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


const VIEWS = [["desktop", 1280, 800], ["tablet", 768, 1024], ["phone", 375, 700]];
const THEMES = ["light", "dark"];
const seen = new Set();
async function audit(page, label, path) {
  for (const [vn, w, h] of VIEWS) for (const theme of THEMES) {
    await page.setViewportSize({ width: w, height: h });
    await page.evaluate((t) => { document.documentElement.dataset.theme = t; }, theme);
    await sleep(250);
    const tag = `${label} ${path} ${vn}/${theme}`;
    const r = await page.evaluate(() => {
      const out = [];
      const vw = window.innerWidth;
      if (document.documentElement.scrollWidth > vw + 1) out.push(`page scrolls sideways (${document.documentElement.scrollWidth}px > ${vw}px)`);
      const vis = (e) => { const s = getComputedStyle(e); const b = e.getBoundingClientRect(); return s.visibility !== "hidden" && s.display !== "none" && b.width > 0 && b.height > 0; };
      const desc = (e) => `${e.tagName.toLowerCase()}${e.className && typeof e.className === "string" ? "." + e.className.trim().split(/\s+/).slice(0, 2).join(".") : ""} "${(e.innerText || e.getAttribute("aria-label") || "").trim().replace(/\s+/g, " ").slice(0, 40)}"`;
      const all = [...document.body.querySelectorAll("*")].filter((e) => vis(e) && !e.closest(".sr-only,.sr"));
      for (const e of all) {
        const b = e.getBoundingClientRect(); const s = getComputedStyle(e);
        if (b.right > vw + 1 && !e.closest("[data-scroll],.tablewrap,.scroll,table,.tw,#nav") && s.position !== "fixed") { out.push(`pokes out of the screen: ${desc(e)} (right ${Math.round(b.right)} > ${vw})`); }
        if (b.left < -1 && s.position !== "fixed") out.push(`pokes out on the left: ${desc(e)}`);
        const clips = s.overflow === "hidden" || s.overflowX === "hidden" || s.textOverflow === "ellipsis";
        if (clips && e.scrollWidth > e.clientWidth + 2 && e.clientWidth > 0 && e.children.length === 0 && (e.innerText || "").trim()) out.push(`text cut off: ${desc(e)}`);
        if (clips && e.scrollHeight > e.clientHeight + 2 && e.clientHeight > 0 && (e.innerText || "").trim() && s.overflowY !== "visible") out.push(`text cut off vertically: ${desc(e)}`);
        if (["A", "BUTTON", "INPUT", "SELECT", "TEXTAREA"].includes(e.tagName) && e.type !== "hidden" && e.type !== "radio" && e.type !== "checkbox" && !e.closest("label.choice")) {
          if (vw < 500 && (b.height < 30 || b.width < 30) && e.tagName !== "A") out.push(`small tap target (${Math.round(b.width)}x${Math.round(b.height)}): ${desc(e)}`);
        }
        if (e.tagName === "IMG" && (!e.complete || e.naturalWidth === 0)) out.push(`broken image: ${e.src.slice(-40)}`);
        if (e.tagName === "IMG" && !e.alt && e.getAttribute("role") !== "presentation" && !e.closest("[aria-hidden=true]")) out.push(`image without alt: ${e.src.slice(-40)}`);
        if ((e.tagName === "BUTTON" || e.tagName === "A") && !(e.innerText || "").trim() && !e.getAttribute("aria-label") && !e.title) out.push(`unlabeled control: ${desc(e)}`);
        // wrapped single words: a word broken across lines
        if (e.children.length === 0 && s.wordBreak === "break-all") out.push(`break-all text: ${desc(e)}`);
      }
      const txt = document.body.innerText;
      for (const bad of ["undefined", "NaN", "[object", "null", "{{", "Invalid Date"]) if (txt.includes(bad)) out.push(`page shows "${bad}"`);
      // overlap: sibling boxes that overlap noticeably (static flow items)
      const blocks = all.filter((e) => ["BUTTON", "A", "H1", "H2", "H3", "P", "LABEL", "INPUT", "SELECT"].includes(e.tagName) && e.children.length < 3);
      for (let i = 0; i < blocks.length; i++) for (let j = i + 1; j < blocks.length; j++) {
        const a = blocks[i], c = blocks[j]; if (a.contains(c) || c.contains(a)) continue;
        const sa = getComputedStyle(a), sc = getComputedStyle(c); if (sa.position === "fixed" || sc.position === "fixed" || sa.position === "absolute" || sc.position === "absolute") continue;
        const x = a.getBoundingClientRect(), y = c.getBoundingClientRect();
        const ox = Math.min(x.right, y.right) - Math.max(x.left, y.left), oy = Math.min(x.bottom, y.bottom) - Math.max(x.top, y.top);
        if (ox > 4 && oy > 4) out.push(`overlap: ${desc(a)} and ${desc(c)}`);
      }
      return [...new Set(out)].slice(0, 12);
    });
    for (const m of r) { const k = `${path} ${vn} ${m}`; if (!seen.has(k)) { seen.add(k); issue(`${tag}: ${m}`); } }
    // contrast + structure via axe
    await page.evaluate(axeSrc);
    const ax = await page.evaluate(() => axe.run(document, { runOnly: ["wcag2a", "wcag2aa", "best-practice"] }).then((x) => x.violations.map((v) => ({ id: v.id, n: v.nodes.length, t: v.nodes[0].target.join(" ").slice(0, 70), d: (v.nodes[0].failureSummary || "").split("\n")[1] || "" }))));
    for (const v of ax) { const k = `${path} axe ${theme} ${v.id}`; if (!seen.has(k)) { seen.add(k); issue(`${tag}: a11y ${v.id} x${v.n} at ${v.t} ${v.d.slice(0, 110)}`); } }
    await page.screenshot({ path: `${SHOTS}/${label}-${path.replace(/[^a-z0-9]+/gi, "_")}-${vn}-${theme}.png`, fullPage: true });
  }
  await page.setViewportSize({ width: 1280, height: 800 }); await page.evaluate(() => { document.documentElement.dataset.theme = "light"; });
}
async function visit(page, label, path) {
  await page.goto(BASE + path); await page.waitForLoadState("networkidle"); await sleep(500);
  await audit(page, label, path.split("?")[0]);
}

// sign-in pages (signed out)
for (const [lab, p] of [["out", "/"], ["out", "/admin/"]]) { const pg = await session(lab); await pg.goto(BASE + p); await pg.waitForLoadState("networkidle"); await audit(pg, lab, p); await pg.close(); }

const amna = await session("amna"); await signIn(amna, "/", "amna", false);
for (const p of ["/", "/applications", "/family", "/policies", "/claims", "/securities", "/settings"]) await step("employee " + p, () => visit(amna, "emp", p));
await step("employee settings display tab", async () => { await amna.goto(BASE + "/settings"); await amna.getByRole("tab", { name: /display/i }).click(); await audit(amna, "emp", "/settings-display"); });
await step("employee product + quote + claim form", async () => {
  await amna.goto(BASE + "/"); await amna.locator("button.pcard").first().click(); await amna.waitForLoadState("networkidle"); await audit(amna, "emp", "/product-detail");
  await amna.getByRole("link", { name: /get a quote/i }).first().click(); await amna.waitForLoadState("networkidle"); await sleep(500); await audit(amna, "emp", "/quote-form");
  await amna.getByRole("button", { name: /get quote/i }).click().catch(() => {}); await sleep(900); await audit(amna, "emp", "/quote-result");
  await amna.goto(BASE + "/claims"); await amna.getByRole("button", { name: /new claim/i }).click(); await audit(amna, "emp", "/claim-form");
  await amna.goto(BASE + "/policies"); await amna.getByRole("button", { name: /request renewal/i }).first().click().catch(() => {}); await sleep(500); await audit(amna, "emp", "/renewal-open");
});
for (const [who, paths] of [["root", ["/admin/", "/admin/accounts", "/admin/companies", "/admin/providers", "/admin/audit", "/admin/settings"]], ["uw.general", ["/admin/applications", "/admin/claims"]], ["sec.desk", ["/admin/securities"]], ["hr.alpha", ["/admin/employees", "/admin/deductions", "/admin/payroll"]]]) {
  const pg = await session(who); await step("sign in " + who, () => signIn(pg, "/admin/", who, true));
  for (const p of paths) await step(who + " " + p, () => visit(pg, who.replace(".", "_"), p));
  if (who === "root") await step("privilege editor + account detail", async () => { await pg.goto(BASE + "/admin/accounts"); await pg.getByRole("row", { name: /hr\.alpha/ }).getByRole("link", { name: /privileges/i }).click(); await pg.getByRole("button", { name: /save privileges/i }).waitFor(); await audit(pg, "root", "/privileges"); });
  if (who === "uw.general") await step("review detail", async () => { await pg.goto(BASE + "/admin/applications"); await pg.getByRole("row").nth(1).getByRole("link").click(); await sleep(700); await audit(pg, "uw", "/review-detail"); });
  if (who === "hr.alpha") await step("deductions with company", async () => { await pg.goto(BASE + "/admin/deductions"); await pg.getByRole("button", { name: /next month/i }).click().catch(() => {}); await sleep(800); await audit(pg, "hr", "/deductions-next"); });
}
await browser.close();
console.log("\nFINDINGS:", findings.length);
