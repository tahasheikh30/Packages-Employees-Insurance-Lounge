import { useEffect, useRef, useState } from "react";
import { authApi } from "./authApi";
import { ApiError } from "../api";
import { ErrorBox } from "../ui";

const GENERIC = "We could not sign you in with SAP. Please try again.";
const REASONS: Record<string, string> = {
  no_access: "Your SAP account has no access to the Insurance Lounge. Please contact HR.",
};

function readHash(hash: string) {
  const p = new URLSearchParams(hash.replace(/^#/, ""));
  const code = p.get("code");
  return { code, error: code ? "" : (REASONS[p.get("error") ?? ""] ?? GENERIC) };
}

export function SsoCallback({ hash = window.location.hash, onSignedIn }: { hash?: string; onSignedIn: (t: string, must: boolean) => void }) {
  const [{ code, error: initial }] = useState(() => readHash(hash));
  const [error, setError] = useState(initial);
  const started = useRef(false);

  useEffect(() => {
    if (started.current) return; // the code works once: never exchange twice (StrictMode)
    started.current = true;
    window.history.replaceState(null, "", window.location.pathname);
    if (!code) return;
    authApi
      .exchange(code)
      .then((t) => onSignedIn(t.access_token, t.must_change_password))
      .catch((e) => setError(e instanceof ApiError ? e.message : GENERIC));
  }, [code, onSignedIn]);

  return (
    <main className="auth">
      <div className="card">
        <h1>SAP sign in</h1>
        {error ? (
          <>
            <ErrorBox>{error}</ErrorBox>
            <a className="btn block" href="/">Back to sign in</a>
          </>
        ) : (
          <p role="status">Signing you in…</p>
        )}
      </div>
    </main>
  );
}
