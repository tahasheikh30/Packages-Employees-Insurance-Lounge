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

// jsdom has the <dialog> element but not the methods that open and close it.
HTMLDialogElement.prototype.showModal ??= function (this: HTMLDialogElement) { this.setAttribute("open", ""); };
HTMLDialogElement.prototype.close ??= function (this: HTMLDialogElement) { this.removeAttribute("open"); };
