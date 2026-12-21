import { type Configuration, registerOTel } from '@vercel/otel';

export async function register() {
  const config: Configuration = {
    serviceName: process.env.OTEL_SERVICE_NAME ?? 'beaver-savings',
  };

  if (process.env.NEXT_RUNTIME === 'nodejs') {
    const { BatchLogRecordProcessor } = await import('@opentelemetry/sdk-logs');
    const { OTLPLogExporter } = await import('@opentelemetry/exporter-logs-otlp-http');

    config.logRecordProcessors = [new BatchLogRecordProcessor({ exporter: new OTLPLogExporter() })];
  }

  registerOTel(config);
}
