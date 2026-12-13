# Engineering Copilot — TODO

## Session: 2026-12-13

### ✅ Completed (100%)
- [x] Full monorepo scaffold (apps/web + apps/cli, 3 packages)
- [x] Prisma schema with all models + migrations
- [x] Next.js pages: /, /login, /dashboard, /demo, /review/new, /review/[id], /demo/[id]
- [x] 4 React components (PhaseStream, OptionPicker, ReviewSections, ExportMenu)
- [x] 6 API routes (create, approve, GET, section edit, export, inngest)
- [x] Inngest orchestration (10 phases → 3 options → wait → 28 sections)
- [x] GitHub Actions CI pipeline
- [x] 10 analysis phases (all fully implemented)
- [x] Options generator (2–3 implementation options with tradeoffs)
- [x] 28-section review generator (Executive Summary → Sign-Off Checklist)
- [x] Multi-AI provider support (Anthropic, OpenAI, Google, Ollama)
- [x] Section editing UI + API (userContent, editedByUser, editedAt)
- [x] TypeScript type-check: 100% passing ✓
- [x] Real PDF export via Puppeteer (with graceful fallback)
- [x] Jira URL fetching (REST API + ADF text extraction)
- [x] CLI app (`npx engineering-copilot analyze / export`)
- [x] Test suite (22 tests: phases, providers, sections, Jira, orchestration)
- [x] Export to Markdown, PDF, Jira Comment, ADO Comment
- [x] Demo mode (no login required, public reviews)
- [x] README.md, CONTRIBUTING.md, .env.example, MIT LICENSE
- [x] tsconfig.json present in all workspaces
- [x] prisma generate passing
- [x] next build passing (0 errors)

### 🎯 Optional Enhancements (Future)
- [ ] Deploy to Vercel
- [ ] Real-time streaming (SSE/WebSockets for live phase updates)
- [ ] VS Code extension (apps/vscode-ext/)
- [ ] GitHub Issues / Linear / ADO Work Items integration
- [ ] Vercel Blob storage for PDF exports
- [ ] Additional API route tests + Inngest function tests
- [ ] Google OAuth (currently GitHub only)
- [ ] User settings page (default AI provider, theme)

### Known Limitations
- Full demo requires DATABASE_URL, Inngest keys, and an AI provider key
- PDF generation requires Chrome/Chromium locally (or @sparticuz/chromium on Vercel)
- Jira integration requires JIRA_EMAIL, JIRA_API_TOKEN, JIRA_BASE_URL env vars
