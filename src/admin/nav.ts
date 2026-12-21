type NavItem = { to: string; label: string; needs: string[]; group: string };

/** A link shows when the account holds ANY of its permissions. */
export const NAV: NavItem[] = [
  { to: "/applications", label: "Applications", needs: ["application.read"], group: "Work" },
  { to: "/cancellations", label: "Cancellations", needs: ["policy.issue"], group: "Work" },
  { to: "/claims", label: "Claims", needs: ["claim.read"], group: "Work" },
  { to: "/catalogue", label: "Catalogue", needs: ["plan.read"], group: "Work" },
  { to: "/securities", label: "Securities", needs: ["securities.read"], group: "Work" },
  { to: "/employees", label: "Employees", needs: ["employment.read"], group: "People and payroll" },
  { to: "/enrollments", label: "Enrollments", needs: ["enrollment.read"], group: "People and payroll" },
  { to: "/deductions", label: "Deductions", needs: ["deduction.read"], group: "People and payroll" },
  { to: "/reconcile", label: "Reconcile", needs: ["deduction.reconcile"], group: "People and payroll" },
  { to: "/payroll", label: "Payroll", needs: ["payroll.export"], group: "People and payroll" },
  { to: "/companies", label: "Companies", needs: ["company.read"], group: "Administration" },
  { to: "/providers", label: "Providers", needs: ["provider.read"], group: "Administration" },
  { to: "/accounts", label: "Accounts", needs: ["user.read", "privilege.read"], group: "Administration" },
  { to: "/catalogue-settings", label: "Categories and icons", needs: ["provider.manage"], group: "Administration" },
  { to: "/integrations", label: "Integrations", needs: ["integration.read"], group: "Administration" },
  { to: "/audit", label: "Audit", needs: ["audit.read"], group: "Administration" },
];

/** The links the account may use, grouped for the sidebar in the order above. */
export function navGroups(links: NavItem[]): { group: string; items: NavItem[] }[] {
  const out: { group: string; items: NavItem[] }[] = [];
  for (const l of links) {
    const last = out.find((g) => g.group === l.group);
    if (last) last.items.push(l); else out.push({ group: l.group, items: [l] });
  }
  return out;
}
