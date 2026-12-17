import { useEffect, useSyncExternalStore } from "react";
import { api } from "./api";

// Icons staff added in the Catalogue settings, as SVG path data keyed by icon code. The built-in set lives in iconPaths.
let icons: Record<string, string> = {};
const listeners = new Set<() => void>();

export const SAFE_PATH = /^[MmLlHhVvCcSsQqTtAaZz0-9 ,.-]{5,4000}$/;

export function setCustomIcons(next: Record<string, string>) {
  icons = next;
  listeners.forEach((l) => l());
}
export const useCustomIcons = () =>
  useSyncExternalStore((cb) => { listeners.add(cb); return () => { listeners.delete(cb); }; }, () => icons);

/** Loads the staff-added icons once for the signed-in app. A failure just leaves the built-in icons. */
export function useLoadCustomIcons() {
  useEffect(() => {
    let live = true;
    api<Record<string, string>>("/api/catalogue/icons").then((d) => live && setCustomIcons(d)).catch(() => undefined);
    return () => { live = false; };
  }, []);
}
