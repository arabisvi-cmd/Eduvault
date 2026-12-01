# EduVault

Secure workspace for **academic documents** — organize and find class and administrative files by institution, year, class, subject, and term. Built by **PersonAI**.

**Full project description (vision, core concepts, architecture, dev & deploy):** [docs/PROJECT.md](./docs/PROJECT.md)

**Cloudflare Pages + D1 deployment:** [CLOUDFLARE_D1_SETUP.md](./CLOUDFLARE_D1_SETUP.md)

## Quick start

```bash
npm install
npm run dev:api   # terminal 1 — Worker + D1 on :8787 (add --remote for prod D1; see CLOUDFLARE_D1_SETUP.md)
npm run dev       # terminal 2 — Vite UI on :5173 (proxies /api → :8787) — use this for latest UI
```

Use **http://localhost:5173** for development (live React source). **http://localhost:8787** serves the last `npm run build` in `dist/` until you rebuild.

```bash
npm run test
npm run build
```

Optional Supabase: set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` (see [docs/PROJECT.md](./docs/PROJECT.md)).
