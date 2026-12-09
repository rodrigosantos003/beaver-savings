import { ReactNode } from 'react';

/**
 * Vercel sets the production domain (host only, no scheme) on every deployment, previews
 * included, so metadata and links always point to production.
 */
const PRODUCTION_HOST = process.env.NEXT_PUBLIC_VERCEL_PROJECT_PRODUCTION_URL;
export const SITE_URL = PRODUCTION_HOST ? `https://${PRODUCTION_HOST}` : 'http://localhost:3000';
/** Route handlers live under app/api, on the same origin as the pages. */
export const API_URL = '/api';
export type LooseTranslator = {
  (key: string, values?: Record<string, string | number>): string;
  rich(key: string, values: Record<string, (chunks: ReactNode) => ReactNode>): ReactNode;
  raw(key: string): unknown;
};
