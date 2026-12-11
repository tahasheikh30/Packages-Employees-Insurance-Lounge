const KEY = "lounge.token";

// sessionStorage, not localStorage: the sign-in ends when the tab closes.
export function getToken(): string | null {
  try {
    return sessionStorage.getItem(KEY);
  } catch {
    return null;
  }
}

export function setToken(token: string | null): void {
  try {
    if (token) sessionStorage.setItem(KEY, token);
    else sessionStorage.removeItem(KEY);
  } catch {
    /* storage blocked: the sign-in simply will not survive a reload */
  }
}
