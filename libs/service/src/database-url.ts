import { resolve } from 'node:path';

export type DatabaseEnvironment = 'development' | 'production' | 'test';

export interface DatabaseUrlEnv {
  NODE_ENV?: string;
  DATABASE_URL_DEV?: string;
  DATABASE_URL_PROD?: string;
  DATABASE_URL?: string;
}

function trimEnvValue(value?: string): string | undefined {
  if (value == null || value === '') return undefined;
  let v = value.trim();
  if (
    (v.startsWith('"') && v.endsWith('"')) ||
    (v.startsWith("'") && v.endsWith("'"))
  ) {
    v = v.slice(1, -1);
  }
  return v || undefined;
}

export function getDatabaseEnvironment(env: DatabaseUrlEnv = process.env): DatabaseEnvironment {
  const nodeEnv = (env.NODE_ENV ?? 'development').toLowerCase();
  if (nodeEnv === 'production') return 'production';
  if (nodeEnv === 'test') return 'test';
  return 'development';
}

/** Resolves the PostgreSQL URL for the current NODE_ENV (dev vs prod). */
export function resolveDatabaseUrl(env: DatabaseUrlEnv = process.env): string {
  const dbEnv = getDatabaseEnvironment(env);
  const devUrl = trimEnvValue(env.DATABASE_URL_DEV);
  const prodUrl = trimEnvValue(env.DATABASE_URL_PROD);
  const fallback = trimEnvValue(env.DATABASE_URL);

  const url =
    dbEnv === 'production'
      ? prodUrl ?? fallback
      : devUrl ?? fallback;

  if (!url) {
    const required =
      dbEnv === 'production' ? 'DATABASE_URL_PROD' : 'DATABASE_URL_DEV';
    throw new Error(
      `Missing database URL for ${dbEnv} (NODE_ENV=${env.NODE_ENV ?? 'development'}). ` +
        `Set ${required} or DATABASE_URL in .env at ${resolve(process.cwd(), '.env')}.`,
    );
  }

  return url;
}
