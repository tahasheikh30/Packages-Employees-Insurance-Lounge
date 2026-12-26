import { words } from "./format";
import { getToken, setToken } from "./session";

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
    public code: string = "error",
    public fields: Record<string, string> = {},
  ) {
    super(message);
  }
}

/** What to tell the person when a call failed: the server's own words when it gave some. */
export function errorText(e: unknown): string {
  if (!(e instanceof ApiError)) return "Something went wrong. Please try again.";
  const names = Object.keys(e.fields).map((path) => words(path.split(".").pop()!));
  return names.length ? `Please check ${names.join(", ")}, then try again.` : e.message;
}

type Options = {
  method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  body?: unknown;
  /** true = new Idempotency-Key; a string = reuse it so a retry is the same request */
  idempotent?: boolean | string;
};

let onUnauthorized: (() => void) | null = null;
export function setUnauthorizedHandler(fn: (() => void) | null): void {
  onUnauthorized = fn;
}

// The catalogue changes rarely and is the same on every page, so a signed-in browser asks for it once a minute at most.
// Keyed by token so another account never sees it, and emptied by any change the user makes (staff edit it here too).
const CACHE_MS = 60_000;
const cache = new Map<string, { at: number; data: unknown }>();
const cacheable = (path: string, method: string) => method === "GET" && path.startsWith("/api/catalogue/");

const GENERIC = "Something went wrong. Please try again.";
const NO_CONNECTION = "No connection. Check your internet and try again.";
// A request that never answers must not leave a spinner running for ever.
const TIMEOUT_MS = 30_000;
const UPLOAD_TIMEOUT_MS = 120_000;

async function send(path: string, init: RequestInit, ms: number): Promise<Response> {
  try {
    return await fetch(path, { ...init, signal: AbortSignal.timeout(ms) });
  } catch (e) {
    if (e instanceof DOMException && e.name === "TimeoutError") throw new ApiError(0, "This is taking too long. Please try again.", "timeout");
    throw new ApiError(0, NO_CONNECTION, "network");
  }
}

/** A 200 that is not JSON (a proxy's error page, say) is a failure, not a crash. */
async function readJson<T>(res: Response): Promise<T> {
  try {
    return (await res.json()) as T;
  } catch {
    throw new ApiError(res.status, GENERIC, "bad_response");
  }
}

async function failure(res: Response): Promise<ApiError> {
  let data: { detail?: unknown; code?: string; errors?: { field: string; message: string }[] } = {};
  try {
    data = await res.json();
  } catch {
    /* not JSON */
  }
  const message = typeof data.detail === "string" ? data.detail : GENERIC;
  const fields = Object.fromEntries((data.errors ?? []).map((e) => [e.field, e.message]));
  return new ApiError(res.status, message, data.code ?? "error", fields);
}

export async function api<T = unknown>(path: string, opts: Options = {}): Promise<T> {
  const headers: Record<string, string> = {};
  const token = getToken();
  if (token) headers.Authorization = `Bearer ${token}`;
  if (opts.body !== undefined) headers["Content-Type"] = "application/json";
  if (opts.idempotent) {
    headers["Idempotency-Key"] = typeof opts.idempotent === "string" ? opts.idempotent : crypto.randomUUID();
  }

  const method = opts.method ?? "GET";
  const key = `${token ?? ""} ${path}`;
  const hit = cacheable(path, method) ? cache.get(key) : undefined;
  if (hit && Date.now() - hit.at < CACHE_MS) return hit.data as T;

  const res = await send(path, { method, headers, body: opts.body === undefined ? undefined : JSON.stringify(opts.body) }, TIMEOUT_MS);

  if (res.status === 401 && token) {
    setToken(null);
    onUnauthorized?.();
  }
  if (!res.ok) throw await failure(res);
  if (method !== "GET") cache.clear();
  if (res.status === 204) return undefined as T;
  const data = await readJson<T>(res);
  if (cacheable(path, method)) cache.set(key, { at: Date.now(), data });
  return data;
}

/** For tests, and for a sign-out that must leave nothing behind. */
export function clearApiCache(): void {
  cache.clear();
}

/** Sends one file as multipart form data. The browser sets the boundary, so no Content-Type here. */
export async function upload<T = unknown>(path: string, file: File, fields: Record<string, string> = {}): Promise<T> {
  const token = getToken();
  const form = new FormData();
  form.append("file", file);
  for (const [k, v] of Object.entries(fields)) form.append(k, v);
  const res = await send(path, { method: "POST", headers: token ? { Authorization: `Bearer ${token}` } : {}, body: form }, UPLOAD_TIMEOUT_MS);
  if (res.status === 401 && token) {
    setToken(null);
    onUnauthorized?.();
  }
  if (!res.ok) throw await failure(res);
  return readJson<T>(res);
}

/** Downloads a protected file: the sign-in token cannot ride on a plain link. */
export async function downloadFile(path: string, filename: string): Promise<void> {
  const token = getToken();
  const res = await send(path, { headers: token ? { Authorization: `Bearer ${token}` } : {} }, UPLOAD_TIMEOUT_MS);
  if (!res.ok) throw await failure(res);
  const url = URL.createObjectURL(await res.blob());
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
