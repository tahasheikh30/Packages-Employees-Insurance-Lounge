import { useEffect, useRef, useState } from "react";
import type { KeyboardEvent } from "react";
import { Link } from "react-router-dom";
import { initials } from "./chrome";
import { Icon } from "./Icon";

/** The person's avatar and name in the header. Opens a small menu: Settings and Sign out. */
export function AccountMenu({ name, detail, signOut }: { name: string; detail: string; signOut: () => void }) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);

  const items = () => [...(root.current?.querySelectorAll<HTMLElement>('[role="menuitem"]') ?? [])];
  const close = (refocus = false) => { setOpen(false); if (refocus) trigger.current?.focus(); };

  useEffect(() => {
    if (!open) return;
    items()[0]?.focus();
    const away = (e: MouseEvent) => { if (!root.current?.contains(e.target as Node)) setOpen(false); };
    const esc = (e: globalThis.KeyboardEvent) => { if (e.key === "Escape") { setOpen(false); trigger.current?.focus(); } };
    document.addEventListener("mousedown", away);
    document.addEventListener("keydown", esc);
    return () => { document.removeEventListener("mousedown", away); document.removeEventListener("keydown", esc); };
  }, [open]);

  function keys(e: KeyboardEvent) {
    if (e.key === "Tab") { setOpen(false); return; }
    if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
    e.preventDefault();
    const list = items();
    const at = list.indexOf(document.activeElement as HTMLElement);
    const next = e.key === "ArrowDown" ? (at + 1) % list.length : (at - 1 + list.length) % list.length;
    list[next]?.focus();
  }

  return (
    <div className="amenu" ref={root} onKeyDown={keys}>
      <button ref={trigger} type="button" className="amenu-btn" aria-haspopup="menu" aria-expanded={open} aria-label={`Account menu for ${name}`}
        onClick={() => setOpen(!open)}>
        <span className="av" aria-hidden="true">{initials(name)}</span>
        <span className="amenu-name">{name}</span>
        <Icon name="chevd" size={14} />
      </button>
      {open && (
        <div className="amenu-menu" role="menu" aria-label="Account">
          <div className="amenu-who"><b>{name}</b><small>{detail}</small></div>
          <Link role="menuitem" to="#settings" onClick={() => close(true)}><Icon name="gear" size={16} /> Settings</Link>
          <button role="menuitem" type="button" onClick={() => { close(); signOut(); }}><Icon name="out" size={16} /> Sign out</button>
        </div>
      )}
    </div>
  );
}
