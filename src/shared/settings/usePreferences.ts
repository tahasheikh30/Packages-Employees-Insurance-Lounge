import { useEffect, useRef, useState } from "react";
import { api } from "../api";
import { applyPreferences, clean, followDevice, remember, type Preferences } from "../preferences";

type SaveStatus = "" | "saved" | "failed";
export type PreferenceControls = { prefs: Preferences; status: SaveStatus; change: (patch: Partial<Preferences>) => void };

/**
 * The person's choices for as long as they are signed in: applied at once, kept in this browser and saved to the account.
 * It lives outside the settings window, so what was chosen is still there when the window opens again.
 */
export function usePreferences(initial: unknown): PreferenceControls {
  const [prefs, setPrefs] = useState<Preferences>(() => clean(initial));
  const [status, setStatus] = useState<SaveStatus>("");
  const latest = useRef(prefs);
  useEffect(() => {
    latest.current = prefs;
  });
  useEffect(() => { return followDevice(() => latest.current); }, []);

  function change(patch: Partial<Preferences>) {
    const next = { ...prefs, ...patch };
    setPrefs(next);
    applyPreferences(next);
    remember(next);
    setStatus("");
    api("/api/me/preferences", { method: "PATCH", body: patch })
      .then(() => setStatus("saved"))
      .catch(() => setStatus("failed"));
  }

  return { prefs, status, change };
}
