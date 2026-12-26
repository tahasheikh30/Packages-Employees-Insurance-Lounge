import { useLayoutEffect, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import type { Me } from "../auth/AuthGate";
import { Icon } from "../Icon";
import { Toaster } from "../Toaster";
import { AccountPanel } from "./AccountPanel";
import { DisplayPanel } from "./DisplayPanel";
import { NotificationsPanel } from "./NotificationsPanel";
import { SecurityPanel } from "./SecurityPanel";
import type { PreferenceControls } from "./usePreferences";

type Section = { id: string; label: string; icon: string; panel: () => ReactNode };

/** The settings window: the sections down the side, the chosen one beside them. */
export function SettingsDialog({ me, controls, onClose }: { me: Me; controls: PreferenceControls; onClose: () => void }) {
  const sections: Section[] = [
    { id: "account", label: "Account", icon: "user", panel: () => <AccountPanel me={me} /> },
    { id: "display", label: "Display", icon: "sun", panel: () => <DisplayPanel {...controls} /> },
    // Staff get no optional emails: what reaches them is work they have to act on.
    ...(me.kind === "employee" ? [{ id: "notifications", label: "Notifications", icon: "bell", panel: () => <NotificationsPanel {...controls} /> }] : []),
    { id: "security", label: "Security", icon: "shield", panel: () => <SecurityPanel /> },
  ];
  const [at, setAt] = useState(0);
  const section = sections[at];
  const dialog = useRef<HTMLDialogElement>(null);
  const tabs = useRef<(HTMLButtonElement | null)[]>([]);

  // Closed before the element leaves the page, or the browser cannot hand focus back.
  useLayoutEffect(() => {
    const node = dialog.current!;
    node.showModal(); // the browser keeps focus inside, closes on Escape and hands focus back afterwards
    return () => node.close();
  }, []);

  function keys(e: KeyboardEvent) {
    const step = e.key === "ArrowDown" || e.key === "ArrowRight" ? 1 : e.key === "ArrowUp" || e.key === "ArrowLeft" ? -1 : 0;
    if (!step) return;
    e.preventDefault();
    const next = (at + step + sections.length) % sections.length;
    setAt(next);
    tabs.current[next]?.focus();
  }

  return (
    <dialog ref={dialog} className="settings-dialog" aria-labelledby="settings-title"
      onCancel={(e) => { e.preventDefault(); onClose(); }} onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="settings-window">
        <header>
          <h2 id="settings-title">Settings</h2>
          <button type="button" className="settings-close" aria-label="Close settings" onClick={onClose}><Icon name="x" size={18} /></button>
        </header>
        <div className="settings-side" role="tablist" aria-label="Settings sections" aria-orientation="vertical" onKeyDown={keys}>
          {sections.map((s, i) => (
            <button key={s.id} ref={(el) => { tabs.current[i] = el; }} type="button" role="tab" id={`set-${s.id}`} aria-controls="set-panel"
              aria-selected={i === at} tabIndex={i === at ? 0 : -1} onClick={() => setAt(i)}>
              <Icon name={s.icon} size={17} />{s.label}
            </button>
          ))}
        </div>
        <div className="settings-body" role="tabpanel" id="set-panel" aria-labelledby={`set-${section.id}`} key={section.id}>
          {section.panel()}
          <p className="setting-status" role="status">
            {controls.status === "saved" && "Saved to your account."}
            {controls.status === "failed" && "This choice is on for this device but could not be saved to your account. It will be saved with your next change."}
          </p>
        </div>
      </div>
      {/* The page behind a modal dialog cannot be seen or reached, so messages are shown inside it too. */}
      <Toaster />
    </dialog>
  );
}
