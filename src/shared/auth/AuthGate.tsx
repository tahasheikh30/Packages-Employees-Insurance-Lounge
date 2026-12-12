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

export type Me = {
  id: string; username: string; email: string; kind: "employee" | "staff";
  must_change_password: boolean; privileges: Privilege[];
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

type State = { phase: "loading" } | { phase: "anonymous" } | { phase: "ready"; me: Me };

export function AuthGate({ staff = false, children }: { staff?: boolean; children: ReactNode }) {
  const [state, setState] = useState<State>(getToken() ? { phase: "loading" } : { phase: "anonymous" });
  const [forgot, setForgot] = useState(false);

  const load = useCallback(async () => {
    try {
      setState({ phase: "ready", me: await api<Me>("/api/me") });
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
        .then((me) => live && setState({ phase: "ready", me }))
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

  const signedIn = useCallback(
    (token: string) => {
      setToken(token);
      setState({ phase: "loading" });
      void load();
    },
    [load],
  );

  const signOut = useCallback(() => {
    void authApi.logout().catch(() => undefined);
    setToken(null);
    setState({ phase: "anonymous" });
  }, []);

  const session = useMemo<Session | null>(
    () => (state.phase === "ready" ? { me: state.me, can: (p, t) => canDo(state.me.privileges, p, t), signOut } : null),
    [state, signOut],
  );

  if (state.phase === "loading") return <p role="status" className="auth">Loading…</p>;
  if (state.phase === "anonymous") {
    if (forgot) return <ForgotPassword onDone={() => setForgot(false)} />;
    return <SignIn staff={staff} onSignedIn={signedIn} onForgot={() => setForgot(true)} />;
  }
  if (state.me.must_change_password) return <ChangePassword forced onChanged={signedIn} />;
  return <Ctx.Provider value={session}>{children}</Ctx.Provider>;
}
