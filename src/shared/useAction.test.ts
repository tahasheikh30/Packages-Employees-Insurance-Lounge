import { act, renderHook } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { ApiError, listPath } from "./api";
import { useAction } from "./useAction";

describe("useAction", () => {
  it("is busy while the job runs, and says whether it went through", async () => {
    const { result } = renderHook(() => useAction());
    let finish = () => {};
    let done: Promise<boolean>;
    act(() => { done = result.current.attempt(() => new Promise<void>((ok) => { finish = ok; })); });
    expect(result.current.busy).toBe(true);
    await act(async () => { finish(); expect(await done).toBe(true); });
    expect(result.current).toMatchObject({ busy: false, problem: "" });
  });

  it("keeps the server's words when a job fails, and clears them on the next try", async () => {
    const { result } = renderHook(() => useAction());
    await act(async () => { expect(await result.current.attempt(() => Promise.reject(new ApiError(409, "Already used")))).toBe(false); });
    expect(result.current).toMatchObject({ busy: false, problem: "Already used" });
    await act(async () => { await result.current.attempt(() => undefined); });
    expect(result.current.problem).toBe("");
  });

  it("uses the given words for a failure the server did not explain", async () => {
    const { result } = renderHook(() => useAction());
    await act(async () => { await result.current.attempt(() => { throw new TypeError("x"); }, "The download failed."); });
    expect(result.current.problem).toBe("The download failed.");
  });
});

it("listPath leaves out empty filters and escapes the others", () => {
  expect(listPath("/api/x", { limit: 50, offset: 0, status: "", q: "a & b" })).toBe("/api/x?limit=50&offset=0&q=a%20%26%20b");
});
