# xbeta-agent-be — 60-Day AI Agent Platform Backend Roadmap

**Generated date:** 2026-05-06  
**Project:** `xbeta-agent-be`  
**Goal:** Build a production-grade AI Agent Platform backend through realistic engineering tickets  
**Target level:** Senior ReactJS Developer → Fullstack Engineer with strong backend/AI infrastructure mindset

---

## 0. README-based project understanding

This roadmap is adapted to the current `README.md` project structure, not to a generic Node.js backend.

### Current stack from README

The current project is a production-ready Fastify 5 boilerplate with:

- **Node.js >= 24** with native TypeScript type stripping.
- **Fastify 5**.
- **Awilix** dependency injection.
- **Pino** logging.
- **REST** with TypeBox schemas and Swagger UI.
- **GraphQL** with Mercurius.
- **PostgreSQL** using **Postgres.js**.
- **DBMate** for migrations and seeds.
- **Clean Architecture / DDD / CQRS / Vertical Slice Architecture**.
- **OpenTelemetry** with HTTP/Fastify/CQRS instrumentation, disabled by default.
- **Biome** for linting/formatting.
- **dependency-cruiser** for layer boundary validation.
- **node:test** for unit/integration tests.
- **Cucumber** for E2E tests.
- **k6** for load tests.
- **Docker Compose currently includes Postgres + app only**.
- Existing `/health` endpoint exists via `@fastify/under-pressure`.
- There is currently **no `/ready` endpoint**.
- There is currently **no Redis/BullMQ**.
- There is currently **no Prisma**.

### Important adaptation

Earlier roadmap examples may mention Prisma, Redis, BullMQ, or generic module paths. This version adapts the roadmap to the actual repo:

- Use **Postgres.js + DBMate**, not Prisma.
- Follow **CQRS handlers** instead of placing business logic in Fastify routes.
- Keep REST/GraphQL routes thin.
- Keep SQL in repositories.
- Use TypeBox schemas.
- Use Awilix DI.
- Communicate cross-module through CQRS commands, queries, and events.
- Add Redis/BullMQ only when the roadmap reaches async execution.
- Extend the existing OTel/CQRS tracing model instead of adding unrelated telemetry patterns.

### README gaps

The README does not yet define:

- Real business modules for `agents`, `runs`, `tools`, `memory`, `usage`, or `workflows`.
- Auth implementation.
- Tenant model.
- Redis/BullMQ integration.
- Object storage integration.
- AI provider abstraction.
- Agent runtime design.
- Secret management approach.
- Billing/quota model.
- Deployment environment beyond Docker Compose.

This roadmap introduces those pieces incrementally as production-grade tickets.

---

## 1. External production AI agent system references

This roadmap is shaped by patterns from current AI agent platforms:

- Modern agents are not just chat completions. They plan, call tools, collaborate with specialist agents, keep state, and own orchestration/tool execution/approval/state boundaries.
- Agent tracing should capture model calls, tool calls, handoffs, guardrails, and custom events so production runs can be debugged and monitored.
- Durable agent workflows need persistence/checkpointing so interrupted workflows can resume after worker crash, deployment, or human-in-the-loop approval.
- MCP-style systems standardize tools, resources, prompts, capability negotiation, progress, cancellation, error reporting, logging, and trust/safety concerns.
- A2A-style systems focus on agent-to-agent interoperability across frameworks/vendors.
- Production agent systems need cost tracking, token usage, retries, idempotency, approval workflows, sandboxing, prompt/version management, evaluation, and observability.

Recommended references to study while implementing:

- OpenAI Agents SDK: orchestration, tools, handoffs, tracing, guardrails.
- LangGraph: durable execution, checkpointing, stateful workflows, human-in-the-loop.
- Model Context Protocol: tools, resources, prompts, capability negotiation, cancellation, logging.
- Agent2Agent Protocol: agent-to-agent interoperability and capability discovery.

---

## 2. North Star Architecture for `xbeta-agent-be`

Target bounded contexts:

```txt
src/modules/
  identity/       users, orgs, workspaces, memberships, API keys
  authorization/ RBAC, permissions, policies
  audit/         append-only audit logs
  agents/        agent definitions, versions, prompts, model config
  tools/         tool catalog, schemas, HTTP tools, approval policies
  runs/          agent runs, steps, state machine, retry, checkpoint
  memory/        sessions, messages, long-term memory, compaction
  workflows/     graph definitions, node execution, multi-agent orchestration
  usage/         token ledger, cost, quota, billing events
  observability/ run events, tracing helpers, metrics conventions
  connectors/    MCP-inspired connector abstraction
  sandbox/       code/tool execution sandbox
```

Infrastructure additions over time:

```txt
PostgreSQL + DBMate     existing
Redis                   introduced for rate limit, ephemeral flags, pub/sub
BullMQ                  introduced for async runs/workers
S3/R2-compatible store  introduced for artifacts, archives, sandbox outputs
OpenTelemetry           extend existing instrumentation
Prometheus/Grafana      metrics and dashboards
NATS/Kafka              advanced event bus phase
```

---

## 3. Global Definition of Done for every ticket

Each ticket is done only when it includes:

- Mini design before coding.
- Invariants.
- State model if applicable.
- Failure modes.
- DB migration using DBMate.
- SQL constraints and indexes.
- TypeBox API schema.
- REST route and optionally GraphQL resolver if useful.
- CQRS command/query/event handler.
- Repository port + implementation if data access is needed.
- Happy path.
- Failure path.
- Concurrency/idempotency tests if side effects are involved.
- Structured logs with request/correlation/run IDs.
- Metrics.
- Trace spans.
- Security review.
- Tenant isolation review.
- Scalability review.
- Performance review.
- Staff Engineer self-review.
- Docs/ADR/runbook if the decision is architectural.

---

# Phase 0 — Days 1–3
# Fit the boilerplate to AI Agent Platform foundations

## Goal

Take the current Fastify boilerplate and prepare it for a real AI Agent Platform without breaking its existing Clean Architecture/CQRS style.

---

## Day 1 — Ticket: Project architecture audit and AI module boundary proposal

**Business context:** Before adding agent features, the team needs to understand how the current boilerplate works: CQRS buses, module boundaries, DBMate migrations, TypeBox schemas, Postgres.js repositories, error handler, request IDs, OTel, tests, and Docker setup.

**Feature to build:** Create `docs/architecture/xbeta-agent-platform-boundaries.md`.

**Implementation guide:**

- Inspect current `src/modules/user` example.
- Document route → command/query handler → domain → repository flow.
- Document how REST and GraphQL share handlers.
- Document where new modules should live.
- Document which modules should not directly import each other.
- Document how CQRS events will be used for cross-module communication.

**Database design:** No schema change.

**API design:** No public API.

**Testing requirements:** Run `pnpm check`, `pnpm test`, and `pnpm deps:validate`.

**Logging/monitoring:** No runtime logs.

**Security concerns:** Identify where auth and tenant middleware will later plug into CQRS.

**Scalability concerns:** Bad module boundaries will make later extraction into workers/microservices hard.

**Staff review questions:**

- Are routes thin?
- Are repositories the only place with SQL?
- Are future worker handlers independent of Fastify?
- Will agent runtime logic be framework-agnostic?

**Interview concepts:** Clean Architecture, CQRS, DDD, vertical slice, dependency inversion.

---

## Day 2 — Ticket: Add `/ready` endpoint and dependency health model

**Business context:** The README says `/health` exists, but there is no `/ready`. Production platforms need both: liveness says the process is alive; readiness says it can serve traffic.

**Feature to build:** Add `GET /ready`.

It should check:

- PostgreSQL connectivity.
- Migration status or minimal DB query.
- Future Redis readiness hook, initially marked `not_configured`.

**Database design:** Prefer no new table. A cheap `select 1` is enough.

**API design:**

```json
{
  "status": "ready",
  "checks": {
    "postgres": "ok",
    "redis": "not_configured",
    "migrations": "ok"
  },
  "correlationId": "..."
}
```

**Edge cases:** DB timeout, wrong credentials, migration not applied, readiness check creating DB load.

**Testing:** Unit test readiness handler with fake DB port; E2E Gherkin scenario for `/ready`.

**Observability:** Log only transitions from ready to not ready. Add `service_readiness_check_total{dependency,status}` and `service_readiness_duration_ms{dependency}`.

**Security:** Do not leak DB host, username, or connection string.

**Staff review questions:** Is this endpoint cheap enough for Kubernetes/load balancer polling? Does it fail closed?

---

## Day 3 — Ticket: Standard platform error taxonomy

**Business context:** Agent systems have many failure types: validation errors, model errors, tool timeouts, quota exceeded, approval required, tenant denied, retry exhausted. Clients need stable error codes.

**Feature to build:** Create shared error taxonomy:

```txt
VALIDATION_FAILED
AUTH_REQUIRED
PERMISSION_DENIED
TENANT_ACCESS_DENIED
RESOURCE_NOT_FOUND
CONFLICT
RATE_LIMITED
QUOTA_EXCEEDED
AGENT_RUN_FAILED
TOOL_EXECUTION_FAILED
MODEL_PROVIDER_FAILED
IDEMPOTENCY_KEY_CONFLICT
INTERNAL_ERROR
```

**Implementation guide:** Extend existing global error handler, add base domain exception types under `src/shared/exceptions`, include existing `correlationId`, hide stack traces in production.

**Database design:** No schema.

**API design:**

```json
{
  "error": {
    "code": "TENANT_ACCESS_DENIED",
    "message": "You do not have access to this resource.",
    "correlationId": "...",
    "details": {}
  }
}
```

**Testing:** Snapshot validation error, domain error mapping, unknown error maps to `INTERNAL_ERROR`.

**Observability:** `api_error_total{code,route}`. Avoid high-cardinality labels.

**Staff review questions:** Can frontend act on the error code? Are internal DB details hidden? Are retryable vs non-retryable errors clear?

---

# Phase 1 — Days 4–10
# Identity, tenant isolation, RBAC, API keys, audit

## Goal

No production AI platform exists without strong tenant isolation. Every future agent, run, memory, tool, cost record, and audit event must belong to a tenant.

---

## Day 4 — Ticket: Organizations, workspaces, users, memberships

**Business context:** Customers need organizations and workspaces. Every agent/run/tool/memory must belong to one org/workspace. Missing tenant filters are one of the highest severity backend bugs.

**Feature to build:** Add identity tables using DBMate migrations.

**Database design:**

```sql
create table organizations (
  id uuid primary key,
  slug text not null unique,
  name text not null,
  created_at timestamptz not null default now()
);

create table users (
  id uuid primary key,
  email text not null unique,
  display_name text,
  created_at timestamptz not null default now()
);

create table workspaces (
  id uuid primary key,
  org_id uuid not null references organizations(id),
  name text not null,
  created_at timestamptz not null default now(),
  unique(org_id, name)
);

create table memberships (
  org_id uuid not null references organizations(id),
  user_id uuid not null references users(id),
  role text not null,
  created_at timestamptz not null default now(),
  primary key (org_id, user_id)
);
```

**API design:** `GET /api/v1/me`, `GET /api/v1/workspaces`.

**Implementation in current architecture:**

```txt
src/modules/identity/
  queries/get-me/
  queries/list-workspaces/
  database/
  domain/
  dtos/
  index.ts
```

**Edge cases:** User belongs to many orgs, workspace name duplicate inside same org, user removed from org while using old session.

**Testing:** Repository tests with two orgs; E2E test user cannot see another org workspace; dependency-cruiser still passes.

**Security:** No route should accept `orgId` from body as source of truth.

**Staff review questions:** Where is tenant context created? Which layer enforces org ownership? Can a malicious user guess a workspace UUID?

---

## Day 5 — Ticket: Auth principal model and local dev auth stub

**Business context:** Before full auth, the backend needs a consistent principal model so later JWT/API-key auth can plug in without rewriting every route.

**Feature to build:** Create `AuthPrincipal` and development-only auth plugin.

```ts
type AuthPrincipal =
  | { type: 'user'; userId: string; orgId: string; workspaceId?: string; roles: string[] }
  | { type: 'api_key'; apiKeyId: string; orgId: string; scopes: string[] };
```

**Database design:** No new table yet.

**API design:** Protected routes get principal from request context, not request body.

**Edge cases:** Missing principal, invalid org selection, dev auth accidentally enabled in production.

**Testing:** Production mode rejects dev auth; handler receives principal through CQRS context.

**Observability:** Log auth mode at startup, sanitized.

**Security:** Fail closed when auth plugin missing.

**Staff review questions:** Is auth framework-agnostic? Can CQRS handlers access principal without importing Fastify?

---

## Day 6 — Ticket: JWT auth and membership loading

**Business context:** UI clients need JWT-based authentication. The API must load membership and create tenant context.

**Feature to build:** Add JWT verification plugin.

**Database design:** Use existing `users` and `memberships`. Optional future table:

```sql
create table user_sessions (
  id uuid primary key,
  user_id uuid not null references users(id),
  revoked_at timestamptz,
  created_at timestamptz not null default now()
);
```

**API design:** `GET /api/v1/me` requires bearer token.

**Edge cases:** Expired token, user no longer member, token org claim does not match membership, missing selected workspace.

**Testing:** Invalid token, revoked/non-member user, cross-org token attempt.

**Observability:** `auth_failure_total{reason}`.

**Security:** Never log bearer token. README says Pino already redacts `headers.authorization`; verify this remains true.

**Staff review questions:** Does JWT prove identity only, or also authorization? What happens if user role changes after token issue?

---

## Day 7 — Ticket: API keys for machine clients

**Business context:** Agent platforms are often called by backend services, cron jobs, and automation systems. They need API keys with scopes.

**Feature to build:** API key creation/revocation.

**Database design:**

```sql
create table api_keys (
  id uuid primary key,
  org_id uuid not null references organizations(id),
  name text not null,
  key_prefix text not null,
  key_hash text not null,
  scopes text[] not null default '{}',
  last_used_at timestamptz,
  revoked_at timestamptz,
  created_at timestamptz not null default now(),
  unique(org_id, key_prefix)
);
```

**API design:** `POST /api/v1/api-keys`, `DELETE /api/v1/api-keys/:id`, `GET /api/v1/api-keys`.

**Edge cases:** Raw key shown only once, revoked key, scope mismatch, hash comparison timing.

**Testing:** Raw key never stored, revoked key denied, API key scoped to org.

**Observability:** `api_key_auth_total{status}`.

**Security:** Hash API keys; show prefix only; redact raw key everywhere.

**Staff review questions:** Can API key bypass RBAC? Are keys rotatable? Is last-used update safe and not too expensive?

---

## Day 8 — Ticket: RBAC permission matrix

**Business context:** Not every member can publish agents, approve tools, view billing, or access audit logs.

**Feature to build:** Add role-to-permission policy.

Example permissions:

```txt
agent:create
agent:publish
agent:run
run:read
tool:create
tool:approve
billing:read
audit:read
workspace:admin
```

**Database design:** Use `memberships.role` initially. Future custom roles can use a `roles` table.

**API design:** No direct public API initially.

**Implementation guide:** Add CQRS middleware for permission checks; deny by default; keep route handlers thin.

**Edge cases:** API key with narrower scope than user role, role removed during active session, admin-only action exposed via GraphQL.

**Testing:** Permission matrix tests; REST and GraphQL use same handler authorization.

**Observability:** `authorization_denied_total{permission}`.

**Staff review questions:** Is permission checked at use-case level, not only route? Can GraphQL bypass REST middleware?

---

## Day 9 — Ticket: Audit log for sensitive operations

**Business context:** Enterprise customers need to know who changed prompts, published agents, approved tools, created API keys, or changed billing settings.

**Feature to build:** Append-only audit log.

**Database design:**

```sql
create table audit_logs (
  id uuid primary key,
  org_id uuid not null references organizations(id),
  actor_type text not null,
  actor_id uuid,
  action text not null,
  resource_type text not null,
  resource_id uuid,
  metadata jsonb not null default '{}',
  created_at timestamptz not null default now()
);

create index audit_logs_org_created_idx on audit_logs(org_id, created_at desc);
create index audit_logs_resource_idx on audit_logs(org_id, resource_type, resource_id);
```

**API design:** `GET /api/v1/audit-logs?resourceType=&resourceId=&cursor=`.

**Edge cases:** Audit write fails, metadata contains secret/prompt PII, actor is API key.

**Testing:** Sensitive commands emit audit events, audit cannot be mutated, cross-tenant audit access denied.

**Observability:** `audit_log_write_failed_total`.

**Staff review questions:** Should audit be in same DB transaction? What metadata must be redacted? Can we reconstruct an incident timeline?

---

## Day 10 — Incident Day: Cross-tenant access regression test suite

**Business context:** A user reports seeing another workspace’s agent run. This is a severity-one incident.

**Feature to build:** Add reusable tenant isolation test helpers.

**Database design:** Add missing `(org_id, id)` compound indexes to resources introduced so far.

**API design:** No new API.

**Testing:** Create helper `expectTenantIsolation({ actorFromOrgA, resourceFromOrgB, action })`.

**Failure modes:** Repository forgets `org_id`; route accepts org ID from body; background job queries globally; GraphQL resolver bypasses route auth.

**Observability:** Log denied cross-tenant attempt as security event, not normal error.

**Staff review questions:** Can every future module reuse this test helper? Does repository API force tenant context?

---

# Phase 2 — Days 11–18
# Agent registry, prompt versioning, model config, tools

## Goal

Build the agent control plane. Production agent systems require immutable versions, rollback, tool schema snapshots, and reproducible runs.

---

## Day 11 — Ticket: Agent definition and draft/published lifecycle

**Business context:** Users create agents with names, instructions, model config, and tools. Running agents must use immutable published versions.

**Feature to build:** Agent registry v1.

**Database design:**

```sql
create table agents (
  id uuid primary key,
  org_id uuid not null references organizations(id),
  workspace_id uuid not null references workspaces(id),
  name text not null,
  status text not null,
  created_by uuid references users(id),
  created_at timestamptz not null default now(),
  archived_at timestamptz,
  unique(org_id, workspace_id, name)
);

create table agent_versions (
  id uuid primary key,
  org_id uuid not null references organizations(id),
  agent_id uuid not null references agents(id),
  version int not null,
  status text not null,
  instructions text not null,
  model_provider text not null,
  model_name text not null,
  model_config jsonb not null default '{}',
  created_by uuid references users(id),
  created_at timestamptz not null default now(),
  published_at timestamptz,
  unique(agent_id, version)
);
```

**API design:** `POST /api/v1/agents`, `GET /api/v1/agents`, `POST /api/v1/agents/:id/versions`, `POST /api/v1/agents/:id/publish`.

**Edge cases:** Concurrent publish, empty instructions, duplicate name, invalid model config.

**Testing:** Version immutability, two tenants can use same agent name, concurrent version creation.

**Observability:** `agent_version_published_total`.

**Staff review questions:** Can a running run change if agent config changes? Where is `org_id` enforced? Can old versions be reproduced?

---

## Day 12 — Ticket: Prompt versioning, diff metadata, rollback

**Business context:** Prompt changes can break tool choice, increase cost, or reduce quality. Teams need safe rollback.

**Feature to build:** Prompt version history and rollback command.

**Database design:** Add to `agent_versions`: `prompt_checksum`, `rollback_of_version_id`, `change_note`.

**API design:** `POST /api/v1/agents/:id/rollback`, `GET /api/v1/agents/:id/versions`.

**Edge cases:** Rollback to version with deleted tool, rollback creates a new version not mutation, prompt contains secret.

**Testing:** Rollback creates new immutable version, old version unchanged, audit log emitted.

**Observability:** Log `agent_prompt_rollback_requested` and `agent_prompt_rollback_completed`.

**Staff review questions:** Is rollback forward-moving? Can we compare failed run to prompt version? Does prompt diff leak sensitive data?

---

## Day 13 — Ticket: Model provider abstraction

**Business context:** The platform should not hardcode one LLM provider. It needs model capability metadata: streaming, tool calling, JSON mode, token usage.

**Feature to build:** Create model provider port:

```ts
type ModelProviderPort = {
  generate(input: ModelGenerateInput): Promise<ModelGenerateResult>;
  stream(input: ModelGenerateInput): AsyncIterable<ModelStreamChunk>;
  getCapabilities(model: string): ModelCapabilities;
};
```

**Database design:**

```sql
create table model_providers (
  id uuid primary key,
  name text not null unique,
  enabled boolean not null default true,
  config jsonb not null default '{}'
);

create table model_catalog (
  id uuid primary key,
  provider text not null,
  model_name text not null,
  capabilities jsonb not null,
  enabled boolean not null default true,
  unique(provider, model_name)
);
```

**API design:** `GET /api/v1/model-catalog`.

**Edge cases:** Provider malformed output, timeout, model lacks tool calling, streaming unsupported.

**Testing:** Fake provider for deterministic tests; capability validation during agent publish.

**Observability:** Span `gen_ai.model.call`.

**Staff review questions:** Does orchestrator depend on provider-specific SDK? Can we test without real model calls? Where will token usage be captured?

---

## Day 14 — Ticket: Tool catalog with JSON schema contracts

**Business context:** Agents need tools with validated input/output contracts. Tool schema drift is a major source of production failures.

**Feature to build:** Tool catalog.

**Database design:**

```sql
create table tools (
  id uuid primary key,
  org_id uuid not null references organizations(id),
  workspace_id uuid not null references workspaces(id),
  name text not null,
  type text not null,
  input_schema jsonb not null,
  output_schema jsonb,
  config jsonb not null default '{}',
  approval_required boolean not null default false,
  enabled boolean not null default true,
  created_at timestamptz not null default now(),
  unique(org_id, workspace_id, name)
);

create table agent_version_tools (
  agent_version_id uuid not null references agent_versions(id),
  tool_id uuid not null references tools(id),
  tool_schema_snapshot jsonb not null,
  primary key(agent_version_id, tool_id)
);
```

**API design:** `POST /api/v1/tools`, `GET /api/v1/tools`, `POST /api/v1/agent-versions/:id/tools`.

**Edge cases:** Invalid JSON schema, disabled tool, schema changes after publish.

**Testing:** JSON schema validation, snapshot immutability, model cannot call unattached tool.

**Observability:** `tool_schema_validation_failed_total`.

**Staff review questions:** Does agent version store tool schema snapshot? Is tool private config separated from public schema? Can schema contain malicious payload?

---

## Day 15 — Ticket: HTTP tool executor with SSRF defense

**Business context:** Customers want agents to call webhooks/internal APIs. This is powerful but dangerous.

**Feature to build:** HTTP tool executor.

**Database design:** Use `tools.config`, but do not store raw secrets long term.

**API design:** Internal executor only.

**Edge cases:** Timeout, 500 response, invalid JSON response, huge response body, URL resolves to private IP, redirect to private IP.

**Testing:** Mock HTTP server, timeout test, SSRF localhost/private IP test, response size limit test.

**Observability:** `tool_http_execution_duration_ms{status}`, `tool_http_execution_failed_total{reason}`, span `agent.tool.http_call`.

**Staff review questions:** Are redirects restricted? Are private IP ranges blocked? Are secret headers redacted? Does timeout fit run budget?

---

## Day 16 — Ticket: Tool approval workflow

**Business context:** Some tools are dangerous: send email, charge card, delete record. They require human approval.

**Feature to build:** Approval-required tool calls.

**Database design:**

```sql
create table tool_approvals (
  id uuid primary key,
  org_id uuid not null references organizations(id),
  run_id uuid,
  step_id uuid,
  tool_id uuid not null references tools(id),
  args jsonb not null,
  args_checksum text not null,
  status text not null,
  requested_by uuid,
  approved_by uuid,
  rejection_reason text,
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);
```

**API design:** `GET /api/v1/tool-approvals/pending`, `POST /api/v1/tool-approvals/:id/approve`, `POST /api/v1/tool-approvals/:id/reject`.

**Edge cases:** Approval expires, args changed after approval, approver lacks permission, double approval click.

**Testing:** Approve/reject, args checksum mismatch, permission denied, expired approval.

**Observability:** `tool_approval_pending_age_seconds`, `tool_approval_decision_total{decision}`.

**Staff review questions:** Is approval durable? Is approval tied to exact args? Can worker execute before approval is stored?

---

## Day 17 — Ticket: Agent runtime config snapshot builder

**Business context:** Every run must be reproducible. If a customer asks why a run behaved a certain way, we need the exact agent prompt, model config, tool schemas, and policies.

**Feature to build:** Snapshot builder.

**Database design:**

```sql
create table agent_runtime_snapshots (
  id uuid primary key,
  org_id uuid not null references organizations(id),
  agent_version_id uuid not null references agent_versions(id),
  snapshot jsonb not null,
  checksum text not null,
  created_at timestamptz not null default now()
);
```

**API design:** Internal only.

**Edge cases:** Tool disabled after run starts, model removed from catalog, snapshot accidentally contains secret.

**Testing:** Snapshot stable for same version, snapshot redacts secrets, run stores snapshot ID.

**Observability:** Log snapshot checksum on run creation.

**Staff review questions:** Can we reproduce a run 30 days later? Is snapshot immutable? Is secret material excluded?

---

## Day 18 — Review Day: ADRs for agent control plane

**Business context:** Senior engineers document tradeoffs so future contributors understand why versioning/snapshots/approval exist.

**Feature to build:** Create ADRs:

```txt
docs/adr/0001-agent-version-immutability.md
docs/adr/0002-tool-schema-snapshots.md
docs/adr/0003-human-approval-for-dangerous-tools.md
docs/adr/0004-model-provider-abstraction.md
```

**Testing:** No code tests. Run docs spellcheck if available.

**Staff review questions:** Would a new engineer understand why old versions are immutable? Does ADR mention alternatives and tradeoffs? Does ADR explain what incident it prevents?

---

# Phase 3 — Days 19–30
# Agent run orchestration, async execution, retry, checkpoint

## Goal

Build the runtime plane: agent runs, steps, queue, worker, retries, checkpoints, recovery, and replay.

---

## Day 19 — Ticket: Agent run state machine

**Business context:** User starts an agent run. Platform must track lifecycle clearly and prevent invalid transitions.

**Feature to build:** Agent run state machine: `QUEUED`, `RUNNING`, `WAITING_FOR_APPROVAL`, `SUCCEEDED`, `FAILED`, `CANCELLED`.

**Database design:**

```sql
create table agent_runs (
  id uuid primary key,
  org_id uuid not null references organizations(id),
  workspace_id uuid not null references workspaces(id),
  agent_id uuid not null references agents(id),
  agent_version_id uuid not null references agent_versions(id),
  snapshot_id uuid not null references agent_runtime_snapshots(id),
  status text not null,
  input jsonb not null,
  output jsonb,
  error jsonb,
  created_by uuid references users(id),
  created_at timestamptz not null default now(),
  started_at timestamptz,
  finished_at timestamptz
);

create index agent_runs_org_status_created_idx on agent_runs(org_id, status, created_at desc);
```

**API design:** `POST /api/v1/agent-runs`, `GET /api/v1/agent-runs/:id`.

**Edge cases:** Cancel queued run, run fails before start, duplicate request, invalid transition from `SUCCEEDED` to `RUNNING`.

**Testing:** Valid transitions, invalid transitions rejected, tenant isolation.

**Observability:** `agent_run_status_total{status}`, `agent_run_duration_ms`.

**Staff review questions:** Who owns state transitions? Are updates transactional? Is run snapshot immutable?

---

## Day 20 — Ticket: Run steps and execution timeline

**Business context:** Users and support need to see what the agent did: model call, tool call, approval, handoff, memory retrieval.

**Feature to build:** Run steps.

**Database design:**

```sql
create table agent_run_steps (
  id uuid primary key,
  org_id uuid not null references organizations(id),
  run_id uuid not null references agent_runs(id),
  sequence int not null,
  type text not null,
  status text not null,
  input jsonb,
  output jsonb,
  error jsonb,
  started_at timestamptz,
  finished_at timestamptz,
  unique(run_id, sequence)
);
```

**API design:** `GET /api/v1/agent-runs/:id/steps?cursor=`.

**Edge cases:** Step output huge, sequence gap, step partially written, tool output contains secrets.

**Testing:** Sequence ordering, pagination, redaction.

**Observability:** `agent_run_step_duration_ms{type,status}`.

**Staff review questions:** Can support reconstruct the run timeline? Are step payloads bounded? Is sensitive data redacted?

---

## Day 21 — Ticket: Introduce Redis and BullMQ infrastructure

**Business context:** Agent runs should not execute inside HTTP requests. They need async workers.

**Feature to build:** Add Redis + BullMQ.

**Current README impact:** Docker Compose currently includes Postgres + app only. Add Redis service and env config.

**Implementation guide:** Add Redis env validation, Redis connection plugin, BullMQ queue factory, `src/workers/run-worker.ts`, and keep worker use cases through CQRS handlers.

**Edge cases:** Redis down, worker starts before migrations, queue connection leaks, graceful shutdown.

**Testing:** Unit test queue service with fake adapter; integration test can enqueue/dequeue if Redis available; Docker Compose includes Redis.

**Observability:** `queue_depth{queue}`, `queue_job_failed_total{queue,reason}`, `queue_job_latency_ms{queue}`.

**Staff review questions:** Is Redis required for API startup or only worker? What happens if enqueue fails? Are workers framework-agnostic?

---

## Day 22 — Ticket: Idempotent run creation

**Business context:** Client retries `POST /agent-runs` after timeout. Without idempotency, duplicate runs can burn model cost and execute tools twice.

**Feature to build:** `Idempotency-Key` support for run creation.

**Database design:**

```sql
create table idempotency_keys (
  id uuid primary key,
  org_id uuid not null references organizations(id),
  key text not null,
  request_hash text not null,
  response jsonb,
  status text not null,
  expires_at timestamptz not null,
  created_at timestamptz not null default now(),
  unique(org_id, key)
);
```

**API design:** `POST /api/v1/agent-runs` with `Idempotency-Key` header.

**Edge cases:** Same key different body, first request in progress, first request failed after DB insert before response, key expired.

**Testing:** Same key same body returns same response; same key different body returns conflict; 50 concurrent same key create one run.

**Observability:** `idempotency_replay_total`, `idempotency_conflict_total`.

**Staff review questions:** Is idempotency around the side effect boundary? What response is replayed? Is key scoped to tenant?

---

## Day 23 — Ticket: Run queue enqueue and worker execution skeleton

**Business context:** Run creation should return quickly. Worker picks queued run and executes.

**Feature to build:** Queue `agent_run.execute`.

**Database design:** Add to `agent_runs`: `queued_at`, `worker_id`, `heartbeat_at`.

**API design:** `POST /api/v1/agent-runs` creates run and enqueues job.

**Edge cases:** DB insert succeeds but enqueue fails, enqueue succeeds but response fails, job processed twice, worker crashes.

**Testing:** Run status `QUEUED` after creation; worker moves `QUEUED -> RUNNING`; duplicate job does not start duplicate execution.

**Observability:** Trace `agent_run.create`, `agent_run.enqueue`, `agent_run.worker_execute`.

**Staff review questions:** Is DB source of truth or Redis? How recover queued runs if Redis loses data? Can duplicate jobs corrupt state?

---

## Day 24 — Ticket: Agent loop v1 with fake model provider

**Business context:** Need a deterministic runtime before integrating real LLMs.

**Feature to build:** Simple loop: `input -> model step -> final answer`. Use fake provider first.

**Database design:** Use `agent_run_steps`.

**Edge cases:** Model returns empty output, model throws, run cancelled mid-step, output too large.

**Testing:** Fake provider success, fake provider failure, step timeline created, run final status correct.

**Observability:** Span `gen_ai.model.call`.

**Staff review questions:** Can runtime be tested without real model? Does model failure mark run failed? Are outputs size-limited?

---

## Day 25 — Ticket: Tool call step execution

**Business context:** Agents become useful when they call tools. The runtime must validate tool calls and execute only attached tools.

**Feature to build:** Model can request a tool call.

**Database design:** Use step types `MODEL_CALL` and `TOOL_CALL`.

**Edge cases:** Model hallucinates tool name, invalid tool args, tool timeout, tool requires approval.

**Testing:** Valid tool call, unknown tool denied, invalid args produce failed step, approval-required pauses run.

**Observability:** `agent_tool_call_total{tool_type,status}`.

**Staff review questions:** Is model output trusted? No. Are tool args validated before execution? Can model call unattached tool?

---

## Day 26 — Ticket: Step retry and exponential backoff

**Business context:** Model/tool calls can fail transiently. Retry must avoid retry storms and duplicate side effects.

**Feature to build:** Retry policy per step.

**Database design:**

```sql
create table agent_run_step_attempts (
  id uuid primary key,
  org_id uuid not null references organizations(id),
  step_id uuid not null references agent_run_steps(id),
  attempt_no int not null,
  status text not null,
  error jsonb,
  started_at timestamptz not null default now(),
  finished_at timestamptz,
  unique(step_id, attempt_no)
);
```

**API design:** `GET /api/v1/agent-runs/:id/steps?includeAttempts=true`.

**Edge cases:** Timeout after external side effect succeeded, provider 429, non-retryable validation error, retry storm.

**Testing:** Flaky tool succeeds on third attempt, non-retryable error does not retry, backoff includes jitter.

**Observability:** `agent_step_retry_total{reason}`, `agent_step_retry_exhausted_total`.

**Staff review questions:** Is operation safe to retry? Is retry policy centralized? Does retry amplify provider outage?

---

## Day 27 — Ticket: Checkpoints for run recovery

**Business context:** Worker crashes at step 8/12. The run should resume instead of restarting from scratch.

**Feature to build:** Checkpoint after each completed step.

**Database design:**

```sql
create table run_checkpoints (
  id uuid primary key,
  org_id uuid not null references organizations(id),
  run_id uuid not null references agent_runs(id),
  step_id uuid references agent_run_steps(id),
  state jsonb not null,
  version int not null,
  checksum text not null,
  created_at timestamptz not null default now()
);

create index run_checkpoints_run_created_idx on run_checkpoints(run_id, created_at desc);
```

**Edge cases:** Corrupted checkpoint, incompatible version, checkpoint stores PII, checkpoint after external side effect missing.

**Testing:** Resume from latest checkpoint, corrupt checkpoint fails safe, checkpoint redaction.

**Observability:** `run_checkpoint_write_total{status}`.

**Staff review questions:** What state is necessary to resume? Is checkpoint deterministic? Is checkpoint encrypted/redacted?

---

## Day 28 — Ticket: Resume and stuck-run recovery worker

**Business context:** Deploy restarts workers. Runs stuck in `RUNNING` should be detected and resumed safely.

**Feature to build:** Recovery worker.

**Database design:** Use `heartbeat_at`. Add partial index on active runs.

**API design:** Internal `POST /api/v1/internal/agent-runs/:id/resume`.

**Edge cases:** Slow run falsely detected as stuck, original worker still alive, recovery duplicates side effects, approval wait should not resume execution.

**Testing:** Simulated worker crash, stuck run becomes queued/resumed, waiting approval untouched.

**Observability:** `stuck_agent_runs_detected_total`, `agent_run_recovery_total{status}`.

**Staff review questions:** Can recovery double-send email? Is there a lease/fencing token yet? Is recovery manual or automatic?

---

## Day 29 — Ticket: Cancellation semantics

**Business context:** Users need to cancel expensive or mistaken runs.

**Feature to build:** Run cancellation.

**Database design:** Add `cancel_requested_at` and `cancel_reason` to `agent_runs`.

**API design:** `POST /api/v1/agent-runs/:id/cancel`.

**Edge cases:** Cancel queued, cancel running during model call, cancel waiting approval, cancel succeeded run.

**Testing:** Cancel queued, cooperative cancellation in worker, invalid cancellation rejected.

**Observability:** `agent_run_cancel_total{from_status}`, `agent_run_cancel_latency_ms`.

**Staff review questions:** Where are cancellation boundaries? Can external HTTP/model call be aborted? Does cancellation stop billing?

---

## Day 30 — Incident Day: Zombie runs after deploy

**Business context:** After deploy, dashboard shows many runs stuck in `RUNNING`.

**Feature to build:** Postmortem + regression tests + recovery dashboard query.

**API design:** Internal `GET /api/v1/internal/diagnostics/stuck-runs`.

**Testing:** Worker crash simulation, recovery idempotency, duplicate job regression.

**Observability dashboard:** active runs, stuck runs, worker heartbeats, queue depth, recovery count.

**Staff review questions:** Why were runs stuck? How was blast radius measured? What prevents recurrence?

---

# Phase 4 — Days 31–38
# Sessions, memory, streaming, event log

## Goal

Build interactive agent experience: sessions, memory, realtime streaming, persistent run events.

---

## Day 31 — Ticket: Agent sessions and messages

**Business context:** Users do not just run one-off jobs; they chat and continue work over sessions.

**Feature to build:** Sessions and messages.

**Database design:**

```sql
create table agent_sessions (
  id uuid primary key,
  org_id uuid not null references organizations(id),
  workspace_id uuid not null references workspaces(id),
  agent_id uuid not null references agents(id),
  title text,
  created_by uuid references users(id),
  archived_at timestamptz,
  created_at timestamptz not null default now()
);

create table session_messages (
  id uuid primary key,
  org_id uuid not null references organizations(id),
  session_id uuid not null references agent_sessions(id),
  role text not null,
  content text not null,
  metadata jsonb not null default '{}',
  created_at timestamptz not null default now()
);
```

**API design:** `POST /api/v1/agent-sessions`, `GET /api/v1/agent-sessions/:id`, `POST /api/v1/agent-sessions/:id/messages`.

**Edge cases:** Archived session, message too large, wrong tenant, session with old agent version.

**Testing:** Tenant isolation, message ordering, archived session behavior.

**Observability:** `agent_session_messages_total`.

**Staff review questions:** Does session history explode context window? Are messages scoped to org? Is PII retention considered?

---

## Day 32 — Ticket: Memory retrieval v1

**Business context:** Agent should use relevant context without dumping full chat history into every model call.

**Feature to build:** Memory records.

**Database design:**

```sql
create table agent_memories (
  id uuid primary key,
  org_id uuid not null references organizations(id),
  session_id uuid references agent_sessions(id),
  user_id uuid references users(id),
  agent_id uuid references agents(id),
  type text not null,
  content text not null,
  importance int not null default 0,
  expires_at timestamptz,
  metadata jsonb not null default '{}',
  created_at timestamptz not null default now()
);
```

**Edge cases:** Stale memory, conflicting memory, memory from wrong user, too many memories.

**Testing:** Memory scoped by org/session/user, retrieval respects limit, expired memory ignored.

**Observability:** `agent_memory_selected_total{type}`, `context_tokens_by_source`.

**Staff review questions:** Why was this memory selected? Can user delete memory? Can memory leak across tenants?

---

## Day 33 — Ticket: Memory compaction job

**Business context:** Long sessions exceed context. Need summarization/compaction.

**Feature to build:** BullMQ memory compaction worker.

**Database design:** Add `compacted_at` and `compaction_batch_id` to `session_messages`.

**Edge cases:** Compaction fails halfway, same messages compacted twice, summary loses important information, model cost spike.

**Testing:** Idempotent compaction, failure leaves messages unmodified, summary memory links source range.

**Observability:** `memory_compaction_job_total{status}`, `memory_compaction_tokens_total`.

**Staff review questions:** Is compaction auditable? Can summary be regenerated? Does compaction accidentally store secrets?

---

## Day 34 — Ticket: Persistent run event log

**Business context:** Realtime UI needs events; reconnect needs replay. Event log also helps debugging.

**Feature to build:** Run event log.

**Database design:**

```sql
create table run_events (
  id uuid primary key,
  org_id uuid not null references organizations(id),
  run_id uuid not null references agent_runs(id),
  seq int not null,
  type text not null,
  payload jsonb not null,
  created_at timestamptz not null default now(),
  unique(run_id, seq)
);
```

**API design:** `GET /api/v1/agent-runs/:id/events?afterSeq=0`.

**Edge cases:** Duplicate seq, large payload, event written but websocket publish fails, redaction.

**Testing:** Sequence order, replay after seq, tenant isolation.

**Observability:** `run_event_written_total{type}`, `run_event_replay_total`.

**Staff review questions:** Is event log source of truth or timeline projection? Can it be archived later? Does payload expose secrets?

---

## Day 35 — Ticket: WebSocket run streaming

**Business context:** UI needs realtime updates: run status, step started/completed, token deltas, approvals.

**Feature to build:** WebSocket endpoint `GET /api/v1/ws/agent-runs/:runId`.

**Events:** `run.status_changed`, `step.started`, `step.completed`, `token.delta`, `tool.approval_required`, `run.completed`.

**Edge cases:** Reconnect, unauthorized subscribe, slow client, API pod restart.

**Testing:** Subscribe authorized, unauthorized denied, replay missed events via `afterSeq`.

**Observability:** `ws_active_connections`, `ws_send_failed_total`, `ws_client_buffer_size`.

**Staff review questions:** How does this scale across multiple API pods? Does slow client cause memory leak? What happens on reconnect?

---

## Day 36 — Ticket: Token streaming abstraction

**Business context:** Different model providers stream differently. Backend should normalize provider chunks.

**Feature to build:** Provider stream interface `AsyncIterable<ModelStreamChunk>`.

**Database design:** Do not persist every token by default; persist final answer and selected lifecycle events.

**Edge cases:** Stream interrupted, client disconnects, provider final usage arrives at end, token flood.

**Testing:** Fake streaming provider, coalesced websocket sends, final output matches deltas.

**Observability:** `model_stream_tokens_total`, `model_stream_interrupted_total`.

**Staff review questions:** Are token deltas persisted? Can stream be cancelled? Is output moderated before broadcast if needed?

---

## Day 37 — Ticket: Redis pub/sub for multi-instance WebSocket fanout

**Business context:** If the platform runs multiple API pods, the worker may publish events to a different pod than the client is connected to.

**Feature to build:** Redis pub/sub event fanout.

**Edge cases:** Redis pub/sub message lost, API pod restarts, duplicate event send, client reconnects.

**Testing:** Two simulated subscribers, duplicate handling by event seq, Redis down fallback to polling.

**Observability:** `run_event_pubsub_total{status}`.

**Staff review questions:** Is DB event log the fallback? Can duplicate events be de-duped by seq? Is Redis treated as ephemeral?

---

## Day 38 — Incident Day: WebSocket memory leak

**Business context:** API pod memory grows until OOM because disconnected clients remain in subscription maps.

**Feature to build:** Fix lifecycle cleanup, heartbeat, bounded buffers.

**Testing:** Simulate many connect/disconnect cycles, slow client buffer limit, ping/pong timeout.

**Observability:** `ws_connection_lifetime_seconds`, `ws_connections_closed_total{reason}`, `process_memory_rss_bytes`.

**Staff review questions:** Who owns socket cleanup? Are event listeners removed? Are buffers bounded?

---

# Phase 5 — Days 39–46
# Usage, cost, quota, billing-grade reliability

## Goal

A production AI platform must explain cost, prevent runaway spend, and avoid double billing.

---

## Day 39 — Ticket: Token usage ledger

**Business context:** Customers need cost per run, agent, user, provider, and model.

**Feature to build:** Append-only usage ledger.

**Database design:**

```sql
create table usage_ledger (
  id uuid primary key,
  org_id uuid not null references organizations(id),
  run_id uuid references agent_runs(id),
  step_id uuid references agent_run_steps(id),
  attempt_id uuid references agent_run_step_attempts(id),
  provider text not null,
  model text not null,
  input_tokens int not null default 0,
  output_tokens int not null default 0,
  cost_usd numeric(18,8) not null default 0,
  idempotency_key text not null,
  created_at timestamptz not null default now(),
  unique(org_id, idempotency_key)
);
```

**API design:** `GET /api/v1/usage?from=&to=&groupBy=`.

**Edge cases:** Provider returns usage late, retry duplicates usage event, streaming usage unknown until end.

**Testing:** Duplicate usage idempotency key rejected, usage attached to run/step/attempt, tenant isolation.

**Observability:** `usage_ledger_recorded_total`, `usage_ledger_duplicate_total`.

**Staff review questions:** Can we explain customer bill? Is ledger append-only? Does retry double count?

---

## Day 40 — Ticket: Model pricing and cost calculator

**Business context:** Need estimate and actual cost.

**Feature to build:** Pricing table with effective date.

**Database design:**

```sql
create table model_prices (
  id uuid primary key,
  provider text not null,
  model text not null,
  input_price_per_1k numeric(18,8) not null,
  output_price_per_1k numeric(18,8) not null,
  effective_from timestamptz not null,
  created_at timestamptz not null default now()
);
```

**Testing:** Effective-date lookup, unknown model alert, cost calculation pure unit tests.

**Observability:** `model_price_missing_total`.

**Staff review questions:** Which price version was used? Can historical invoices be reproduced? What about cached tokens or special pricing?

---

## Day 41 — Ticket: Quota account and reservation

**Business context:** Do not start expensive runs if tenant has insufficient credits.

**Feature to build:** Quota reservation before run, settlement after run.

**Database design:**

```sql
create table quota_accounts (
  org_id uuid primary key references organizations(id),
  available_usd numeric(18,8) not null,
  reserved_usd numeric(18,8) not null default 0,
  updated_at timestamptz not null default now()
);

create table quota_transactions (
  id uuid primary key,
  org_id uuid not null references organizations(id),
  run_id uuid references agent_runs(id),
  type text not null,
  amount_usd numeric(18,8) not null,
  created_at timestamptz not null default now()
);
```

**Edge cases:** Concurrent reservations, run fails after reservation, reservation never settled, refund.

**Testing:** 50 parallel reservations do not overspend, failed run releases reservation, negative balance impossible.

**Staff review questions:** Is invariant enforced by SQL transaction? Is account row a hot row? Can audit explain balance?

---

## Day 42 — Ticket: Daily token/cost quota limiter

**Business context:** Request count rate limit is not enough. One run can consume huge tokens.

**Feature to build:** Daily budget limiter backed by Redis and reconciled with DB.

**Database design:**

```sql
create table daily_usage_limits (
  org_id uuid not null references organizations(id),
  date date not null,
  max_cost_usd numeric(18,8) not null,
  primary key(org_id, date)
);
```

**Edge cases:** Redis counter differs from ledger, timezone, streaming cost unknown until end, burst traffic.

**Testing:** Concurrent limit increments, Redis down behavior documented, reconciliation job corrects drift.

**Observability:** `quota_limiter_denied_total`, `quota_limiter_redis_error_total`.

**Staff review questions:** Is limiter advisory or authoritative? What happens if Redis down? Can a tenant bypass via multiple API keys?

---

## Day 43 — Ticket: Usage aggregation projection

**Business context:** Dashboards should not scan ledger every time.

**Feature to build:** Daily/hourly usage aggregate.

**Database design:**

```sql
create table usage_daily (
  org_id uuid not null references organizations(id),
  date date not null,
  agent_id uuid,
  model text,
  input_tokens bigint not null default 0,
  output_tokens bigint not null default 0,
  cost_usd numeric(18,8) not null default 0,
  primary key(org_id, date, agent_id, model)
);
```

**Testing:** Rebuild aggregate from ledger, late usage updates aggregate, tenant isolation.

**Observability:** `usage_aggregation_lag_seconds`.

**Staff review questions:** Can projection be rebuilt? Is dashboard eventually consistent? What happens on duplicate ledger row?

---

## Day 44 — Ticket: Billing anomaly detector

**Business context:** A buggy agent loop can create a cost spike.

**Feature to build:** Detect abnormal spend and optionally pause agent/tenant.

**Database design:**

```sql
create table billing_anomalies (
  id uuid primary key,
  org_id uuid not null references organizations(id),
  run_id uuid references agent_runs(id),
  severity text not null,
  reason text not null,
  status text not null,
  metadata jsonb not null default '{}',
  created_at timestamptz not null default now()
);
```

**Testing:** Synthetic cost spike, alert-only mode, auto-pause mode if enabled.

**Observability:** `billing_anomaly_detected_total{severity}`.

**Staff review questions:** Auto-pause or alert-only? How to avoid false positives? Is customer impact visible?

---

## Day 45 — Ticket: Cost-aware run budget

**Business context:** Users should be able to cap max tokens/cost for a run.

**Feature to build:** Run budget: `max_steps`, `max_tokens`, `max_cost_usd`, `max_runtime_ms`.

**Database design:** Store in run snapshot or `agent_runs.budget`.

**Edge cases:** Budget exceeded mid-stream, tool call causes large follow-up prompt, provider usage reported late.

**Testing:** Budget stops infinite fake model, max cost exceeded marks run failed with stable error, budget cannot exceed org policy.

**Observability:** `agent_run_budget_exceeded_total{budget_type}`.

**Staff review questions:** Is this hard guarantee or best effort? How are estimates calculated? Does cancellation release reserved quota?

---

## Day 46 — Incident Day: Double billing after retry

**Business context:** Customer reports being charged twice for one model call after worker retry.

**Feature to build:** Postmortem + fix usage idempotency.

**Testing:** Duplicate usage event rejected, worker replay does not double bill, retry after timeout records one charge per actual provider call.

**Observability dashboard:** usage duplicates rejected, usage by step attempt, cost per run, retry count vs usage count.

**Staff review questions:** Can we prove customer invoice? Where did duplicate happen? What invariant prevents recurrence?

---

# Phase 6 — Days 47–54
# Workflow graph, multi-agent, outbox/event-driven architecture

## Goal

Move from single agent loop to workflow orchestration: graph, parallel nodes, handoff, durable events, event bus.

---

## Day 47 — Ticket: Workflow definition graph

**Business context:** Customers want workflows: classify input → route to specialist agent → call tools → wait for approval → aggregate response.

**Feature to build:** Workflow definitions and immutable versions.

**Database design:**

```sql
create table workflow_definitions (
  id uuid primary key,
  org_id uuid not null references organizations(id),
  workspace_id uuid not null references workspaces(id),
  name text not null,
  created_at timestamptz not null default now(),
  unique(org_id, workspace_id, name)
);

create table workflow_versions (
  id uuid primary key,
  org_id uuid not null references organizations(id),
  workflow_id uuid not null references workflow_definitions(id),
  version int not null,
  graph jsonb not null,
  graph_checksum text not null,
  published_at timestamptz,
  created_at timestamptz not null default now(),
  unique(workflow_id, version)
);
```

**API design:** `POST /api/v1/workflows`, `POST /api/v1/workflows/:id/versions`, `POST /api/v1/workflows/:id/publish`.

**Edge cases:** Cycle, missing node, node references deleted agent/tool, invalid branch condition.

**Testing:** Graph validator, cycle rejected, published version immutable.

**Staff review questions:** Is graph validated before publish? Can a running workflow mutate? What is the graph schema version?

---

## Day 48 — Ticket: Workflow run executor v1

**Business context:** Execute a workflow version and track node states.

**Feature to build:** Workflow run and node run state.

**Database design:**

```sql
create table workflow_runs (
  id uuid primary key,
  org_id uuid not null references organizations(id),
  workflow_version_id uuid not null references workflow_versions(id),
  status text not null,
  input jsonb not null,
  output jsonb,
  error jsonb,
  created_at timestamptz not null default now(),
  started_at timestamptz,
  finished_at timestamptz
);

create table workflow_node_runs (
  id uuid primary key,
  org_id uuid not null references organizations(id),
  workflow_run_id uuid not null references workflow_runs(id),
  node_id text not null,
  status text not null,
  input jsonb,
  output jsonb,
  error jsonb,
  started_at timestamptz,
  finished_at timestamptz,
  unique(workflow_run_id, node_id)
);
```

**API design:** `POST /api/v1/workflow-runs`, `GET /api/v1/workflow-runs/:id`.

**Edge cases:** Node dependency failed, workflow cancelled, conditional branch, node retry.

**Testing:** Simple linear workflow, failed node fails workflow, tenant isolation.

**Staff review questions:** Can node be retried independently? Is workflow state derived or stored? What happens on worker crash?

---

## Day 49 — Ticket: Parallel execution and join node

**Business context:** Multi-agent systems often run specialist agents in parallel, then aggregate results.

**Feature to build:** Fan-out/fan-in execution.

**Edge cases:** One branch fails, join waits forever, parallel branches exceed quota, branch output too large.

**Testing:** Parallel fake nodes, join waits for all required dependencies, concurrency limit enforced.

**Observability:** `workflow_node_active_total`, `workflow_parallel_width`.

**Staff review questions:** Does parallelism respect tenant quota? Is concurrency bounded? Can one workflow starve others?

---

## Day 50 — Ticket: Transactional outbox

**Business context:** DB update and event publish must not diverge. If DB writes success but publish fails, projections/notifications break.

**Feature to build:** Outbox table and publisher worker.

**Database design:**

```sql
create table outbox_events (
  id uuid primary key,
  org_id uuid not null references organizations(id),
  type text not null,
  payload jsonb not null,
  status text not null default 'pending',
  attempts int not null default 0,
  created_at timestamptz not null default now(),
  published_at timestamptz
);
```

**Edge cases:** Publisher crash after publish before mark sent, poison event, duplicate delivery.

**Testing:** Domain write + outbox in same transaction, publisher retries, consumer idempotency.

**Staff review questions:** Are consumers idempotent? Does outbox payload contain secrets? What is event retention?

---

## Day 51 — Ticket: NATS/Kafka event bus spike

**Business context:** As the platform grows, run events may feed billing, analytics, notifications, eval, and external webhooks.

**Feature to build:** Event bus port with local outbox publisher and optional NATS/Kafka adapter.

**Testing:** Fake event bus, consumer idempotency, broker down handling.

**Observability:** `event_publish_duration_ms`, `event_consumer_lag`.

**Staff review questions:** Do we need Kafka now? Is Postgres outbox enough at current scale? What partition key should be used?

---

## Day 52 — Ticket: Multi-agent handoff

**Business context:** A triage agent delegates to a research agent, coding agent, or billing agent.

**Feature to build:** Handoff step type.

**Database design:**

```sql
create table agent_handoffs (
  id uuid primary key,
  org_id uuid not null references organizations(id),
  source_run_id uuid not null references agent_runs(id),
  target_agent_id uuid not null references agents(id),
  context jsonb not null,
  status text not null,
  created_at timestamptz not null default now()
);
```

**Edge cases:** Circular handoff, context too large, target agent lacks tool permission, handoff depth unbounded.

**Testing:** Fake handoff chain, max depth enforced, context redaction.

**Staff review questions:** What contract does receiving agent expect? Is least-context sharing enforced? Can handoff create runaway cost?

---

## Day 53 — Ticket: MCP-inspired connector abstraction

**Business context:** A platform should connect to tools/resources/prompts through a connector model instead of hardcoding every integration.

**Feature to build:** Connector registry.

**Database design:**

```sql
create table connectors (
  id uuid primary key,
  org_id uuid not null references organizations(id),
  workspace_id uuid not null references workspaces(id),
  type text not null,
  name text not null,
  config jsonb not null default '{}',
  enabled boolean not null default true,
  created_at timestamptz not null default now()
);
```

**API design:** `GET /api/v1/connectors/:id/tools`, `GET /api/v1/connectors/:id/resources`.

**Edge cases:** Connector unavailable, tool list changes, malicious tool description, permission revoked.

**Testing:** Fake connector, discovery cache, tool import snapshot.

**Staff review questions:** Is connector trusted or untrusted? Can connector expose dangerous tools? Is discovery result versioned?

---

## Day 54 — Incident Day: Duplicate workflow node execution

**Business context:** Join node executes twice and sends duplicate customer email.

**Feature to build:** Node execution idempotency and lock/lease.

**Database design:**

```sql
create table workflow_node_execution_locks (
  workflow_run_id uuid not null,
  node_id text not null,
  execution_key text not null,
  locked_by text not null,
  expires_at timestamptz not null,
  primary key(workflow_run_id, node_id, execution_key)
);
```

**Testing:** Two workers race same node, duplicate side effect prevented, expired lock recovery.

**Staff review questions:** Is lock enough, or do side effects need idempotency too? What happens if worker crashes while holding lock? Can stale worker still write?

---

# Phase 7 — Days 55–60
# Sandboxing, evaluation, release, performance, final production review

## Goal

Finish the 60-day roadmap with high-impact production capabilities: sandboxing, evals, canary, migration drill, load testing, incident review.

---

## Day 55 — Ticket: Sandbox execution interface

**Business context:** Agents may need to run generated code or scripts. This is high-risk and must be isolated.

**Feature to build:** Sandbox execution abstraction.

**Database design:**

```sql
create table sandbox_executions (
  id uuid primary key,
  org_id uuid not null references organizations(id),
  run_id uuid references agent_runs(id),
  status text not null,
  command text,
  stdout text,
  stderr text,
  exit_code int,
  timeout_ms int not null,
  created_at timestamptz not null default now(),
  finished_at timestamptz
);
```

**Edge cases:** Infinite loop, memory bomb, huge stdout, network access, secret exfiltration.

**Testing:** Timeout, output size truncation, deny network in prototype if possible.

**Staff review questions:** Generated code is attacker-controlled. What can it access? Is Docker enough for production? Are stdout/stderr redacted?

---

## Day 56 — Ticket: Evaluation harness for agent quality

**Business context:** Prompt/model/tool changes need regression tests.

**Feature to build:** Eval suites and eval runs.

**Database design:**

```sql
create table eval_suites (
  id uuid primary key,
  org_id uuid not null references organizations(id),
  name text not null,
  created_at timestamptz not null default now()
);

create table eval_cases (
  id uuid primary key,
  suite_id uuid not null references eval_suites(id),
  input jsonb not null,
  expected jsonb,
  metadata jsonb not null default '{}'
);

create table eval_runs (
  id uuid primary key,
  suite_id uuid not null references eval_suites(id),
  agent_version_id uuid not null references agent_versions(id),
  status text not null,
  created_at timestamptz not null default now()
);
```

**API design:** `POST /api/v1/eval-runs`, `GET /api/v1/eval-runs/:id`.

**Testing:** Fake judge, deterministic cases, compare two agent versions.

**Staff review questions:** Can prompt deploy happen without eval? Is eval data sensitive? How handle nondeterministic outputs?

---

## Day 57 — Ticket: Canary release for agent versions

**Business context:** Roll out new prompt/model version to 5% of runs before full publish.

**Feature to build:** Release policy.

**Database design:**

```sql
create table agent_release_policies (
  id uuid primary key,
  org_id uuid not null references organizations(id),
  agent_id uuid not null references agents(id),
  policy jsonb not null,
  enabled boolean not null default true,
  created_at timestamptz not null default now()
);
```

**API design:** `PUT /api/v1/agents/:id/release-policy`.

**Edge cases:** Sticky session, rollback, canary version missing tool, tenant-specific release.

**Testing:** Traffic distribution, run records selected version and reason, rollback to stable.

**Staff review questions:** Can bad version be stopped quickly? Can we compare cost/error by version? Is rollout deterministic?

---

## Day 58 — Ticket: Zero-downtime migration drill

**Business context:** Production schema changes must not lock large tables.

**Feature to build:** Migration safety checklist and sample expand/contract migration.

**Implementation guide:** Create `docs/runbooks/zero-downtime-migrations.md` with:

1. Add nullable column.
2. Deploy dual-write.
3. Backfill in batches.
4. Validate.
5. Enforce constraint later.
6. Remove old path.

**Testing:** Migration against large seeded table, old code compatible with new schema, new code handles null during rollout.

**Staff review questions:** What lock does this DDL acquire? Can old and new code run together? What is rollback plan?

---

## Day 59 — Ticket: Load test and performance profile

**Business context:** Need know bottlenecks before customer scale.

**Feature to build:** k6 scenarios for create agent run, list run steps, stream events, usage dashboard, workflow run creation.

**Files:**

```txt
tests/agent-runs/create-run.k6.ts
tests/agent-runs/list-steps.k6.ts
tests/workflows/create-workflow-run.k6.ts
```

**Metrics to capture:** p50/p95/p99 latency, DB query duration, queue latency, worker throughput, WS connection count, memory usage.

**Staff review questions:** What is the bottleneck, measured not guessed? Which query needs index? Does polling overload DB?

---

## Day 60 — Final Incident + Architecture Review

**Business context:** Simulate a production week: WebSocket memory leak, duplicate billing after retry, stuck runs after worker crash, prompt regression, cross-tenant access attempt, provider outage, queue backlog.

**Feature to build:** Final postmortem and v2 architecture proposal.

**Required docs:**

```txt
docs/incidents/day-060-final-game-day-postmortem.md
docs/architecture/v2-ai-agent-platform-proposal.md
docs/roadmap/day-061-090-hardening-track.md
```

**Staff review questions:**

- What failures are impossible by design?
- What failures are only detected after damage?
- What should move to Temporal/NATS/Kafka later?
- What should remain simple?
- What is the next bottleneck at 10x?
- What is the next security risk?

---

# 4. Suggested repo structure after 60 days

```txt
src/
  modules/
    identity/
    authorization/
    audit/
    agents/
    tools/
    runs/
    memory/
    workflows/
    usage/
    observability/
    connectors/
    sandbox/
  workers/
    run-worker.ts
    memory-compaction-worker.ts
    outbox-worker.ts
    usage-aggregation-worker.ts
  shared/
    cqrs/
    db/
    exceptions/
    observability/
    idempotency/
    auth/
    security/
db/
  migrations/
  seeds/
tests/
  agent-runs/
  workflows/
  tools/
  usage/
  shared/
docs/
  adr/
  architecture/
  runbooks/
  incidents/
```

---

# 5. Daily execution loop

For every ticket, follow this loop:

1. Read current README and relevant module files.
2. Write mini design before coding.
3. Define invariants.
4. Define state model.
5. Define failure modes.
6. Write DBMate migration and SQL constraints.
7. Write TypeBox API schemas.
8. Implement happy path through CQRS handler.
9. Implement failure paths.
10. Add concurrency/idempotency tests.
11. Add logs.
12. Add metrics.
13. Add traces.
14. Security review.
15. Scalability review.
16. Performance review.
17. Staff Engineer self-review.

Staff review questions:

```txt
Có leak tenant không?
Retry có duplicate side effect không?
Nếu worker crash ở đây thì sao?
Nếu Redis down thì sao?
Nếu model trả output rác thì sao?
Nếu customer hỏi vì sao bị charge, mình chứng minh được không?
```

---

# 6. What you should be able to explain after 60 days

- Why route handlers should stay thin.
- Why SQL belongs in repositories.
- Why every agent run stores an immutable snapshot.
- Why retries require idempotency.
- Why queue is not source of truth.
- Why event log helps WebSocket reconnect and debugging.
- Why usage ledger must be append-only.
- Why prompt/model/tool versions must be immutable.
- Why tenant isolation belongs in repository/service layer, not only route middleware.
- Why model output is untrusted.
- Why tool execution needs policy and approval.
- Why Postgres indexes and migration strategy matter more than ORM convenience.
- Why observability is a product feature in AI agent systems.

---

# 7. Advanced backlog after this roadmap

After this 60-day roadmap, continue with:

- Workflow runtime versioning.
- Deterministic replay engine.
- Side effect registry.
- Workflow leases and fencing tokens.
- Query plan reviews.
- Data retention and archival.
- AI threat model.
- Tool firewall.
- Secret broker.
- Sandbox policy v2.
- GenAI observability semantic model.
- SLO/error budget.
- Provider fallback and circuit breaker.
- Chaos engineering.
- Tenant fairness scheduler.
- Multi-region readiness.
- Disaster recovery drills.
- Production release pipeline.
