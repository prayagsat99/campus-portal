import { resolve } from 'node:path';
try { process.loadEnvFile(); } catch { /* .env is optional */ }
const env = process.env;
export const config = {
  port: Number(env.PORT ?? 3000),
  host: env.HOST || '127.0.0.1',
  dataDir: resolve(import.meta.dirname, '..', env.DATA_DIR || 'data'),
  seedDemo: env.SEED_DEMO !== 'false',
  trustProxy: env.TRUST_PROXY === 'true',
  publicUrl: (env.PUBLIC_URL || '').replace(/\/+$/, ''),
  maxUpload: (env.PUBLIC_DEMO === 'true' ? 1 : Number(env.MAX_UPLOAD_MB || 25)) * 1024 * 1024,
  publicDemo: env.PUBLIC_DEMO === 'true',
  siteUrl: /^https?:\/\//.test(env.SITE_URL || '') ? env.SITE_URL : '',
};
