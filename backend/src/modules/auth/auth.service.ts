import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import config from '../../config/index';
import { ConflictError, UnauthorizedError, ForbiddenError } from '../../shared/utils/errors';
import type { IAuthRepository } from './auth.repository';
import type { AdminSignupRequest, LoginRequest, AuthResponse } from './auth.schema';

export interface IAuthService {
  signupAdmin(data: AdminSignupRequest): Promise<AuthResponse>;
  login(data: LoginRequest): Promise<AuthResponse>;
}

export class AuthService implements IAuthService {
  constructor(private readonly authRepository: IAuthRepository) {}

  async signupAdmin(data: AdminSignupRequest): Promise<AuthResponse> {
    // Check if the user already exists
    const existingUser = await this.authRepository.getUserByEmail(data.adminEmail);
    if (existingUser) {
      throw new ConflictError('An account with this email address already exists');
    }

    // Hash the administrator password
    const saltRounds = config.bcrypt.saltRounds;
    const passwordHash = await bcrypt.hash(data.password, saltRounds);

    // Call stored procedure via repository
    const { companyId, userId } = await this.authRepository.signupAdmin(
      data.companyName,
      data.companyEmail || null,
      data.companyPhone || null,
      data.companyAddress || null,
      data.adminEmail,
      passwordHash
    );

    // Generate JWT access and refresh tokens
    const tokens = this.generateTokens({
      userId,
      companyId,
      role: 'admin',
    });

    return {
      user: {
        id: userId,
        companyId,
        email: data.adminEmail,
        role: 'admin',
        status: 'active',
      },
      accessToken: tokens.accessToken,
      refreshToken: tokens.refreshToken,
    };
  }

  async login(data: LoginRequest): Promise<AuthResponse> {
    // Retrieve user by email
    const dbUser = await this.authRepository.getUserByEmail(data.email);
    if (!dbUser) {
      throw new UnauthorizedError('Invalid email or password');
    }

    // Compare passwords
    const isPasswordValid = await bcrypt.compare(data.password, dbUser.password_hash);
    if (!isPasswordValid) {
      throw new UnauthorizedError('Invalid email or password');
    }

    // Check account status
    if (dbUser.status !== 'active') {
      throw new ForbiddenError('Your account has been deactivated. Please contact your administrator.');
    }

    // Generate JWT access and refresh tokens
    const tokens = this.generateTokens({
      userId: dbUser.id,
      companyId: dbUser.company_id,
      role: dbUser.role,
    });

    return {
      user: {
        id: dbUser.id,
        companyId: dbUser.company_id,
        email: dbUser.email,
        role: dbUser.role,
        status: dbUser.status,
      },
      accessToken: tokens.accessToken,
      refreshToken: tokens.refreshToken,
    };
  }

  private generateTokens(payload: { userId: string; companyId: string; role: string }) {
    const accessToken = jwt.sign(
      {
        sub: payload.userId,
        companyId: payload.companyId,
        role: payload.role,
      },
      config.jwt.accessSecret,
      {
        expiresIn: config.jwt.accessExpiresIn as any,
      }
    );

    const refreshToken = jwt.sign(
      {
        sub: payload.userId,
        companyId: payload.companyId,
        role: payload.role,
      },
      config.jwt.refreshSecret,
      {
        expiresIn: config.jwt.refreshExpiresIn as any,
      }
    );

    return { accessToken, refreshToken };
  }
}
