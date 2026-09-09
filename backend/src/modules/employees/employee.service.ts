import crypto from 'crypto';
import bcrypt from 'bcrypt';
import config from '../../config/index';
import { ConflictError, ForbiddenError, NotFoundError, BadRequestError } from '../../shared/utils/errors';
import type { IEmployeeRepository, DbEmployeeProfile, DbEmployeeDetail } from './employee.repository';
import type {
  InviteEmployeeInput,
  CompleteOnboardingInput,
  UpdateEmployeeRequest,
  UpdateProfileRequest,
  ResendInviteInput,
  ResendInviteResponse,
} from './employee.schema';
import { AuthRepository } from '../auth/auth.repository';
import { sendInvitationEmail } from '../../shared/utils/email';

export interface IEmployeeService {
  inviteEmployee(
    companyId: string,
    createdBy: string,
    data: InviteEmployeeInput
  ): Promise<{ userId: string; employeeId: string }>;

  resendInvite(
    employeeId: string,
    companyId: string,
    role: 'admin' | 'employee',
    modifiedBy: string,
    data?: ResendInviteInput
  ): Promise<ResendInviteResponse>;


  completeOnboarding(
    modifiedBy: string,
    userRole: 'admin' | 'employee',
    userCompanyId: string,
    data: CompleteOnboardingInput
  ): Promise<void>;

  getEmployees(
    companyId: string,
    status: 'active' | 'inactive' | undefined,
    search: string | undefined,
    sortBy: string | undefined,
    sortOrder: 'asc' | 'desc' | undefined,
    limit: number,
    offset: number
  ): Promise<{
    employees: any[];
    total: number;
    limit: number;
    offset: number;
  }>;

  getEmployeeProfile(userId: string, companyId?: string, role?: string): Promise<DbEmployeeProfile>;

  updateEmployeeProfile(
    userId: string,
    data: UpdateProfileRequest
  ): Promise<DbEmployeeProfile>;

  getEmployeeById(
    employeeId: string,
    companyId: string,
    role: 'admin' | 'employee',
    reqUserId: string
  ): Promise<DbEmployeeDetail>;

  updateEmployee(
    employeeId: string,
    companyId: string,
    role: 'admin' | 'employee',
    reqUserId: string,
    data: UpdateEmployeeRequest
  ): Promise<DbEmployeeDetail>;

  updateEmployeeStatus(
    employeeId: string,
    companyId: string,
    role: 'admin' | 'employee',
    reqUserId: string,
    status: 'active' | 'inactive'
  ): Promise<void>;

  deleteEmployee(
    employeeId: string,
    companyId: string,
    role: 'admin' | 'employee',
    reqUserId: string
  ): Promise<void>;

  getNextEmployeeId(companyId: string): Promise<{ nextEmployeeId: number }>;
}

export class EmployeeService implements IEmployeeService {
  private readonly authRepository = new AuthRepository();

  constructor(private readonly employeeRepository: IEmployeeRepository) {}

  async inviteEmployee(
    companyId: string,
    createdBy: string,
    data: InviteEmployeeInput
  ): Promise<{ userId: string; employeeId: string }> {
    const existingUser = await this.authRepository.getUserByEmail(data.email);
    if (existingUser) {
      throw new ConflictError('An account with this email address already exists');
    }

    const saltRounds = config.bcrypt.saltRounds;
    const passwordHash = await bcrypt.hash(data.password, saltRounds);

    let inviteResult;
    try {
      inviteResult = await this.employeeRepository.inviteEmployee(
        companyId,
        data.email,
        passwordHash,
        data.firstName,
        data.lastName,
        data.designation,
        data.joiningDate,
        data.employeeId ? Number(data.employeeId) : null,
        data.panCard,
        data.bankAccountNo,
        data.components || null,
        createdBy
      );
    } catch (err: any) {
      if (err.code === '23505' || err.message?.includes('already assigned to another employee')) {
        throw new ConflictError(err.message || 'Employee ID is already assigned to another employee');
      }
      throw err;
    }

    const companyName = await this.employeeRepository.getCompanyName(companyId) || 'WorkHub';

    sendInvitationEmail(data.email, data.password, companyName).catch((err) => {
      console.error('❌ Failed to trigger async invite email:', err);
    });

    return inviteResult;
  }

  async completeOnboarding(
    modifiedBy: string,
    userRole: 'admin' | 'employee',
    userCompanyId: string,
    data: CompleteOnboardingInput
  ): Promise<void> {
    const employee = await this.employeeRepository.getEmployeeByIdBasic(data.employeeId);
    if (!employee) {
      throw new NotFoundError('Employee not found');
    }

    if (userRole === 'employee') {
      if (employee.user_id !== modifiedBy) {
        throw new ForbiddenError('You do not have permission to perform onboarding for this employee');
      }
    } else if (userRole === 'admin') {
      if (employee.company_id !== userCompanyId) {
        throw new ForbiddenError('You can only onboard employees within your own company');
      }
    }

    await this.employeeRepository.completeOnboarding(
      data.employeeId,
      data.bankAccountNo,
      data.ifscCode,
      data.bankCustomerRefNo,
      data.dateOfBirth,
      data.phoneNumber,
      data.photoUrl || null,
      data.beneficiaryName || null,
      data.beneficiaryEmail || null,
      data.beneficiaryMobile || null,
      modifiedBy
    );
  }

  async getEmployees(
    companyId: string,
    status: 'active' | 'inactive' | undefined,
    search: string | undefined,
    sortBy: string | undefined,
    sortOrder: 'asc' | 'desc' | undefined,
    limit: number,
    offset: number
  ): Promise<{
    employees: any[];
    total: number;
    limit: number;
    offset: number;
  }> {
    let dbSortBy: string | null = null;
    if (sortBy) {
      const mapping: Record<string, string> = {
        firstName: 'first_name',
        email: 'email',
        designation: 'designation',
        joiningDate: 'joining_date',
        salary: 'salary',
        status: 'status',
      };
      dbSortBy = mapping[sortBy] || null;
    }

    const list = await this.employeeRepository.getEmployeesByCompany(
      companyId,
      status || null,
      search || null,
      dbSortBy,
      sortOrder || null,
      limit,
      offset
    );

    const total = list.length > 0 ? parseInt(list[0].total_count, 10) : 0;

    const employees = list.map((item) => ({
      id: item.id,
      userId: item.user_id,
      firstName: item.first_name,
      lastName: item.last_name,
      email: item.email,
      designation: item.designation,
      joiningDate: item.joining_date,
      salary: item.salary ? parseFloat(item.salary.toString()) : null,
      status: item.status,
      onboardingCompleted: item.onboarding_completed,
      employeeId: item.employee_id,
      panCard: item.pan_card,
      bankAccountNo: item.bank_account_no,
      lastLoginAt: item.last_login_at,
      mustChangePassword: item.must_change_password,
    }));

    return { employees, total, limit, offset };
  }

  async getEmployeeProfile(userId: string, companyId?: string, role?: string): Promise<DbEmployeeProfile> {
    let profile = await this.employeeRepository.getEmployeeProfile(userId);
    if (!profile && role === 'admin' && companyId) {
      await this.employeeRepository.createAdminEmployeeProfile(userId, companyId);
      profile = await this.employeeRepository.getEmployeeProfile(userId);
    }
    if (!profile) {
      throw new NotFoundError('Employee profile not found or user is not an employee');
    }
    return profile;
  }

  async updateEmployeeProfile(
    userId: string,
    data: UpdateProfileRequest
  ): Promise<DbEmployeeProfile> {
    const employee = await this.employeeRepository.getEmployeeByUserId(userId);
    if (!employee) {
      throw new NotFoundError('Employee not found or user is not an employee');
    }

    await this.employeeRepository.updateEmployeeProfile(
      employee.id,
      data.firstName,
      data.lastName,
      data.dateOfBirth || null,
      data.phoneNumber || null,
      data.photoUrl || null,
      data.beneficiaryName || null,
      data.bankCustomerRefNo || null,
      data.bankAccountNo || null,
      data.ifscCode || null,
      data.beneficiaryEmail || null,
      data.beneficiaryMobile || null,
      userId
    );

    const updatedProfile = await this.employeeRepository.getEmployeeProfile(userId);
    if (!updatedProfile) {
      throw new NotFoundError('Employee profile not found after update');
    }

    return updatedProfile;
  }

  async getEmployeeById(
    employeeId: string,
    companyId: string,
    role: 'admin' | 'employee',
    reqUserId: string
  ): Promise<DbEmployeeDetail> {
    const basicEmployee = await this.employeeRepository.getEmployeeByIdBasic(employeeId);
    if (!basicEmployee) {
      throw new NotFoundError('Employee not found');
    }

    if (basicEmployee.company_id !== companyId) {
      throw new ForbiddenError('Access denied: Employee belongs to a different company');
    }

    if (role === 'employee' && basicEmployee.user_id !== reqUserId) {
      throw new ForbiddenError('Access denied: Cannot view details of another employee');
    }

    const employee = await this.employeeRepository.getEmployeeById(employeeId);
    if (!employee) {
      throw new NotFoundError('Employee details not found');
    }

    return employee;
  }

  async updateEmployee(
    employeeId: string,
    companyId: string,
    role: 'admin' | 'employee',
    reqUserId: string,
    data: UpdateEmployeeRequest
  ): Promise<DbEmployeeDetail> {
    if (role !== 'admin') {
      throw new ForbiddenError('Access denied: Only administrators can update employee details');
    }

    const basicEmployee = await this.employeeRepository.getEmployeeByIdBasic(employeeId);
    if (!basicEmployee) {
      throw new NotFoundError('Employee not found');
    }

    if (basicEmployee.company_id !== companyId) {
      throw new ForbiddenError('Access denied: Employee belongs to a different company');
    }

    try {
      await this.employeeRepository.updateEmployee(
        employeeId,
        data.firstName,
        data.lastName,
        data.designation,
        data.joiningDate,
        data.employeeId ? Number(data.employeeId) : null,
        data.panCard,
        data.bankAccountNo,
        data.components || null,
        reqUserId
      );
    } catch (err: any) {
      if (err.code === '23505' || err.message?.includes('already assigned to another employee')) {
        throw new ConflictError(err.message || 'Employee ID is already assigned to another employee');
      }
      throw err;
    }

    const updatedEmployee = await this.employeeRepository.getEmployeeById(employeeId);
    if (!updatedEmployee) {
      throw new NotFoundError('Employee not found after update');
    }

    return updatedEmployee;
  }

  async updateEmployeeStatus(
    employeeId: string,
    companyId: string,
    role: 'admin' | 'employee',
    reqUserId: string,
    status: 'active' | 'inactive'
  ): Promise<void> {
    if (role !== 'admin') {
      throw new ForbiddenError('Access denied: Only administrators can update employee status');
    }

    const basicEmployee = await this.employeeRepository.getEmployeeByIdBasic(employeeId);
    if (!basicEmployee) {
      throw new NotFoundError('Employee not found');
    }

    if (basicEmployee.company_id !== companyId) {
      throw new ForbiddenError('Access denied: Employee belongs to a different company');
    }

    await this.employeeRepository.updateEmployeeStatus(employeeId, status, reqUserId);
  }

  async deleteEmployee(
    employeeId: string,
    companyId: string,
    role: 'admin' | 'employee',
    reqUserId: string
  ): Promise<void> {
    if (role !== 'admin') {
      throw new ForbiddenError('Access denied: Only administrators can delete employees');
    }

    const basicEmployee = await this.employeeRepository.getEmployeeByIdBasic(employeeId);
    if (!basicEmployee) {
      throw new NotFoundError('Employee not found');
    }

    if (basicEmployee.company_id !== companyId) {
      throw new ForbiddenError('Access denied: Employee belongs to a different company');
    }

    await this.employeeRepository.deleteEmployee(employeeId, reqUserId);
  }

  async getNextEmployeeId(companyId: string): Promise<{ nextEmployeeId: number }> {
    const nextEmployeeId = await this.employeeRepository.getNextEmployeeId(companyId);
    return { nextEmployeeId };
  }

  async resendInvite(
    employeeId: string,
    companyId: string,
    role: 'admin' | 'employee',
    modifiedBy: string,
    data?: ResendInviteInput
  ): Promise<ResendInviteResponse> {
    if (role !== 'admin') {
      throw new ForbiddenError('Access denied: Only administrators can resend invitations');
    }

    const employee = await this.employeeRepository.getEmployeeForInvite(employeeId);
    if (!employee) {
      throw new NotFoundError('Employee not found');
    }

    if (employee.company_id !== companyId) {
      throw new ForbiddenError('Access denied: Employee belongs to a different company');
    }

    if (employee.last_login_at !== null) {
      throw new BadRequestError('Cannot resend invite. Employee has already logged in.');
    }

    if (employee.status === 'inactive') {
      throw new BadRequestError('Cannot resend invite to an inactive employee');
    }

    // Generate temporary password if not explicitly supplied
    const rawPassword =
      data?.password && data.password.trim() !== ''
        ? data.password.trim()
        : `${crypto.randomBytes(4).toString('hex')}Aa1!`;

    const saltRounds = config.bcrypt.saltRounds;
    const passwordHash = await bcrypt.hash(rawPassword, saltRounds);

    try {
      await this.employeeRepository.resendEmployeeInvite(
        employeeId,
        passwordHash,
        modifiedBy
      );
    } catch (err: any) {
      if (err.message?.includes('already logged in')) {
        throw new BadRequestError('Cannot resend invite. Employee has already logged in.');
      }
      throw err;
    }

    const companyName = (await this.employeeRepository.getCompanyName(companyId)) || 'WorkHub';

    sendInvitationEmail(employee.email, rawPassword, companyName).catch((err) => {
      console.error('❌ Failed to trigger async resend invite email:', err);
    });

    return {
      email: employee.email,
      employeeId: employee.id,
    };
  }
}

