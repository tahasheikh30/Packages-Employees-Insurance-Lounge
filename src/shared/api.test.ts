import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { api, ApiError, downloadFile, setUnauthorizedHandler } from "./api";
import { getToken, setToken } from "./session";

const reply = (status: number, body?: unknown) =>
  new Response(body === undefined ? null : JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

let fetchMock: ReturnType<typeof vi.fn>;
beforeEach(() => {
  fetchMock = vi.fn();
  vi.stubGlobal("fetch", fetchMock);
  setUnauthorizedHandler(null);
});
afterEach(() => vi.unstubAllGlobals());

describe("catalogue cache", () => {
  it("asks for the catalogue once, per account, and again after any change", async () => {
    fetchMock.mockImplementation(async () => reply(200, [{ id: 1 }]));
    setToken("a");
    await api("/api/catalogue/products");
    await api("/api/catalogue/products");
    expect(fetchMock).toHaveBeenCalledTimes(1);
    setToken("b");                                            // another account never sees a's copy
    await api("/api/catalogue/products");
    expect(fetchMock).toHaveBeenCalledTimes(2);
    await api("/api/anything", { method: "POST", body: {} });
    await api("/api/catalogue/products");
    expect(fetchMock).toHaveBeenCalledTimes(4);               // the POST, then a fresh read
    await api("/api/me");
    await api("/api/me");
    expect(fetchMock).toHaveBeenCalledTimes(6);               // nothing but the catalogue is kept
  });

  it("forgets a copy after a minute", async () => {
    vi.useFakeTimers();
    fetchMock.mockImplementation(async () => reply(200, []));
    await api("/api/catalogue/icons");
    vi.advanceTimersByTime(61_000);
    await api("/api/catalogue/icons");
    expect(fetchMock).toHaveBeenCalledTimes(2);
    vi.useRealTimers();
  });
});

describe("api client", () => {
  it("sends JSON bodies and parses the reply", async () => {
    fetchMock.mockResolvedValue(reply(200, { ok: 1 }));
    const out = await api<{ ok: number }>("/api/x", { method: "POST", body: { a: 1 } });
    expect(out).toEqual({ ok: 1 });
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("/api/x");
    expect(init.method).toBe("POST");
    expect(init.body).toBe('{"a":1}');
    expect(init.headers["Content-Type"]).toBe("application/json");
  });

  it("attaches the bearer token when signed in, and not otherwise", async () => {
    fetchMock.mockImplementation(async () => reply(200, {}));
    await api("/api/a");
    expect(fetchMock.mock.calls[0][1].headers.Authorization).toBeUndefined();
    setToken("tok");
    await api("/api/a");
    expect(fetchMock.mock.calls[1][1].headers.Authorization).toBe("Bearer tok");
  });

  it("adds an Idempotency-Key only when asked, and a fresh one each call", async () => {
    fetchMock.mockImplementation(async () => reply(200, {}));
    await api("/api/a", { method: "POST", body: {} });
    expect(fetchMock.mock.calls[0][1].headers["Idempotency-Key"]).toBeUndefined();
    await api("/api/a", { method: "POST", body: {}, idempotent: true });
    await api("/api/a", { method: "POST", body: {}, idempotent: true });
    const a = fetchMock.mock.calls[1][1].headers["Idempotency-Key"];
    const b = fetchMock.mock.calls[2][1].headers["Idempotency-Key"];
    expect(a).toBeTruthy();
    expect(a).not.toBe(b);
  });

  it("reuses a supplied idempotency key so a retry is the same request", async () => {
    fetchMock.mockImplementation(async () => reply(200, {}));
    await api("/api/a", { method: "POST", body: {}, idempotent: "key-1" });
    expect(fetchMock.mock.calls[0][1].headers["Idempotency-Key"]).toBe("key-1");
  });

  it("returns undefined for 204", async () => {
    fetchMock.mockResolvedValue(reply(204));
    expect(await api("/api/a", { method: "POST" })).toBeUndefined();
  });

  it("turns error replies into ApiError with the server's words and code", async () => {
    fetchMock.mockResolvedValue(reply(409, { detail: "Already issued", code: "conflict" }));
    const err = (await api("/api/a").catch((e) => e)) as ApiError;
    expect(err).toBeInstanceOf(ApiError);
    expect(err.status).toBe(409);
    expect(err.message).toBe("Already issued");
    expect(err.code).toBe("conflict");
  });

  it("keeps per-field validation problems", async () => {
    fetchMock.mockResolvedValue(
      reply(422, { detail: "Validation failed", code: "validation_failed", errors: [{ field: "email", message: "bad" }] }),
    );
    const err = (await api("/api/a").catch((e) => e)) as ApiError;
    expect(err.fields).toEqual({ email: "bad" });
  });

  it("gives a plain message when the server sends no JSON", async () => {
    fetchMock.mockResolvedValue(new Response("<html>", { status: 502 }));
    const err = (await api("/api/a").catch((e) => e)) as ApiError;
    expect(err.status).toBe(502);
    expect(err.message).toMatch(/something went wrong/i);
  });

  it("reports a network failure as status 0", async () => {
    fetchMock.mockRejectedValue(new TypeError("down"));
    const err = (await api("/api/a").catch((e) => e)) as ApiError;
    expect(err.status).toBe(0);
    expect(err.message).toMatch(/connection/i);
  });

  it("on 401 with a token it drops the token and tells the app", async () => {
    const handler = vi.fn();
    setUnauthorizedHandler(handler);
    setToken("tok");
    fetchMock.mockResolvedValue(reply(401, { detail: "Session expired", code: "unauthorized" }));
    await api("/api/a").catch(() => undefined);
    expect(getToken()).toBeNull();
    expect(handler).toHaveBeenCalledOnce();
  });

  it("on 401 without a token (a wrong password) it does not fire the handler", async () => {
    const handler = vi.fn();
    setUnauthorizedHandler(handler);
    fetchMock.mockResolvedValue(reply(401, { detail: "Wrong details", code: "unauthorized" }));
    const err = (await api("/api/auth/login", { method: "POST", body: {} }).catch((e) => e)) as ApiError;
    expect(err.message).toBe("Wrong details");
    expect(handler).not.toHaveBeenCalled();
  });
});

describe("session", () => {
  it("keeps the token in sessionStorage only, never localStorage", () => {
    setToken("abc");
    expect(sessionStorage.getItem("lounge.token")).toBe("abc");
    expect(localStorage.length).toBe(0);
    setToken(null);
    expect(getToken()).toBeNull();
  });
});

describe("downloadFile", () => {
  it("sends the token, saves the file under the given name, and reports failures", async () => {
    setToken("tok");
    URL.createObjectURL = vi.fn(() => "blob:x");
    URL.revokeObjectURL = vi.fn();
    const click = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => undefined);
    fetchMock.mockImplementation(async () => new Response("a,b", { status: 200 }));
    await downloadFile("/api/f", "f.csv");
    expect(fetchMock.mock.calls[0][1].headers.Authorization).toBe("Bearer tok");
    expect(click).toHaveBeenCalledOnce();
    fetchMock.mockImplementation(async () => reply(403, { detail: "Not allowed", code: "forbidden" }));
    await expect(downloadFile("/api/f", "f.csv")).rejects.toThrow("Not allowed");
    click.mockRestore();
  });
});

describe("failure handling", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("turns a 200 that is not JSON into an error instead of crashing", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("<html>bad gateway</html>", { status: 200 })));
    await expect(api("/api/anything")).rejects.toMatchObject({ code: "bad_response" });
  });

  it("gives up on a request that never answers", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new DOMException("timed out", "TimeoutError")));
    await expect(api("/api/anything")).rejects.toMatchObject({ code: "timeout" });
  });
});
