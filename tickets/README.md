# xbeta-agent-be — 60 Ticket Execution Files

Bộ file này được tách từ roadmap 60 ngày AI Agent Platform backend.

Mỗi file ticket có đầy đủ các mục cần thiết để bắt đầu làm ticket theo mindset production backend:

- Business context
- Scope
- Current project context from README
- Proposed design
- Invariants
- State model
- Failure modes
- Database design
- API design
- Happy path
- Failure path
- Tests
- Logging / metrics / tracing
- Security / scalability / performance
- Staff Engineer self-review
- Implementation order
- Commit breakdown
- Code review checklist
- Definition of Done

## Tickets

- [/docs/tickets/day-001-project-architecture-audit-and-ai-module-boundary-proposal.md](./docs/tickets/day-001-project-architecture-audit-and-ai-module-boundary-proposal.md)
- [/docs/tickets/day-002-add-ready-endpoint-and-dependency-health-model.md](./docs/tickets/day-002-add-ready-endpoint-and-dependency-health-model.md)
- [/docs/tickets/day-003-standard-platform-error-taxonomy.md](./docs/tickets/day-003-standard-platform-error-taxonomy.md)
- [/docs/tickets/day-004-organizations-workspaces-users-memberships.md](./docs/tickets/day-004-organizations-workspaces-users-memberships.md)
- [/docs/tickets/day-005-auth-principal-model-and-local-dev-auth-stub.md](./docs/tickets/day-005-auth-principal-model-and-local-dev-auth-stub.md)
- [/docs/tickets/day-006-jwt-auth-and-membership-loading.md](./docs/tickets/day-006-jwt-auth-and-membership-loading.md)
- [/docs/tickets/day-007-api-keys-for-machine-clients.md](./docs/tickets/day-007-api-keys-for-machine-clients.md)
- [/docs/tickets/day-008-rbac-permission-matrix.md](./docs/tickets/day-008-rbac-permission-matrix.md)
- [/docs/tickets/day-009-audit-log-for-sensitive-operations.md](./docs/tickets/day-009-audit-log-for-sensitive-operations.md)
- [/docs/tickets/day-010-incident-day-cross-tenant-access-regression-test-suite.md](./docs/tickets/day-010-incident-day-cross-tenant-access-regression-test-suite.md)
- [/docs/tickets/day-011-agent-definition-and-draft-published-lifecycle.md](./docs/tickets/day-011-agent-definition-and-draft-published-lifecycle.md)
- [/docs/tickets/day-012-prompt-versioning-diff-metadata-rollback.md](./docs/tickets/day-012-prompt-versioning-diff-metadata-rollback.md)
- [/docs/tickets/day-013-model-provider-abstraction.md](./docs/tickets/day-013-model-provider-abstraction.md)
- [/docs/tickets/day-014-tool-catalog-with-json-schema-contracts.md](./docs/tickets/day-014-tool-catalog-with-json-schema-contracts.md)
- [/docs/tickets/day-015-http-tool-executor-with-ssrf-defense.md](./docs/tickets/day-015-http-tool-executor-with-ssrf-defense.md)
- [/docs/tickets/day-016-tool-approval-workflow.md](./docs/tickets/day-016-tool-approval-workflow.md)
- [/docs/tickets/day-017-agent-runtime-config-snapshot-builder.md](./docs/tickets/day-017-agent-runtime-config-snapshot-builder.md)
- [/docs/tickets/day-018-review-day-adrs-for-agent-control-plane.md](./docs/tickets/day-018-review-day-adrs-for-agent-control-plane.md)
- [/docs/tickets/day-019-agent-run-state-machine.md](./docs/tickets/day-019-agent-run-state-machine.md)
- [/docs/tickets/day-020-run-steps-and-execution-timeline.md](./docs/tickets/day-020-run-steps-and-execution-timeline.md)
- [/docs/tickets/day-021-introduce-redis-and-bullmq-infrastructure.md](./docs/tickets/day-021-introduce-redis-and-bullmq-infrastructure.md)
- [/docs/tickets/day-022-idempotent-run-creation.md](./docs/tickets/day-022-idempotent-run-creation.md)
- [/docs/tickets/day-023-run-queue-enqueue-and-worker-execution-skeleton.md](./docs/tickets/day-023-run-queue-enqueue-and-worker-execution-skeleton.md)
- [/docs/tickets/day-024-agent-loop-v1-with-fake-model-provider.md](./docs/tickets/day-024-agent-loop-v1-with-fake-model-provider.md)
- [/docs/tickets/day-025-tool-call-step-execution.md](./docs/tickets/day-025-tool-call-step-execution.md)
- [/docs/tickets/day-026-step-retry-and-exponential-backoff.md](./docs/tickets/day-026-step-retry-and-exponential-backoff.md)
- [/docs/tickets/day-027-checkpoints-for-run-recovery.md](./docs/tickets/day-027-checkpoints-for-run-recovery.md)
- [/docs/tickets/day-028-resume-and-stuck-run-recovery-worker.md](./docs/tickets/day-028-resume-and-stuck-run-recovery-worker.md)
- [/docs/tickets/day-029-cancellation-semantics.md](./docs/tickets/day-029-cancellation-semantics.md)
- [/docs/tickets/day-030-incident-day-zombie-runs-after-deploy.md](./docs/tickets/day-030-incident-day-zombie-runs-after-deploy.md)
- [/docs/tickets/day-031-agent-sessions-and-messages.md](./docs/tickets/day-031-agent-sessions-and-messages.md)
- [/docs/tickets/day-032-memory-retrieval-v1.md](./docs/tickets/day-032-memory-retrieval-v1.md)
- [/docs/tickets/day-033-memory-compaction-job.md](./docs/tickets/day-033-memory-compaction-job.md)
- [/docs/tickets/day-034-persistent-run-event-log.md](./docs/tickets/day-034-persistent-run-event-log.md)
- [/docs/tickets/day-035-websocket-run-streaming.md](./docs/tickets/day-035-websocket-run-streaming.md)
- [/docs/tickets/day-036-token-streaming-abstraction.md](./docs/tickets/day-036-token-streaming-abstraction.md)
- [/docs/tickets/day-037-redis-pub-sub-for-multi-instance-websocket-fanout.md](./docs/tickets/day-037-redis-pub-sub-for-multi-instance-websocket-fanout.md)
- [/docs/tickets/day-038-incident-day-websocket-memory-leak.md](./docs/tickets/day-038-incident-day-websocket-memory-leak.md)
- [/docs/tickets/day-039-token-usage-ledger.md](./docs/tickets/day-039-token-usage-ledger.md)
- [/docs/tickets/day-040-model-pricing-and-cost-calculator.md](./docs/tickets/day-040-model-pricing-and-cost-calculator.md)
- [/docs/tickets/day-041-quota-account-and-reservation.md](./docs/tickets/day-041-quota-account-and-reservation.md)
- [/docs/tickets/day-042-daily-token-cost-quota-limiter.md](./docs/tickets/day-042-daily-token-cost-quota-limiter.md)
- [/docs/tickets/day-043-usage-aggregation-projection.md](./docs/tickets/day-043-usage-aggregation-projection.md)
- [/docs/tickets/day-044-billing-anomaly-detector.md](./docs/tickets/day-044-billing-anomaly-detector.md)
- [/docs/tickets/day-045-cost-aware-run-budget.md](./docs/tickets/day-045-cost-aware-run-budget.md)
- [/docs/tickets/day-046-incident-day-double-billing-after-retry.md](./docs/tickets/day-046-incident-day-double-billing-after-retry.md)
- [/docs/tickets/day-047-workflow-definition-graph.md](./docs/tickets/day-047-workflow-definition-graph.md)
- [/docs/tickets/day-048-workflow-run-executor-v1.md](./docs/tickets/day-048-workflow-run-executor-v1.md)
- [/docs/tickets/day-049-parallel-execution-and-join-node.md](./docs/tickets/day-049-parallel-execution-and-join-node.md)
- [/docs/tickets/day-050-transactional-outbox.md](./docs/tickets/day-050-transactional-outbox.md)
- [/docs/tickets/day-051-nats-kafka-event-bus-spike.md](./docs/tickets/day-051-nats-kafka-event-bus-spike.md)
- [/docs/tickets/day-052-multi-agent-handoff.md](./docs/tickets/day-052-multi-agent-handoff.md)
- [/docs/tickets/day-053-mcp-inspired-connector-abstraction.md](./docs/tickets/day-053-mcp-inspired-connector-abstraction.md)
- [/docs/tickets/day-054-incident-day-duplicate-workflow-node-execution.md](./docs/tickets/day-054-incident-day-duplicate-workflow-node-execution.md)
- [/docs/tickets/day-055-sandbox-execution-interface.md](./docs/tickets/day-055-sandbox-execution-interface.md)
- [/docs/tickets/day-056-evaluation-harness-for-agent-quality.md](./docs/tickets/day-056-evaluation-harness-for-agent-quality.md)
- [/docs/tickets/day-057-canary-release-for-agent-versions.md](./docs/tickets/day-057-canary-release-for-agent-versions.md)
- [/docs/tickets/day-058-zero-downtime-migration-drill.md](./docs/tickets/day-058-zero-downtime-migration-drill.md)
- [/docs/tickets/day-059-load-test-and-performance-profile.md](./docs/tickets/day-059-load-test-and-performance-profile.md)
- [/docs/tickets/day-060-final-incident-architecture-review.md](./docs/tickets/day-060-final-incident-architecture-review.md)