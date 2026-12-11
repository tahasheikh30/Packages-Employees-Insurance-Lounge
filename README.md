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
