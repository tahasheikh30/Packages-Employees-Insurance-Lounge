import { vi } from "vitest";

type Handler = (body: unknown) => { status?: number; body?: unknown };
/** Routes fetch calls by "METHOD /path". Unknown routes fail the test loudly. */
export function mockApi(routes: Record<string, Handler>) {
  const calls: { key: string; body: unknown }[] = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string, init: RequestInit = {}) => {
      const key = `${init.method ?? "GET"} ${url}`;
      const body = init.body ? JSON.parse(init.body as string) : undefined;
      calls.push({ key, body });
      const h = routes[key];
      if (!h) throw new Error(`Unmocked request: ${key}`);
      const r = h(body);
      const status = r.status ?? 200;
      return new Response(status === 204 ? null : JSON.stringify(r.body ?? {}), { status });
    }),
  );
  return calls;
}
