import "@testing-library/jest-dom/vitest";
import { expect, afterEach } from "vitest";
import { cleanup } from "@testing-library/react";
import { clearApiCache } from "./shared/api";
import { toast } from "./shared/toast";
import * as axeMatchers from "vitest-axe/matchers";

expect.extend(axeMatchers);
afterEach(() => {
  cleanup();
  clearApiCache();
  toast.clear();
  sessionStorage.clear();
});
