# Day 060 — Final Incident + Architecture Review

## 0. Metadata

```txt
Project: xbeta-agent-be
Ticket: Day 060 — Final Incident + Architecture Review
Module: production-hardening
Type: incident / hardening
Risk level: high
Status: todo
Generated: 2026-05-06
Stack: Fastify 5, Node.js 24, TypeScript, Awilix DI, CQRS/DDD, TypeBox, Postgres.js, DBMate, OpenTelemetry
```

> High-risk ticket: bắt buộc phân tích kỹ tenant isolation, idempotency/concurrency, worker crash/retry, DB constraints, observability và rollback.

---

## 1. Business context

TODO: Viết business context dựa trên roadmap và tình trạng code hiện tại.

### Why this exists in production

- Feature này phải giải quyết một vấn đề production thật, không chỉ là CRUD.
- Ghi rõ user/customer/internal team được lợi gì.
- Ghi rõ incident nào có thể xảy ra nếu thiếu feature này.

### User/customer impact

- TODO: Ai bị ảnh hưởng nếu không có ticket này?
- TODO: Impact là reliability, security, cost, latency, usability hay operability?

---

## 2. Scope

### In scope

- TODO: Liệt kê chức năng cụ thể sẽ build trong ticket này.

### Out of scope

- Không rewrite toàn bộ architecture nếu không cần.
- Không thêm dependency lớn nếu chưa có lý do production rõ ràng.
- Không implement phần advanced follow-up nếu roadmap để dành cho ticket sau.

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
src/modules/production-hardening/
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

- Module `production-hardening` đã tồn tại chưa?
- Có route/query/command tương tự để follow convention không?
- Repository port/adapter naming convention trong module hiện tại là gì?
- Có cần GraphQL resolver hay REST route là đủ?
- Có cần worker/BullMQ không, và Redis đã được introduce ở phase hiện tại chưa?

---

## 4. Proposed design

### Problem statement

TODO: Viết lại vấn đề kỹ thuật chính của ticket này bằng 3–5 câu.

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

TODO: Chốt design cụ thể sau khi inspect code hiện tại.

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

- TODO: Thêm invariant riêng của ticket này.
- TODO: Nếu có billing/usage/retry/queue/tool, bắt buộc thêm invariant chống duplicate side effect hoặc double charge.

---

## 6. State model

### Existing or new states

TODO: Nếu ticket có state, mô tả state machine.

```txt
<STATE_A> -> <STATE_B>
<STATE_B> -> <STATE_C>
```

### Valid transitions

- TODO

### Invalid transitions

- TODO

### Transition ownership

- Route should not mutate state directly.
- State transition should go through handler/domain service/repository method.
- Emit event/log/metric after successful transition if relevant.

### If this ticket does not introduce state

Ghi rõ ticket này không tạo state machine mới, nhưng có thể phụ thuộc vào existing state.

---

## 7. Failure modes and edge cases

### Edge cases from roadmap

- TODO: Liệt kê edge cases cụ thể.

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

TODO: Add DBMate migration/schema design if this ticket touches persistence.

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

TODO: Add API design if this ticket exposes REST/GraphQL.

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

TODO: Viết flow happy path theo từng bước.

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

- TODO: Add tests from roadmap and expand based on current implementation.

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

- TODO: Add event names and log levels.

---

## 14. Metrics

### Roadmap observability notes

- TODO: Add metrics/logging/tracing notes from roadmap.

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
production-hardening.handler
production-hardening.repository.query
production-hardening.domain.validate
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

- TODO: Add security concerns from roadmap.

### Tenant isolation

Có leak tenant không?

Answer:
TODO

Evidence:
TODO

### Auth/RBAC

Ai được gọi API/use case này?

Permission:
TODO

### Input validation

Input nào không đáng tin?

Answer:
TODO

### Secret handling

Có secret nào đi qua flow này không?

Answer:
TODO

### AI/model/tool risk

Nếu model/tool output rác hoặc malicious thì sao?

Answer:
TODO

---

## 17. Scalability and performance review

### Roadmap scalability notes

- TODO: Add scalability concerns from roadmap.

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

- TODO

### Can do during this ticket

- TODO

### Follow-up refactor

- TODO

---

## 19. Technical debt

### Debt 1: TODO

Why accepted now:
TODO

Risk:
TODO

How to pay down later:
TODO

When it becomes urgent:
TODO

---

## 20. Staff Engineer self-review

### Có leak tenant không?

Answer:
TODO

Evidence:
TODO

Remaining risk:
TODO

### Retry có duplicate side effect không?

Answer:
TODO

Evidence:
TODO

Remaining risk:
TODO

### Nếu worker crash ở đây thì sao?

Answer:
TODO

Evidence:
TODO

Remaining risk:
TODO

### Nếu Redis down thì sao?

Answer:
TODO

Evidence:
TODO

Remaining risk:
TODO

### Nếu model trả output rác thì sao?

Answer:
TODO

Evidence:
TODO

Remaining risk:
TODO

### Nếu customer hỏi vì sao bị charge, mình chứng minh được không?

Answer:
TODO

Evidence:
TODO

Remaining risk:
TODO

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
commit 1: docs: add design notes for day 060
commit 2: db: add migration and constraints for day 060
commit 3: feat: add domain and repository layer for day 060
commit 4: feat: add cqrs handler and api route for day 060
commit 5: test: add happy and failure path tests for day 060
commit 6: test: add concurrency or regression tests for day 060
commit 7: obs: add logs metrics traces for day 060
commit 8: docs: update adr/runbook for day 060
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
**Business context:** Simulate a production week: WebSocket memory leak, duplicate billing after retry, stuck runs after worker crash, prompt regression, cross-tenant access attempt, provider outage, queue backlog.

**Feature to build:** Final postmortem and v2 architecture proposal.

**Required docs:**

````txt
docs/incidents/day-060-final-game-day-postmortem.md
docs/architecture/v2-ai-agent-platform-proposal.md
docs/roadmap/day-061-090-hardening-track.md
````

**Staff review questions:**

- What failures are impossible by design?
- What failures are only detected after damage?
- What should move to Temporal/NATS/Kafka later?
- What should remain simple?
- What is the next bottleneck at 10x?
- What is the next security risk?

---

# 4. Suggested repo structure after 60 days

````txt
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
````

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

````txt
Có leak tenant không?
Retry có duplicate side effect không?
Nếu worker crash ở đây thì sao?
Nếu Redis down thì sao?
Nếu model trả output rác thì sao?
Nếu customer hỏi vì sao bị charge, mình chứng minh được không?
````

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
```
