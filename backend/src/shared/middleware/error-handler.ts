import type { Request, Response, NextFunction } from 'express';
import { AppError } from '../utils/errors';
import { sendError } from '../utils/response';
import config from '../../config/index';

/**
 * Express error handler middleware.
 * Formats all errors into the standard API error response envelope.
 */
export function errorHandler(
  err: Error,
  _req: Request,
  res: Response,
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  _next: NextFunction
): void {
  let statusCode = 500;
  let code = 'INTERNAL_SERVER_ERROR';
  let message = 'An unexpected error occurred';
  let details: unknown = undefined;

  if (err instanceof AppError) {
    statusCode = err.statusCode;
    code = err.code;
    message = err.message;
    if ('details' in err) {
      details = (err as any).details;
    }
  } else {
    // Log unexpected developer/system errors
    console.error('💥 Unhandled application error:', err);
  }

  // In development, provide additional error details for debugging if it's an unexpected error
  let responseDetails = details;
  if (config.env === 'development' && !(err instanceof AppError)) {
    responseDetails = {
      stack: err.stack,
      ...(details ? { details } : {}),
    };
  }

  sendError(res, statusCode, code, message, responseDetails);
}

export default errorHandler;
