import type { ReactNode } from "react";

/** A table that scrolls sideways inside its own frame when the screen is narrow, by touch, mouse or keyboard. */
export function TableFrame({ label = "Table", children }: { label?: string; children: ReactNode }) {
  return <div className="tw" tabIndex={0} role="region" aria-label={`${label}, scrolls sideways when narrow`}><table>{children}</table></div>;
}
