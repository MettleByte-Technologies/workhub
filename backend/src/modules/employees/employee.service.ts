import crypto from 'crypto';
import bcrypt from 'bcrypt';
import config from '../../config/index';
import { ConflictError, ForbiddenError, NotFoundError, BadRequestError } from '../../shared/utils/errors';
import type { IEmployeeRepository } from './employee.repository';
import type { IAuthRepository } from '../auth/auth.repository';
import { AuthRepository } from '../auth/auth.repository';
import { EmployeeMapper } from './employee.mapper';
import { FileService } from '../files/file.service';
import type {
  InviteEmployeeInput,
  CompleteOnboardingInput,
  GetEmployeesQuery,
  UpdateEmployeeRequest,
  UpdateProfileRequest,
  ResendInviteInput,
  EmployeeDashboardStatsQuery,
  InviteEmployeeResponse,
  ResendInviteResponse,
  GetEmployeesResponse,
  EmployeeProfileResponse,
  EmployeeResponse,
  NextEmployeeIdResponse,
  EmployeeDashboardStatsResponse,
  EmployeeComponentItem,
} from './employee.schema';
import { sendInvitationEmail } from '../../shared/utils/email';

export interface IEmployeeService {
  inviteEmployee(
    companyId: string,
    createdBy: string,
    data: InviteEmployeeInput
  ): Promise<InviteEmployeeResponse>;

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
    query: GetEmployeesQuery
  ): Promise<GetEmployeesResponse>;

  getEmployeeProfile(
    userId: string,
    companyId?: string,
    role?: string
  ): Promise<EmployeeProfileResponse>;

  updateEmployeeProfile(
    userId: string,
    data: UpdateProfileRequest
  ): Promise<EmployeeProfileResponse>;

  getEmployeeById(
    employeeId: string,
    companyId: string,
    role: 'admin' | 'employee',
    reqUserId: string
  ): Promise<EmployeeResponse>;

  updateEmployee(
    employeeId: string,
    companyId: string,
    role: 'admin' | 'employee',
    reqUserId: string,
    data: UpdateEmployeeRequest
  ): Promise<EmployeeResponse>;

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

  bulkDeleteEmployees(
    employeeIds: string[],
    companyId: string,
    role: 'admin' | 'employee',
    reqUserId: string
  ): Promise<void>;

  getNextEmployeeId(companyId: string): Promise<NextEmployeeIdResponse>;

  getEmployeeDashboardStats(
    employeeId: string,
    companyId: string,
    role: 'admin' | 'employee',
    reqUserId: string,
    query?: EmployeeDashboardStatsQuery
  ): Promise<EmployeeDashboardStatsResponse>;

  getEmployeeComponents(
    employeeId: string,
    companyId: string,
    role: 'admin' | 'employee',
    reqUserId: string
  ): Promise<EmployeeComponentItem[]>;

  uploadProfileImage(
    userId: string,
    buffer: Buffer,
    originalName: string,
    fileUrl: string
  ): Promise<{ fileUrl: string; filename: string }>;

  getProfileImage(
    userId: string
  ): Promise<{ buffer: Buffer; mimeType: string }>;
}

export class EmployeeService implements IEmployeeService {
  constructor(
    private readonly employeeRepository: IEmployeeRepository,
    private readonly authRepository: IAuthRepository = new AuthRepository()
  ) { }

  async inviteEmployee(
    companyId: string,
    createdBy: string,
    data: InviteEmployeeInput
  ): Promise<InviteEmployeeResponse> {
    const existingUser = await this.authRepository.getUserByEmail(data.email);
    if (existingUser) {
      throw new ConflictError('An account with this email address already exists');
    }

    const saltRounds = config.bcrypt.saltRounds;
    const passwordHash = await bcrypt.hash(data.password, saltRounds);

    let inviteResult: { userId: string; employeeId: string };
    try {
      inviteResult = await this.employeeRepository.inviteEmployee({
        companyId,
        email: data.email,
        passwordHash,
        firstName: data.firstName,
        lastName: data.lastName,
        designation: data.designation,
        joiningDate: data.joiningDate,
        employeeId: data.employeeId ? Number(data.employeeId) : null,
        panCard: data.panCard,
        bankAccountNo: data.bankAccountNo,
        phoneNumber: data.phoneNumber,
        ifscCode: data.ifscCode,
        bankCustomerRefNo: data.bankCustomerRefNo ?? null,
        components: data.components || null,
        createdBy,
      });
    } catch (err: unknown) {
      const dbError = err as { code?: string; message?: string };
      if (dbError.code === '23505' || dbError.message?.includes('already assigned to another employee')) {
        throw new ConflictError(dbError.message || 'Employee ID is already assigned to another employee');
      }
      throw err;
    }

    const companyName = (await this.employeeRepository.getCompanyName(companyId)) || 'WorkHub';

    sendInvitationEmail(data.email, data.password, companyName).catch((err) => {
      console.error('Failed to trigger async invite email:', err);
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

    if (userRole === 'employee' && employee.user_id !== modifiedBy) {
      throw new ForbiddenError('You do not have permission to perform onboarding for this employee');
    } else if (userRole === 'admin' && employee.company_id !== userCompanyId) {
      throw new ForbiddenError('You can only onboard employees within your own company');
    }

    await this.employeeRepository.completeOnboarding({
      employeeId: data.employeeId,
      bankAccountNo: data.bankAccountNo,
      ifscCode: data.ifscCode,
      bankCustomerRefNo: data.bankCustomerRefNo,
      dateOfBirth: data.dateOfBirth,
      phoneNumber: data.phoneNumber,
      photoUrl: data.photoUrl || null,
      beneficiaryName: data.beneficiaryName || null,
      beneficiaryEmail: data.beneficiaryEmail || null,
      beneficiaryMobile: data.beneficiaryMobile || null,
      modifiedBy,
    });
  }

  async getEmployees(
    companyId: string,
    query: GetEmployeesQuery
  ): Promise<GetEmployeesResponse> {
    const sortFieldMapping: Record<string, string> = {
      firstName: 'first_name',
      email: 'email',
      designation: 'designation',
      joiningDate: 'joining_date',
      salary: 'salary',
      status: 'status',
      employeeId: 'employee_id',
    };

    const dbSortBy = query.sortBy ? sortFieldMapping[query.sortBy] || null : null;

    const list = await this.employeeRepository.getEmployeesByCompany({
      companyId,
      status: query.status || null,
      search: query.search || null,
      sortBy: dbSortBy,
      sortOrder: query.sortOrder || null,
      limit: query.limit,
      offset: query.offset,
    });

    const total = list.length > 0 ? parseInt(list[0].total_count, 10) : 0;
    const employees = list.map((item) => EmployeeMapper.toListItemDTO(item));

    return {
      employees,
      total,
      limit: query.limit,
      offset: query.offset,
    };
  }

  async getEmployeeProfile(
    userId: string,
    companyId?: string,
    role?: string
  ): Promise<EmployeeProfileResponse> {
    let profile = await this.employeeRepository.getEmployeeProfile(userId);
    if (!profile && role === 'admin' && companyId) {
      await this.employeeRepository.createAdminEmployeeProfile(userId, companyId);
      profile = await this.employeeRepository.getEmployeeProfile(userId);
    }
    if (!profile) {
      throw new NotFoundError('Employee profile not found or user is not an employee');
    }
    return EmployeeMapper.toProfileDTO(profile);
  }

  async updateEmployeeProfile(
    userId: string,
    data: UpdateProfileRequest
  ): Promise<EmployeeProfileResponse> {
    const employee = await this.employeeRepository.getEmployeeByUserId(userId);
    if (!employee) {
      throw new NotFoundError('Employee not found or user is not an employee');
    }

    await this.employeeRepository.updateEmployeeProfile({
      employeeId: employee.id,
      firstName: data.firstName,
      lastName: data.lastName,
      dateOfBirth: data.dateOfBirth || null,
      phoneNumber: data.phoneNumber || null,
      photoUrl: data.photoUrl || null,
      beneficiaryName: data.beneficiaryName || null,
      bankCustomerRefNo: data.bankCustomerRefNo || null,
      bankAccountNo: data.bankAccountNo || null,
      ifscCode: data.ifscCode || null,
      beneficiaryEmail: data.beneficiaryEmail || null,
      beneficiaryMobile: data.beneficiaryMobile || null,
      modifiedBy: userId,
    });

    const updatedProfile = await this.employeeRepository.getEmployeeProfile(userId);
    if (!updatedProfile) {
      throw new NotFoundError('Employee profile not found after update');
    }

    return EmployeeMapper.toProfileDTO(updatedProfile);
  }

  async getEmployeeById(
    employeeId: string,
    companyId: string,
    role: 'admin' | 'employee',
    reqUserId: string
  ): Promise<EmployeeResponse> {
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

    return EmployeeMapper.toResponseDTO(employee);
  }

  async updateEmployee(
    employeeId: string,
    companyId: string,
    role: 'admin' | 'employee',
    reqUserId: string,
    data: UpdateEmployeeRequest
  ): Promise<EmployeeResponse> {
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
      await this.employeeRepository.updateEmployee({
        employeeId,
        firstName: data.firstName,
        lastName: data.lastName,
        designation: data.designation,
        joiningDate: data.joiningDate,
        employeeCode: data.employeeId ? Number(data.employeeId) : null,
        panCard: data.panCard,
        bankAccountNo: data.bankAccountNo,
        phoneNumber: data.phoneNumber,
        ifscCode: data.ifscCode,
        bankCustomerRefNo: data.bankCustomerRefNo ?? null,
        components: data.components || null,
        modifiedBy: reqUserId,
      });
    } catch (err: unknown) {
      const dbError = err as { code?: string; message?: string };
      if (dbError.code === '23505' || dbError.message?.includes('already assigned to another employee')) {
        throw new ConflictError(dbError.message || 'Employee ID is already assigned to another employee');
      }
      throw err;
    }

    const updatedEmployee = await this.employeeRepository.getEmployeeById(employeeId);
    if (!updatedEmployee) {
      throw new NotFoundError('Employee not found after update');
    }

    return EmployeeMapper.toResponseDTO(updatedEmployee);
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

  async bulkDeleteEmployees(
    employeeIds: string[],
    _companyId: string,
    role: 'admin' | 'employee',
    reqUserId: string
  ): Promise<void> {
    if (role !== 'admin') {
      throw new ForbiddenError('Access denied: Only administrators can delete employees');
    }    

    await this.employeeRepository.bulkDeleteEmployees(employeeIds, reqUserId);
  }

  async getNextEmployeeId(companyId: string): Promise<NextEmployeeIdResponse> {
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
    } catch (err: unknown) {
      const dbError = err as { message?: string };
      if (dbError.message?.includes('already logged in')) {
        throw new BadRequestError('Cannot resend invite. Employee has already logged in.');
      }
      throw err;
    }

    const companyName = (await this.employeeRepository.getCompanyName(companyId)) || 'WorkHub';

    sendInvitationEmail(employee.email, rawPassword, companyName).catch((err) => {
      console.error('Failed to trigger async resend invite email:', err);
    });

    return {
      email: employee.email,
      employeeId: employee.id,
    };
  }

  async getEmployeeDashboardStats(
    employeeId: string,
    companyId: string,
    role: 'admin' | 'employee',
    reqUserId: string,
    query?: EmployeeDashboardStatsQuery
  ): Promise<EmployeeDashboardStatsResponse> {
    const employee = await this.employeeRepository.getEmployeeByIdBasic(employeeId);
    if (!employee) {
      throw new NotFoundError('Employee not found');
    }

    if (employee.company_id !== companyId) {
      throw new ForbiddenError('Access denied: Employee belongs to a different company');
    }

    if (role !== 'admin' && employee.user_id !== reqUserId) {
      throw new ForbiddenError('Access denied: You can only view your own dashboard statistics');
    }

    const now = new Date();
    const year = query?.year ?? now.getFullYear();
    const month = query?.month ?? (now.getMonth() + 1);

    const row = await this.employeeRepository.getEmployeeDashboardStats(
      employeeId,
      year,
      month
    );

    return EmployeeMapper.toDashboardStatsDTO(row);
  }

  async getEmployeeComponents(
    employeeId: string,
    companyId: string,
    role: 'admin' | 'employee',
    reqUserId: string
  ): Promise<EmployeeComponentItem[]> {
    const employee = await this.employeeRepository.getEmployeeByIdBasic(employeeId);
    if (!employee) {
      throw new NotFoundError('Employee not found');
    }

    if (employee.company_id !== companyId) {
      throw new ForbiddenError('Access denied: Employee belongs to a different company');
    }

    if (role !== 'admin' && employee.user_id !== reqUserId) {
      throw new ForbiddenError('Access denied: You can only view your own compensation components');
    }

    const rows = await this.employeeRepository.getEmployeeComponents(employeeId);
    return rows.map((row) => EmployeeMapper.toComponentItemDTO(row));
  }

  async uploadProfileImage(
    userId: string,
    buffer: Buffer,
    originalName: string,
    fileUrl: string
  ): Promise<{ fileUrl: string; filename: string }> {
    const fileService = new FileService();

    const { fileId } = await fileService.uploadImage(buffer, originalName);

    await this.employeeRepository.updateProfileImage(
      userId,
      fileId,
      fileUrl
    );

    return { fileUrl, filename: originalName };
  }

  async getProfileImage(
    userId: string
  ): Promise<{ buffer: Buffer; mimeType: string }> {
    const profileImage = await this.employeeRepository.getProfileImage(userId);
    
    if (!profileImage || !profileImage.profile_image_id) {
      throw new NotFoundError('Profile image not found');
    }

    const fileService = new FileService();

    const { buffer, mimeType } = await fileService.retrieveFile(profileImage.profile_image_id);

    return { buffer, mimeType: mimeType || 'image/webp' };
  }
}
