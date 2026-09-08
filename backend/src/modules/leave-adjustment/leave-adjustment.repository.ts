import { callProcedure } from '../../shared/db/call-procedure';
import pool from '../../shared/db/pool';

export interface DbLeaveAdjustmentRow {
  adjustment_id: string;
  employee_id?: string | null;
  employee_name?: string | null;
  from_month: number;
  adjustment_days: string | number;
  reason: string | null;
  is_locked: boolean;
  created_by_name: string | null;
  created_at: Date | string | null;
  modified_by_name: string | null;
  modified_at: Date | string | null;
}

export interface DbLeaveAdjustmentBasic {
  id: string;
  employee_id: string;
  company_id: string;
  year: number;
  from_month: number;
  is_locked: boolean;
  is_deleted: boolean;
}

export interface DbEmployeeBasic {
  id: string;
  company_id: string;
  user_id: string;
}

export interface ILeaveAdjustmentRepository {
  getEmployeeByIdBasic(employeeId: string): Promise<DbEmployeeBasic | null>;
  getEmployeeByUserId(userId: string): Promise<DbEmployeeBasic | null>;
  getAdjustmentBasicById(id: string): Promise<DbLeaveAdjustmentBasic | null>;
  createLeaveAdjustment(
    employeeId: string,
    year: number,
    fromMonth: number,
    adjustmentDays: number,
    reason: string | null,
    createdBy: string
  ): Promise<void>;
  updateLeaveAdjustment(
    adjustmentId: string,
    adjustmentDays: number,
    reason: string | null,
    modifiedBy: string
  ): Promise<void>;
  deleteLeaveAdjustment(id: string, modifiedBy: string): Promise<void>;
  getLeaveAdjustments(
    companyId: string,
    employeeId: string | null,
    year: number
  ): Promise<DbLeaveAdjustmentRow[]>;
  lockLeaveAdjustments(year: number, month: number): Promise<void>;
}

export class LeaveAdjustmentRepository implements ILeaveAdjustmentRepository {
  async getEmployeeByIdBasic(employeeId: string): Promise<DbEmployeeBasic | null> {
    const result = await pool.query(
      'SELECT id, company_id, user_id FROM employee WHERE id = $1 AND is_deleted = false',
      [employeeId]
    );
    return result.rows[0] || null;
  }

  async getEmployeeByUserId(userId: string): Promise<DbEmployeeBasic | null> {
    const result = await pool.query(
      'SELECT id, company_id, user_id FROM employee WHERE user_id = $1 AND is_deleted = false',
      [userId]
    );
    return result.rows[0] || null;
  }

  async getAdjustmentBasicById(id: string): Promise<DbLeaveAdjustmentBasic | null> {
    const result = await pool.query(
      `SELECT la.id, la.employee_id, e.company_id, la.year, la.from_month, la.is_locked, la.is_deleted
       FROM leave_adjustment la
       JOIN employee e ON e.id = la.employee_id
       WHERE la.id = $1 AND la.is_deleted = false`,
      [id]
    );
    return result.rows[0] || null;
  }

  async createLeaveAdjustment(
    employeeId: string,
    year: number,
    fromMonth: number,
    adjustmentDays: number,
    reason: string | null,
    createdBy: string
  ): Promise<void> {
    await callProcedure(
      'sp_create_leave_adjustment',
      [employeeId, year, fromMonth, adjustmentDays, reason, createdBy],
      { type: 'procedure', outParamsCount: 0 }
    );
  }

  async updateLeaveAdjustment(
    adjustmentId: string,
    adjustmentDays: number,
    reason: string | null,
    modifiedBy: string
  ): Promise<void> {
    await callProcedure(
      'sp_update_leave_adjustment',
      [adjustmentId, adjustmentDays, reason, modifiedBy],
      { type: 'procedure', outParamsCount: 0 }
    );
  }

  async deleteLeaveAdjustment(id: string, modifiedBy: string): Promise<void> {
    await pool.query(
      `UPDATE leave_adjustment
       SET is_deleted = true,
           modified_at = now(),
           modified_by = $2
       WHERE id = $1 AND is_locked = false AND is_deleted = false`,
      [id, modifiedBy]
    );
  }

  async getLeaveAdjustments(
    companyId: string,
    employeeId: string | null,
    year: number
  ): Promise<DbLeaveAdjustmentRow[]> {
    const result = await pool.query<DbLeaveAdjustmentRow>(
      `SELECT 
        la.id AS adjustment_id,
        la.employee_id,
        emp.first_name || ' ' || emp.last_name AS employee_name,
        la.from_month,
        la.adjustment_days,
        la.reason,
        la.is_locked,
        e1.first_name || ' ' || e1.last_name AS created_by_name,
        la.created_at,
        e2.first_name || ' ' || e2.last_name AS modified_by_name,
        la.modified_at
      FROM leave_adjustment la
      JOIN employee emp ON emp.id = la.employee_id
      LEFT JOIN employee e1 ON e1.user_id = la.created_by
      LEFT JOIN employee e2 ON e2.user_id = la.modified_by
      WHERE emp.company_id = $1
        AND ($2::uuid IS NULL OR la.employee_id = $2::uuid)
        AND la.year = $3
        AND la.is_deleted = false
      ORDER BY la.from_month ASC, la.created_at DESC`,
      [companyId, employeeId || null, year]
    );
    return result.rows;
  }

  async lockLeaveAdjustments(year: number, month: number): Promise<void> {
    await callProcedure(
      'sp_lock_leave_adjustments',
      [year, month],
      { type: 'procedure', outParamsCount: 0 }
    );
  }
}
