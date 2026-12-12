# Packages Employee Insurance Lounge, frontend

React + TypeScript (Vite). One repo, two portals sharing code:

- Employee portal at `/` (`index.html`, `src/employee`)
- Staff portal at `/admin/` (`admin/index.html`, `src/admin`)
- Shared API client, sign-in flows, privilege checks and design tokens in `src/shared`

```
npm install
npm run dev        # proxies /api to http://localhost:8000
npm test           # vitest, Testing Library, axe
npm run lint && npm run typecheck && npm run build
```

Sign-in: password plus emailed code (staff always; employees when SAP SSO is off), SAP SSO via `/sso/callback`,
forced password change, password reset. The session token lives in `sessionStorage` only.
Navigation in the staff portal is driven by the privileges returned from `GET /api/me`; the server still enforces everything.

## Hosting note: the staff app lives under /admin/

The staff app is a second page (`/admin/`) with client-side routes. In production the web server must serve `/admin/index.html` for any path under `/admin/` that is not a file, and `/index.html` for other non-file paths. The Vite dev and preview servers already do this.

## Real browser run

`e2e/journey.mjs` drives the whole product in a real browser against a real backend (sign-in with emailed codes, quote and apply, underwriting, consent, policy, claims with documents, per-company HR rights, payroll download, access screens, phone view).

Environment: `BASE` (frontend URL), `LOG` (backend log file, where the console notifier prints emailed codes), `SHOTS` (folder for screenshots). Start the backend with `NOTIFIER=console`, seed sample accounts, run the frontend, then `node e2e/journey.mjs`.
