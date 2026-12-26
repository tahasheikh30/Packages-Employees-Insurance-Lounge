import { StrictMode } from "react";
import type { ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import { ErrorBoundary } from "./ErrorBoundary";
import { watchErrors } from "./errorReporting";
import { applyStored } from "./preferences";
import { Toaster } from "./Toaster";

/** Starts a portal: looks first, so nothing flashes, then error reporting, then the page. */
export function mount(app: ReactNode, basename?: string): void {
  applyStored();
  watchErrors();
  createRoot(document.getElementById("root")!).render(
    <StrictMode>
      <ErrorBoundary>
        <BrowserRouter basename={basename}>{app}</BrowserRouter>
        <Toaster />
      </ErrorBoundary>
    </StrictMode>,
  );
}
