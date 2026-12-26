import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "./api";
import { forgetReported, reportError, watchErrors } from "./errorReporting";
import { setToken } from "./session";

const send = vi.fn(() => Promise.resolve(new Response(null, { status: 204 })));

beforeEach(() => {
  forgetReported();
  send.mockClear();
  vi.stubGlobal("fetch", send);
  setToken("T");
});
afterEach(() => vi.unstubAllGlobals());

describe("error reporting", () => {
  it("sends a fault once, with the page it happened on", () => {
    reportError(new TypeError("x is undefined"));
    reportError(new TypeError("x is undefined"));
    expect(send).toHaveBeenCalledTimes(1);
    const [path, init] = send.mock.calls[0] as unknown as [string, RequestInit];
    expect(path).toBe("/api/errors");
    expect(JSON.parse(init.body as string)).toMatchObject({ kind: "TypeError", message: "x is undefined", page: "/" });
  });

  it("stays quiet when signed out, for refused requests and for browser extensions", () => {
    reportError(new ApiError(403, "Not allowed"));
    const foreign = new Error("theirs");
    foreign.stack = "at x (chrome-extension://abc/inject.js:1:1)";
    reportError(foreign);
    setToken(null);
    reportError(new Error("boom"));
    expect(send).not.toHaveBeenCalled();
  });

  it("stops after a few, and hears errors nothing else caught", () => {
    watchErrors();
    window.dispatchEvent(new ErrorEvent("error", { error: new Error("uncaught") }));
    expect(send).toHaveBeenCalledTimes(1);
    for (let i = 0; i < 10; i++) reportError(new Error(`fault ${i}`));
    expect(send).toHaveBeenCalledTimes(5);
  });
});
