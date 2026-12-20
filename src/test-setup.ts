import "@testing-library/jest-dom/vitest";
import { expect, afterEach } from "vitest";
import { cleanup } from "@testing-library/react";
import { clearApiCache } from "./shared/api";
import * as axeMatchers from "vitest-axe/matchers";

expect.extend(axeMatchers);
afterEach(() => {
  cleanup();
  clearApiCache();
  sessionStorage.clear();
});
