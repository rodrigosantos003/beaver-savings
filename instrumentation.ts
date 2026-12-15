import { registerOTel } from '@vercel/otel';

export async function register() {
  registerOTel({ serviceName: process.env.OTEL_SERVICE_NAME });

  // Logs: só no runtime Node.js, não no Edge.
  if (process.env.NEXT_RUNTIME !== 'nodejs') return;

  const { logs } = await import('@opentelemetry/api-logs');
  const { LoggerProvider, BatchLogRecordProcessor } = await import('@opentelemetry/sdk-logs');
  const { OTLPLogExporter } = await import('@opentelemetry/exporter-logs-otlp-http');
  const { resourceFromAttributes } = await import('@opentelemetry/resources');

  const provider = new LoggerProvider({
    resource: resourceFromAttributes({
      'service.name': 'beaver-savings',
      'deployment.environment': process.env.VERCEL_ENV ?? 'development',
    }),
    processors: [new BatchLogRecordProcessor({ exporter: new OTLPLogExporter() })],
  });

  logs.setGlobalLoggerProvider(provider);
}
