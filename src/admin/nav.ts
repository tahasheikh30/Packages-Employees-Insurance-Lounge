export type NavItem = { to: string; label: string; needs: string[] };

/** A link shows when the account holds ANY of its permissions. */
export const NAV: NavItem[] = [
  { to: "/applications", label: "Applications", needs: ["application.read"] },
  { to: "/claims", label: "Claims", needs: ["claim.read"] },
  { to: "/securities", label: "Securities", needs: ["securities.read"] },
  { to: "/employees", label: "Employees", needs: ["employment.read"] },
  { to: "/deductions", label: "Deductions", needs: ["deduction.read"] },
  { to: "/payroll", label: "Payroll", needs: ["payroll.export"] },
  { to: "/companies", label: "Companies", needs: ["company.read"] },
  { to: "/providers", label: "Providers", needs: ["provider.read"] },
  { to: "/accounts", label: "Accounts", needs: ["user.read", "privilege.read"] },
  { to: "/integrations", label: "Integrations", needs: ["integration.read"] },
  { to: "/audit", label: "Audit", needs: ["audit.read"] },
];
