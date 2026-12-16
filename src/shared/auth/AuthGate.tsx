import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";
import { authApi } from "./authApi";
import { SignIn } from "./SignIn";
import { ChangePassword } from "./ChangePassword";
import { ForgotPassword } from "./ForgotPassword";
import { api, setUnauthorizedHandler } from "../api";
import { getToken, setToken } from "../session";
import { can as canDo } from "../privileges";
import type { Privilege } from "../privileges";
import { applyPreferences, clean, remember } from "../preferences";
import type { Preferences } from "../preferences";

export type Me = {
  id: string; username: string; email: string; kind: "employee" | "staff";
  must_change_password: boolean; privileges: Privilege[];
  /** Saved display choices. Missing on an older server. */
  preferences?: Partial<Preferences>;
};
type Session = { me: Me; can: (permission: string, target?: string) => boolean; signOut: () => void };

const Ctx = createContext<Session | null>(null);
/** For components that can also render outside a signed-in shell, such as in tests. */
export const useOptionalSession = (): Session | null => useContext(Ctx);
export function useSession(): Session {
  const s = useContext(Ctx);
  if (!s) throw new Error("useSession must be used inside AuthGate");
  return s;
}

/** The account's saved display choices win over what this browser remembered. */
function adopt(me: Me): Me {
  if (me.preferences) {
    const p = clean(me.preferences);
    applyPreferences(p);
    remember(p);
  }
  return me;
}

const leave = (url: string) => window.location.replace(url);

type State = { phase: "loading" } | { phase: "anonymous" } | { phase: "ready"; me: Me };

/**
 * `onHome` takes the browser back to the portal's home page. It runs on every sign-in and sign-out, because the address
 * stays where the last person left it and the next account would otherwise open on their page.
 */
export function AuthGate({ staff = false, onHome, goTo = leave, children }: {
  staff?: boolean; onHome?: () => void; /** Leaves for the other portal. Replaceable in tests. */ goTo?: (url: string) => void; children: ReactNode;
}) {
  const [state, setState] = useState<State>(getToken() ? { phase: "loading" } : { phase: "anonymous" });
  const [forgot, setForgot] = useState(false);

  const load = useCallback(async () => {
    try {
      setState({ phase: "ready", me: adopt(await api<Me>("/api/me")) });
    } catch {
      setToken(null);
      setState({ phase: "anonymous" });
    }
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(() => setState({ phase: "anonymous" }));
    let live = true;
    if (getToken()) {
      api<Me>("/api/me")
        .then((me) => live && setState({ phase: "ready", me: adopt(me) }))
        .catch(() => {
          if (!live) return;
          setToken(null);
          setState({ phase: "anonymous" });
        });
    }
    return () => {
      live = false;
      setUnauthorizedHandler(null);
    };
  }, []);

  // Staff work in the staff portal and employees in the employee portal. Someone who signed in on the wrong one is
  // sent across (the sign-in carries over), instead of seeing a page that cannot do their job.
  const elsewhere = state.phase === "ready" && (staff ? state.me.kind !== "staff" : state.me.kind === "staff") ? (staff ? "/" : "/admin/") : null;
  useEffect(() => { if (elsewhere) goTo(elsewhere); }, [elsewhere, goTo]);

  const signedIn = useCallback(
    (token: string) => {
      setToken(token);
      onHome?.();
      setState({ phase: "loading" });
      void load();
    },
    [load, onHome],
  );

  const signOut = useCallback(() => {
    void authApi.logout().catch(() => undefined);
    setToken(null);
    onHome?.();
    setState({ phase: "anonymous" });
  }, [onHome]);

  const session = useMemo<Session | null>(
    () => (state.phase === "ready" ? { me: state.me, can: (p, t) => canDo(state.me.privileges, p, t), signOut } : null),
    [state, signOut],
  );

  if (state.phase === "loading") return <p role="status" className="auth">Loading…</p>;
  if (state.phase === "anonymous") {
    if (forgot) return <ForgotPassword onDone={() => setForgot(false)} />;
    return <SignIn staff={staff} onSignedIn={signedIn} onForgot={() => setForgot(true)} />;
  }
  if (elsewhere) return <p role="status" className="auth">Taking you to the right place…</p>;
  if (state.me.must_change_password) return <ChangePassword forced onChanged={signedIn} />;
  return <Ctx.Provider value={session}>{children}</Ctx.Provider>;
}
