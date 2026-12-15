# Implementation Plan: RCA Agent (Python Backend)

> Audience: anyone joining the project. Read `README.md` first for the vision, then this file for **how we start building**.
> Status: proposed. Items marked **(decide)** need a team decision before or during Phase 0.

## 1. Where we are

- The repo currently holds a TypeScript monorepo (Next.js, Prisma, Inngest) inherited from an earlier "Engineering Copilot" project. It has **no RCA code**.
- The RCA Agent backend has **not been started**. This document defines how we start.
- Legacy code stays in `apps/` and `packages/` for now. New work goes in `backend/` (see section 4). Whether to delete the legacy code is decided in Phase 0.

## 2. Key decision: Python + FastAPI

**Decision:** build the backend in Python with FastAPI.

**Why Python:**
- The Anthropic SDK, Claude Agent SDK, MCP Python SDK, boto3 (AWS) and Kafka clients are all mature in Python.
- Our work is mostly integration and data wrangling (logs, metrics, SQL), which Python handles well.
- The agent code, MCP servers and evaluation scripts can share one language.

**Why FastAPI over Flask:**

| | FastAPI | Flask |
|---|---|---|
| Async I/O (many parallel tool calls and network requests) | Native | Possible, but bolted on |
| Request/response validation | Built in via Pydantic | Needs extra libraries |
| API docs | Auto-generated OpenAPI at `/docs` | Manual or add-ons |
| Streaming progress to a UI (SSE/WebSocket) | Straightforward | More work |
| Fit with MCP and Anthropic SDKs (async-friendly) | Good | Okay |
| Learning curve | Slightly higher | Lower |

Flask would work for a small POC, but we expect parallel evidence collection, webhooks and streaming, which FastAPI handles more naturally. Only choose Flask if the team has no async experience and wants the lowest learning curve. **(decide: confirm FastAPI)**

**Not decided here:** the web UI. The existing Next.js app can become the UI later and call this API, or we can start with Azure DevOps comments and Slack only.

## 3. Tech stack

| Concern | Choice |
|---|---|
| Language | Python 3.12 |
| Web framework | FastAPI + Uvicorn |
| Validation / settings | Pydantic v2, pydantic-settings |
| Agent | Claude via the Anthropic SDK or Claude Agent SDK, with MCP tool calling **(decide which)** |
| MCP client and custom servers | Official MCP Python SDK |
| Database | PostgreSQL, SQLAlchemy 2 + Alembic |
| Queue (later) | SQS, with a worker process. Phase 1 uses in-process background tasks |
| AWS | boto3 (read-only IAM roles) |
| Tooling | uv (packages), ruff (lint/format), mypy, pytest |
| Container | Docker + docker-compose for local dev |
| Agent observability | OpenTelemetry (can send to CubeAPM) or Langfuse |

Verify current package versions and MCP server availability before pinning. This ecosystem changes quickly.

## 4. Repository layout

```
backend/
  pyproject.toml
  Dockerfile
  docker-compose.yml            # api + postgres
  alembic/                      # DB migrations
  src/rca/
    main.py                     # FastAPI app factory
    config.py                   # settings from env vars
    api/
      routes_incidents.py       # POST /incidents, GET /incidents/{id}
      routes_webhooks.py        # Azure DevOps, CubeAPM webhooks
      routes_health.py
    agent/
      orchestrator.py           # triage -> evidence -> hypotheses -> report
      prompts/                  # system prompts and templates
      tools.py                  # wires MCP tools into the agent
      guardrails.py             # read-only checks, PII masking, limits
    mcp_clients/
      registry.py               # which MCP servers are enabled, from config
    mcp_servers/                # custom MCP servers (our own code)
      cubeapm/
      kafka/
    models/                     # SQLAlchemy models: Incident, Investigation, Evidence, Report
    schemas/                    # Pydantic request/response and report schemas
    services/
      incident_service.py
      report_service.py         # posts report back to Azure DevOps
    audit/                      # tool-call audit log
  tests/
    unit/
    integration/
    eval/                       # replay of past incidents with expected root cause
docs/
  IMPLEMENTATION_PLAN.md        # this file
```

## 5. Core data model (first version)

- **Incident:** id, source (azure_devops / cubeapm / manual), external_id, service, environment, time_window_start/end, severity, symptoms, status, created_at.
- **Investigation:** id, incident_id, status, started_at, finished_at, model, cost, token_usage.
- **Evidence:** id, investigation_id, tool_name, tool_input, summary, raw_ref (pointer to stored raw output), timestamp.
- **Hypothesis:** id, investigation_id, description, confidence, supporting_evidence_ids, rank.
- **Report:** id, investigation_id, summary, timeline, root_cause, impact, suggested_fix, follow_ups, posted_to.
- **Feedback:** report_id, verdict (correct / partially / incorrect), engineer_notes.

Rule: every statement in a Report must reference at least one Evidence id.

## 6. API (first version)

| Method | Path | Purpose |
|---|---|---|
| POST | `/incidents` | Create an incident manually and start an investigation |
| POST | `/webhooks/azure-devops` | Work item created or updated |
| POST | `/webhooks/cubeapm` | Alert fired |
| GET | `/incidents/{id}` | Incident and investigation status |
| GET | `/incidents/{id}/report` | Final RCA report |
| POST | `/reports/{id}/feedback` | Engineer marks the RCA correct or incorrect |
| GET | `/health` | Liveness |

Webhook endpoints must verify a shared secret or signature.

## 7. How the agent works

1. **Intake:** normalize the incident into the Incident schema.
2. **Triage:** use the service dependency map (service to Lambdas, DBs, topics, repos) to decide which tools to call.
3. **Evidence collection:** the model calls MCP tools. Independent calls run in parallel. Each result is summarized and stored as Evidence.
4. **Correlation:** build a timeline from deploys, metric changes and errors.
5. **Hypotheses:** rank with confidence and evidence links.
6. **Report:** generate the structured report and post it to the Azure DevOps work item.

Controls: maximum tool calls per investigation, maximum time and cost per investigation, summarize large logs before they reach the model.

## 8. MCP integration plan

| Server | Source | Phase |
|---|---|---|
| GitHub | Official GitHub MCP | 1 |
| Azure DevOps | Azure DevOps MCP | 1 |
| CubeAPM | Custom (`mcp_servers/cubeapm`) unless one exists | 2 |
| CloudWatch, Lambda | AWS Labs MCPs or custom | 3 |
| RDS / Aurora | AWS Labs DB MCPs, read replica only | 3 |
| Kafka | Community or custom (`mcp_servers/kafka`) | 4 |

All servers run read-only. Which servers are enabled is controlled by config, so we can develop and test one at a time.

## 9. Milestones and tasks

### Phase 0: Discovery and setup (1-2 weeks)
- [ ] Merge this PR and decide the fate of the legacy `apps/` and `packages/` code **(decide)**
- [ ] Confirm FastAPI, Claude Agent SDK vs plain API tool use **(decide)**
- [ ] Create `backend/` skeleton: FastAPI app, `/health`, config, Docker, docker-compose with Postgres
- [ ] Set up CI for the backend: ruff, mypy, pytest
- [ ] Inventory services: build the first service dependency map (YAML file)
- [ ] Collect 10-15 past incidents with known root causes for evaluation
- [ ] Check CubeAPM API access and what it exposes for logs, traces and metrics
- [ ] Define the instrumentation standard (see README) and share it with app teams

### Phase 1: POC (2-3 weeks)
- [ ] DB models and first Alembic migration
- [ ] `POST /incidents` with a manual trigger
- [ ] MCP client registry, connect GitHub MCP and Azure DevOps MCP
- [ ] Agent orchestrator v0: reads a work item, finds recent commits and PRs, writes a basic report
- [ ] Post the report as a comment on the Azure DevOps work item
- [ ] Audit log of every tool call
- [ ] First eval run on 3-5 past incidents

### Phase 2 and later
Follow the roadmap in `README.md`: CubeAPM MCP and alert webhook, then AWS, then Kafka, evaluation, pilot and hardening.

## 10. Definition of done for Phase 1

- Given an Azure DevOps work item id, the system produces a report with a timeline, at least one ranked hypothesis, and evidence links, and posts it back to the work item.
- Tests pass in CI. No secrets in the repo.
- The agent cannot write to any system (verified by read-only credentials, not just by prompt).

## 11. Local development

```bash
cd backend
uv sync
cp .env.example .env          # fill in values, never commit .env
docker compose up -d db
uv run alembic upgrade head
uv run uvicorn rca.main:app --reload
# open http://localhost:8000/docs
```

Environment variables (initial): `DATABASE_URL`, `ANTHROPIC_API_KEY`, `GITHUB_TOKEN`, `AZURE_DEVOPS_ORG_URL`, `AZURE_DEVOPS_PAT`, `WEBHOOK_SHARED_SECRET`. Use least-privilege, read-only tokens. Never paste tokens into chats, issues or commits.

## 12. Suggested split for two people

- **Person A:** backend skeleton, DB models, API routes, CI, Docker.
- **Person B:** agent orchestrator, MCP client wiring (GitHub, Azure DevOps), prompts, first eval cases.
- Both: Phase 0 discovery tasks (dependency map, past incidents, CubeAPM API check).

## 13. Working agreements

- Changes go through pull requests (`main` is protected).
- Small PRs, one concern each. Use clear commit messages.
- Every new MCP tool gets a unit test and an entry in the audit log.

## 14. Open questions

1. FastAPI confirmed? Agent SDK or plain tool use?
2. Keep, reuse or delete the legacy TypeScript code?
3. Where does the RCA output go besides the Azure DevOps work item (Slack, web UI)?
4. Which team owns CubeAPM access and the instrumentation rollout?
5. Hosting target for the backend (ECS, EKS or Lambda)?
