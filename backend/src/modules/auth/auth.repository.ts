import { callProcedure } from '../../shared/db/call-procedure';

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
}
