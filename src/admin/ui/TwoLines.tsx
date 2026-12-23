import type { ReactNode } from "react";

/** A table cell with the thing itself on the first line and what places it on the second. */
export function TwoLines({ children, under }: { children: ReactNode; under: ReactNode }) {
  return <span className="lines">{children}{" "}<small>{under}</small></span>;
}
