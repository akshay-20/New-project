# RCA Agent

### An AI agent that investigates production incidents and produces evidence-backed Root Cause Analysis reports

Give the agent an incident (an Azure DevOps work item, a CubeAPM alert, or a manual report). It uses MCP tools to pull data from your code, logs, databases, Lambdas and Kafka, then returns a structured RCA: what happened, why, impact and a suggested fix.

**V1 is read-only.** The agent never changes anything in your systems.

---

## Table of contents

- [Implementation plan](#implementation-plan)
- [Goals](#goals)
- [Architecture](#architecture)
- [MCP servers](#mcp-servers)
- [RCA pipeline](#rca-pipeline)
- [CubeAPM instrumentation standard](#cubeapm-instrumentation-standard)
- [Security and guardrails](#security-and-guardrails)
- [Tech stack](#tech-stack)
- [Roadmap](#roadmap)
- [Success metrics](#success-metrics)
- [Risks](#risks)
- [Open questions](#open-questions)
- [Repository status](#repository-status)
- [Contributing](#contributing)
- [License](#license)

## Implementation plan

Starting the build? Read **[docs/IMPLEMENTATION_PLAN.md](docs/IMPLEMENTATION_PLAN.md)**. It covers the Python + FastAPI backend decision, repo layout, data model, API, milestones and task checklists.

## Goals

When an incident arrives, the agent should:

1. Fetch context from tickets, code, logs, databases and Lambda state.
2. Form hypotheses and verify each one against evidence.
3. Produce a structured RCA report: summary, timeline, root cause, impact, suggested fix, follow-ups.

Every claim in a report must link to its evidence.

## Architecture

```
Triggers                         RCA Agent Core                     MCP Servers (read-only)
────────                         ──────────────                     ───────────────────────
Azure DevOps work item ─┐        Orchestrator (LLM + planner)        ├─ Azure DevOps MCP
CubeAPM alert webhook ──┼─► API ─► ├─ Triage / classify              ├─ GitHub MCP
Manual (Slack / UI) ────┘  / SQS   ├─ Evidence collector             ├─ AWS MCPs: RDS, Aurora, Lambda, CloudWatch
                                   ├─ Hypothesis engine              ├─ CubeAPM MCP (custom): logs, traces, metrics, alerts
                                   └─ Report generator               └─ Kafka MCP: lag, topics, DLQ
                                           │
                                           ▼
                                RCA report → Azure DevOps work item (+ Slack / UI, TBD)
                                + incident memory store (past RCAs)
```

A small webhook service receives incidents and puts them on a queue (for example SQS). The agent consumes from that queue. **Kafka is a data source only**, not a trigger.

## MCP servers

| System | Approach | Effort |
|---|---|---|
| Azure DevOps (work items) | Azure DevOps MCP | Low–Medium |
| GitHub | Official GitHub MCP | Low |
| RDS / Aurora | AWS Labs DB MCPs, read replica, SELECT-only user | Medium |
| AWS Lambda | AWS Labs MCP or custom wrapper (config, versions, deploys, errors, throttles) | Medium |
| CloudWatch | AWS Labs CloudWatch MCP | Low |
| CubeAPM | Custom MCP over its query APIs, unless an official or community one exists | Medium–High |
| Kafka | Community or custom MCP (consumer lag, DLQ, topic health) | Medium |

Verify current MCP availability and versions before building. This ecosystem changes quickly.

Planned CubeAPM tools: `search_logs`, `get_trace`, `get_error_rate`, `get_service_latency`, `list_alerts`.

## RCA pipeline

1. **Intake:** normalize the incident (service, environment, time window, severity, symptoms).
2. **Triage:** map the service to its dependencies (Lambdas, Aurora, Kafka topics, repos) and plan tool calls.
3. **Parallel evidence collection:**
   - CubeAPM: error logs, slow traces, latency and error-rate changes
   - Lambda / CloudWatch: errors, timeouts, throttles, cold starts
   - RDS / Aurora: slow queries, connections, locks, CPU, replica lag
   - Kafka: consumer lag, DLQ growth, partition issues
   - GitHub / Azure DevOps: recent deploys, PRs, config changes, related work items
4. **Correlation:** build one timeline (deploy → metric change → errors → impact).
5. **Hypothesis ranking:** each hypothesis gets evidence links and a confidence score.
6. **Report:** posted to the originating Azure DevOps work item.
7. **Feedback loop:** engineers mark the RCA correct or incorrect to improve later runs.

A **service dependency map** (service → Lambdas, databases, topics, repos) is built in Phase 0 so the agent does not have to guess where to look.

## CubeAPM instrumentation standard

The agent is only as good as the telemetry it can read. All apps and Lambdas should:

1. Use **OpenTelemetry** for logs, traces and metrics.
2. Use a consistent `service.name` across apps and Lambdas.
3. Include the **trace ID in every log line**.
4. Emit **structured JSON logs** (level, service, environment, request ID).
5. Set **deployment markers** (version and commit SHA) as resource attributes.
6. Instrument Lambdas with the OTel Lambda layer, or ship their CloudWatch logs to CubeAPM.
7. Scrub **PII** in the OTel Collector before data reaches CubeAPM.

## Security and guardrails

- Read-only IAM roles with least privilege for every AWS MCP.
- Aurora / RDS via read replica only, SELECT-only user, query timeout and row limit.
- Secrets in AWS Secrets Manager. Never in prompts, code or the repository.
- PII masking on logs and DB results before they reach the LLM.
- Audit log of every tool call (who, when, what).
- No write or remediation actions in V1. Add later only with human approval.

## Tech stack

- **Agent:** Claude (Agent SDK or API tool use), or LangGraph
- **MCP servers:** Python or TypeScript, containerized (ECS, EKS or Lambda)
- **Queue / webhook:** SQS plus a small API service
- **Memory:** Postgres or OpenSearch for past incidents and similar-incident search
- **Agent observability:** OpenTelemetry or Langfuse tracing, plus cost and latency tracking
- **Output:** Azure DevOps work item comment, with Slack and a web UI to be decided

## Roadmap

| Phase | Duration | Deliverable |
|---|---|---|
| 0. Discovery | 1–2 weeks | Service inventory and dependency map, CubeAPM API check, 10–15 past incidents as test cases, instrumentation standard |
| 1. POC | 2–3 weeks | Agent + Azure DevOps + GitHub MCPs, manual trigger, basic report posted to a work item |
| 2. CubeAPM | 3–4 weeks | Custom CubeAPM MCP, app and Lambda instrumentation, alert webhook trigger |
| 3. AWS | 3–4 weeks | CloudWatch, Lambda, RDS / Aurora MCPs (read-only) |
| 4. Kafka | 2 weeks | Kafka MCP for lag, DLQ and topic health |
| 5. Evaluation | 2 weeks | Replay past incidents and measure accuracy |
| 6. Pilot | 2–4 weeks | Shadow mode on live incidents, compared with human RCAs |
| 7. Hardening | Ongoing | Memory, dashboards, cost tuning, optional approved actions |

## Success metrics

- Time to first hypothesis (minutes, not hours)
- Correct root cause in the agent's top 3 on past incidents
- Agreement with human RCAs during the pilot
- Cost per investigation and tool-call success rate

## Risks

- **Poor instrumentation** gives weak evidence. Treat it as a dependency of Phase 1–2.
- **Hallucinated root causes:** enforce evidence links on every claim.
- **Context overload:** filter and summarize logs and traces before the LLM sees them.
- **CubeAPM API gaps:** validate in Phase 0.
- **Sensitive data:** mask PII before it reaches the model.

## Open questions

- Should RCA output go only to the Azure DevOps work item, or also to Slack and a web UI?

## Repository status

**Current state:** planning. The RCA Agent has not been built yet.

This repository holds a TypeScript monorepo scaffold (Turborepo, Next.js 14 web app, Prisma, Inngest, a `prompt-engine` package) inherited from an earlier "Engineering Copilot" project. It is a different product from this one.

### Cleanup before Phase 1

- [ ] Decide whether to reuse the scaffold (web UI, auth, background jobs, Postgres) or start clean. Remove whatever is not used.
- [ ] Delete the stray file `tatus --short` in the repo root (a mistyped git command that was committed).
- [ ] Replace the old `TODO.md` with RCA Agent tasks.
- [ ] Review or close open PR #4 ("New feature"). It adds a Jira-oriented CLI and export, which is out of scope here unless the scaffold is reused. It also edits `TODO.md`, so expect a conflict.
- [ ] Remove leftover Engineering Copilot references (`your-org/engineering-copilot` URLs, badges, the `prompt-engine` phase files) from docs and issue templates.
- [ ] Update `package.json` name and description to match the RCA Agent.

### Planned layout (if the scaffold is reused)

```
apps/
  web/              # incident UI and report viewer (optional)
  webhook/          # receives CubeAPM / Azure DevOps events, enqueues incidents
packages/
  agent/            # orchestrator, triage, hypothesis engine, report generator
  mcp-cubeapm/      # custom CubeAPM MCP server
  mcp-kafka/        # Kafka MCP server (if no suitable community one)
  types/            # shared types
  db/               # incident memory store (Prisma + Postgres)
```

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md).

## License

MIT. See [LICENSE](LICENSE).
