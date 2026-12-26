/** Short messages that pop up and go away. Any code can raise one; `<Toaster />` draws them. */
export type Toast = { id: number; kind: "good" | "bad"; text: string };

let toasts: Toast[] = [];
let nextId = 1;
const listeners = new Set<() => void>();

function publish(next: Toast[]) {
  toasts = next;
  listeners.forEach((tell) => tell());
}

// The same message raised twice shows once, so pressing a button again does not stack copies.
const show = (kind: Toast["kind"]) => (text: string) => {
  const id = nextId++;
  publish([...toasts.filter((t) => t.text !== text), { id, kind, text }]);
  return id;
};

export const toast = {
  success: show("good"),
  error: show("bad"),
  dismiss: (id: number) => publish(toasts.filter((t) => t.id !== id)),
  clear: () => publish([]),
};

export const toastStore = {
  subscribe(listener: () => void) {
    listeners.add(listener);
    return () => void listeners.delete(listener);
  },
  snapshot: () => toasts,
};
