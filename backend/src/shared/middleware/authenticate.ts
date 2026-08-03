import type { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import config from '../../config/index';
import { UnauthorizedError } from '../utils/errors';

interface TokenPayload {
  sub: string;
  companyId: string;
  role: 'admin' | 'employee';
}

export const authenticate = (req: Request, _res: Response, next: NextFunction): void => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return next(new UnauthorizedError('Access token is missing or invalid'));
  }

  const token = authHeader.split(' ')[1];
  if (!token) {
    return next(new UnauthorizedError('Access token is missing or invalid'));
  }

  try {
    const decoded = jwt.verify(token, config.jwt.accessSecret) as TokenPayload;
    req.user = {
      id: decoded.sub,
      companyId: decoded.companyId,
      role: decoded.role,
    };
    next();
  } catch (error) {
    next(new UnauthorizedError('Access token is expired or invalid'));
  }
};

export default authenticate;
