import { useEffect, useSyncExternalStore } from "react";
import { Icon } from "./Icon";
import { toast, toastStore, type Toast } from "./toast";

const STAYS_MS = { good: 5000, bad: 8000 };

function Message({ item }: { item: Toast }) {
  useEffect(() => {
    const timer = setTimeout(() => toast.dismiss(item.id), STAYS_MS[item.kind]);
    return () => clearTimeout(timer);
  }, [item]);
  return (
    <div className={`toast ${item.kind}`}>
      <span>{item.text}</span>
      <button type="button" aria-label="Dismiss message" onClick={() => toast.dismiss(item.id)}><Icon name="x" size={16} /></button>
    </div>
  );
}

/** The region is always on the page, so a screen reader hears each message as it arrives. */
export function Toaster() {
  const items = useSyncExternalStore(toastStore.subscribe, toastStore.snapshot);
  return <div className="toasts" aria-live="polite">{items.map((t) => <Message key={t.id} item={t} />)}</div>;
}
