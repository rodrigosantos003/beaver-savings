import { request } from './index';

export type HealthLevel = 'ok' | 'degraded' | 'down';

export interface HealthCheck {
  name: string;
  status: HealthLevel;
  latencyMs?: number;
}

export interface HealthResult {
  status: HealthLevel;
  /** Tempo de resposta medido no browser, em ms. */
  latencyMs: number;
  checks: HealthCheck[];
  version?: string;
}

const HEALTH_TIMEOUT_MS = 5000;

export async function getHealth(): Promise<HealthResult> {
  const start = performance.now();

  try {
    const body = await request<unknown>('/health', {
      method: 'GET',
      cache: 'no-store',
      signal: AbortSignal.timeout(HEALTH_TIMEOUT_MS),
    });

    return parseHealth(body, Math.round(performance.now() - start));
  } catch {
    // Erro de rede, timeout ou resposta não-2xx (ex.: 503): o servidor está indisponível.
    return { status: 'down', latencyMs: Math.round(performance.now() - start), checks: [] };
  }
}

function toLevel(value: unknown): HealthLevel {
  const s = String(value ?? '').toLowerCase();
  if (['ok', 'up', 'pass', 'healthy', 'true'].includes(s)) return 'ok';
  if (['degraded', 'warn', 'warning'].includes(s)) return 'degraded';
  return 'down';
}

function worst(levels: HealthLevel[]): HealthLevel {
  if (levels.includes('down')) return 'down';
  if (levels.includes('degraded')) return 'degraded';
  return 'ok';
}

function parseHealth(body: unknown, latencyMs: number): HealthResult {
  const data = (body && typeof body === 'object' ? body : {}) as Record<string, unknown>;

  const checks: HealthCheck[] = [];
  if (data.checks && typeof data.checks === 'object') {
    for (const [name, value] of Object.entries(data.checks as Record<string, unknown>)) {
      if (value && typeof value === 'object') {
        const v = value as Record<string, unknown>;
        checks.push({
          name,
          status: toLevel(v.status),
          latencyMs: typeof v.latencyMs === 'number' ? v.latencyMs : undefined,
        });
      } else {
        checks.push({ name, status: toLevel(value) });
      }
    }
  }

  const reported = 'status' in data ? toLevel(data.status) : 'ok';

  return {
    status: worst([reported, ...checks.map((c) => c.status)]),
    latencyMs,
    checks,
    version: typeof data.version === 'string' ? data.version : undefined,
  };
}
