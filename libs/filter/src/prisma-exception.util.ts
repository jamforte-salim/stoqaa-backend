import { HttpStatus } from '@nestjs/common';
import { Prisma } from '@prisma/client';

export interface MappedException {
  status: HttpStatus;
  message: string;
  code?: string;
}

const UNIQUE_FIELD_MESSAGES: Record<string, string> = {
  email: 'An account with that email already exists',
  phone: 'An account with that phone number already exists',
  username: 'That username is already taken',
};

function uniqueConstraintMessage(target: unknown): string {
  const fields = Array.isArray(target) ? target : [target];
  for (const field of fields) {
    const key = String(field ?? '').toLowerCase();
    if (UNIQUE_FIELD_MESSAGES[key]) return UNIQUE_FIELD_MESSAGES[key];
  }
  const label = fields.filter(Boolean).join(', ') || 'field';
  return `A record with this ${label} already exists`;
}

export function mapPrismaException(
  exception: Prisma.PrismaClientKnownRequestError,
): MappedException {
  const code = exception.code;

  switch (code) {
    case 'P2002':
      return {
        status: HttpStatus.CONFLICT,
        message: uniqueConstraintMessage(
          (exception.meta as { target?: unknown })?.target,
        ),
        code,
      };
    case 'P2025':
      return {
        status: HttpStatus.NOT_FOUND,
        message: 'Record not found',
        code,
      };
    case 'P2003':
      return {
        status: HttpStatus.BAD_REQUEST,
        message: 'Related record does not exist',
        code,
      };
    case 'P2014':
      return {
        status: HttpStatus.BAD_REQUEST,
        message: 'Invalid relation between records',
        code,
      };
    case 'P2011':
      return {
        status: HttpStatus.BAD_REQUEST,
        message: 'A required field is missing',
        code,
      };
    case 'P2012':
      return {
        status: HttpStatus.BAD_REQUEST,
        message: 'A required argument is missing',
        code,
      };
    case 'P1000':
    case 'P1001':
    case 'P1002':
    case 'P1008':
    case 'P1017':
      return {
        status: HttpStatus.SERVICE_UNAVAILABLE,
        message:
          'Unable to connect to the database. The server is temporarily unavailable.',
        code,
      };
    default:
      return {
        status: HttpStatus.BAD_REQUEST,
        message: exception.message,
        code,
      };
  }
}

export function mapPrismaValidationException(
  exception: Prisma.PrismaClientValidationError,
): MappedException {
  return {
    status: HttpStatus.BAD_REQUEST,
    message: exception.message.split('\n').pop()?.trim() ?? exception.message,
    code: 'PRISMA_VALIDATION',
  };
}

export function mapPrismaInitializationException(
  exception: Prisma.PrismaClientInitializationError,
): MappedException {
  return {
    status: HttpStatus.SERVICE_UNAVAILABLE,
    message: `Database connection failed: ${exception.message}`,
    code: exception.errorCode,
  };
}
