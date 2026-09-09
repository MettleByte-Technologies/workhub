import type { Request, Response } from 'express';
import config from '../../config/index';
import { setRefreshTokenCookie, clearRefreshTokenCookie } from '../../shared/utils/cookie';
import { UnauthorizedError, ForbiddenError } from '../../shared/utils/errors';
import { sendSuccess } from '../../shared/utils/response';
import type { IAuthService, AuthServiceResult } from './auth.service';

export class AuthController {
  constructor(private readonly authService: IAuthService) {}

  signupAdmin = async (req: Request, res: Response): Promise<void> => {
    const { user, accessToken, refreshToken } = await this.authService.signupAdmin(req.body);
    setRefreshTokenCookie(res, refreshToken);
    sendSuccess(res, { user, accessToken }, 'Administrator registration successful', 201);
  };

  login = async (req: Request, res: Response): Promise<void> => {
    const result = await this.authService.login(req.body);
    if ('mustChangePassword' in result && result.mustChangePassword) {
      sendSuccess(res, result, 'Password change required before login', 200);
      return;
    }

    const { user, accessToken, refreshToken } = result as AuthServiceResult;
    setRefreshTokenCookie(res, refreshToken);
    sendSuccess(res, { user, accessToken }, 'Login successful', 200);
  };

  forceChangePassword = async (req: Request, res: Response): Promise<void> => {
    const { user, accessToken, refreshToken } = await this.authService.forceChangePassword(req.body);
    setRefreshTokenCookie(res, refreshToken);
    sendSuccess(res, { user, accessToken }, 'Password changed successfully. Welcome to WorkHub!', 200);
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

  getCurrentUser = async (req: Request, res: Response): Promise<void> => {
    if (!req.user) {
      throw new UnauthorizedError('User context is missing');
    }
    const { id: userId } = req.user;
    const userProfile = await this.authService.getCurrentUserProfile(userId);
    sendSuccess(res, userProfile, 'User profile retrieved successfully', 200);
  };

  logout = async (_req: Request, res: Response): Promise<void> => {
    clearRefreshTokenCookie(res);
    sendSuccess(res, null, 'Logged out successfully', 200);
  };

  changePassword = async (req: Request, res: Response): Promise<void> => {
    if (!req.user) {
      throw new UnauthorizedError('User context is missing');
    }

    const { id: userId } = req.user;
    await this.authService.changePassword(userId, req.body);

    sendSuccess(res, null, 'Password changed successfully', 200);
  };

  getCompany = async (req: Request, res: Response): Promise<void> => {
    if (!req.user) {
      throw new UnauthorizedError('User context is missing');
    }

    const { companyId } = req.user;
    const company = await this.authService.getCompany(companyId);
    sendSuccess(res, company, 'Company details retrieved successfully', 200);
  };

  updateCompany = async (req: Request, res: Response): Promise<void> => {
    if (!req.user) {
      throw new UnauthorizedError('User context is missing');
    }

    const { id: userId, role, companyId } = req.user;
    if (role !== 'admin') {
      throw new ForbiddenError('Only company administrators can modify company settings');
    }

    const company = await this.authService.updateCompany(companyId, req.body, userId);
    sendSuccess(res, company, 'Company details updated successfully', 200);
  };
}
