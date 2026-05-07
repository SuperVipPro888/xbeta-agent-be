import type postgres from 'postgres';
import { raceWithTimeout } from '#src/shared/readiness/race-with-timeout.ts';

export interface ReadinessCheckResult {
  postgres: 'ok' | 'fail';
  migrations: 'ok' | 'fail';
  redis: 'not_configured';
  postgresLatencyMs?: number;
  migrationsLatencyMs?: number;
}

export async function runReadinessChecks(
  sql: ReturnType<typeof postgres>,
  timeoutMs: number,
): Promise<ReadinessCheckResult> {
  const postgresResult = await checkPostgres(sql, timeoutMs);
  if (postgresResult.status === 'fail') {
    return {
      postgres: 'fail',
      migrations: 'fail',
      redis: 'not_configured',
      postgresLatencyMs: postgresResult.latencyMs,
    };
  }

  const migrationsResult = await checkSchemaMigrations(sql, timeoutMs);
  return {
    postgres: 'ok',
    migrations: migrationsResult.status,
    redis: 'not_configured',
    postgresLatencyMs: postgresResult.latencyMs,
    migrationsLatencyMs: migrationsResult.latencyMs,
  };
}

async function checkPostgres(
  sql: ReturnType<typeof postgres>,
  timeoutMs: number,
): Promise<{ status: 'ok' | 'fail'; latencyMs: number }> {
  const started = Date.now();
  try {
    await raceWithTimeout(sql`SELECT 1`, timeoutMs);
    return { status: 'ok', latencyMs: Date.now() - started };
  } catch {
    return { status: 'fail', latencyMs: Date.now() - started };
  }
}

async function checkSchemaMigrations(
  sql: ReturnType<typeof postgres>,
  timeoutMs: number,
): Promise<{ status: 'ok' | 'fail'; latencyMs: number }> {
  const started = Date.now();
  try {
    await raceWithTimeout(sql`SELECT 1 FROM schema_migrations LIMIT 1`, timeoutMs);
    return { status: 'ok', latencyMs: Date.now() - started };
  } catch {
    return { status: 'fail', latencyMs: Date.now() - started };
  }
}
