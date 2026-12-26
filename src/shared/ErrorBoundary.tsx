import { Component } from "react";
import type { ErrorInfo, ReactNode } from "react";
import { reportError } from "./errorReporting";

/** A screen that crashes while drawing shows this instead of a blank page, and reloading is one click away. */
export class ErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("Screen failed to draw:", error.message, info.componentStack?.split("\n")[1]?.trim());
    reportError(error);
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <main role="alert" style={{ maxWidth: 480, margin: "15vh auto", padding: "0 20px", textAlign: "center" }}>
        <h1 style={{ fontSize: 24 }}>Something went wrong</h1>
        <p>This page could not be shown. Your work is safe. Reloading usually fixes it.</p>
        <p><button className="btn" onClick={() => window.location.reload()}>Reload the page</button></p>
      </main>
    );
  }
}
