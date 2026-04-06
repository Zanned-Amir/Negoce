import {
  type ExceptionFilter,
  Catch,
  type ArgumentsHost,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Response, Request } from 'express';
import { QueryFailedError, EntityNotFoundError } from 'typeorm';
import {
  resolveUniqueMessage,
  resolveFkMessage,
  resolveCheckMessage,
  resolveNotNullMessage,
  resolveInvalidSyntaxMessage,
  resolveStringTooLongMessage,
  resolveDeadlockMessage,
} from '../utils/db-error.util';

@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger(AllExceptionsFilter.name);
  constructor(private readonly configService: ConfigService) {}

  catch(exception: unknown, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();

    const isProduction =
      this.configService.getOrThrow<string>('NODE_ENV') === 'production';

    let status = HttpStatus.INTERNAL_SERVER_ERROR;
    let message = 'Internal Server Error';
    let errorDetails: Record<string, any> = {};

    // ─── HttpException ─────────────────────────────────────────────────────
    if (exception instanceof HttpException) {
      status = exception.getStatus();
      const exceptionResponse = exception.getResponse();

      if (typeof exceptionResponse === 'object') {
        const responseObj = exceptionResponse as any;
        message = responseObj.message || exception.message;
        errorDetails = {
          ...responseObj,
          service: responseObj.service,
          method: responseObj.method,
        };
      } else {
        message = exceptionResponse as string;
      }

      if (status >= 500) {
        this.logger.error(
          `[${request.method}] ${request.url} - Status: ${status} - ${message}`,
          exception.stack,
          'ExceptionFilter',
        );
      } else {
        this.logger.warn(
          `[${request.method}] ${request.url} - Status: ${status} - ${message}`,
          'ExceptionFilter',
        );
      }

      if (!isProduction) {
        this.logger.debug(
          `Exception Stack: ${exception.stack || 'No stack available'}`,
          'ExceptionFilter',
        );
      }

      // ─── QueryFailedError ──────────────────────────────────────────────────
    } else if (exception instanceof QueryFailedError) {
      const dbError = exception as any;
      const constraint: string | undefined = dbError.constraint;
      const pgCode: string | undefined = dbError.code;

      this.logger.error(
        `[${request.method}] ${request.url} - DB QueryFailedError: ${exception.message}`,
        exception.stack,
        'ExceptionFilter',
      );

      // 23505 — Unique constraint violation
      if (pgCode === '23505' && constraint) {
        status = HttpStatus.CONFLICT;
        message = resolveUniqueMessage(constraint, dbError.detail ?? '');
        errorDetails = {
          name: 'UniqueConstraintViolation',
          constraint,
          detail: dbError.detail,
          path: request.url,
          method: request.method,
          timestamp: new Date().toISOString(),
        };

        // 23503 — Foreign key violation
      } else if (pgCode === '23503' && constraint) {
        status = HttpStatus.UNPROCESSABLE_ENTITY;
        message = resolveFkMessage(constraint, dbError.detail ?? '');
        errorDetails = {
          name: 'ForeignKeyViolation',
          constraint,
          detail: dbError.detail,
          path: request.url,
          method: request.method,
          timestamp: new Date().toISOString(),
        };

        // 23502 — Not null violation
      } else if (pgCode === '23502') {
        status = HttpStatus.BAD_REQUEST;
        message = resolveNotNullMessage(
          dbError.column ?? '',
          dbError.table ?? '',
        );
        errorDetails = {
          name: 'NotNullViolation',
          column: dbError.column,
          table: dbError.table,
          path: request.url,
          method: request.method,
          timestamp: new Date().toISOString(),
        };

        // 23514 — Check constraint violation
      } else if (pgCode === '23514') {
        status = HttpStatus.BAD_REQUEST;
        message = resolveCheckMessage(constraint, dbError.detail ?? '');
        errorDetails = {
          name: 'CheckConstraintViolation',
          constraint,
          detail: dbError.detail,
          path: request.url,
          method: request.method,
          timestamp: new Date().toISOString(),
        };

        // 23001 — Restrict violation
      } else if (pgCode === '23001') {
        status = HttpStatus.UNPROCESSABLE_ENTITY;
        message = resolveFkMessage(constraint ?? '', dbError.detail ?? '');
        errorDetails = {
          name: 'RestrictViolation',
          constraint,
          detail: dbError.detail,
          path: request.url,
          method: request.method,
          timestamp: new Date().toISOString(),
        };

        // 22P02 — Invalid input syntax
      } else if (pgCode === '22P02') {
        status = HttpStatus.BAD_REQUEST;
        message = resolveInvalidSyntaxMessage(dbError.message ?? '');
        errorDetails = {
          name: 'InvalidInputSyntax',
          detail: dbError.message,
          path: request.url,
          method: request.method,
          timestamp: new Date().toISOString(),
        };

        // 22001 — String too long
      } else if (pgCode === '22001') {
        status = HttpStatus.BAD_REQUEST;
        message = resolveStringTooLongMessage(dbError.message ?? '');
        errorDetails = {
          name: 'StringDataTooLong',
          detail: dbError.message,
          path: request.url,
          method: request.method,
          timestamp: new Date().toISOString(),
        };

        // 40001 — Serialization failure
      } else if (pgCode === '40001') {
        status = HttpStatus.CONFLICT;
        message = resolveDeadlockMessage();
        errorDetails = {
          name: 'SerializationFailure',
          path: request.url,
          method: request.method,
          timestamp: new Date().toISOString(),
        };

        // 40P01 — Deadlock
      } else if (pgCode === '40P01') {
        status = HttpStatus.CONFLICT;
        message = resolveDeadlockMessage();
        errorDetails = {
          name: 'DeadlockDetected',
          path: request.url,
          method: request.method,
          timestamp: new Date().toISOString(),
        };

        // Generic DB fallback
      } else {
        status = HttpStatus.INTERNAL_SERVER_ERROR;
        message = 'Database error occurred';
        errorDetails = {
          name: 'QueryFailedError',
          pgCode,
          path: request.url,
          method: request.method,
          timestamp: new Date().toISOString(),
        };
      }

      // ─── EntityNotFoundError ───────────────────────────────────────────────
    } else if (exception instanceof EntityNotFoundError) {
      status = HttpStatus.NOT_FOUND;
      message = 'Resource not found';

      this.logger.warn(
        `[${request.method}] ${request.url} - EntityNotFound: ${exception.message}`,
        'ExceptionFilter',
      );

      errorDetails = {
        name: 'EntityNotFoundError',
        path: request.url,
        method: request.method,
        timestamp: new Date().toISOString(),
      };

      // ─── Regular JS Error ──────────────────────────────────────────────────
    } else if (exception instanceof Error) {
      message = exception.message;

      this.logger.error(
        `[${request.method}] ${request.url} - Unhandled Exception: ${message}`,
        exception.stack,
        'ExceptionFilter',
      );

      errorDetails = {
        name: exception.name,
        message: exception.message,
        path: request.url,
        method: request.method,
        timestamp: new Date().toISOString(),
        service: (exception as any).service,
        methodName: (exception as any).method,
      };

      // ─── Unknown Error ─────────────────────────────────────────────────────
    } else {
      this.logger.error(
        `[${request.method}] ${request.url} - Unknown Exception: ${JSON.stringify(exception)}`,
        undefined,
        'ExceptionFilter',
      );

      errorDetails = {
        unknown: exception,
        path: request.url,
        method: request.method,
        timestamp: new Date().toISOString(),
      };
    }

    response
      .status(status)
      .json(
        this.buildClientResponse(
          status,
          message,
          errorDetails,
          request.url,
          isProduction,
        ),
      );
  }

  private buildClientResponse(
    status: number,
    message: string,
    errorDetails: Record<string, any>,
    path: string,
    isProduction: boolean,
  ) {
    const baseResponse = {
      statusCode: status,
      timestamp: new Date().toISOString(),
      path,
    };

    if (isProduction) {
      if (status >= 500) {
        return {
          ...baseResponse,
          message: 'An error occurred while processing your request',
          error: HttpStatus[status] || 'Internal Server Error',
        };
      }

      return {
        ...baseResponse,
        message: this.sanitizeMessage(message, errorDetails),
        error: HttpStatus[status],
        ...(Array.isArray(errorDetails.message) && {
          errors: errorDetails.message,
        }),
      };
    }

    return {
      ...baseResponse,
      message,
      error: HttpStatus[status] || 'Internal Server Error',
      details: Object.fromEntries(
        Object.entries(errorDetails).filter(([_, v]) => v != null),
      ),
    };
  }

  private sanitizeMessage(
    message: string | string[],
    errorDetails: Record<string, any>,
  ): string | string[] {
    if (Array.isArray(message)) return message;

    if (
      Array.isArray(errorDetails.message) &&
      typeof message === 'string' &&
      message.toLowerCase().includes('validation')
    ) {
      return message;
    }

    return message;
  }
}
