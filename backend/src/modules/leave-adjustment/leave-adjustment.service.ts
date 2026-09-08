import {
  BadRequestError,
  ForbiddenError,
  NotFoundError,
} from '../../shared/utils/errors';
import type {
  ILeaveAdjustmentRepository,
  DbLeaveAdjustmentRow,
} from './leave-adjustment.repository';
import type {
  CreateLeaveAdjustmentRequest,
  UpdateLeaveAdjustmentRequest,
  LockLeaveAdjustmentsRequest,
} from './leave-adjustment.schema';

export interface ILeaveAdjustmentService {
  createAdjustment(
    companyId: string,
    createdBy: string,
    data: CreateLeaveAdjustmentRequest
  ): Promise<void>;

  updateAdjustment(
    id: string,
    companyId: string,
    modifiedBy: string,
    data: UpdateLeaveAdjustmentRequest
  ): Promise<void>;

  deleteAdjustment(
    id: string,
    companyId: string,
    modifiedBy: string
  ): Promise<void>;

  getAdjustments(
    userId: string,
    role: 'admin' | 'employee',
    companyId: string,
    requestedEmployeeId?: string | null,
    year?: number
  ): Promise<DbLeaveAdjustmentRow[]>;

  lockAdjustments(
    data: LockLeaveAdjustmentsRequest
  ): Promise<void>;
}

export class LeaveAdjustmentService implements ILeaveAdjustmentService {
  constructor(private readonly repository: ILeaveAdjustmentRepository) {}

  async createAdjustment(
    companyId: string,
    createdBy: string,
    data: CreateLeaveAdjustmentRequest
  ): Promise<void> {
    const employee = await this.repository.getEmployeeByIdBasic(data.employeeId);
    if (!employee) {
      throw new NotFoundError('Employee not found');
    }

    if (employee.company_id !== companyId) {
      throw new ForbiddenError('Access denied: Employee belongs to a different company');
    }

    await this.repository.createLeaveAdjustment(
      data.employeeId,
      data.year,
      data.fromMonth,
      data.adjustmentDays,
      data.reason ?? null,
      createdBy
    );
  }

  async updateAdjustment(
    id: string,
    companyId: string,
    modifiedBy: string,
    data: UpdateLeaveAdjustmentRequest
  ): Promise<void> {
    const adjustment = await this.repository.getAdjustmentBasicById(id);
    if (!adjustment) {
      throw new NotFoundError('Leave adjustment not found');
    }

    if (adjustment.company_id !== companyId) {
      throw new ForbiddenError('Access denied: Leave adjustment belongs to a different company');
    }

    if (adjustment.is_locked) {
      throw new BadRequestError('Adjustment is locked and cannot be modified');
    }

    await this.repository.updateLeaveAdjustment(
      id,
      data.adjustmentDays,
      data.reason ?? null,
      modifiedBy
    );
  }

  async deleteAdjustment(
    id: string,
    companyId: string,
    modifiedBy: string
  ): Promise<void> {
    const adjustment = await this.repository.getAdjustmentBasicById(id);
    if (!adjustment) {
      throw new NotFoundError('Leave adjustment not found');
    }

    if (adjustment.company_id !== companyId) {
      throw new ForbiddenError('Access denied: Leave adjustment belongs to a different company');
    }

    if (adjustment.is_locked) {
      throw new BadRequestError('Adjustment is locked and cannot be deleted');
    }

    await this.repository.deleteLeaveAdjustment(id, modifiedBy);
  }

  async getAdjustments(
    userId: string,
    role: 'admin' | 'employee',
    companyId: string,
    requestedEmployeeId?: string | null,
    year?: number
  ): Promise<DbLeaveAdjustmentRow[]> {
    const queryYear = year ?? new Date().getFullYear();
    let targetEmployeeId: string | null = null;

    if (role === 'employee') {
      const employee = await this.repository.getEmployeeByUserId(userId);
      if (!employee) {
        return [];
      }
      if (employee.company_id !== companyId) {
        throw new ForbiddenError('Access denied: Company mismatch');
      }
      targetEmployeeId = employee.id;
    } else {
      if (requestedEmployeeId) {
        const employee = await this.repository.getEmployeeByIdBasic(requestedEmployeeId);
        if (!employee) {
          throw new NotFoundError('Employee not found');
        }
        if (employee.company_id !== companyId) {
          throw new ForbiddenError('Access denied: Employee belongs to a different company');
        }
        targetEmployeeId = requestedEmployeeId;
      } else {
        targetEmployeeId = null;
      }
    }

    return await this.repository.getLeaveAdjustments(companyId, targetEmployeeId, queryYear);
  }

  async lockAdjustments(data: LockLeaveAdjustmentsRequest): Promise<void> {
    await this.repository.lockLeaveAdjustments(data.year, data.month);
  }
}
