import { HttpStatus } from '@nestjs/common';

const CONNECTION_CODES = new Set([
  'ECONNREFUSED',
  'ETIMEDOUT',
  'ENOTFOUND',
  'ECONNRESET',
  'EHOSTUNREACH',
  'EAI_AGAIN',
]);

const PRISMA_CONNECTION_CODES = new Set([
  'P1000',
  'P1001',
  'P1002',
  'P1008',
  'P1017',
]);

export interface ResolvedErrorDetail {
  status: number;
  message: string;
  code?: string;
}

export function walkErrorChain(error: unknown): unknown[] {
  const chain: unknown[] = [];
  let current: unknown = error;
  const seen = new Set<unknown>();

  while (current != null && !seen.has(current)) {
    seen.add(current);
    chain.push(current);
    if (current instanceof Error && 'cause' in current) {
      current = (current as Error & { cause?: unknown }).cause;
      continue;
    }
    break;
  }

  return chain;
}

export function collectErrorText(error: unknown): string {
  return walkErrorChain(error)
    .map((item) => {
      if (item instanceof Error) return `${item.message} ${item.stack ?? ''}`;
      return String(item);
    })
    .join(' ');
}

export function extractErrorCode(error: unknown): string | undefined {
  for (const item of walkErrorChain(error)) {
    if (item && typeof item === 'object' && 'code' in item) {
      const code = (item as { code?: unknown }).code;
      if (typeof code === 'string' && code.length) return code;
    }
  }
  return undefined;
}

export function isConnectionError(error: unknown): boolean {
  const code = extractErrorCode(error);
  if (
    code &&
    (CONNECTION_CODES.has(code) || PRISMA_CONNECTION_CODES.has(code))
  ) {
    return true;
  }

  const text = collectErrorText(error).toLowerCase();
  return (
    text.includes('econnrefused') ||
    text.includes('connection refused') ||
    text.includes("can't reach database server") ||
    text.includes('database server is running') ||
    text.includes('connection terminated') ||
    text.includes('failed to connect')
  );
}

export function mapConnectionError(code?: string): ResolvedErrorDetail {
  return {
    status: HttpStatus.SERVICE_UNAVAILABLE,
    message:
      'Unable to connect to the database. The server is temporarily unavailable.',
    code: code ?? 'DATABASE_UNAVAILABLE',
  };
}

export function isPrismaInvocationMessage(message: string): boolean {
  return /invalid `.*` invocation/i.test(message);
}

export function sanitizeClientMessage(raw?: string): string {
  if (!raw?.trim()) return 'An unexpected error occurred';

  if (isPrismaInvocationMessage(raw)) {
    return 'A database error occurred while processing your request';
  }

  const firstLine = raw
    .split('\n')
    .map((line) => line.trim())
    .find((line) => line.length);

  if (!firstLine || isPrismaInvocationMessage(firstLine)) {
    return 'An unexpected error occurred';
  }

  if (firstLine.includes('/app/dist/') || firstLine.includes('.service.js:')) {
    return 'An unexpected error occurred';
  }

  return firstLine;
}
