import { describe, expect, it } from "vitest";
import { assetBase } from "./cdn";

describe("assetBase", () => {
  it("serves files from the site itself when no CDN is set", () => {
    expect(assetBase(undefined)).toBe("/");
    expect(assetBase("  ")).toBe("/");
  });

  it("uses the CDN address, with one slash at the end", () => {
    expect(assetBase("https://cdn.example.org")).toBe("https://cdn.example.org/");
    expect(assetBase("https://cdn.example.org/lounge/")).toBe("https://cdn.example.org/lounge/");
  });

  it("stops the build on an address that is unsafe or not an address", () => {
    expect(() => assetBase("http://cdn.example.org")).toThrow("https");
    expect(() => assetBase("https://cdn.example.org/?v=1")).toThrow("https");
    expect(() => assetBase("cdn.example.org")).toThrow();
  });
});
