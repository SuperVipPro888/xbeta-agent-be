# Day 001 — Project architecture audit and AI module boundary proposal

## 0. Metadata

```txt
Project: xbeta-agent-be
Ticket: Day 001 — Project architecture audit and AI module boundary proposal
Module: platform-foundation
Type: design / review
Risk level: high
Status: todo
Generated: 2026-05-06
Stack: Fastify 5, Node.js 24, TypeScript, Awilix DI, CQRS/DDD, TypeBox, Postgres.js, DBMate, OpenTelemetry
```

> High-risk ticket: bắt buộc phân tích kỹ tenant isolation, idempotency/concurrency, worker crash/retry, DB constraints, observability và rollback.

---

## 1. Business context

Ticket này tồn tại để tránh “đúng lúc chạy production mới lộ ra boundary sai”.
Hiện repo là Fastify boilerplate với CQRS + DI + DB layer đã có, nhưng mới có 1 vertical slice (`src/modules/user/*`).
Roadmap của xbeta-agent-be là AI agent platform: long-running runs, tools, model calls, async workers, retries, billing/usage ledger, multi-tenant isolation.
Nếu không chốt boundary sớm (ownership dữ liệu, contract cross-module, invariants), team sẽ:

- Tạo coupling chéo giữa modules (import trực tiếp), khiến mọi thay đổi lan rộng và khó tách microservice.
- Implement side effects (tool calls / model calls / billing) mà không có idempotency + DB constraints → double charge / duplicate jobs.
- Mất khả năng truy vết incident: API → enqueue → worker → provider vì thiếu correlation semantics / event contracts.
- Vi phạm tenant boundary vì “org_id” bị truyền từ body thay vì auth context, hoặc query không scope org.

### Why this exists in production

- Feature này phải giải quyết một vấn đề production thật, không chỉ là CRUD.
- Ghi rõ user/customer/internal team được lợi gì.
- Ghi rõ incident nào có thể xảy ra nếu thiếu feature này.

Production problem cụ thể mà ticket này giải quyết:

- **Reliability**: worker retries/crashes + queue duplicates là chuyện bình thường; boundary/contract đúng giúp state explainable và retry-safe.
- **Security**: tenant boundary là hard requirement; nếu boundary sai, data leak xảy ra “thầm lặng”.
- **Cost**: model/tool calls + usage ledger có tiền; thiếu idempotency/constraints sẽ double charge.
- **Operability**: observability cần consistent event names, correlation IDs, and low-cardinality metrics; nếu modules tự phát log/metric khác nhau thì incident response chậm.

### User/customer impact

- **Customers**: giảm rủi ro cross-tenant leak, giảm lỗi duplicate charges, tăng độ ổn định trong deploy/incident.
- **Internal team (SRE/Oncall/Backend)**: root-cause nhanh hơn nhờ contracts rõ + logging/tracing conventions + state explainable.
- **Product velocity**: module boundaries rõ giúp ship features nhanh hơn mà không “nợ kiến trúc” tăng theo cấp số nhân.

---

## 2. Scope

### In scope

- **Architecture audit** dựa trên code hiện có: module boundaries, DI wiring, CQRS usage, shared-layer boundaries, server plugins, DB access conventions.
- **Module boundary proposal** cho AI agent platform: module list, ownership, contracts (commands/queries/events), dependency rules.
- **Invariants & failure modes** ở mức requirement: tenant isolation, idempotency/dedup, worker retry safety, DB constraints-first, observability.
- **Rollback & migration risk guidance** ở mức design: khi nào cần DB migration, cách đảm bảo backward-compat.

### Out of scope

- Không rewrite toàn bộ architecture nếu không cần.
- Không thêm dependency lớn nếu chưa có lý do production rõ ràng.
- Không implement phần advanced follow-up nếu roadmap để dành cho ticket sau.
- Không implement modules mới (agent-run, billing, queue, redis…) trong Day 001. Day 001 là design/review deliverable.

---

## 3. Current project context from README

Project hiện tại đang dùng:

- Fastify 5 với route layer mỏng.
- CQRS/DDD/Vertical Slice Architecture.
- REST TypeBox schemas + Swagger.
- GraphQL Mercurius nếu cần expose resolver.
- Awilix dependency injection.
- Postgres.js repositories.
- DBMate migrations/seeds trong `db/`.
- OpenTelemetry trong `src/instrumentation.ts` và CQRS tracing middleware.
- `node:test` cho unit/integration.
- Cucumber cho E2E.
- k6 cho load tests.
- Biome + dependency-cruiser cho code quality và layer boundaries.

### Files likely involved

```txt
src/modules/platform-foundation/
src/shared/cqrs/
src/shared/db/
src/shared/exceptions/
src/server/plugins/
db/migrations/
db/seeds/
tests/
docs/
```

### Current codebase audit (evidence)

#### What exists and is working (today)

- **Module structure**: currently only `src/modules/user/` exists and follows the intended vertical slice layout (commands/queries/database/domain/dtos).
- **CQRS buses**: `queryBus`, `commandBus`, `eventBus` are registered via `src/server/plugins/cqrs.ts` and decorated on the Fastify instance.
- **DI wiring**: `src/server/di/index.ts` registers global deps (logger/db/repositoryBase/buses) then auto-loads module components:
  - singletons: `**/*.{repository,mapper,service,domain}.{js,ts}`
  - handlers: `**/*.{handler,event-handler}.{js,ts}` with `asyncInit: 'init'`
- **Request correlation**: Fastify generates request IDs via `genReqId` (accepts `request-id` header, fallback UUID) and stores `req.id` into `@fastify/request-context`.
- **Global error response**: `src/server/plugins/error-handler.ts` maps Fastify validation + app exceptions into a stable JSON shape with `correlationId`.
- **Health**: `GET /health` exists via `@fastify/under-pressure` in `src/server/index.ts`.
- **Observability baseline**:
  - OTel bootstrapped by `src/instrumentation.ts` (when enabled by env vars).
  - CQRS tracing middleware wraps actions (`src/shared/cqrs/otel-middleware.ts`).

#### What does NOT exist yet (and matters for AI platform)

- No `platform-foundation` module in `src/modules/`.
- No tenant/auth module → cannot enforce `org_id` scoping yet (must be designed now).
- No Redis/BullMQ/worker runtime → async execution semantics must be defined contract-first.
- No explicit idempotency layer / ledger module → must be planned before model/tool/billing work.

#### Architecture risks to call out early

- **Boundary drift** risk: as soon as we add agent runs + tools + billing, direct imports between modules will be tempting; must be banned and enforced by patterns + dependency-cruiser rules.
- **Side effects duplication** risk: without idempotency + DB constraints, retries will create double actions (enqueue twice, double bill, duplicate provider calls).
- **Tenant boundary** risk: without a single “source of truth” for tenant in auth context, developers will pass org IDs in payloads; this is a common leak vector.

### README gaps to verify before coding

Evidence-based answers (repo current state):

- Module `platform-foundation` **chưa tồn tại** trong `src/modules/` (hiện chỉ có `src/modules/user/`).
- Repo đã có convention CQRS đầy đủ trong `src/modules/user/*`:
  - Route/resolver dispatch bus; handler đăng ký qua `init()`; action creators dùng `actionCreatorFactory('<module>')`.
- Repository naming: `src/modules/user/database/user.repository.port.ts` (port interface) + `user.repository.ts` (adapter).
- REST và GraphQL đều đang được bật: routes/resolvers đều autoload từ `src/modules/**` trong `src/server/index.ts`.
- Redis/BullMQ: **chưa được introduce** (không có code match “redis/bullmq” trong `src/`; `docker-compose.yml` chỉ có Postgres + app).

---

## 4. Proposed design

### Problem statement

Chúng ta cần một proposal module boundary cho AI agent platform dựa trên kiến trúc CQRS/DDD hiện có, để đảm bảo:
tenant isolation là default, side effects retry-safe (idempotent/dedup), state explainable để debug production, và cross-module coupling được kiểm soát.
Proposal phải mapping được vào pattern hiện tại (Fastify routes → CQRS handlers → domain/repo; DI via Awilix; OTel tracing middleware).
Day 001 không implement; nó tạo “contract + guardrails” để Day sau implement modules mà không phá kiến trúc.

### Recommended design

- Route layer chỉ validate/format response, không chứa business logic.
- Use case nằm trong command/query handler.
- Domain service giữ invariant/business rule nếu logic đủ phức tạp.
- Repository là nơi duy nhất chứa SQL.
- Cross-module communication dùng CQRS bus/events, không direct import giữa modules.
- Mọi DB write quan trọng phải được bảo vệ bằng constraint/transaction phù hợp.
- Mọi side effect phải có idempotency hoặc cơ chế chống duplicate.

### Alternatives considered

```md
Option A: Simple implementation inside route
Pros:
Cons:
Decision: Usually reject if business logic grows.

Option B: CQRS handler + repository + DB constraint
Pros:
Cons:
Decision: Preferred for production-grade module.

Option C: Defer infrastructure complexity
Pros:
Cons:
Decision: Accept only if ticket risk is low.
```

### Final decision

Chọn “two-layer proposal”:

1) **Audit hiện trạng**: ghi rõ repo đang chạy theo pattern nào, boundaries nào đã đúng, gaps nào là risk cao khi bước vào AI platform.
2) **Boundary proposal cho roadmap**: tách modules theo ownership dữ liệu + side effects, giao tiếp qua CQRS commands/queries/events (không import trực tiếp).

Rationale: repo hiện đã có CQRS buses + DI + repositories + tracing; dùng chúng làm “nền” giảm rework.

---

## 5. Invariants

### Invariant 1: Tenant boundary must be preserved

Why:
Một resource của org này không được đọc/ghi bởi org khác.

How to enforce:
Repository queries phải scope bằng `org_id`; service/handler lấy org từ auth context, không từ body.

What breaks if violated:
Cross-tenant data leak, security incident.

Test required:
Tạo org A/org B, actor org A không thể access resource org B.

### Invariant 2: State/data must remain explainable

Why:
Agent platform cần debug được run/tool/cost/workflow sau khi incident xảy ra.

How to enforce:
Persist enough identifiers, status, timestamps, error code, correlation ID/trace ID where relevant.

What breaks if violated:
Không root cause được production issue.

Test required:
Integration/E2E test verify persisted state.

### Ticket-specific invariants

- **Invariant A (No direct module imports)**: modules không import trực tiếp nhau; cross-module communication phải đi qua CQRS bus (command/query) hoặc event bus.
- **Invariant B (Side effects are idempotent)**: mọi side effect có tiền/đẩy queue/call provider phải có idempotency key hoặc DB constraint/dedup strategy rõ.
- **Invariant C (DB constraints-first)**: invariants quan trọng phải được enforce ở DB (unique/check/FK), không chỉ bằng application checks.
- **Invariant D (Observability consistency)**: mọi command/query/event phải có `correlationId` (đã có middleware decorate) và trace span naming consistent.
- **Invariant E (Tenant context source of truth)**: org/tenant đến từ auth context (tương lai), không lấy từ request body/query cho các mutation/read tenant-scoped.

---

## 6. State model

### Existing or new states

Ticket Day 001 không introduce state machine mới (design/review only).

### Valid transitions

- N/A

### Invalid transitions

- N/A

### Transition ownership

- Route should not mutate state directly.
- State transition should go through handler/domain service/repository method.
- Emit event/log/metric after successful transition if relevant.

### If this ticket does not introduce state

Ghi rõ ticket này không tạo state machine mới, nhưng có thể phụ thuộc vào existing state.

Ticket Day 001 không introduce state machine mới. Deliverable là audit + boundary proposal.
Tuy nhiên proposal này phải chỉ ra các state machines sẽ xuất hiện ở các tickets sau (agent-run lifecycle, tool execution, billing ledger entries)
và ownership của từng state thuộc module nào để tránh “state rơi vào shared”.

---

## 6.1 Proposed module boundary map (roadmap)

Nguyên tắc:

- **Data ownership**: mỗi aggregate/state “thuộc” đúng 1 module.
- **Side effects**: model/tool/provider calls được gom trong modules gateway/execution, không nằm rải rác ở routes.
- **Cross-module**: chỉ dùng CQRS buses/events, không import trực tiếp.

### Recommended modules (initial cut)

- `identity`: users, api keys (authn), principals.
- `tenant`: orgs, memberships, roles (authz), tenant-scoped policies.
- `agent-run`: run lifecycle (create/start/finish/fail), run state machine, run metadata.
- `tool-execution`: tool definitions + execution records (inputs/outputs redacted), retries, timeouts.
- `model-gateway`: normalized interface to model providers (OpenAI/Anthropic/…); handles provider timeouts/errors mapping.
- `billing-ledger`: immutable usage ledger entries, pricing snapshots, idempotency for charges.
- `queue`: queue abstractions + job contracts (later BullMQ adapter); worker execution semantics.
- `platform-foundation`: cross-cutting internal primitives that are NOT business-domain:
  - request context / correlation conventions (already exist)
  - error codes mapping conventions
  - health/readiness policy
  - observability helpers (OTel naming conventions)

Notes:

- “platform-foundation” should NOT own business tables; it owns conventions/helpers only.
- “shared” remains technical cross-cutting only; avoid dropping domain concepts into `src/shared/*`.

### Cross-module contracts (example actions)

Naming: `<module>/<verb>` for commands/queries, `<module>/<event>` for events.

- `identity/*`
  - Command: `identity/create-api-key`
  - Query: `identity/get-principal`
  - Event: `identity/api-key-created`
- `tenant/*`
  - Query: `tenant/get-membership`
  - Event: `tenant/member-added`
- `agent-run/*`
  - Command: `agent-run/create`
  - Command: `agent-run/mark-failed`
  - Query: `agent-run/get`
  - Event: `agent-run/created`
  - Event: `agent-run/finished`
- `tool-execution/*`
  - Command: `tool-execution/enqueue`
  - Event: `tool-execution/enqueued`
  - Event: `tool-execution/finished`
- `billing-ledger/*`
  - Command: `billing-ledger/record-usage`
  - Query: `billing-ledger/get-balance`
  - Event: `billing-ledger/usage-recorded`

### Anti-dependencies (hard rules)

- `agent-run` must NOT import `billing-ledger` directly (use commands/events).
- `tool-execution` must NOT import `model-gateway` directly if executed by worker; call via command to maintain retry semantics.
- `tenant` is upstream for scoping; no module should accept `org_id` from request payload for tenant-scoped operations.

---

## 7. Failure modes and edge cases

### Edge cases from roadmap

- **Cross-tenant reads/writes** do missing org scoping (most common early bug).
- **Retry duplicates**: API retries or worker retries cause duplicate enqueue / duplicate provider calls / double billing.
- **Out-of-order events**: event emitted before DB commit (or after partial failure) → consumers see impossible state.
- **Long-running run**: partial progress persisted; worker crash mid-step must be recoverable.
- **Provider timeout**: model/tool call times out but still executes remotely; retry may double-execute.
- **Schema drift during rollout**: old code + new code run simultaneously during migration; contracts must be backward-compatible.
- **High-cardinality observability**: metrics/spans labeled with `run_id`/`user_id` explode cardinality and cost.

### Failure mode template

```md
### Failure mode: <name>

Cause:
Impact:
Detection:
Mitigation:
Test:
```

### Required failure modes to consider

- DB query/transaction fails.
- Validation fails.
- Permission denied.
- Tenant mismatch.
- Duplicate request.
- Worker crashes midway, if worker is involved.
- Redis/BullMQ unavailable, if queue is involved.
- External API/model/tool timeout, if involved.
- Migration partially applied, if DB change is risky.
- Observability missing, making incident hard to debug.

---

## 8. Database design

### Roadmap DB notes

Day 001 không tạo bảng/migration mới. Tuy nhiên boundary proposal phải “constraints-first” cho các tickets sau:

- Mọi aggregate tenant-scoped phải có `org_id` (FK) và composite uniqueness theo org.
- Mọi idempotency/dedup phải có DB-level uniqueness để bảo vệ retry (không rely vào app-only).
- Ledger/billing phải immutable (append-only) và có constraints để tránh double charge.

### DBMate migration file

```txt
db/migrations/<timestamp>_<short_description>.sql
```

### Constraints to consider

- Primary key.
- Foreign key.
- `org_id` foreign key where tenant-scoped.
- Unique constraints to protect invariants.
- Check constraints for enum-like statuses.
- Compound indexes for tenant-scoped queries.

### Index strategy

For every index, explain:

```md
Index:
Used by:
Why:
What breaks at scale without it:
```

### Migration risk

- Is this backward-compatible?
- Does it touch a large table?
- Does it need backfill?
- Can old and new code run simultaneously?
- What is rollback plan?

---

## 9. API design

### Roadmap API notes

Day 001 không expose REST/GraphQL endpoint mới. API design checklist bên dưới là guideline cho các modules sau (agent-run, billing, tool execution).

### Route checklist

- REST route under `/api/v1/...`.
- TypeBox request schema.
- TypeBox response schema.
- Stable error codes.
- Thin route handler dispatches CQRS command/query.
- GraphQL resolver only if product needs GraphQL access.

### Error codes to define

```txt
VALIDATION_FAILED
AUTH_REQUIRED
PERMISSION_DENIED
TENANT_ACCESS_DENIED
RESOURCE_NOT_FOUND
CONFLICT
INTERNAL_ERROR
```

Add ticket-specific errors as needed.

### Idempotency behavior

If endpoint creates side effects, define:

- Is `Idempotency-Key` required?
- Scope: org/user/API key?
- Same key + same body behavior.
- Same key + different body behavior.
- In-progress behavior.
- Retryable/non-retryable errors.

---

## 10. Happy path

Happy path của Day 001 (design/review deliverable):

```txt
1. Inspect repo structure and validate what exists (modules/DI/CQRS/plugins/db/otel).
2. Identify production risks caused by unclear boundaries (tenant leak, retry duplicates, observability drift).
3. Propose module boundary map with data ownership + anti-dependencies.
4. Define cross-module contracts (commands/queries/events) and naming conventions.
5. Define invariants that future tickets must satisfy (tenant isolation, idempotency, constraints-first, explainable state).
6. Define required failure modes and test strategy (including architecture checks).
7. Produce a single source of truth design doc (this file) for review.
8. Use this doc as the gate for Day 002+ implementation tickets.
```

Example format:

```txt
1. Client calls API.
2. Route validates TypeBox schema.
3. Route dispatches CQRS command/query.
4. Handler loads tenant/principal context.
5. Handler checks permission.
6. Handler calls repository/domain service.
7. DB transaction persists state.
8. Event/log/metric/trace emitted.
9. Response returned.
```

For every step, explain why it exists.

---

## 11. Failure path

Add concrete paths:

```md
### Failure path 1: Validation failed

Expected:
Implementation:
Why:
Test:
Logs:
Metrics:
```

Required if relevant:

- Resource not found.
- Permission denied.
- Tenant access denied.
- DB conflict.
- Duplicate idempotency key.
- Queue enqueue failed.
- Worker retry exhausted.
- Model/tool output invalid.
- External timeout.

---

## 12. Tests

### Roadmap testing notes

Day 001 tests are mostly **architecture regression checks** (not runtime):

- **dependency-cruiser rules**: enforce “no cross-module imports”, “no handlers importing db adapters”, “inward dependency flow”.
- **biome + tsc**: already wired via `pnpm check` (baseline).

Runtime tests will land in subsequent tickets when modules are implemented.

### Unit tests

- Domain invariant.
- Error mapping.
- Pure service logic.

### Integration tests

- Repository SQL behavior.
- DB constraints.
- Handler with real DB if test setup supports it.

### E2E tests

- REST route happy path.
- REST route failure path.
- Cucumber scenario if API behavior changes.

### Concurrency/idempotency tests

Required for high-risk tickets:

- 10–50 concurrent requests.
- Duplicate queue job.
- Two workers racing.
- Double approval click.
- Retry after timeout.
- Unique constraint conflict.

### Load tests

If ticket touches hot path:

- Add or update k6 script.

---

## 13. Logging

### Required structured logs

```json
{
  "event": "<ticket_event_name>",
  "correlation_id": "...",
  "org_id": "...",
  "user_id": "...",
  "resource_id": "...",
  "duration_ms": 123
}
```

### Redaction

Do not log:

- Authorization header.
- Raw API key.
- Secrets.
- Full prompt containing PII.
- Tool secret headers.
- Raw external credentials.

### Ticket-specific logs

This is a design ticket (no runtime logging changes required). For future module implementations, standardize event-like log names:

- `arch.boundary.proposal.applied` (info) — when a new module boundary rule is introduced/updated.
- `cqrs.action.executed` (debug/info) — emitted by CQRS middleware (already has tracing + execution time middleware).
- `security.tenant_access_denied` (warn) — when tenant mismatch is detected.
- `idempotency.conflict` (info/warn) — duplicate idempotency key detected (future).

---

## 14. Metrics

### Roadmap observability notes

Current state:

- Tracing exists (OTel + CQRS middleware). Metrics are not explicitly defined/implemented as a first-class module yet.

Roadmap guidance:

- Prefer low-cardinality counters/histograms for: runs created/finished/failed, tool calls, model calls, billing ledger writes.
- Never label by `run_id`, `user_id`, prompts, or error messages.

### Suggested metrics

```txt
<module>_<operation>_total{status}
<module>_<operation>_duration_ms
<module>_<operation>_failed_total{reason}
```

### Label rules

Avoid high-cardinality labels:

- No `user_id`.
- No `run_id`.
- No email.
- No API key.
- No raw prompt hash unless carefully bounded.

---

## 15. Tracing

### Suggested spans

```txt
platform-foundation.handler
platform-foundation.repository.query
platform-foundation.domain.validate
```

If AI/model/tool involved:

```txt
gen_ai.model.call
agent.tool.call
agent.run.step
```

### Attributes

Include:

- `correlation_id`
- bounded operation names
- status/error code
- provider/model names if not sensitive

Do not include:

- secrets
- raw prompts
- PII
- raw API keys

---

## 16. Security review

### Roadmap security notes

Security concerns that must be “designed in” before implementing AI platform modules:

- **Tenant isolation by default**: every read/write must be scoped; never accept `org_id` from request payload for tenant-scoped resources.
- **Principal source of truth**: actions must derive principal/org from auth context; make this a required dependency for handlers.
- **Secret redaction**: never log Authorization/API keys/provider tokens; ensure redaction stays on even as new headers are added.
- **Prompt/PII handling**: prompts/tool inputs can contain PII; treat as sensitive and store/log only with explicit policy + redaction.
- **Supply-chain**: keep dependencies minimal; avoid adding heavy frameworks for queues/AI until contracts and failure modes are defined.

### Tenant isolation

Có leak tenant không?

Answer:
Hiện tại **chưa có tenant isolation** vì codebase mới có module `user` và không có `org_id` concept.
Đây là acceptable cho boilerplate, nhưng là **high-risk gap** trước khi implement agent platform.

Evidence:
- `src/modules/user/*` không có `org_id` trong domain/repository.
- `src/server/*` không có auth plugin; không có principal/tenant context.

### Auth/RBAC

Ai được gọi API/use case này?

Permission:
Hiện chưa có auth/RBAC layer. Mọi route hiện tại (nếu có) sẽ dựa vào “public API” assumption của boilerplate.
Roadmap modules phải introduce `identity` + `tenant` trước (hoặc song song) để enforce authn/authz.

### Input validation

Input nào không đáng tin?

Answer:
HTTP request payloads/params/headers là untrusted. Repo đã dùng TypeBox schemas cho routes/resolvers, và global error handler maps validation errors to stable response.

### Secret handling

Có secret nào đi qua flow này không?

Answer:
Hiện có Authorization header redaction (`headers.authorization`). Khi introduce API keys/provider tokens, cần mở rộng redaction policy và tránh log raw prompts/tool outputs.

### AI/model/tool risk

Nếu model/tool output rác hoặc malicious thì sao?

Answer:
Chưa có AI/tool modules. Proposal yêu cầu “model-gateway/tool-execution” phải:
validate outputs, bound payload sizes, store only sanitized metadata by default, and never execute tool instructions that can escalate privileges without policy checks.

---

## 17. Scalability and performance review

### Roadmap scalability notes

Scalability concerns for the proposed boundaries:

- **Queue/worker isolation**: worker concurrency must be bounded; job dedup/idempotency must exist before scale-out.
- **DB hot paths**: agent-run state updates and billing ledger writes will become hot; use append-only ledger + indexes scoped by `org_id`.
- **Observability cost**: tracing every tool/model call is valuable but must avoid high-cardinality attributes.
- **Payload growth**: prompts/tool I/O can be large; store references and bounded summaries, not full raw payloads by default.

### Questions

- Nếu 10x traffic thì bottleneck ở đâu?
- Query hot nhất là gì?
- Index nào phục vụ query đó?
- Có cần pagination không?
- Có Redis hot key không?
- Có DB hot row không?
- Worker concurrency bao nhiêu là an toàn?
- Payload JSONB có thể phình không?
- p95 latency target là gì?

---

## 18. Refactoring tasks

### Must do before this ticket

- None. Day 001 is documentation/design only.

### Can do during this ticket

- Keep as design-only. No refactors required to ship this ticket.

### Follow-up refactor

- Add dependency-cruiser rules to mechanically enforce “no cross-module imports” and “no handlers importing db adapters directly”.
- Introduce `identity` + `tenant` modules before any tenant-scoped business data modules.

---

## 19. Technical debt

### Debt 1: No tenant/auth foundation yet

Why accepted now:
Repo is still boilerplate stage (only `user` module). Introducing auth/tenant too early without product decisions could churn.

Risk:
High. Any early feature implemented without tenant/auth boundaries risks rewrite and/or security incidents.

How to pay down later:
Implement `identity` + `tenant` as the first “real” platform modules and make them required deps for every tenant-scoped handler.

When it becomes urgent:
Immediately before shipping any feature that stores tenant-scoped data or performs billable side effects (model/tool calls, billing ledger).

---

## 20. Staff Engineer self-review

### Có leak tenant không?

Answer:
Not today (no tenant concept implemented), but **the current state is insufficient** for an AI platform. Treat as a blocker for production features.

Evidence:
No `org_id` in domain models/repositories; no auth plugin/context.

Remaining risk:
Very high once new modules are added unless we enforce tenant boundary contracts first.

### Retry có duplicate side effect không?

Answer:
Currently the only demonstrated side effect is DB insert + event emit in `create-user`. There is no idempotency layer, so retries can duplicate unless protected by DB constraints.

Evidence:
`create-user.handler.ts` inserts then emits an event; repository insert relies on DB unique constraint behavior (if present) and maps `23505` to Conflict.

Remaining risk:
High for future queue/model/billing side effects. Must design idempotency + dedup before introducing workers/providers.

### Nếu worker crash ở đây thì sao?

Answer:
No worker system exists yet. For future: define “step state persisted before side effect” and “resume/retry semantics” per module.

Evidence:
No Redis/BullMQ/worker code in `src/`.

Remaining risk:
High once workers exist. Must be addressed by `queue` + `agent-run` state design.

### Nếu Redis down thì sao?

Answer:
Redis is not introduced yet. Proposed design: `/ready` should fail closed when Redis is critical; jobs should degrade safely with backoff and explicit error codes.

Evidence:
No Redis code; `docker-compose.yml` includes Postgres + app only.

Remaining risk:
Medium now, high later when queue is introduced.

### Nếu model trả output rác thì sao?

Answer:
No model integration exists yet. Proposed boundary enforces a `model-gateway` module that validates/normalizes provider responses and limits payload sizes.

Evidence:
No `gen_ai.*` or provider SDK usage in repo; only OTel scaffolding exists.

Remaining risk:
High once model/tool calls start. Must be addressed by strict validation + policy checks + redaction.

### Nếu customer hỏi vì sao bị charge, mình chứng minh được không?

Answer:
Not today. There is no billing ledger. The proposal requires an immutable `billing-ledger` module with idempotent writes and correlation IDs for explainability.

Evidence:
No billing tables/modules; only Postgres.js + DBMate scaffolding.

Remaining risk:
High once billing is introduced without ledger-first design.

---

## 21. Implementation order

Suggested order:

1. Write/update mini design in this file.
2. Create DBMate migration if needed.
3. Add domain types/errors.
4. Add repository port.
5. Add repository implementation with SQL.
6. Add command/query schema.
7. Add command/query handler.
8. Add REST route and optional GraphQL resolver.
9. Register module/handlers in DI.
10. Add unit tests.
11. Add integration tests.
12. Add E2E tests.
13. Add concurrency/idempotency tests if relevant.
14. Add logs/metrics/traces.
15. Run `pnpm check`.
16. Run `pnpm test`.
17. Run `pnpm test:e2e` if API behavior changed.
18. Update docs/ADR/runbook if needed.

---

## 22. Suggested commit breakdown

```txt
commit 1: docs: add design notes for day 001
commit 2: db: add migration and constraints for day 001
commit 3: feat: add domain and repository layer for day 001
commit 4: feat: add cqrs handler and api route for day 001
commit 5: test: add happy and failure path tests for day 001
commit 6: test: add concurrency or regression tests for day 001
commit 7: obs: add logs metrics traces for day 001
commit 8: docs: update adr/runbook for day 001
```

---

## 23. Code review checklist

- [ ] Route handler stays thin.
- [ ] CQRS command/query handler owns use case.
- [ ] SQL lives in repository.
- [ ] Tenant isolation is enforced.
- [ ] DB constraints protect core invariants.
- [ ] Migration is production-safe.
- [ ] API schema is TypeBox-based.
- [ ] Error codes are stable.
- [ ] Side effects are idempotent or guarded.
- [ ] Failure paths are tested.
- [ ] Concurrency is tested if relevant.
- [ ] Logs include correlation/resource IDs.
- [ ] Metrics avoid high-cardinality labels.
- [ ] Traces do not contain secrets/prompts/PII.
- [ ] README/docs/ADR updated if needed.

---

## 24. Definition of Done

- [ ] Mini design completed.
- [ ] Invariants documented.
- [ ] State/failure modes documented.
- [ ] DBMate migration added if needed.
- [ ] SQL constraints/indexes added if needed.
- [ ] TypeBox schema added if API changed.
- [ ] CQRS handler implemented.
- [ ] Repository port/adapter implemented if persistence is needed.
- [ ] REST route added if API changed.
- [ ] GraphQL resolver added if required.
- [ ] Happy path implemented.
- [ ] Failure paths implemented.
- [ ] Concurrency/idempotency tests added if relevant.
- [ ] Structured logs added.
- [ ] Metrics added.
- [ ] Trace spans added.
- [ ] Security review completed.
- [ ] Scalability review completed.
- [ ] Staff self-review completed.
- [ ] `pnpm check` passes.
- [ ] `pnpm test` passes.
- [ ] `pnpm test:e2e` passes if API changed.
- [ ] Docs updated if needed.

---

## 25. Original roadmap excerpt

```md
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
```
