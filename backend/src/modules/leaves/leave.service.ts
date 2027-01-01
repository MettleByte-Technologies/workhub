import {
  BadRequestError,
  ConflictError,
  ForbiddenError,
  NotFoundError,
} from '../../shared/utils/errors';
import type {
  ILeaveRepository,
  DbLeaveRow,
  DbLeaveListItem,
  DbLeaveSummaryRow,
  DbAdminLeaveSummaryRow,
} from './leave.repository';

export interface ILeaveService {
  createLeave(
    userId: string,
    fromDate: string,
    toDate: string,
    totalDays: number,
    reason: string | null
  ): Promise<string>;

  updateLeave(
    id: string,
    userId: string,
    userRole: 'admin' | 'employee',
    userCompanyId: string,
    fromDate: string,
    toDate: string,
    totalDays: number,
    reason: string | null
  ): Promise<void>;

  approveLeave(id: string, userId: string, userCompanyId: string): Promise<void>;

  rejectLeave(id: string, userId: string, userCompanyId: string): Promise<void>;

  deleteLeave(
    id: string,
    userId: string,
    userRole: 'admin' | 'employee',
    userCompanyId: string
  ): Promise<void>;

  bulkUpdateStatus(
    ids: string[],
    status: 'approved' | 'rejected',
    userId: string,
    userCompanyId: string
  ): Promise<void>;

  bulkDeleteLeaves(
    ids: string[],
    userId: string,
    userCompanyId: string
  ): Promise<void>;

  getLeaveById(
    id: string,
    userId: string,
    userRole: 'admin' | 'employee',
    userCompanyId: string
  ): Promise<DbLeaveRow>;

  getLeaves(
    userId: string,
    userRole: 'admin' | 'employee',
    userCompanyId: string,
    filterEmployeeId: string | null,
    status: string | null,
    year: number | null,
    month: number | null,
    search: string | undefined,
    sortBy: string | undefined,
    sortOrder: 'asc' | 'desc' | undefined,
    limit: number,
    offset: number
  ): Promise<{
    leaves: DbLeaveListItem[];
    total: number;
    limit: number;
    offset: number;
  }>;

  getLeaveSummary(
    userId: string,
    userCompanyId: string,
    year?: number
  ): Promise<{
    row: DbLeaveSummaryRow | null;
    year: number;
    currentYear: number;
    currentMonth: number;
  }>;

  updateCompanyLeavePolicy(
    userCompanyId: string,
    annualPaidLeaveDays: number
  ): Promise<void>;

  getAdminLeaveSummary(
    userCompanyId: string,
    year?: number,
    month?: number | null,
    employeeId?: string | null
  ): Promise<{
    row: DbAdminLeaveSummaryRow | null;
    year: number;
    month: number | null;
    employeeId: string | null;
  }>;
}

export class LeaveService implements ILeaveService {
  constructor(private readonly repository: ILeaveRepository) {}

  async createLeave(
    userId: string,
    fromDate: string,
    toDate: string,
    totalDays: number,
    reason: string | null
  ): Promise<string> {
    const employeeInfo = await this.repository.getEmployeeIdByUserId(userId);
    if (!employeeInfo) {
      throw new ForbiddenError('Only employees with registered accounts can create leave requests');
    }

    const overlaps = await this.repository.hasOverlappingLeave(
      employeeInfo.employeeId,
      fromDate,
      toDate
    );
    if (overlaps) {
      throw new ConflictError('A leave request already exists for overlapping dates. Please edit or delete the existing entry instead.');
    }

    return await this.repository.createLeave(
      employeeInfo.employeeId,
      fromDate,
      toDate,
      totalDays,
      reason,
      userId
    );
  }

  async updateLeave(
    id: string,
    userId: string,
    userRole: 'admin' | 'employee',
    userCompanyId: string,
    fromDate: string,
    toDate: string,
    totalDays: number,
    reason: string | null
  ): Promise<void> {
    const basicLeave = await this.repository.getLeaveRequestBasic(id);
    if (!basicLeave) {
      throw new NotFoundError('Leave request not found');
    }

    // Tenant check
    if (basicLeave.company_id !== userCompanyId) {
      throw new ForbiddenError('Access denied: Leave request belongs to a different company');
    }

    // Ownership check (Employees can only edit their own leave requests)
    if (userRole === 'employee') {
      const employeeInfo = await this.repository.getEmployeeIdByUserId(userId);
      if (!employeeInfo || basicLeave.employee_id !== employeeInfo.employeeId) {
        throw new ForbiddenError('Access denied: Cannot edit another employee\'s leave request');
      }
    }

    // Status check
    if (basicLeave.status !== 'pending' && basicLeave.status !== 'rejected') {
      throw new BadRequestError('Only pending or rejected leave requests can be updated');
    }

    const overlaps = await this.repository.hasOverlappingLeave(
      basicLeave.employee_id,
      fromDate,
      toDate,
      id
    );
    if (overlaps) {
      throw new ConflictError('This date range overlaps with an existing leave request. Please edit or delete the existing entry instead.');
    }

    await this.repository.updateLeave(id, fromDate, toDate, totalDays, reason, userId);
  }

  async approveLeave(id: string, userId: string, userCompanyId: string): Promise<void> {
    const basicLeave = await this.repository.getLeaveRequestBasic(id);
    if (!basicLeave) {
      throw new NotFoundError('Leave request not found');
    }

    // Tenant check
    if (basicLeave.company_id !== userCompanyId) {
      throw new ForbiddenError('Access denied: Leave request belongs to a different company');
    }

    // Status check
    if (basicLeave.status !== 'pending') {
      throw new BadRequestError('Only pending leave requests can be approved');
    }

    await this.repository.approveLeave(id, userId);
  }

  async rejectLeave(id: string, userId: string, userCompanyId: string): Promise<void> {
    const basicLeave = await this.repository.getLeaveRequestBasic(id);
    if (!basicLeave) {
      throw new NotFoundError('Leave request not found');
    }

    // Tenant check
    if (basicLeave.company_id !== userCompanyId) {
      throw new ForbiddenError('Access denied: Leave request belongs to a different company');
    }

    // Status check
    if (basicLeave.status !== 'pending') {
      throw new BadRequestError('Only pending leave requests can be rejected');
    }

    await this.repository.rejectLeave(id, userId);
  }

  async bulkUpdateStatus(
    ids: string[],
    status: 'approved' | 'rejected',
    userId: string,
    userCompanyId: string
  ): Promise<void> {
    await this.repository.bulkUpdateStatus(ids, status, userId, userCompanyId);
  }

  async bulkDeleteLeaves(
    ids: string[],
    userId: string,
    userCompanyId: string
  ): Promise<void> {
    await this.repository.bulkDeleteLeaves(ids, userId, userCompanyId);
  }

  async deleteLeave(
    id: string,
    userId: string,
    userRole: 'admin' | 'employee',
    userCompanyId: string
  ): Promise<void> {
    const basicLeave = await this.repository.getLeaveRequestBasic(id);
    if (!basicLeave) {
      throw new NotFoundError('Leave request not found');
    }

    // Tenant check
    if (basicLeave.company_id !== userCompanyId) {
      throw new ForbiddenError('Access denied: Leave request belongs to a different company');
    }

    // Ownership check (Employees can only delete their own leave requests)
    if (userRole === 'employee') {
      const employeeInfo = await this.repository.getEmployeeIdByUserId(userId);
      if (!employeeInfo || basicLeave.employee_id !== employeeInfo.employeeId) {
        throw new ForbiddenError('Access denied: Cannot delete another employee\'s leave request');
      }
    }

    // Status check (only enforced for non-admin)
    if (userRole !== 'admin' && basicLeave.status !== 'pending' && basicLeave.status !== 'rejected') {
      throw new BadRequestError('Only pending or rejected leave requests can be deleted');
    }

    await this.repository.deleteLeave(id, userId);
  }

  async getLeaveById(
    id: string,
    userId: string,
    userRole: 'admin' | 'employee',
    userCompanyId: string
  ): Promise<DbLeaveRow> {
    const basicLeave = await this.repository.getLeaveRequestBasic(id);
    if (!basicLeave) {
      throw new NotFoundError('Leave request not found');
    }

    // Tenant check
    if (basicLeave.company_id !== userCompanyId) {
      throw new ForbiddenError('Access denied: Leave request belongs to a different company');
    }

    // Ownership check (Employees can only view their own leave requests)
    if (userRole === 'employee') {
      const employeeInfo = await this.repository.getEmployeeIdByUserId(userId);
      if (!employeeInfo || basicLeave.employee_id !== employeeInfo.employeeId) {
        throw new ForbiddenError('Access denied: Cannot view another employee\'s leave request');
      }
    }

    const leave = await this.repository.getLeaveById(id);
    if (!leave) {
      throw new NotFoundError('Leave request not found');
    }

    return leave;
  }

  async getLeaves(
    userId: string,
    userRole: 'admin' | 'employee',
    userCompanyId: string,
    filterEmployeeId: string | null,
    status: string | null,
    year: number | null,
    month: number | null,
    search: string | undefined,
    sortBy: string | undefined,
    sortOrder: 'asc' | 'desc' | undefined,
    limit: number,
    offset: number
  ): Promise<{
    leaves: DbLeaveListItem[];
    total: number;
    limit: number;
    offset: number;
  }> {
    let resolvedEmployeeId = filterEmployeeId;

    if (userRole === 'employee') {
      const employeeInfo = await this.repository.getEmployeeIdByUserId(userId);
      if (!employeeInfo) {
        return { leaves: [], total: 0, limit, offset };
      }
      resolvedEmployeeId = employeeInfo.employeeId;
    }

    let dbSortBy: string | null = null;
    if (sortBy) {
      const mapping: Record<string, string> = {
        fromDate: 'from_date',
        toDate: 'to_date',
        totalDays: 'total_days',
        status: 'status',
        employee: 'employee',
      };
      dbSortBy = mapping[sortBy] || null;
    }

    const list = await this.repository.getLeaves(
      userCompanyId,
      resolvedEmployeeId,
      status,
      year,
      month,
      search || null,
      dbSortBy,
      sortOrder || null,
      limit,
      offset
    );

    const total = list.length > 0 ? parseInt(list[0].total_count, 10) : 0;

    return {
      leaves: list,
      total,
      limit,
      offset,
    };
  }

  async getLeaveSummary(
    userId: string,
    userCompanyId: string,
    year?: number
  ): Promise<{
    row: DbLeaveSummaryRow | null;
    year: number;
    currentYear: number;
    currentMonth: number;
  }> {
    const now = new Date();
    const currentYear = now.getFullYear();
    const currentMonth = now.getMonth() + 1;
    const resolvedYear = year ?? currentYear;

    const employeeInfo = await this.repository.getEmployeeIdByUserId(userId);
    if (!employeeInfo) {
      return {
        row: null,
        year: resolvedYear,
        currentYear,
        currentMonth,
      };
    }

    const row = await this.repository.getLeaveSummary(
      employeeInfo.employeeId,
      userCompanyId,
      resolvedYear,
      currentYear,
      currentMonth
    );

    return {
      row,
      year: resolvedYear,
      currentYear,
      currentMonth,
    };
  }

  async updateCompanyLeavePolicy(
    userCompanyId: string,
    annualPaidLeaveDays: number
  ): Promise<void> {
    await this.repository.updateCompanyLeavePolicy(userCompanyId, annualPaidLeaveDays);
  }

  async getAdminLeaveSummary(
    userCompanyId: string,
    year?: number,
    month?: number | null,
    employeeId?: string | null
  ): Promise<{
    row: DbAdminLeaveSummaryRow | null;
    year: number;
    month: number | null;
    employeeId: string | null;
  }> {
    const resolvedYear = year ?? new Date().getFullYear();
    const resolvedMonth = month ?? null;
    const resolvedEmployeeId = employeeId ?? null;

    const row = await this.repository.getAdminLeaveSummary(
      userCompanyId,
      resolvedYear,
      resolvedMonth,
      resolvedEmployeeId
    );

    return {
      row,
      year: resolvedYear,
      month: resolvedMonth,
      employeeId: resolvedEmployeeId,
    };
  }
}
