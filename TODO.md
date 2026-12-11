# Engineering Copilot — TODO

## Session: 2026-12-11
### Completed
- Full monorepo scaffold (apps/web, packages/types, packages/db, packages/prompt-engine)
- Prisma schema with all models
- Next.js pages: /, /login, /dashboard, /review/new, /review/[id]
- 4 React components, 6 API routes, Inngest orchestration
- GitHub Actions CI, .env.example, README.md

### In progress
- [x] Make app run locally (next dev working; verified HTTP 200 at /)
- [x] Add missing tsconfig.json files (already present in all workspaces)
- [x] Verify prisma generate passes
- [x] Add MIT LICENSE file (already present)
- [x] Build /demo route (public review creation and review view)

### Next session
- Verify next build passes with 0 errors
- Deploy to Vercel

### Known issues / blockers
- Full demo submission requires a configured database, Inngest endpoint, and AI provider key.
