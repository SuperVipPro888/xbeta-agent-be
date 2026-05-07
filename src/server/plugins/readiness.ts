import type { FastifyInstance } from 'fastify';
import fp from 'fastify-plugin';
import { Type } from 'typebox';
import env from '#src/config/env.ts';
import { getDb } from '#src/shared/db/postgres.ts';
import { runReadinessChecks } from '#src/shared/readiness/check-dependencies.ts';

const readyResponseSchema = Type.Object({
  status: Type.Union([Type.Literal('ready'), Type.Literal('not_ready')]),
  checks: Type.Object({
    postgres: Type.Union([Type.Literal('ok'), Type.Literal('fail')]),
    migrations: Type.Union([Type.Literal('ok'), Type.Literal('fail')]),
    redis: Type.Literal('not_configured'),
  }),
  correlationId: Type.String(),
});

async function readinessPlugin(fastify: FastifyInstance) {
  fastify.get(
    '/ready',
    {
      schema: {
        response: {
          200: readyResponseSchema,
          503: readyResponseSchema,
        },
      },
      logLevel: 'silent',
    },
    async (request, reply) => {
      const timeoutMs = env.readiness.timeoutMs;
      const checks = await runReadinessChecks(getDb(), timeoutMs);
      const ok = checks.postgres === 'ok' && checks.migrations === 'ok';

      if (!ok) {
        request.log.warn({ checks }, 'readiness check not ready');
      }

      const body = {
        status: ok ? ('ready' as const) : ('not_ready' as const),
        checks: {
          postgres: checks.postgres,
          migrations: checks.migrations,
          redis: checks.redis,
        },
        correlationId: request.id,
      };

      return reply.code(ok ? 200 : 503).send(body);
    },
  );
}

export default fp(readinessPlugin, {
  name: 'readiness',
});
