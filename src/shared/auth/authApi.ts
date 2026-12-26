import { api } from "../api";

type Challenge = { challenge_id: string; message: string };
type TokenReply = { access_token: string; token_type: "bearer"; must_change_password: boolean };

export const authApi = {
  methods: () => api<{ sso: boolean; password: boolean }>("/api/auth/methods"),
  /** A session straight away where sign-in codes are switched off, otherwise the challenge for the emailed code. */
  login: (identifier: string, password: string) =>
    api<Challenge | TokenReply>("/api/auth/login", { method: "POST", body: { identifier, password } }),
  verify: (challenge_id: string, code: string) =>
    api<TokenReply>("/api/auth/otp/verify", { method: "POST", body: { challenge_id, code } }),
  resend: (challenge_id: string) => api<void>("/api/auth/otp/resend", { method: "POST", body: { challenge_id } }),
  forgot: (identifier: string) => api<Challenge>("/api/auth/password/forgot", { method: "POST", body: { identifier } }),
  reset: (challenge_id: string, code: string, new_password: string) =>
    api<void>("/api/auth/password/reset", { method: "POST", body: { challenge_id, code, new_password } }),
  change: (current_password: string, new_password: string) =>
    api<TokenReply>("/api/auth/password/change", { method: "POST", body: { current_password, new_password } }),
  exchange: (code: string) => api<TokenReply>("/api/auth/sso/exchange", { method: "POST", body: { code } }),
  signOutOthers: () => api<TokenReply>("/api/auth/sessions/revoke-others", { method: "POST" }),
  logout: () => api<void>("/api/auth/logout", { method: "POST" }),
};
