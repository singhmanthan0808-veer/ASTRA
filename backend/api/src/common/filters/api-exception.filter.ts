import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { Request, Response } from 'express';

function getErrorCode(status: number, hasDetails: boolean): string {
  if (status === 400 && hasDetails) return 'VALIDATION_ERROR';

  const codes: Record<number, string> = {
    400: 'BAD_REQUEST',
    401: 'UNAUTHORIZED',
    403: 'FORBIDDEN',
    404: 'RESOURCE_NOT_FOUND',
    409: 'CONFLICT',
    422: 'UNPROCESSABLE_ENTITY',
    429: 'TOO_MANY_REQUESTS',
  };

  return codes[status] ??
    (status >= 500 ? 'INTERNAL_SERVER_ERROR' : 'HTTP_ERROR');
}

@Catch()
export class ApiExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(ApiExceptionFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const context = host.switchToHttp();
    const response = context.getResponse<Response>();
    const request = context.getRequest<Request>();

    const status =
      exception instanceof HttpException
        ? exception.getStatus()
        : HttpStatus.INTERNAL_SERVER_ERROR;

    let message = 'Internal server error.';
    let details: string[] | undefined;

    if (exception instanceof HttpException) {
      const exceptionResponse = exception.getResponse();

      if (typeof exceptionResponse === 'string') {
        message = exceptionResponse;
      } else if (
        typeof exceptionResponse === 'object' &&
        exceptionResponse !== null
      ) {
        const body = exceptionResponse as {
          message?: unknown;
        };

        if (Array.isArray(body.message)) {
          details = body.message.map(String);
          message = 'Request validation failed.';
        } else if (typeof body.message === 'string') {
          message = body.message;
        }
      }
    } else {
      const error = exception as Error & {
        code?: string;
        meta?: unknown;
        clientVersion?: string;
      };

      const prismaDetails = error.name?.startsWith('PrismaClient')
        ? JSON.stringify({
            code: error.code,
            meta: error.meta,
            clientVersion: error.clientVersion,
          })
        : undefined;

      this.logger.error(
        `${request.method} ${request.path} failed: ${error.name}: ${error.message}` +
        (prismaDetails ? `\nPrisma diagnostic: ${prismaDetails}` : ''),
        error.stack,
      );
    }

    response.status(status).json({
      success: false,
      error: {
        code: getErrorCode(status, Boolean(details?.length)),
        message,
        ...(details?.length ? { details } : {}),
      },
      meta: {
        timestamp: new Date().toISOString(),
        path: request.path,
      },
    });
  }
}