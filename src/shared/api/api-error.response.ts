import { type Static, Type } from 'typebox';

const apiSubErrorSchema = Type.Object({
  path: Type.String({ example: '/email' }),
  message: Type.String({ example: 'must match format "email"' }),
});

export const apiErrorResponseSchema = Type.Object(
  {
    statusCode: Type.Number({ example: 400 }),
    message: Type.String({ example: 'Validation Error' }),
    error: Type.String({ example: 'Bad Request' }),
    correlationId: Type.String({ example: 'YevPQs' }),
    subErrors: Type.Optional(
      Type.Array(apiSubErrorSchema, {
        description: 'Optional list of sub-errors (e.g. validation errors)',
      }),
    ),
  },
  { $id: 'ApiErrorResponse' },
);

export type ApiErrorResponse = Static<typeof apiErrorResponseSchema>;
