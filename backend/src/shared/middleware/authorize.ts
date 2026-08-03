import type { Request, Response, NextFunction } from 'express';
import { ForbiddenError } from '../utils/errors';

export const requireRole = (role: 'admin' | 'employee') => {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.user || req.user.role !== role) {
      return next(new ForbiddenError('You do not have permission to perform this action'));
    }
    next();
  };
};

export default requireRole;
