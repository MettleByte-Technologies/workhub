import type { RequestHandler } from 'express';

/**
 * Express async route handler wrapper that automatically catches exceptions
 * and forwards them to the centralized error handling middleware.
 */
export const asyncHandler = (fn: RequestHandler): RequestHandler =>
  (req, res, next) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };

export default asyncHandler;
