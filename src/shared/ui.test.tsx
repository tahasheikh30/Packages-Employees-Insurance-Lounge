import { render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ErrorBox } from "./ui";

describe("ErrorBox", () => {
  const original = HTMLElement.prototype.scrollIntoView;
  afterEach(() => { HTMLElement.prototype.scrollIntoView = original; });

  it("survives a browser whose scrollIntoView returns a promise", () => {
    const scroll = vi.fn(() => Promise.resolve());
    HTMLElement.prototype.scrollIntoView = scroll;
    const view = render(<ErrorBox>first failure</ErrorBox>);
    view.rerender(<ErrorBox>second failure</ErrorBox>);
    view.rerender(<ErrorBox>{""}</ErrorBox>);
    view.rerender(<ErrorBox>third failure</ErrorBox>);
    expect(screen.getByRole("alert").textContent).toBe("third failure");
    view.unmount();
    expect(scroll).toHaveBeenCalled();
  });
});
