# RCA Agent backend

Python + FastAPI backend for the RCA Agent. See `../docs/IMPLEMENTATION_PLAN.md` for the full plan.

## Status

Skeleton only: `/health`, `POST /incidents`, `GET /incidents/{id}` with an in-memory store. No agent or MCP yet (Phase 1).

## Run locally

```bash
cd backend
python -m venv .venv && source .venv/bin/activate
pip install -e ".[dev]"
cp .env.example .env
uvicorn rca.main:app --reload      # http://localhost:8000/docs
```

Or with Docker: `docker compose up --build`.

## Checks

```bash
ruff check . && ruff format --check .
mypy src
pytest
```

## Next tasks (Phase 1)

- [ ] Postgres models + Alembic migration (replace in-memory store)
- [ ] MCP client registry; connect GitHub MCP and Azure DevOps MCP
- [ ] Agent orchestrator v0 and report posting to the work item
- [ ] Tool-call audit log
