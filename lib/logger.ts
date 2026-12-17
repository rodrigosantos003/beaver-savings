// Logger do BROWSER (componentes "use client"). Mesma forma que o logger do servidor
// (@/server/lib/logger), mas envia para o Grafana pelo Faro em vez de OpenTelemetry.
// Os logs ficam ligados à sessão do utilizador e ao trace do pedido em curso.
import { LogLevel, faro } from '@grafana/faro-web-sdk';

type Attrs = Record<string, string | number | boolean | undefined>;
type Level = 'debug' | 'info' | 'warn' | 'error';

const FARO_LEVEL: Record<Level, LogLevel> = {
  debug: LogLevel.DEBUG,
  info: LogLevel.INFO,
  warn: LogLevel.WARN,
  error: LogLevel.ERROR,
};

// Igual ao servidor: estas chaves nunca saem do browser.
const REDACTED_KEYS =
  /^(email|password|token|secret|apikey|api_key|salary|salario|net_salary|income|rendimento|amount|valor|iban|nif)$/i;

/** O Faro só aceita contexto com valores em texto. */
function toContext(attrs: Attrs): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [key, value] of Object.entries(attrs)) {
    if (value === undefined) continue;
    const last = key.split('.').at(-1) ?? key;
    out[key] = REDACTED_KEYS.test(last) ? '[redacted]' : String(value);
  }
  return out;
}

function emit(level: Level, event: string, attrs: Attrs = {}, err?: unknown) {
  const context = toContext(attrs);

  // Em desenvolvimento, ou se o Faro ainda não arrancou, fica na consola.
  if (process.env.NODE_ENV !== 'production' || !faro.api) {
    const write = level === 'error' ? console.error : level === 'warn' ? console.warn : console.log;
    write(`[${level}] ${event}`, context, err ?? '');
  }
  if (!faro.api) return;

  if (err instanceof Error) {
    // Erros vão como exceções: o Grafana agrupa-os e mostra o stack trace.
    faro.api.pushError(err, { context: { ...context, event } });
  } else {
    faro.api.pushLog([event], { level: FARO_LEVEL[level], context });
  }
}

export const logger = {
  debug: (event: string, attrs?: Attrs) => emit('debug', event, attrs),
  info: (event: string, attrs?: Attrs) => emit('info', event, attrs),
  warn: (event: string, attrs?: Attrs, err?: unknown) => emit('warn', event, attrs, err),
  error: (event: string, attrs?: Attrs, err?: unknown) => emit('error', event, attrs, err),
};
