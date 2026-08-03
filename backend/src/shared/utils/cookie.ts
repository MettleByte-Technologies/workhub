import type { Response } from 'express';
import config from '../../config/index';

export const setRefreshTokenCookie = (res: Response, token: string): void => {
  res.cookie(config.cookie.refreshTokenName, token, {
    httpOnly: true,
    secure: config.cookie.secure,
    sameSite: config.cookie.sameSite,
    maxAge: config.cookie.maxAgeMs,
  });
};

export const clearRefreshTokenCookie = (res: Response): void => {
  res.clearCookie(config.cookie.refreshTokenName);
};
