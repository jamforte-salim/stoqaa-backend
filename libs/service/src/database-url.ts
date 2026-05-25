import { ConfigService } from '@nestjs/config';

export type DatabaseEnvironment = 'development' | 'production' | 'test';

export interface DatabaseUrlEnv {
  NODE_ENV?: string;
  DATABASE_URL_DEV?: string;
  DATABASE_URL_PROD?: string;
  DATABASE_URL?: string;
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
  const devUrl = env.DATABASE_URL_DEV?.trim();
  const prodUrl = env.DATABASE_URL_PROD?.trim();
  const fallback = env.DATABASE_URL?.trim();

  const url =
    dbEnv === 'production'
      ? prodUrl ?? fallback
      : devUrl ?? fallback;

  if (!url) {
    const required =
      dbEnv === 'production' ? 'DATABASE_URL_PROD' : 'DATABASE_URL_DEV';
    throw new Error(
      `Missing database URL for ${dbEnv} (NODE_ENV=${env.NODE_ENV ?? 'development'}). ` +
        `Set ${required} or DATABASE_URL.`,
    );
  }

  return url;
}

export function resolveDatabaseUrlFromConfig(config: ConfigService): string {
  return resolveDatabaseUrl({
    NODE_ENV: config.get<string>('NODE_ENV'),
    DATABASE_URL_DEV: config.get<string>('DATABASE_URL_DEV'),
    DATABASE_URL_PROD: config.get<string>('DATABASE_URL_PROD'),
    DATABASE_URL: config.get<string>('DATABASE_URL'),
  });
}
