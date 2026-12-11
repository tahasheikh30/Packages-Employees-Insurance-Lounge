export type Privilege = { permission: string; all: boolean; targets: string[] };

/** The server already expands "write implies read" in /api/me, so this only matches. */
export function can(privileges: Privilege[], permission: string, target?: string): boolean {
  const held = privileges.filter((p) => p.permission === permission);
  if (held.length === 0) return false;
  if (target === undefined) return true;
  return held.some((p) => p.all || p.targets.includes(target));
}
