import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import config from '../../config/index';
import { ConflictError, UnauthorizedError, ForbiddenError, NotFoundError, BadRequestError } from '../../shared/utils/errors';
import type { IAuthRepository, DbCompany } from './auth.repository';
import type { AdminSignupRequest, LoginRequest, UserResponse, ChangePasswordRequest, UpdateCompanyRequest, UserProfileResponse } from './auth.schema';

export interface AuthServiceResult {
  user: UserResponse;
  accessToken: string;
  refreshToken: string;
}

export interface IAuthService {
  signupAdmin(data: AdminSignupRequest): Promise<AuthServiceResult>;
  login(data: LoginRequest): Promise<AuthServiceResult>;
  refreshAccessToken(refreshToken: string): Promise<AuthServiceResult>;
  changePassword(userId: string, data: ChangePasswordRequest): Promise<void>;
  getCompany(companyId: string): Promise<DbCompany>;
  updateCompany(
    companyId: string,
    data: UpdateCompanyRequest,
    userId: string
  ): Promise<DbCompany>;
  getCurrentUserProfile(userId: string): Promise<UserProfileResponse>;
}

export class AuthService implements IAuthService {
  constructor(private readonly authRepository: IAuthRepository) {}

  async signupAdmin(data: AdminSignupRequest): Promise<AuthServiceResult> {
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
      data.adminFirstName,
      data.adminLastName,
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
        onboardingCompleted: true,
      },
      accessToken: tokens.accessToken,
      refreshToken: tokens.refreshToken,
    };
  }

  async login(data: LoginRequest): Promise<AuthServiceResult> {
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

    // Check onboarding status for employees
    let onboardingCompleted = true;
    if (dbUser.role === 'employee') {
      onboardingCompleted = await this.authRepository.getOnboardingStatus(dbUser.id);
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
        onboardingCompleted,
      },
      accessToken: tokens.accessToken,
      refreshToken: tokens.refreshToken,
    };
  }

  async refreshAccessToken(refreshToken: string): Promise<AuthServiceResult> {
    interface TokenPayload {
      sub: string;
      companyId: string;
      role: string;
    }

    let decoded: TokenPayload;
    try {
      decoded = jwt.verify(refreshToken, config.jwt.refreshSecret) as TokenPayload;
    } catch (error) {
      throw new UnauthorizedError('Invalid or expired refresh token');
    }

    const dbUser = await this.authRepository.getUserById(decoded.sub);
    if (!dbUser) {
      throw new ForbiddenError('User account not found');
    }

    if (dbUser.status !== 'active') {
      throw new ForbiddenError('Your account has been deactivated. Please contact your administrator.');
    }

    // Check onboarding status for employees
    let onboardingCompleted = true;
    if (dbUser.role === 'employee') {
      onboardingCompleted = await this.authRepository.getOnboardingStatus(dbUser.id);
    }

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
        onboardingCompleted,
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
        expiresIn: config.jwt.accessExpiresIn,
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
        expiresIn: config.jwt.refreshExpiresIn,
      }
    );

    return { accessToken, refreshToken };
  }

  async changePassword(userId: string, data: ChangePasswordRequest): Promise<void> {
    const user = await this.authRepository.getUserById(userId);
    if (!user) {
      throw new NotFoundError('User not found');
    }

    const isPasswordValid = await bcrypt.compare(data.currentPassword, user.password_hash);
    if (!isPasswordValid) {
      throw new BadRequestError('Current password is incorrect');
    }

    // Hash the new password
    const saltRounds = config.bcrypt.saltRounds;
    const passwordHash = await bcrypt.hash(data.newPassword, saltRounds);

    await this.authRepository.updatePassword(userId, passwordHash, userId);
  }

  async getCompany(companyId: string): Promise<DbCompany> {
    const company = await this.authRepository.getCompany(companyId);
    if (!company) {
      throw new NotFoundError('Company not found');
    }
    return company;
  }

  async updateCompany(
    companyId: string,
    data: UpdateCompanyRequest,
    userId: string
  ): Promise<DbCompany> {
    const company = await this.authRepository.getCompany(companyId);
    if (!company) {
      throw new NotFoundError('Company not found');
    }

    await this.authRepository.updateCompany(
      companyId,
      data.name,
      data.email || null,
      data.phone || null,
      data.address || null,
      userId
    );

    const updatedCompany = await this.authRepository.getCompany(companyId);
    if (!updatedCompany) {
      throw new NotFoundError('Company not found after update');
    }

    return updatedCompany;
  }

  async getCurrentUserProfile(userId: string): Promise<UserProfileResponse> {
    const profile = await this.authRepository.getCurrentUserProfile(userId);
    if (!profile) {
      throw new NotFoundError('User profile not found');
    }
    return {
      userId: profile.user_id,
      companyId: profile.company_id,
      email: profile.email,
      role: profile.role,
      status: profile.status,
      employeeId: profile.employee_id,
      firstName: profile.first_name,
      lastName: profile.last_name,
      photoUrl: profile.photo_url,
      onboardingCompleted: profile.onboarding_completed,
    };
  }
}
