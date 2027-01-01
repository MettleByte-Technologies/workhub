import { callProcedure } from '../../shared/db/call-procedure';
import pool from '../../shared/db/pool';

export interface DbLeaveRow {
  id: string;
  employee_id: string;
  first_name: string;
  last_name: string;
  from_date: Date | string;
  to_date: Date | string;
  total_days: string | number;
  reason: string | null;
  status: 'pending' | 'approved' | 'rejected';
  approved_by: string | null;
  approved_at: Date | string | null;
}

export interface DbLeaveListItem extends DbLeaveRow {
  created_at: Date | string;
  total_count: string;
}

export interface DbLeaveBasic {
  id: string;
  employee_id: string;
  company_id: string;
  status: 'pending' | 'approved' | 'rejected';
}

export interface DbLeaveSummaryRow {
  base_allowance: string | number;
  adjustment_days: string | number;
  total_allowance: string | number;
  used_days: string | number;
  remaining_days: string | number;
  current_month_days: string | number;
  pending_count: string | number;
}

export interface DbAdminLeaveSummaryRow {
  approved_days: string | number;
  employees_with_leave: string | number;
  pending_count: string | number;
}

export interface ILeaveRepository {
  getEmployeeIdByUserId(userId: string): Promise<{ employeeId: string; companyId: string } | null>;

  getLeaveRequestBasic(id: string): Promise<DbLeaveBasic | null>;

  hasOverlappingLeave(
    employeeId: string,
    fromDate: string,
    toDate: string,
    excludeId?: string
  ): Promise<boolean>;

  findPendingAutoHalfDayLeaveId(
    employeeId: string,
    logDate: string,
    reasonPrefix: string
  ): Promise<string | null>;

  createLeave(
    employeeId: string,
    fromDate: string,
    toDate: string,
    totalDays: number,
    reason: string | null,
    createdBy: string
  ): Promise<string>;

  updateLeave(
    id: string,
    fromDate: string,
    toDate: string,
    totalDays: number,
    reason: string | null,
    modifiedBy: string
  ): Promise<void>;

  approveLeave(id: string, approvedBy: string): Promise<void>;

  rejectLeave(id: string, rejectedBy: string): Promise<void>;

  deleteLeave(id: string, modifiedBy: string): Promise<void>;

  bulkUpdateStatus(ids: string[], newStatus: 'approved' | 'rejected', updatedBy: string, companyId: string): Promise<void>;

  bulkDeleteLeaves(ids: string[], modifiedBy: string, companyId: string): Promise<void>;

  getLeaveById(id: string): Promise<DbLeaveRow | null>;

  getLeaves(
    companyId: string | null,
    employeeId: string | null,
    status: string | null,
    year: number | null,
    month: number | null,
    search: string | null,
    sortBy: string | null,
    sortOrder: string | null,
    limit: number,
    offset: number
  ): Promise<DbLeaveListItem[]>;

  getLeaveSummary(
    employeeId: string,
    companyId: string,
    year: number,
    currentYear: number,
    currentMonth: number
  ): Promise<DbLeaveSummaryRow | null>;

  updateCompanyLeavePolicy(
    companyId: string,
    annualPaidLeaveDays: number
  ): Promise<void>;

  getAdminLeaveSummary(
    companyId: string,
    year: number,
    month: number | null,
    employeeId: string | null
  ): Promise<DbAdminLeaveSummaryRow | null>;
}

export class LeaveRepository implements ILeaveRepository {
  async getEmployeeIdByUserId(userId: string): Promise<{ employeeId: string; companyId: string } | null> {
    const result = await pool.query(
      'SELECT id, company_id FROM employee WHERE user_id = $1 AND is_deleted = false',
      [userId]
    );
    const row = result.rows[0];
    if (!row) return null;
    return {
      employeeId: row.id,
      companyId: row.company_id,
    };
  }

  async getLeaveRequestBasic(id: string): Promise<DbLeaveBasic | null> {
    const result = await pool.query(
      `SELECT lr.id, lr.employee_id, e.company_id, lr.status
       FROM leave_request lr
       JOIN employee e ON e.id = lr.employee_id
       WHERE lr.id = $1 AND lr.is_deleted = false`,
      [id]
    );
    const row = result.rows[0];
    if (!row) return null;
    return {
      id: row.id,
      employee_id: row.employee_id,
      company_id: row.company_id,
      status: row.status,
    };
  }

  async hasOverlappingLeave(
    employeeId: string,
    fromDate: string,
    toDate: string,
    excludeId?: string
  ): Promise<boolean> {
    const result = await pool.query(
      `SELECT 1
       FROM leave_request
       WHERE employee_id = $1
         AND is_deleted = false
         AND daterange(from_date, to_date, '[]') && daterange($2::date, $3::date, '[]')
         AND ($4::uuid IS NULL OR id <> $4::uuid)
       LIMIT 1`,
      [employeeId, fromDate, toDate, excludeId ?? null]
    );
    return result.rowCount !== null && result.rowCount > 0;
  }

  async findPendingAutoHalfDayLeaveId(
    employeeId: string,
    logDate: string,
    reasonPrefix: string
  ): Promise<string | null> {
    const result = await pool.query(
      `SELECT id
       FROM leave_request
       WHERE employee_id = $1
         AND from_date = $2::date
         AND to_date = $2::date
         AND total_days = 0.5
         AND status = 'pending'
         AND is_deleted = false
         AND reason LIKE $3 || '%'
       ORDER BY created_at DESC
       LIMIT 1`,
      [employeeId, logDate, reasonPrefix]
    );
    return result.rows[0]?.id ?? null;
  }

  async createLeave(
    employeeId: string,
    fromDate: string,
    toDate: string,
    totalDays: number,
    reason: string | null,
    createdBy: string
  ): Promise<string> {
    interface Result {
      p_id: string;
    }
    const results = await callProcedure<Result>(
      'sp_add_leave_request',
      [employeeId, fromDate, toDate, totalDays, reason, createdBy],
      { type: 'procedure', outParamsCount: 1 }
    );
    const result = results[0];
    if (!result) {
      throw new Error('Failed to retrieve leave request ID from database procedure');
    }
    return result.p_id;
  }

  async updateLeave(
    id: string,
    fromDate: string,
    toDate: string,
    totalDays: number,
    reason: string | null,
    modifiedBy: string
  ): Promise<void> {
    await callProcedure(
      'sp_update_leave_request',
      [id, fromDate, toDate, totalDays, reason, modifiedBy],
      { type: 'procedure', outParamsCount: 0 }
    );
  }

  async approveLeave(id: string, approvedBy: string): Promise<void> {
    await callProcedure(
      'sp_approve_leave_request',
      [id, approvedBy],
      { type: 'procedure', outParamsCount: 0 }
    );
  }

  async rejectLeave(id: string, rejectedBy: string): Promise<void> {
    await callProcedure(
      'sp_reject_leave_request',
      [id, rejectedBy],
      { type: 'procedure', outParamsCount: 0 }
    );
  }

  async deleteLeave(id: string, modifiedBy: string): Promise<void> {
    await callProcedure(
      'sp_delete_leave_request',
      [id, modifiedBy],
      { type: 'procedure', outParamsCount: 0 }
    );
  }

  async bulkUpdateStatus(
    ids: string[],
    newStatus: 'approved' | 'rejected',
    updatedBy: string,
    companyId: string
  ): Promise<void> {
    await callProcedure(
      'sp_bulk_update_leave_requests',
      [ids, newStatus, updatedBy, companyId],
      { type: 'procedure', outParamsCount: 0 }
    );
  }

  async bulkDeleteLeaves(
    ids: string[],
    modifiedBy: string,
    companyId: string
  ): Promise<void> {
    await callProcedure(
      'sp_bulk_delete_leave_requests',
      [ids, modifiedBy, companyId],
      { type: 'procedure', outParamsCount: 0 }
    );
  }

  async getLeaveById(id: string): Promise<DbLeaveRow | null> {
    const results = await callProcedure<DbLeaveRow>(
      'sp_get_leave_request_by_id',
      [id],
      { type: 'function' }
    );
    return results[0] || null;
  }

  async getLeaves(
    companyId: string | null,
    employeeId: string | null,
    status: string | null,
    year: number | null,
    month: number | null,
    search: string | null,
    sortBy: string | null,
    sortOrder: string | null,
    limit: number,
    offset: number
  ): Promise<DbLeaveListItem[]> {
    return await callProcedure<DbLeaveListItem>(
      'sp_get_leave_requests',
      [companyId, employeeId, status, year, month, search, sortBy, sortOrder, limit, offset],
      { type: 'function' }
    );
  }

  async getLeaveSummary(
    employeeId: string,
    companyId: string,
    year: number,
    currentYear: number,
    currentMonth: number
  ): Promise<DbLeaveSummaryRow | null> {
    const results = await callProcedure<DbLeaveSummaryRow>(
      'sp_get_employee_leave_summary',
      [employeeId, companyId, year, currentYear, currentMonth],
      { type: 'function' }
    );
    return results[0] || null;
  }

  async updateCompanyLeavePolicy(
    companyId: string,
    annualPaidLeaveDays: number
  ): Promise<void> {
    await callProcedure(
      'sp_update_company_leave_policy',
      [companyId, annualPaidLeaveDays],
      { type: 'procedure', outParamsCount: 0 }
    );
  }

  async getAdminLeaveSummary(
    companyId: string,
    year: number,
    month: number | null,
    employeeId: string | null
  ): Promise<DbAdminLeaveSummaryRow | null> {
    const results = await callProcedure<DbAdminLeaveSummaryRow>(
      'sp_get_admin_leave_summary',
      [companyId, year, month, employeeId],
      { type: 'function' }
    );
    return results[0] || null;
  }
}
