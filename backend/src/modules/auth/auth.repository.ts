import { callProcedure } from '../../shared/db/call-procedure';
import pool from '../../shared/db/pool';

export interface DbUser {
  id: string;
  company_id: string;
  email: string;
  password_hash: string;
  role: 'admin' | 'employee';
  status: 'active' | 'inactive';
  must_change_password?: boolean;
}

export interface DbCompany {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
  address: string | null;
}

export interface DbUserProfile {
  user_id: string;
  company_id: string;
  email: string;
  role: 'admin' | 'employee';
  status: 'active' | 'inactive';
  employee_id: string | null;
  first_name: string | null;
  last_name: string | null;
  photo_url: string | null;
  onboarding_completed: boolean;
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
    adminFirstName: string,
    adminLastName: string,
    passwordHash: string
  ): Promise<{ companyId: string; userId: string }>;
  getUserByEmail(email: string): Promise<DbUser | null>;
  getUserById(id: string): Promise<DbUser | null>;
  getOnboardingStatus(userId: string): Promise<boolean>;
  updatePassword(
    userId: string,
    newPasswordHash: string,
    modifiedBy: string
  ): Promise<void>;
  forceChangePassword(
    userId: string,
    newPasswordHash: string
  ): Promise<void>;
  updateLastLogin(userId: string): Promise<void>;
  getCompany(companyId: string): Promise<DbCompany | null>;
  updateCompany(
    companyId: string,
    name: string,
    email: string | null,
    phone: string | null,
    address: string | null,
    modifiedBy: string
  ): Promise<void>;
  getCurrentUserProfile(userId: string): Promise<DbUserProfile | null>;
}


export class AuthRepository implements IAuthRepository {
  async signupAdmin(
    companyName: string,
    companyEmail: string | null,
    companyPhone: string | null,
    companyAddress: string | null,
    adminEmail: string,
    adminFirstName: string,
    adminLastName: string,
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
        adminFirstName,
        adminLastName,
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

  async updatePassword(
    userId: string,
    newPasswordHash: string,
    modifiedBy: string
  ): Promise<void> {
    await callProcedure(
      'sp_update_password',
      [userId, newPasswordHash, modifiedBy],
      { type: 'procedure', outParamsCount: 0 }
    );
  }

  async forceChangePassword(
    userId: string,
    newPasswordHash: string
  ): Promise<void> {
    await callProcedure(
      'sp_force_change_password',
      [userId, newPasswordHash],
      { type: 'procedure', outParamsCount: 0 }
    );
  }

  async updateLastLogin(userId: string): Promise<void> {
    await pool.query(
      'UPDATE app_user SET last_login_at = now() WHERE id = $1',
      [userId]
    );
  }

  async getCompany(companyId: string): Promise<DbCompany | null> {
    const results = await callProcedure<DbCompany>(
      'sp_get_company',
      [companyId],
      { type: 'function' }
    );
    return results[0] || null;
  }

  async updateCompany(
    companyId: string,
    name: string,
    email: string | null,
    phone: string | null,
    address: string | null,
    modifiedBy: string
  ): Promise<void> {
    await callProcedure(
      'sp_update_company',
      [companyId, name, email || null, phone || null, address || null, modifiedBy],
      { type: 'procedure', outParamsCount: 0 }
    );
  }

  async getCurrentUserProfile(userId: string): Promise<DbUserProfile | null> {
    const results = await callProcedure<DbUserProfile>(
      'sp_get_current_user_profile',
      [userId],
      { type: 'function' }
    );
    return results[0] || null;
  }
}
