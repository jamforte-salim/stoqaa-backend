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

export function getDatabaseEnvironment(
  env: DatabaseUrlEnv = process.env,
): DatabaseEnvironment {
  const nodeEnv = (env.NODE_ENV ?? 'development').toLowerCase();
  if (nodeEnv === 'production') return 'production';
  if (nodeEnv === 'test') return 'test';
  return 'development';
}

/** Resolves the PostgreSQL URL for the current NODE_ENV (dev vs prod). */
export function resolveDatabaseUrl(env: DatabaseUrlEnv = process.env): string {
  const dbEnv = getDatabaseEnvironment(env);
  const direct = trimEnvValue(env.DATABASE_URL);
  const devUrl = trimEnvValue(env.DATABASE_URL_DEV);
  const prodUrl = trimEnvValue(env.DATABASE_URL_PROD);

  // DATABASE_URL is the universal override (Docker Compose, Railway, Neon, etc.)
  if (direct) return direct;

  const url = dbEnv === 'production' ? prodUrl : devUrl;

  if (!url) {
    const required =
      dbEnv === 'production' ? 'DATABASE_URL_PROD' : 'DATABASE_URL_DEV';
    throw new Error(
      `Missing database URL for ${dbEnv} (NODE_ENV=${env.NODE_ENV ?? 'development'}). ` +
        `Set DATABASE_URL, ${required}, or both in your environment.`,
    );
  }

  return url;
}

export function describeDatabaseTarget(connectionString: string): string {
  try {
    const url = new URL(connectionString);
    const db = url.pathname.replace(/^\//, '') || 'postgres';
    return `${url.hostname}:${url.port || '5432'}/${db}`;
  } catch {
    return 'unparseable database URL';
  }
}

export function isLocalDatabaseHost(connectionString: string): boolean {
  try {
    const host = new URL(connectionString).hostname.toLowerCase();
    return host === 'localhost' || host === '127.0.0.1' || host === '::1';
  } catch {
    return false;
  }
}
