import { faro, getWebInstrumentations, initializeFaro } from '@grafana/faro-web-sdk';
import { TracingInstrumentation } from '@grafana/faro-web-tracing';

/** URL sem query string, para nunca sair daqui um valor posto num parâmetro. */
function withoutQuery(url: string): string {
  try {
    const u = new URL(url, window.location.origin);
    u.search = '';
    u.hash = '';
    return u.toString();
  } catch {
    return url;
  }
}

const collectorUrl =
  'https://faro-collector-prod-eu-west-4.grafana.net/collect/fd59931fe0642f0e7be53c8d097dda39';

if (collectorUrl && !faro.api) {
  try {
    initializeFaro({
      url: collectorUrl,
      app: {
        name: 'Beaver Savings',
        namespace: process.env.NEXT_PUBLIC_FARO_APP_NAMESPACE ?? 'beaver-savings',
        version: '1.0.0',
        environment: process.env.NEXT_PUBLIC_VERCEL_ENV ?? 'development',
      },
      instrumentations: [
        // Erros, Web Vitals, sessões e performance. A consola fica de fora:
        // os logs do browser passam pelo @/lib/logger, que oculta dados sensíveis.
        ...getWebInstrumentations({ captureConsole: false }),
        // Spans no browser + cabeçalho traceparent nos fetch para /api/*,
        // que liga cada ação do utilizador ao trace do backend.
        new TracingInstrumentation(),
      ],
      beforeSend: (item) => {
        if (item.meta.page?.url) item.meta.page.url = withoutQuery(item.meta.page.url);
        return item;
      },
    });
  } catch (error) {
    // A observabilidade nunca deve impedir a aplicação de arrancar.
    console.warn('Faro: falha ao inicializar', error);
  }
}

/** Regista cada navegação do App Router como um evento, sem query string. */
export function onRouterTransitionStart(
  url: string,
  navigationType: 'push' | 'replace' | 'traverse',
) {
  faro.api?.pushEvent('navigation', {
    url: withoutQuery(url),
    type: navigationType,
  });
}
