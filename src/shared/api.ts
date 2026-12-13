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

const GENERIC = "Something went wrong. Please try again.";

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

  let res: Response;
  try {
    res = await fetch(path, {
      method: opts.method ?? "GET",
      headers,
      body: opts.body === undefined ? undefined : JSON.stringify(opts.body),
    });
  } catch {
    throw new ApiError(0, "No connection. Check your internet and try again.", "network");
  }

  if (res.status === 401 && token) {
    setToken(null);
    onUnauthorized?.();
  }
  if (!res.ok) throw await failure(res);
  if (res.status === 204) return undefined as T;
  return (await res.json()) as T;
}

/** Sends one file as multipart form data. The browser sets the boundary, so no Content-Type here. */
export async function upload<T = unknown>(path: string, file: File): Promise<T> {
  const token = getToken();
  const form = new FormData();
  form.append("file", file);
  let res: Response;
  try {
    res = await fetch(path, { method: "POST", headers: token ? { Authorization: `Bearer ${token}` } : {}, body: form });
  } catch {
    throw new ApiError(0, "No connection. Check your internet and try again.", "network");
  }
  if (res.status === 401 && token) {
    setToken(null);
    onUnauthorized?.();
  }
  if (!res.ok) throw await failure(res);
  return (await res.json()) as T;
}

/** Sends several named files (and optional text fields) as one multipart request. Same key on a retry means the same request. */
export async function postForm<T = unknown>(path: string, form: FormData, idempotencyKey: string): Promise<T> {
  const token = getToken();
  const headers: Record<string, string> = { "Idempotency-Key": idempotencyKey };
  if (token) headers.Authorization = `Bearer ${token}`;
  let res: Response;
  try {
    res = await fetch(path, { method: "POST", headers, body: form });
  } catch {
    throw new ApiError(0, "No connection. Check your internet and try again.", "network");
  }
  if (res.status === 401 && token) {
    setToken(null);
    onUnauthorized?.();
  }
  if (!res.ok) throw await failure(res);
  return (await res.json()) as T;
}

/** Downloads a protected file: the sign-in token cannot ride on a plain link. */
export async function downloadFile(path: string, filename: string): Promise<void> {
  const token = getToken();
  let res: Response;
  try {
    res = await fetch(path, { headers: token ? { Authorization: `Bearer ${token}` } : {} });
  } catch {
    throw new ApiError(0, "No connection. Check your internet and try again.", "network");
  }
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
