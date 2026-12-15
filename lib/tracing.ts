import { type Attributes, type Span, SpanStatusCode, trace } from '@opentelemetry/api';

export const tracer = trace.getTracer('beaver-savings');

/**
 * Corre `fn` dentro de um span com o nome dado.
 * - O span fica ativo durante `fn`, por isso spans criados lá dentro ficam como filhos.
 * - Se `fn` lançar um erro, o span fica marcado como ERROR e o erro é registado.
 * - O span termina sempre, mesmo com erro.
 */
export async function withSpan<T>(
  name: string,
  attributes: Attributes,
  fn: (span: Span) => Promise<T> | T,
): Promise<T> {
  return tracer.startActiveSpan(name, { attributes }, async (span) => {
    try {
      const result = await fn(span);
      span.setStatus({ code: SpanStatusCode.OK });
      return result;
    } catch (err) {
      span.recordException(err as Error);
      span.setStatus({
        code: SpanStatusCode.ERROR,
        message: err instanceof Error ? err.message : String(err),
      });
      throw err;
    } finally {
      span.end();
    }
  });
}
