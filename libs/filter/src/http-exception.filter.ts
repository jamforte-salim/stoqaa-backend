import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { Request, Response } from 'express';

import {
  extractErrorCode,
  isConnectionError,
  mapConnectionError,
  sanitizeClientMessage,
} from './error-detail.util';
import {
  mapPrismaException,
  mapPrismaInitializationException,
  mapPrismaValidationException,
} from './prisma-exception.util';

export interface ErrorResponseBody {
  success: false;
  statusCode: number;
  message: string;
  errors?: string[];
  code?: string;
  path: string;
  timestamp: string;
}

@Catch()
export class HttpExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(HttpExceptionFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();

    const { status, message, errors, code } = this.resolveException(exception);

    if (status >= HttpStatus.INTERNAL_SERVER_ERROR) {
      this.logger.error(
        `${request.method} ${request.url} → ${status}: ${message}`,
        exception instanceof Error ? exception.stack : undefined,
      );
    } else {
      this.logger.warn(
        `${request.method} ${request.url} → ${status}: ${message}`,
      );
    }

    const body: ErrorResponseBody = {
      success: false,
      statusCode: status,
      message,
      path: request.url,
      timestamp: new Date().toISOString(),
    };

    if (errors?.length) body.errors = errors;
    if (code) body.code = code;

    response.status(status).json(body);
  }

  private resolveException(exception: unknown): {
    status: number;
    message: string;
    errors?: string[];
    code?: string;
  } {
    if (isConnectionError(exception)) {
      return mapConnectionError(extractErrorCode(exception));
    }

    if (exception instanceof HttpException) {
      return this.fromHttpException(exception);
    }

    if (exception instanceof Prisma.PrismaClientKnownRequestError) {
      const mapped = mapPrismaException(exception);
      return {
        status: mapped.status,
        message: mapped.message,
        code: mapped.code,
      };
    }

    if (exception instanceof Prisma.PrismaClientValidationError) {
      const mapped = mapPrismaValidationException(exception);
      return {
        status: mapped.status,
        message: mapped.message,
        code: mapped.code,
      };
    }

    if (exception instanceof Prisma.PrismaClientInitializationError) {
      const mapped = mapPrismaInitializationException(exception);
      return {
        status: mapped.status,
        message: mapped.message,
        code: mapped.code,
      };
    }

    if (exception instanceof Error) {
      const code = extractErrorCode(exception);
      return {
        status: this.inferStatusFromMessage(exception.message, code),
        message: sanitizeClientMessage(exception.message),
        code,
      };
    }

    return {
      status: HttpStatus.BAD_REQUEST,
      message:
        typeof exception === 'string'
          ? exception
          : 'An unexpected error occurred',
    };
  }

  private fromHttpException(exception: HttpException): {
    status: number;
    message: string;
    errors?: string[];
    code?: string;
  } {
    const status = exception.getStatus();
    const res = exception.getResponse();

    if (typeof res === 'string') {
      return { status, message: res };
    }

    const body = res as Record<string, unknown>;
    const rawMessage = body.message;
    const errors = Array.isArray(rawMessage)
      ? rawMessage.map(String)
      : Array.isArray(body.errors)
        ? (body.errors as unknown[]).map(String)
        : undefined;

    let message: string;
    if (typeof rawMessage === 'string') {
      message = rawMessage;
    } else if (errors?.length === 1) {
      message = errors[0];
    } else if (errors?.length) {
      message = String(body.error ?? 'Validation failed');
    } else {
      message = exception.message || 'Request failed';
    }

    return {
      status,
      message,
      errors,
      code: typeof body.code === 'string' ? body.code : undefined,
    };
  }

  private inferStatusFromMessage(
    message: string,
    code?: string,
  ): number {
    if (code && ['ECONNREFUSED', 'ETIMEDOUT', 'ENOTFOUND'].includes(code)) {
      return HttpStatus.SERVICE_UNAVAILABLE;
    }

    const lower = message.toLowerCase();

    if (
      lower.includes('jwt') ||
      lower.includes('unauthorized') ||
      lower.includes('invalid credentials')
    ) {
      return HttpStatus.UNAUTHORIZED;
    }

    if (lower.includes('forbidden') || lower.includes('permission')) {
      return HttpStatus.FORBIDDEN;
    }

    if (
      lower.includes('not found') ||
      lower.includes('does not exist') ||
      lower.includes('could not find')
    ) {
      return HttpStatus.NOT_FOUND;
    }

    if (
      lower.includes('unique') ||
      lower.includes('already exists') ||
      lower.includes('duplicate')
    ) {
      return HttpStatus.CONFLICT;
    }

    if (
      lower.includes('connect') ||
      lower.includes('database') ||
      lower.includes('econnrefused')
    ) {
      return HttpStatus.SERVICE_UNAVAILABLE;
    }

    if (
      lower.includes('required') ||
      lower.includes('must be') ||
      lower.includes('validation')
    ) {
      return HttpStatus.BAD_REQUEST;
    }

    return HttpStatus.BAD_REQUEST;
  }
}
