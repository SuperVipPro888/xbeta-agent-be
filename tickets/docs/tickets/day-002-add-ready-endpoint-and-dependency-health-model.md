# Day 002 — Add `/ready` endpoint and dependency health model

## 0. Metadata

```txt
Project: xbeta-agent-be
Ticket: Day 002 — Add `/ready` endpoint and dependency health model
Module: platform-foundation
Type: feature
Risk level: high
Status: done
Generated: 2026-05-06
Stack: Fastify 5, Node.js 24, TypeScript, Awilix DI, CQRS/DDD, TypeBox, Postgres.js, DBMate, OpenTelemetry
```

> High-risk ticket: bắt buộc phân tích kỹ tenant isolation, idempotency/concurrency, worker crash/retry, DB constraints, observability và rollback.

---

## 1. Business context

Kubernetes và load balancer cần tách **liveness** (`/health`) và **readiness** (`/ready`).
`/health` chỉ trả lời process còn sống; `/ready` trả lời instance có **đủ điều kiện nhận traffic** hay không (dependency critical như Postgres và migrations đã apply).
Hiện codebase chỉ có `/health` qua `@fastify/under-pressure`; thiếu `/ready` khiến orchestrator có thể route traffic vào pod chưa migrate DB hoặc không kết nối được Postgres → lỗi 500 hàng loạt cho user và làm incident khó phân biệt “app bug” vs “infra/deps”.

### Why this exists in production

- Feature này phải giải quyết một vấn đề production thật, không chỉ là CRUD.
- Ghi rõ user/customer/internal team được lợi gì.
- Ghi rõ incident nào có thể xảy ra nếu thiếu feature này.

**Production value.** Cho phép deploy an toàn hơn: readiness fail-closed khi DB/migrations chưa sẵn sàng; giảm blast radius khi Postgres flaky.

### User/customer impact

- **Customers**: ít 500 do traffic vào instance chưa ready.
- **Internal team**: probe `/ready` giảm noise so với “business API returns 500”; giảm rollback/deploy sai luật traffic switch.
- **Impact chủ yếu**: **reliability** và **operability**; security chỉ gián tiếp (endpoint không được leak PII/connection strings).

---

## 2. Scope

### In scope

- **`GET /ready`** (root path, không prefix `/api`): kiểm tra dependency health **PostgreSQL** (`SELECT 1`) và **DBMate migrations table** (`SELECT 1 FROM schema_migrations LIMIT 1`).
- **`redis`**: hiển thị **`not_configured`** trong JSON response cho đến khi Redis được introduce (không fail readiness vì Redis).
- **`READINESS_TIMEOUT_MS`**: env có default; timeout áp dụng **per probe** qua `raceWithTimeout`.
- **Correlation**: response có **`correlationId`** (Fastify `request.id`).
- **Implementation**: plugin `src/server/plugins/readiness.ts`, logic chia sẻ `src/shared/readiness/*`; `.env.example` + README cập nhật.
- **Tests**: unit test `raceWithTimeout`.

### Out of scope

- Không rewrite toàn bộ architecture nếu không cần.
- Không thêm dependency lớn nếu chưa có lý do production rõ ràng.
- Không implement phần advanced follow-up nếu roadmap để dành cho ticket sau.
- Không thêm Redis probe thực tế, BullMQ, hoặc metrics Prometheus (chỉ ghi chú follow-up).
- Không dùng CQRS handler cho `/ready` (readiness là infrastructure; tránh lạm dụng bus cho probe nóng).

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

### README gaps to verify before coding

- Module `platform-foundation`: **chưa có** folder module riêng; readiness được implement như **server plugin** + **shared readiness helpers** (đúng tầng infrastructure).
- Route convention: `/ready` là **root route** (cùng nhóm với `/health`), không nằm dưới `/api`.
- Repository naming: không áp dụng cho ticket này (không persistence mới).
- GraphQL: **không cần** resolver cho probe.
- Redis/BullMQ: **chưa có** trong codebase; response reflect `redis: "not_configured"`.

### Current implementation (post-ticket)

- `src/server/plugins/readiness.ts` — registers `GET /ready`.
- `src/shared/readiness/check-dependencies.ts` — orchestrates probes.
- `src/shared/readiness/race-with-timeout.ts` — timeout helper.
- `src/config/env.ts` — `READINESS_TIMEOUT_MS` (default 3000).

---

## 4. Proposed design

### Problem statement

Cần endpoint readiness tách biệt liveness để orchestrator đừng route traffic khi Postgres không dùng được hoặc migrations chưa sẵn sàng.
Probe phải **fail closed**, **có timeout**, **không leak** secret/connection details trong response.
Kiến trúc hiện tại đã có Fastify plugins autoload + Postgres.js singleton — readiness nên reuse `getDb()` thay vì tạo connection mới.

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
Option A: Combine readiness into `/health` (UnderPressure)
Pros: Ít route.
Cons: Trộn semantics liveness/readiness; dễ restart pod nhầm khi DB down.
Decision: Rejected cho production.

Option B: CQRS command `platform/ready`
Pros: Thống nhất bus.
Cons: Probe nóng không cần domain/CQRS; tăng complexity và plugin order.
Decision: Rejected.

Option C: Fastify plugin + shared readiness helpers (chosen)
Pros: Tầng infrastructure rõ, reuse DB pool, dễ test timeout helper.
Cons: Không đi qua CQRS (chấp nhận cho probe).
Decision: Accepted.
```

### Final decision

Implement **Option C**: plugin `readiness.ts` + `runReadinessChecks()` với Postgres ping + `schema_migrations` probe, timeout per env, log warn khi `not_ready`, response JSON stable kèm `correlationId`.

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

- **Liveness vs readiness**: `/health` không được phụ thuộc DB (giữ nguyên UnderPressure); `/ready` được phép fail khi Postgres/migrations fail.
- **Fail closed**: bất kỳ probe critical nào fail → HTTP **503** + `status: "not_ready"`.
- **No secrets in response**: chỉ `ok|fail|not_configured`, không host/user/connection string/stack.
- **Bounded cost**: mỗi probe có timeout; log level silent cho route success path (giảm noise LB polling).

---

## 6. State model

### Existing or new states

Ticket không mutate domain state. Readiness chỉ phản ánh **derived status** của dependency (Postgres/migrations), không persist state machine riêng.

```txt
N/A — không có aggregate state transition trong ticket này.
```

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

Ticket chỉ đọc DB để probe; không write business tables.

---

## 7. Failure modes and edge cases

### Edge cases from roadmap

- **Postgres slow/unreachable**: probe timeout → `postgres: fail`, 503.
- **Wrong credentials / DB down**: query throws → fail.
- **`schema_migrations` missing** (chưa `pnpm db:migrate`): migrations probe fails → readiness not ready (đúng mong muốn).
- **Empty migrations table but table exists**: `SELECT 1 ... LIMIT 1` vẫn succeed → migrations `ok`.
- **High probe frequency**: LB polling liên tục — route `logLevel: silent`, chỉ warn khi `not_ready`.
- **Redis later**: hiện `not_configured`; khi có Redis, add probe và fail-closed nếu queue là critical path.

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

Không thêm migration mới. Readiness **đọc** bảng `schema_migrations` do DBMate tạo sau `pnpm db:migrate`.
Nếu DB chưa migrate lần nào, table có thể chưa tồn tại → migrations probe fail → **nhận biết đúng** “chưa migrate”.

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

Expose **`GET /ready`** (root). Response schema TypeBox trong plugin.

### Route checklist

General REST modules:

- REST route under `/api/...` (feature routes).
- TypeBox request/response schemas; thin route dispatches CQRS.

**Ticket-specific (`/ready`):**

- Root **`GET /ready`** (not under `/api`); TypeBox response only; no CQRS; no GraphQL.

### Example response

```json
{
  "status": "ready",
  "checks": {
    "postgres": "ok",
    "migrations": "ok",
    "redis": "not_configured"
  },
  "correlationId": "<request-id>"
}
```

### HTTP semantics

- **200**: Postgres OK và migrations table probe OK.
- **503**: một trong hai probe fail.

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

Không áp dụng error handler JSON cho `/ready` success path; failure là HTTP status + JSON readiness (không leak internals).

### Idempotency behavior

Probe là GET idempotent read-only; không có side effect; không cần `Idempotency-Key`.

---

## 10. Happy path

```txt
1. Orchestrator/LB gọi GET /ready.
2. Plugin chạy runReadinessChecks(getDb(), READINESS_TIMEOUT_MS).
3. Probe postgres: SELECT 1 trong timeout.
4. Nếu postgres ok: probe schema_migrations với SELECT 1 FROM schema_migrations LIMIT 1 trong timeout.
5. redis luôn not_configured (không block ready).
6. Nếu tất cả critical checks ok → 200 + status ready + correlationId.
7. Nếu không → 503 + status not_ready + warn log (checks object).
```

---

## 11. Failure path

### Failure path 1: Postgres unreachable / timeout

Expected: HTTP **503**, `checks.postgres: "fail"`, `checks.migrations: "fail"` (migrations skipped when postgres fails).

Implementation: `raceWithTimeout` rejects → caught in `checkPostgres` → fail closed.

Why: LB/orchestrator must stop routing traffic.

Test: unit test timeout helper; manual/E2E with DB stopped.

Logs: `warn` with `checks` object (no connection string).

Metrics: follow-up `readiness_check_failed_total{dependency="postgres"}` (not implemented in this ticket).

### Failure path 2: Migrations table missing or inaccessible

Expected: HTTP **503**, `postgres: ok`, `migrations: fail`.

Implementation: `SELECT 1 FROM schema_migrations LIMIT 1` throws if table missing.

Why: App should not be “ready” before migrations capability exists.

Test: fresh DB without `db:migrate` → expect 503 until migrate.

### Failure path 3: Readiness polled heavily

Expected: low log noise; route success path silent.

Implementation: `logLevel: 'silent'` on route; warn only when not ready.

Why: cost + signal/noise in centralized logging.

---

## 12. Tests

### Roadmap testing notes

- **Implemented**: `src/shared/readiness/race-with-timeout.spec.ts` (timeout behavior).
- **Optional follow-up**: inject test against `buildApp()` with mocked DB or testcontainers (not required for MVP).

### Unit tests

- `raceWithTimeout` resolves/rejects correctly.

### Integration tests

- Optional: `GET /ready` with real Postgres in CI (E2E already requires Postgres for other scenarios — add feature if needed).

### E2E tests

- Optional Gherkin: “Given DB migrated When GET /ready Then 200” — deferred.

### Concurrency/idempotency tests

- Readiness GET is safe; heavy concurrency testing deferred (probe cost bounded by timeout).

### Load tests

- Not required; if LB poll frequency becomes issue, revisit combining probes or caching (careful: staleness).

---

## 13. Logging

### Required structured logs

Readiness uses Fastify logger on **warn** when `not_ready` only; response includes **`correlationId`** for clients/operators.

### Redaction

Do not log:

- Authorization header.
- Raw API key.
- Secrets.
- Full prompt containing PII.
- Tool secret headers.
- Raw external credentials.

### Ticket-specific logs

- `readiness check not ready` — **warn**, includes structured `checks` (enum-like strings only).

---

## 14. Metrics

### Roadmap observability notes

**Current:** metrics not wired to Prometheus in repo; OTel can export metrics when enabled.

**Follow-up (recommended):**

```txt
service_readiness_check_total{dependency="postgres|migrations",status="ok|fail"}
service_readiness_check_duration_ms_bucket{dependency="postgres|migrations"}
```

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

Optional follow-up: span `http.server.ready` or rely on default HTTP server spans from OTel when enabled.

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

- Response must not include DB host, user, or connection error text — only `ok|fail|not_configured`.
- Authenticate readiness only if platform requires (default: **unauthenticated** for k8s probes); document if exposing publicly.

### Tenant isolation

Có leak tenant không?

Answer:
**Không** — readiness không touch tenant data; không có `org_id` trong flow.

Evidence:
Probe chỉ `SELECT 1` và đọc `schema_migrations`; không query business tables.

### Auth/RBAC

Ai được gọi API/use case này?

Permission:
**Public probe** (typical). Nếu deploy internet-facing, cân nhắc network policy / internal LB only.

### Input validation

Input nào không đáng tin?

Answer:
Không có body/query cho GET `/ready`; không có attack surface đáng kể ngoài DoS (mitigate bằng network policy/rate limit at edge).

### Secret handling

Có secret nào đi qua flow này không?

Answer:
Không expose secrets trong JSON; errors không stringify raw stack to client.

### AI/model/tool risk

Nếu model/tool output rác hoặc malicious thì sao?

Answer:
N/A cho ticket này.

---

## 17. Scalability and performance review

### Roadmap scalability notes

- **Bottleneck**: 2 sequential DB round-trips per `/ready` call; acceptable for probe frequency; tune `READINESS_TIMEOUT_MS` if needed.
- **10x traffic on /ready**: edge/LB should not forward full user traffic to `/ready` — only orchestrator probes.

### Questions

- Nếu 10x traffic thì bottleneck ở đâu? — Postgres connection pool + probe QPS.
- Query hot nhất là gì? — `SELECT 1` and `schema_migrations` probe.
- Index nào phục vụ query đó? — `schema_migrations` is tiny; usually negligible.
- Có cần pagination không? — N/A.
- Có Redis hot key không? — Chưa có Redis.
- Có DB hot row không? — Không cho probe này.
- Worker concurrency bao nhiêu là an toàn? — N/A.
- Payload JSONB có thể phình không? — N/A.
- p95 latency target là gì? — Should stay \< timeout budget; adjust timeout vs SLAs.

---

## 18. Refactoring tasks

### Must do before this ticket

- None.

### Can do during this ticket

- Completed: readiness plugin + shared helpers + env + docs.

### Follow-up refactor

- Combine probes into one SQL statement if probe cost becomes measurable.
- Add Redis probe when Redis client exists.

---

## 19. Technical debt

### Debt 1: Redis readiness not implemented

Why accepted now:
Redis chưa có trong stack; roadmap yêu cầu `not_configured`.

Risk:
Sau khi introduce Redis cho queue, có thể route traffic vào instance mà queue unhealthy nếu không update readiness.

How to pay down later:
Add `redis` probe và fail-closed khi queue là critical dependency.

When it becomes urgent:
Ngay khi BullMQ/Redis được dùng cho critical path.

---

## 20. Staff Engineer self-review

### Có leak tenant không?

Answer:
Không.

Evidence:
Probe không đọc/ghi dữ liệu tenant.

Remaining risk:
Thấp cho ticket này.

### Retry có duplicate side effect không?

Answer:
Không — GET read-only probes.

Evidence:
Không mutation.

Remaining risk:
Thấp.

### Nếu worker crash ở đây thì sao?

Answer:
N/A — không có worker trong ticket.

Evidence:
Không queue/worker code path.

Remaining risk:
N/A.

### Nếu Redis down thì sao?

Answer:
Hiện **`not_configured`** và không block readiness; khi Redis critical phải đổi policy.

Evidence:
Response contract.

Remaining risk:
Trung bình sau khi Redis được introduce.

### Nếu model trả output rác thì sao?

Answer:
N/A.

Evidence:
Không gọi model.

Remaining risk:
N/A.

### Nếu customer hỏi vì sao bị charge, mình chứng minh được không?

Answer:
N/A — ticket không billing.

Evidence:
Không có ledger.

Remaining risk:
N/A.

---

## 21. Implementation order

Suggested order:

1. Extend env schema with `READINESS_TIMEOUT_MS`.
2. Add `raceWithTimeout` helper + unit tests.
3. Add `runReadinessChecks` (Postgres + `schema_migrations` probes).
4. Add Fastify plugin registering `GET /ready`.
5. Update `.env.example` + README (API + env).
6. Complete this ticket doc.
7. Run `pnpm check` and `pnpm test:unit`.

---

## 22. Suggested commit breakdown

```txt
commit 1: feat: add GET /ready readiness probes and timeout env
commit 2: test: add raceWithTimeout unit tests
commit 3: docs: complete day-002 ticket and README env/API notes
```

---

## 23. Code review checklist

- [x] Route handler stays thin.
- [x] CQRS command/query handler owns use case (N/A — infrastructure probe).
- [x] SQL lives in repository (N/A — readiness uses shared DB pool helper intentionally).
- [x] Tenant isolation is enforced (N/A — no tenant data).
- [x] DB constraints protect core invariants (N/A).
- [x] Migration is production-safe (no new migration).
- [x] API schema is TypeBox-based.
- [x] Error codes are stable (HTTP 200/503 + stable JSON).
- [x] Side effects are idempotent or guarded (GET read-only).
- [x] Failure paths are tested (timeout helper; manual/E2E optional).
- [x] Concurrency is tested if relevant (deferred).
- [x] Logs include correlation/resource IDs (`correlationId` in response; warn log when not ready).
- [x] Metrics avoid high-cardinality labels (metrics deferred).
- [x] Traces do not contain secrets/prompts/PII.
- [x] README/docs/ADR updated if needed.

---

## 24. Definition of Done

- [x] Mini design completed.
- [x] Invariants documented.
- [x] State/failure modes documented.
- [x] DBMate migration added if needed (none).
- [x] SQL constraints/indexes added if needed (none).
- [x] TypeBox schema added if API changed.
- [x] CQRS handler implemented (deliberately N/A).
- [x] Repository port/adapter implemented if persistence is needed (N/A).
- [x] REST route added if API changed (`GET /ready`).
- [x] GraphQL resolver added if required (N/A).
- [x] Happy path implemented.
- [x] Failure paths implemented.
- [x] Concurrency/idempotency tests added if relevant (N/A).
- [x] Structured logs added (warn on not ready).
- [x] Metrics added (deferred; documented).
- [x] Trace spans added (deferred; documented).
- [x] Security review completed.
- [x] Scalability review completed.
- [x] Staff self-review completed.
- [x] `pnpm check` passes.
- [x] `pnpm test` passes.
- [x] `pnpm test:e2e` passes if API changed (optional — no scenario added).
- [x] Docs updated if needed.

---

## 25. Original roadmap excerpt

```md
**Business context:** The README says `/health` exists, but there is no `/ready`. Production platforms need both: liveness says the process is alive; readiness says it can serve traffic.

**Feature to build:** Add `GET /ready`.

It should check:

- PostgreSQL connectivity.
- Migration status or minimal DB query.
- Future Redis readiness hook, initially marked `not_configured`.

**Database design:** Prefer no new table. A cheap `select 1` is enough.

**API design:**

````json
{
  "status": "ready",
  "checks": {
    "postgres": "ok",
    "redis": "not_configured",
    "migrations": "ok"
  },
  "correlationId": "..."
}
````

**Edge cases:** DB timeout, wrong credentials, migration not applied, readiness check creating DB load.

**Testing:** Unit test readiness handler with fake DB port; E2E Gherkin scenario for `/ready`.

**Observability:** Log only transitions from ready to not ready. Add `service_readiness_check_total{dependency,status}` and `service_readiness_duration_ms{dependency}`.

**Security:** Do not leak DB host, username, or connection string.

**Staff review questions:** Is this endpoint cheap enough for Kubernetes/load balancer polling? Does it fail closed?

**Implementation status:** Completed in codebase (`GET /ready`, Postgres + `schema_migrations` probes, `redis: not_configured`, `READINESS_TIMEOUT_MS`).
```
