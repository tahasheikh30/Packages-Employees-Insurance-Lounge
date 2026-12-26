import { ApiError } from "./api";
import { getToken } from "./session";

/**
 * Sends a failure on this screen to the server, which cleans it and lists it for administrators. Only for someone
 * signed in, only a few per page load, and it never throws: reporting a fault must not cause another.
 */
const LIMIT = 5;
const sent = new Set<string>();

export function reportError(error: unknown): void {
  // A refused or failed request is not a fault of this screen; the server records its own failures.
  if (error instanceof ApiError || !(error instanceof Error)) return;
  const token = getToken();
  const stack = error.stack ?? "";
  const key = `${error.name}: ${error.message}`;
  if (!token || sent.size >= LIMIT || sent.has(key) || /(chrome|moz|safari-web)-extension:/.test(stack)) return;
  sent.add(key);
  void fetch("/api/errors", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
    body: JSON.stringify({ kind: error.name.slice(0, 80), message: error.message.slice(0, 1000), stack: stack.slice(0, 4000), page: window.location.pathname.slice(0, 300) }),
    keepalive: true,
  }).catch(() => undefined);
}

/** Catches what nothing else did. Called once, where each portal starts. */
export function watchErrors(): void {
  window.addEventListener("error", (e) => reportError(e.error));
  window.addEventListener("unhandledrejection", (e) => reportError(e.reason));
}

/** For tests. */
export function forgetReported(): void {
  sent.clear();
}
