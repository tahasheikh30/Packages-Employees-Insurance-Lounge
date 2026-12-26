import { Suspense } from "react";
import type { ReactNode } from "react";

/** Holds a page's place while its code arrives. It goes inside the portal's frame, so the menu never disappears. */
export function PageLoader({ children }: { children: ReactNode }) {
  return <Suspense fallback={<div className="in"><p role="status" className="hint">Loading…</p></div>}>{children}</Suspense>;
}
