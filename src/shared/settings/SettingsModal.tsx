import { lazy, Suspense } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import type { Me } from "../auth/AuthGate";
import { usePreferences } from "./usePreferences";

const SettingsDialog = lazy(() => import("./SettingsDialog").then((m) => ({ default: m.SettingsDialog })));

/** Add `#settings` to any page's address and settings open over it. Closing, or Back, takes the person to where they were. */
export function SettingsModal({ me }: { me: Me }) {
  const controls = usePreferences(me.preferences);
  const location = useLocation();
  const navigate = useNavigate();
  if (location.hash !== "#settings") return null;
  // "default" marks the first page of the visit: there is nothing to go back to.
  const close = () => (location.key === "default" ? navigate({ hash: "" }, { replace: true }) : navigate(-1));
  return <Suspense fallback={null}><SettingsDialog me={me} controls={controls} onClose={close} /></Suspense>;
}
