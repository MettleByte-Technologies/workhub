import { callProcedure } from '../../shared/db/call-procedure';
import pool from '../../shared/db/pool';

export interface DbUser {
  id: string;
  company_id: string;
  email: string;
  password_hash: string;
  role: 'admin' | 'employee';
  status: 'active' | 'inactive';
}

export interface SignupAdminResult {
  p_company_id: string;
  p_user_id: string;
}

export interface IAuthRepository {
  signupAdmin(
    companyName: string,
    companyEmail: string | null,
    companyPhone: string | null,
    companyAddress: string | null,
    adminEmail: string,
    passwordHash: string
  ): Promise<{ companyId: string; userId: string }>;
  getUserByEmail(email: string): Promise<DbUser | null>;
  getUserById(id: string): Promise<DbUser | null>;
  getOnboardingStatus(userId: string): Promise<boolean>;
}

export class AuthRepository implements IAuthRepository {
  async signupAdmin(
    companyName: string,
    companyEmail: string | null,
    companyPhone: string | null,
    companyAddress: string | null,
    adminEmail: string,
    passwordHash: string
  ): Promise<{ companyId: string; userId: string }> {
    const results = await callProcedure<SignupAdminResult>(
      'sp_signup_admin',
      [
        companyName,
        companyEmail || null,
        companyPhone || null,
        companyAddress || null,
        adminEmail,
        passwordHash,
      ],
      { type: 'procedure', outParamsCount: 2 }
    );

    const result = results[0];
    if (!result) {
      throw new Error('Failed to retrieve signup results from database procedure');
    }

    return {
      companyId: result.p_company_id,
      userId: result.p_user_id,
    };
  }

  async getUserByEmail(email: string): Promise<DbUser | null> {
    const results = await callProcedure<DbUser>(
      'sp_get_user_by_email',
      [email],
      { type: 'function' }
    );

    return results[0] || null;
  }

  async getUserById(id: string): Promise<DbUser | null> {
    const results = await callProcedure<DbUser>(
      'sp_get_user_by_id',
      [id],
      { type: 'function' }
    );

    return results[0] || null;
  }

  async getOnboardingStatus(userId: string): Promise<boolean> {
    // Import pool internally or use it from outer scope
    const result = await pool.query(
      'SELECT onboarding_completed FROM employee WHERE user_id = $1 AND is_deleted = false',
      [userId]
    );
    return result.rows[0]?.onboarding_completed ?? false;
  }
}
