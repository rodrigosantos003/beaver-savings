// Logger do SERVIDOR. Nunca importar a partir de componentes "use client":
// para o browser usa @/lib/logger.
import { after } from 'next/server';

import { trace } from '@opentelemetry/api';
import { type LogAttributes, SeverityNumber, logs } from '@opentelemetry/api-logs';
import 'server-only';

type Level = 'debug' | 'info' | 'warn' | 'error';

const LEVELS: Record<Level, { order: number; severity: SeverityNumber; text: string }> = {
  debug: { order: 10, severity: SeverityNumber.DEBUG, text: 'DEBUG' },
  info: { order: 20, severity: SeverityNumber.INFO, text: 'INFO' },
  warn: { order: 30, severity: SeverityNumber.WARN, text: 'WARN' },
  error: { order: 40, severity: SeverityNumber.ERROR, text: 'ERROR' },
};

const minLevel = LEVELS[(process.env.LOG_LEVEL as Level) ?? 'info'] ?? LEVELS.info;

// Chaves que nunca saem da aplicação: são dados pessoais ou financeiros.
// Compara só o último segmento da chave, para "user.email" ser ocultado
// mas "email.message_id" não.
const REDACTED_KEYS =
  /^(email|password|token|secret|apikey|api_key|salary|salario|net_salary|income|rendimento|amount|valor|iban|nif)$/i;

function redact(attrs: LogAttributes): LogAttributes {
  const out: LogAttributes = {};
  for (const [key, value] of Object.entries(attrs)) {
    const last = key.split('.').at(-1) ?? key;
    out[key] = REDACTED_KEYS.test(last) ? '[redacted]' : value;
  }
  return out;
}

function emit(level: Level, event: string, attrs: LogAttributes = {}, err?: unknown) {
  const cfg = LEVELS[level];
  if (cfg.order < minLevel.order) return;

  const safe = redact(attrs);
  if (err instanceof Error) {
    safe['exception.type'] = err.name;
    safe['exception.message'] = err.message;
    safe['exception.stacktrace'] = err.stack ?? '';
  }

  // 1) Para o Grafana Cloud (Loki) via OTLP. O SDK junta sozinho o trace_id e o
  //    span_id do span ativo, por isso cada log liga-se ao trace correspondente.
  logs.getLogger('beaver-savings').emit({
    severityNumber: cfg.severity,
    severityText: cfg.text,
    body: event,
    attributes: safe,
  });

  // 2) Para os runtime logs da Vercel, em JSON de uma linha.
  const spanCtx = trace.getActiveSpan()?.spanContext();
  const line = JSON.stringify({
    time: new Date().toISOString(),
    level,
    event,
    trace_id: spanCtx?.traceId,
    span_id: spanCtx?.spanId,
    ...safe,
  });
  if (level === 'error') console.error(line);
  else if (level === 'warn') console.warn(line);
  else console.log(line);
}

export const logger = {
  debug: (event: string, attrs?: LogAttributes) => emit('debug', event, attrs),
  info: (event: string, attrs?: LogAttributes) => emit('info', event, attrs),
  warn: (event: string, attrs?: LogAttributes, err?: unknown) => emit('warn', event, attrs, err),
  error: (event: string, attrs?: LogAttributes, err?: unknown) => emit('error', event, attrs, err),
};

/**
 * Chama no início de cada route handler ou server action que registe logs.
 * Na Vercel a função pode ser congelada logo depois da resposta; `after` garante
 * que os logs em memória são enviados antes disso, sem atrasar a resposta.
 */
export function flushLogsAfterResponse() {
  try {
    after(async () => {
      const provider = logs.getLoggerProvider() as { forceFlush?: () => Promise<void> };
      await provider.forceFlush?.();
    });
  } catch {
    // Fora de um pedido (testes, scripts) o after() não existe: a telemetria
    // nunca deve partir a rota.
  }
}
