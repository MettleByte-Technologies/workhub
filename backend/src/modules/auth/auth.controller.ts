import type { Request, Response } from 'express';
import { sendSuccess } from '../../shared/utils/response';
import type { IAuthService } from './auth.service';

export class AuthController {
  constructor(private readonly authService: IAuthService) {}

  signupAdmin = async (req: Request, res: Response): Promise<void> => {
    const result = await this.authService.signupAdmin(req.body);
    sendSuccess(res, result, 'Administrator registration successful', 201);
  };

  login = async (req: Request, res: Response): Promise<void> => {
    const result = await this.authService.login(req.body);
    sendSuccess(res, result, 'Login successful', 200);
  };
}
