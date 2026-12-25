import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { HeroSlideshow } from "./HeroSlideshow";

const three = ["a", "b", "c"].map((n) => ({ src: `/${n}.webp`, alt: `Poster ${n}` }));
const shown = (c: HTMLElement) => Array.from(c.querySelectorAll("img")).findIndex((i) => i.classList.contains("on"));

describe("HeroSlideshow", () => {
  beforeEach(() => { vi.useFakeTimers(); });
  afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });

  it("describes each of the posters in the folder", () => {
    const { container } = render(<HeroSlideshow />);
    expect(container.querySelectorAll("img")).toHaveLength(4);
    fireEvent.click(screen.getByRole("button", { name: "Show picture 4 of 4" }));
    expect(screen.getByAltText(/Travel Sure/)).toBeInTheDocument();
  });

  it("shows one picture, with no dots, when there is only one", () => {
    const { container } = render(<HeroSlideshow slides={three.slice(0, 1)} />);
    expect(screen.getByAltText("Poster a")).toBeInTheDocument();
    expect(container.querySelector(".slide-dots")).toBeNull();
  });

  it("moves to the next picture on its own and wraps round", () => {
    const { container } = render(<HeroSlideshow slides={three} interval={1000} />);
    expect(shown(container)).toBe(0);
    act(() => { vi.advanceTimersByTime(1000); });
    expect(shown(container)).toBe(1);
    act(() => { vi.advanceTimersByTime(2000); });
    expect(shown(container)).toBe(0);
  });

  it("describes only the picture on show to screen readers", () => {
    const { container } = render(<HeroSlideshow slides={three} />);
    expect(screen.getAllByAltText(/Poster/)).toHaveLength(1);
    expect(container.querySelectorAll("img[aria-hidden='true']")).toHaveLength(2);
  });

  it("stops while the pointer is over it and carries on afterwards", () => {
    const { container } = render(<HeroSlideshow slides={three} interval={1000} />);
    fireEvent.mouseEnter(container.querySelector("figure")!);
    act(() => { vi.advanceTimersByTime(5000); });
    expect(shown(container)).toBe(0);
    fireEvent.mouseLeave(container.querySelector("figure")!);
    act(() => { vi.advanceTimersByTime(1000); });
    expect(shown(container)).toBe(1);
  });

  it("jumps to a picture from its dot", () => {
    const { container } = render(<HeroSlideshow slides={three} />);
    fireEvent.click(screen.getByRole("button", { name: "Show picture 3 of 3" }));
    expect(shown(container)).toBe(2);
    expect(screen.getByRole("button", { name: "Show picture 3 of 3" })).toHaveAttribute("aria-current", "true");
  });

  it("does not move on its own when the person prefers reduced motion, but the dots still work", () => {
    vi.stubGlobal("matchMedia", (q: string) => ({ matches: q.includes("reduce"), addEventListener() {}, removeEventListener() {} }));
    const { container } = render(<HeroSlideshow slides={three} interval={1000} />);
    act(() => { vi.advanceTimersByTime(5000); });
    expect(shown(container)).toBe(0);
    fireEvent.click(screen.getByRole("button", { name: "Show picture 2 of 3" }));
    expect(shown(container)).toBe(1);
  });
});
