import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import "../shared/styles/index.css";
import { applyStored } from "../shared/preferences";
import { ErrorBoundary } from "../shared/ErrorBoundary";
import { watchErrors } from "../shared/errorReporting";
import { Toaster } from "../shared/Toaster";
import { App } from "./App";

applyStored();
watchErrors();

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <ErrorBoundary>
      <BrowserRouter>
        <App />
      </BrowserRouter>
      <Toaster />
    </ErrorBoundary>
  </StrictMode>,
);
