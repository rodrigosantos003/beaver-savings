import { type Attributes, SpanStatusCode, trace } from '@opentelemetry/api';

import { tracer } from '../../lib/tracing';
import { flushLogsAfterResponse, logger } from './logger';

type RouteTelemetry = {
  /** The `name` passed to route(), e.g. "savings.email". */
  name: string;
  method: string;
  /** Extra attributes known before the handler runs (auth mode, rate limit). */
  attributes?: Attributes;
};

/**
 * Runs a whole route inside a span named after the route, logs one line per request and makes
 * sure logs are flushed before Vercel freezes the function.
 *
 * `run` must always return a Response: errors already mapped to 4xx/5xx by route() count by
 * their status, not as exceptions.
 */
export async function traceRoute(
  meta: RouteTelemetry,
  run: () => Promise<Response>,
): Promise<Response> {
  flushLogsAfterResponse();
  const started = performance.now();

  return tracer.startActiveSpan(
    meta.name,
    {
      attributes: {
        'route.name': meta.name,
        'http.request.method': meta.method,
        ...meta.attributes,
      },
    },
    async (span) => {
      try {
        const response = await run();
        const status = response.status;
        const durationMs = Math.round(performance.now() - started);

        span.setAttribute('http.response.status_code', status);
        // Only 5xx are failures of the service. 4xx (validation, 401, 404, 429) belong to the
        // caller and must not burn the error budget.
        if (status >= 500) span.setStatus({ code: SpanStatusCode.ERROR });

        const attrs = {
          'route.name': meta.name,
          'http.response.status_code': status,
          duration_ms: durationMs,
        };
        if (status >= 500) logger.error('route.failed', attrs);
        else if (status === 429) logger.warn('route.rate_limited', attrs);
        else logger.info('route.completed', attrs);

        return response;
      } finally {
        span.end();
      }
    },
  );
}

/** Adds attributes to the current route span once they are known (e.g. the user id after auth). */
export function setRouteAttributes(attributes: Attributes) {
  trace.getActiveSpan()?.setAttributes(attributes);
}

/**
 * Records an error on the route span. Unexpected errors (the ones that become a 500) also keep
 * their exception and stack trace, in the span and in the logs.
 */
export function recordRouteError(name: string, error: unknown, unexpected: boolean) {
  const span = trace.getActiveSpan();
  const type = error instanceof Error ? error.name : typeof error;
  span?.setAttribute('error.type', type);

  if (!unexpected) return;

  span?.recordException(error instanceof Error ? error : new Error(String(error)));
  span?.setStatus({
    code: SpanStatusCode.ERROR,
    message: error instanceof Error ? error.message : String(error),
  });
  logger.error('route.exception', { 'route.name': name, 'error.type': type }, error);
}
