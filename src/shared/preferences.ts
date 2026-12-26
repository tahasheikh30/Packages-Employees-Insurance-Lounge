/** The person's choices: how the portal looks and which emails they get. They apply at once, are remembered in this browser (so the page does not flash on load),
 * and are saved to the account so they follow the person to every device. */
export type Preferences = {
  theme: "system" | "light" | "dark";
  density: "comfortable" | "compact";
  text_size: "normal" | "large";
  animations: boolean;
  email_request_updates: boolean;
  email_claim_updates: boolean;
  email_renewal_reminders: boolean;
};

const DEFAULTS: Preferences = {
  theme: "system", density: "comfortable", text_size: "normal", animations: true,
  email_request_updates: true, email_claim_updates: true, email_renewal_reminders: true,
};
const KEY = "lounge-preferences";

const oneOf = <T extends string>(v: unknown, allowed: readonly T[], fallback: T): T => (allowed.includes(v as T) ? (v as T) : fallback);

/** Keeps only valid values, so damaged storage or an older server never breaks the page. */
export function clean(raw: unknown): Preferences {
  const r = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const flag = (key: keyof Preferences) => (typeof r[key] === "boolean" ? (r[key] as boolean) : (DEFAULTS[key] as boolean));
  return {
    theme: oneOf(r.theme, ["system", "light", "dark"], DEFAULTS.theme),
    density: oneOf(r.density, ["comfortable", "compact"], DEFAULTS.density),
    text_size: oneOf(r.text_size, ["normal", "large"], DEFAULTS.text_size),
    animations: flag("animations"),
    email_request_updates: flag("email_request_updates"),
    email_claim_updates: flag("email_claim_updates"),
    email_renewal_reminders: flag("email_renewal_reminders"),
  };
}

export function applyPreferences(p: Preferences): void {
  const root = document.documentElement;
  const dark = p.theme === "dark" || (p.theme === "system" && window.matchMedia?.("(prefers-color-scheme: dark)").matches);
  root.dataset.theme = dark ? "dark" : "light";
  root.dataset.density = p.density;
  root.dataset.text = p.text_size;
  root.dataset.motion = p.animations ? "on" : "off";
}

export function remember(p: Preferences): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(p));
  } catch {
    /* storage can be blocked: the choice still applies for this visit */
  }
}

function storedPreferences(): Preferences {
  try {
    return clean(JSON.parse(localStorage.getItem(KEY) ?? "{}"));
  } catch {
    return DEFAULTS;
  }
}

/** Called before the first paint. */
export function applyStored(): void {
  applyPreferences(storedPreferences());
}

/** Follows the device while the choice is "system". Returns a function that stops listening. */
export function followDevice(getTheme: () => Preferences): () => void {
  const mq = window.matchMedia?.("(prefers-color-scheme: dark)");
  if (!mq) return () => {};
  const on = () => {
    const p = getTheme();
    if (p.theme === "system") applyPreferences(p);
  };
  mq.addEventListener("change", on);
  return () => mq.removeEventListener("change", on);
}
