import { callProcedure } from '../../shared/db/call-procedure';
import pool from '../../shared/db/pool';

export interface InviteEmployeeResult {
  p_user_id: string;
  p_employee_id: string;
}

export interface DbEmployee {
  id: string;
  company_id: string;
  user_id: string;
}

export interface DbEmployeeInviteInfo {
  id: string;
  company_id: string;
  user_id: string;
  email: string;
  first_name: string;
  last_name: string;
  status: 'active' | 'inactive';
  last_login_at: Date | null;
}

export interface DbEmployeeProfile {
  id: string;
  employee_id: number | null;
  user_id: string;
  company_id: string;
  email: string;
  first_name: string;
  last_name: string;
  designation: string | null;
  joining_date: Date | null;
  salary: number | string | null;
  bank_account_no: string | null;
  pan_card: string | null;
  ifsc_code: string | null;
  bank_customer_ref_no: string | null;
  date_of_birth: Date | null;
  phone_number: string | null;
  photo_url: string | null;
  onboarding_completed: boolean;
  status: 'active' | 'inactive';
  beneficiary_name: string | null;
  beneficiary_email: string | null;
  beneficiary_mobile: string | null;
}

export interface DbEmployeeListItem {
  id: string;
  employee_id: number | null;
  user_id: string;
  first_name: string;
  last_name: string;
  email: string;
  photo_url: string | null;
  designation: string | null;
  joining_date: Date | null;
  salary: number | string | null;
  pan_card: string | null;
  bank_account_no: string | null;
  status: 'active' | 'inactive';
  onboarding_completed: boolean;
  must_change_password: boolean;
  last_login_at: Date | null;
  total_count: string;
}

export interface DbEmployeeDetail {
  id: string;
  employee_code: number | string | null;
  email: string;
  status: 'active' | 'inactive' | 'pending';
  first_name: string;
  last_name: string;
  designation: string | null;
  joining_date: Date | null;
  salary: number | string | null;
  bank_account_no: string | null;
  pan_card?: string | null;
  pan_no?: string | null;
  ifsc_code: string | null;
  bank_customer_ref_no: string | null;
  date_of_birth: Date | null;
  phone_number: string | null;
  photo_url: string | null;
  onboarding_completed: boolean;
  last_login_at: Date | null;
  must_change_password: boolean;
  components: Array<{
    componentId: string;
    name: string;
    category: 'addition' | 'deduction';
    schedule: 'every_month' | 'annual';
    releaseMonth: number | null;
    amount: number | string;
  }>;
}

export interface InviteEmployeeRepoParams {
  companyId: string;
  email: string;
  passwordHash: string;
  firstName: string;
  lastName: string;
  designation: string;
  joiningDate: string;
  employeeId: number | null;
  panCard: string;
  bankAccountNo: string;
  components: Array<{ componentId: string; amount: number }> | null;
  createdBy: string;
}

export interface CompleteOnboardingRepoParams {
  employeeId: string;
  bankAccountNo: string;
  ifscCode: string;
  bankCustomerRefNo: string;
  dateOfBirth: string;
  phoneNumber: string;
  photoUrl: string | null;
  beneficiaryName: string | null;
  beneficiaryEmail: string | null;
  beneficiaryMobile: string | null;
  modifiedBy: string;
}

export interface UpdateEmployeeRepoParams {
  employeeId: string;
  firstName: string;
  lastName: string;
  designation: string;
  joiningDate: string;
  employeeCode: number | null;
  panCard: string;
  bankAccountNo: string;
  components: Array<{ componentId: string; amount: number }> | null;
  modifiedBy: string;
}

export interface UpdateEmployeeProfileRepoParams {
  employeeId: string;
  firstName: string;
  lastName: string;
  dateOfBirth: string | null;
  phoneNumber: string | null;
  photoUrl: string | null;
  beneficiaryName: string | null;
  bankCustomerRefNo: string | null;
  bankAccountNo: string | null;
  ifscCode: string | null;
  beneficiaryEmail: string | null;
  beneficiaryMobile: string | null;
  modifiedBy: string;
}

export interface GetEmployeesRepoParams {
  companyId: string;
  status: string | null;
  search: string | null;
  sortBy: string | null;
  sortOrder: string | null;
  limit: number;
  offset: number;
}

export interface DbEmployeeDashboardStats {
  leaves_used_ytd: number | string;
  leaves_provided: number | string;
  leaves_remaining: number | string;
  active_tasks: number | string;
  assigned_projects: number | string;
}

export interface DbEmployeeComponent {
  component_id: string;
  component_name: string;
  category: 'addition' | 'deduction';
  schedule: 'every_month' | 'annual';
  amount: number | string;
}

export interface IEmployeeRepository {
  inviteEmployee(params: InviteEmployeeRepoParams): Promise<{ userId: string; employeeId: string }>;
  completeOnboarding(params: CompleteOnboardingRepoParams): Promise<void>;
  getEmployeeByUserId(userId: string): Promise<DbEmployee | null>;
  getEmployeeByIdBasic(employeeId: string): Promise<DbEmployee | null>;
  getEmployeeById(employeeId: string): Promise<DbEmployeeDetail | null>;
  updateEmployee(params: UpdateEmployeeRepoParams): Promise<void>;
  updateEmployeeStatus(employeeId: string, status: 'active' | 'inactive', modifiedBy: string): Promise<void>;
  deleteEmployee(employeeId: string, modifiedBy: string): Promise<void>;
  bulkDeleteEmployees(employeeIds: string[], modifiedBy: string): Promise<void>;
  getCompanyName(companyId: string): Promise<string | null>;
  getEmployeesByCompany(params: GetEmployeesRepoParams): Promise<DbEmployeeListItem[]>;
  getEmployeeProfile(userId: string): Promise<DbEmployeeProfile | null>;
  createAdminEmployeeProfile(userId: string, companyId: string): Promise<void>;
  updateEmployeeProfile(params: UpdateEmployeeProfileRepoParams): Promise<void>;
  getNextEmployeeId(companyId: string): Promise<number>;
  getEmployeeForInvite(employeeId: string): Promise<DbEmployeeInviteInfo | null>;
  resendEmployeeInvite(employeeId: string, passwordHash: string, modifiedBy: string): Promise<void>;
  getEmployeeDashboardStats(
    employeeId: string,
    year: number,
    month: number
  ): Promise<DbEmployeeDashboardStats | null>;
  getEmployeeComponents(employeeId: string): Promise<DbEmployeeComponent[]>;
  updateProfileImage(
    userId: string,
    telegramFileId: string,
    telegramIv: string,
    telegramAuthTag: string,
    telegramMimeType: string,
    photoUrl: string
  ): Promise<void>;
  getProfileImage(userId: string): Promise<{
    telegram_file_id: string;
    telegram_iv: string;
    telegram_auth_tag: string;
    telegram_mime_type: string;
  } | null>;
}

export class EmployeeRepository implements IEmployeeRepository {
  async inviteEmployee(params: InviteEmployeeRepoParams): Promise<{ userId: string; employeeId: string }> {
    const dbComponents = params.components
      ? JSON.stringify(params.components.map((c) => ({ component_id: c.componentId, amount: c.amount })))
      : null;

    const results = await callProcedure<InviteEmployeeResult>(
      'sp_invite_employee',
      [
        params.companyId,
        params.email,
        params.passwordHash,
        params.firstName,
        params.lastName,
        params.designation,
        params.joiningDate,
        params.employeeId ?? null,
        params.panCard,
        params.bankAccountNo,
        dbComponents,
        params.createdBy,
      ],
      { type: 'procedure', outParamsCount: 2 }
    );

    const result = results[0];
    if (!result) {
      throw new Error('Failed to retrieve invite results from database procedure');
    }

    return {
      userId: result.p_user_id,
      employeeId: result.p_employee_id,
    };
  }

  async completeOnboarding(params: CompleteOnboardingRepoParams): Promise<void> {
    await callProcedure(
      'sp_complete_employee_onboarding',
      [
        params.employeeId,
        params.bankAccountNo,
        params.ifscCode,
        params.bankCustomerRefNo,
        params.dateOfBirth,
        params.phoneNumber,
        params.photoUrl || null,
        params.beneficiaryName || null,
        params.beneficiaryEmail || null,
        params.beneficiaryMobile || null,
        params.modifiedBy,
      ],
      { type: 'procedure', outParamsCount: 0 }
    );
  }

  async getEmployeeByUserId(userId: string): Promise<DbEmployee | null> {
    const result = await pool.query<DbEmployee>(
      'SELECT id, company_id, user_id FROM employee WHERE user_id = $1 AND is_deleted = false',
      [userId]
    );
    return result.rows[0] || null;
  }

  async getEmployeeByIdBasic(employeeId: string): Promise<DbEmployee | null> {
    const result = await pool.query<DbEmployee>(
      'SELECT id, company_id, user_id FROM employee WHERE id = $1 AND is_deleted = false',
      [employeeId]
    );
    return result.rows[0] || null;
  }

  async getEmployeeById(employeeId: string): Promise<DbEmployeeDetail | null> {
    const results = await callProcedure<DbEmployeeDetail>(
      'sp_get_employee_by_id',
      [employeeId],
      { type: 'function' }
    );
    return results[0] || null;
  }

  async updateEmployee(params: UpdateEmployeeRepoParams): Promise<void> {
    const dbComponents = params.components
      ? JSON.stringify(params.components.map((c) => ({ component_id: c.componentId, amount: c.amount })))
      : null;

    await callProcedure(
      'sp_update_employee',
      [
        params.employeeId,
        params.firstName,
        params.lastName,
        params.designation,
        params.joiningDate,
        params.employeeCode ?? null,
        params.panCard,
        params.bankAccountNo,
        dbComponents,
        params.modifiedBy,
      ],
      { type: 'procedure', outParamsCount: 0 }
    );
  }

  async updateEmployeeStatus(
    employeeId: string,
    status: 'active' | 'inactive',
    modifiedBy: string
  ): Promise<void> {
    await callProcedure(
      'sp_update_employee_status',
      [employeeId, status, modifiedBy],
      { type: 'procedure', outParamsCount: 0 }
    );
  }

  async deleteEmployee(employeeId: string, modifiedBy: string): Promise<void> {
    await callProcedure(
      'sp_delete_employee',
      [employeeId, modifiedBy],
      { type: 'procedure', outParamsCount: 0 }
    );
  }

  async bulkDeleteEmployees(employeeIds: string[], modifiedBy: string): Promise<void> {
    await callProcedure(
      'sp_bulk_delete_employee',
      [employeeIds, modifiedBy],
      { type: 'procedure', outParamsCount: 0 }
    );
  }

  async getCompanyName(companyId: string): Promise<string | null> {
    const result = await pool.query<{ name: string }>(
      'SELECT name FROM company WHERE id = $1 AND is_deleted = false',
      [companyId]
    );
    return result.rows[0]?.name || null;
  }

  async getEmployeesByCompany(params: GetEmployeesRepoParams): Promise<DbEmployeeListItem[]> {
    return callProcedure<DbEmployeeListItem>(
      'sp_get_employees_by_company',
      [
        params.companyId,
        params.status || null,
        params.search || null,
        params.sortBy || null,
        params.sortOrder || null,
        params.limit,
        params.offset,
      ],
      { type: 'function' }
    );
  }

  async getEmployeeProfile(userId: string): Promise<DbEmployeeProfile | null> {
    const result = await pool.query<DbEmployeeProfile>(
      `SELECT 
        e.id,
        e.employee_id,
        e.user_id,
        e.company_id,
        u.email,
        e.first_name,
        e.last_name,
        e.designation,
        e.joining_date,
        e.salary,
        e.bank_account_no,
        e.pan_card,
        e.ifsc_code,
        e.bank_customer_ref_no,
        e.date_of_birth,
        e.phone_number,
        e.photo_url,
        e.onboarding_completed,
        u.status,
        e.beneficiary_name,
        e.beneficiary_email,
        e.beneficiary_mobile
      FROM employee e
      JOIN app_user u ON u.id = e.user_id
      WHERE e.user_id = $1 AND e.is_deleted = false`,
      [userId]
    );
    return result.rows[0] || null;
  }

  async createAdminEmployeeProfile(userId: string, companyId: string): Promise<void> {
    await pool.query(
      `INSERT INTO employee (user_id, company_id, first_name, last_name, onboarding_completed)
       VALUES ($1, $2, 'Admin', 'User', true)
       ON CONFLICT (user_id) DO NOTHING`,
      [userId, companyId]
    );
  }

  async updateEmployeeProfile(params: UpdateEmployeeProfileRepoParams): Promise<void> {
    await callProcedure(
      'sp_update_employee_profile',
      [
        params.employeeId,
        params.firstName,
        params.lastName,
        params.dateOfBirth || null,
        params.phoneNumber || null,
        params.photoUrl || null,
        params.beneficiaryName || null,
        params.bankCustomerRefNo || null,
        params.bankAccountNo || null,
        params.ifscCode || null,
        params.beneficiaryEmail || null,
        params.beneficiaryMobile || null,
        params.modifiedBy,
      ],
      { type: 'procedure', outParamsCount: 0 }
    );
  }

  async getNextEmployeeId(companyId: string): Promise<number> {
    const result = await pool.query<{ next_id: string }>(
      'SELECT COALESCE(MAX(employee_id), 0) + 1 AS next_id FROM employee WHERE company_id = $1',
      [companyId]
    );
    return result.rows[0]?.next_id ? parseInt(result.rows[0].next_id, 10) : 1;
  }

  async getEmployeeForInvite(employeeId: string): Promise<DbEmployeeInviteInfo | null> {
    const result = await pool.query<DbEmployeeInviteInfo>(
      `SELECT 
        e.id, 
        e.company_id, 
        e.user_id, 
        e.first_name, 
        e.last_name, 
        u.email, 
        u.status, 
        u.last_login_at
      FROM employee e
      JOIN app_user u ON u.id = e.user_id
      WHERE e.id = $1 AND e.is_deleted = false`,
      [employeeId]
    );
    return result.rows[0] || null;
  }

  async resendEmployeeInvite(
    employeeId: string,
    passwordHash: string,
    modifiedBy: string
  ): Promise<void> {
    await callProcedure(
      'sp_resend_employee_invite',
      [employeeId, passwordHash, modifiedBy],
      { type: 'procedure', outParamsCount: 0 }
    );
  }

  async getEmployeeDashboardStats(
    employeeId: string,
    year: number,
    month: number
  ): Promise<DbEmployeeDashboardStats | null> {
    const rows = await callProcedure<DbEmployeeDashboardStats>(
      'sp_get_employee_dashboard_stats',
      [employeeId, year, month],
      { type: 'function' }
    );
    return rows[0] || null;
  }

  async getEmployeeComponents(employeeId: string): Promise<DbEmployeeComponent[]> {
    return callProcedure<DbEmployeeComponent>(
      'sp_get_employee_compoents',
      [employeeId],
      { type: 'function' }
    );
  }

  async updateProfileImage(
    userId: string,
    telegramFileId: string,
    telegramIv: string,
    telegramAuthTag: string,
    telegramMimeType: string,
    photoUrl: string
  ): Promise<void> {
    await callProcedure(
      'sp_update_employee_profile_image',
      [userId, telegramFileId, telegramIv, telegramAuthTag, telegramMimeType, photoUrl],
      { type: 'procedure', outParamsCount: 0 }
    );
  }

  async getProfileImage(userId: string): Promise<{
    telegram_file_id: string;
    telegram_iv: string;
    telegram_auth_tag: string;
    telegram_mime_type: string;
  } | null> {
    const results = await callProcedure<{
      telegram_file_id: string;
      telegram_iv: string;
      telegram_auth_tag: string;
      telegram_mime_type: string;
    }>(
      'sp_get_employee_profile_image',
      [userId],
      { type: 'function' }
    );
    return results[0] || null;
  }
}
