type NavItem = { to: string; label: string; icon: string; needs: string[]; group: string };

/** A link shows when the account holds ANY of its permissions. */
const NAV: NavItem[] = [
  { to: "/policies", label: "Policies", icon: "shield", needs: ["application.read", "enrollment.read"], group: "" },
  { to: "/applications", label: "Requests", icon: "file", needs: ["application.read"], group: "Work" },
  { to: "/claims", label: "Claims", icon: "clip", needs: ["claim.read"], group: "Work" },
  { to: "/cancellations", label: "Cancellations", icon: "x", needs: ["policy.issue"], group: "Work" },
  { to: "/catalogue", label: "Catalogue", icon: "bag", needs: ["plan.read"], group: "Work" },
  { to: "/securities", label: "Securities", icon: "trend", needs: ["securities.read"], group: "Work" },
  { to: "/employees", label: "Employees", icon: "users", needs: ["employment.read"], group: "People and payroll" },
  { to: "/enrollments", label: "Enrollments", icon: "umbrella", needs: ["enrollment.read"], group: "People and payroll" },
  { to: "/deductions", label: "Deductions", icon: "wallet", needs: ["deduction.read"], group: "People and payroll" },
  { to: "/reconcile", label: "Reconcile", icon: "check", needs: ["deduction.reconcile"], group: "People and payroll" },
  { to: "/payroll", label: "Payroll files", icon: "upload", needs: ["payroll.export"], group: "People and payroll" },
  { to: "/hr-accounts", label: "HR accounts", icon: "users", needs: ["user.manage"], group: "Administration" },
  { to: "/companies", label: "Companies", icon: "home", needs: ["company.read"], group: "Administration" },
  { to: "/providers", label: "Providers", icon: "mail", needs: ["provider.read"], group: "Administration" },
  { to: "/accounts", label: "Accounts", icon: "key", needs: ["user.read", "privilege.read"], group: "Administration" },
  { to: "/catalogue-settings", label: "Categories and icons", icon: "star", needs: ["provider.manage"], group: "Administration" },
  { to: "/integrations", label: "SAP directory", icon: "refresh", needs: ["integration.read"], group: "Administration" },
  { to: "/sign-in-codes", label: "Sign-in codes", icon: "key", needs: ["security.manage"], group: "Administration" },
  { to: "/system-health", label: "System health", icon: "gauge", needs: ["error.read"], group: "Administration" },
  { to: "/errors", label: "Errors", icon: "bell", needs: ["error.read"], group: "Administration" },
  { to: "/audit", label: "Audit log", icon: "clock", needs: ["audit.read"], group: "Administration" },
];
const DASHBOARD: NavItem = { to: "/", label: "Dashboard", icon: "gauge", needs: [], group: "" };

/** What the account may open. Anyone who may open something also has a dashboard about it. */
export function linksFor(can: (permission: string) => boolean): NavItem[] {
  const links = NAV.filter((n) => n.needs.some((p) => can(p)));
  return links.length ? [DASHBOARD, ...links] : [];
}

/** The links grouped for the sidebar in the order above. The first group has no name. */
export function navGroups(links: NavItem[]): { group: string; items: NavItem[] }[] {
  const out: { group: string; items: NavItem[] }[] = [];
  for (const l of links) {
    const last = out.find((g) => g.group === l.group);
    if (last) last.items.push(l); else out.push({ group: l.group, items: [l] });
  }
  return out;
}
