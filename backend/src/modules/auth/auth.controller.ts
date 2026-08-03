import type { Request, Response } from 'express';
import config from '../../config/index';
import { setRefreshTokenCookie, clearRefreshTokenCookie } from '../../shared/utils/cookie';
import { UnauthorizedError } from '../../shared/utils/errors';
import { sendSuccess } from '../../shared/utils/response';
import type { IAuthService } from './auth.service';

export class AuthController {
  constructor(private readonly authService: IAuthService) {}

  signupAdmin = async (req: Request, res: Response): Promise<void> => {
    const { user, accessToken, refreshToken } = await this.authService.signupAdmin(req.body);
    setRefreshTokenCookie(res, refreshToken);
    sendSuccess(res, { user, accessToken }, 'Administrator registration successful', 201);
  };

  login = async (req: Request, res: Response): Promise<void> => {
    const { user, accessToken, refreshToken } = await this.authService.login(req.body);
    setRefreshTokenCookie(res, refreshToken);
    sendSuccess(res, { user, accessToken }, 'Login successful', 200);
  };

  refresh = async (req: Request, res: Response): Promise<void> => {
    const tokenName = config.cookie.refreshTokenName;
    const refreshToken = req.cookies?.[tokenName];
    if (!refreshToken) {
      throw new UnauthorizedError('Refresh token is missing');
    }

    const { user, accessToken, refreshToken: newRefreshToken } = await this.authService.refreshAccessToken(refreshToken);
    setRefreshTokenCookie(res, newRefreshToken);
    sendSuccess(res, { user, accessToken }, 'Access token refreshed successfully', 200);
  };

  logout = async (_req: Request, res: Response): Promise<void> => {
    clearRefreshTokenCookie(res);
    sendSuccess(res, null, 'Logged out successfully', 200);
  };
}
