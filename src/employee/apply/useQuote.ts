import { useEffect, useState } from "react";
import { api, errorText } from "../../shared/api";
import type { Quote } from "./types";

const PAUSE_MS = 300; // wait for a pause in typing before asking

/** The price for `request` (the quote call's body as JSON), worked out by itself whenever the answers change. A price always belongs
 *  to the answers it was worked out for: an answer that changes meanwhile makes it disappear, never show late. Null asks for nothing. */
export function useQuote(request: string | null) {
  const [result, setResult] = useState<{ request: string; quote: Quote | null; error: string } | null>(null);
  useEffect(() => {
    if (request === null) return;
    let stale = false;
    const t = window.setTimeout(() => {
      api<Quote>("/api/quotes", { method: "POST", body: JSON.parse(request) })
        .then((quote) => { if (!stale) setResult({ request, quote, error: "" }); })
        .catch((err) => { if (!stale) setResult({ request, quote: null, error: errorText(err) }); });
    }, PAUSE_MS);
    return () => { stale = true; window.clearTimeout(t); };
  }, [request]);
  const current = request !== null && result?.request === request ? result : null;
  return { quote: current?.quote ?? null, error: current?.error ?? "", working: request !== null && !current };
}
