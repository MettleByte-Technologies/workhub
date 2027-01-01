import { callProcedure } from '../../shared/db/call-procedure';
import pool from '../../shared/db/pool';

export interface DbWorkLogListItem {
  work_log_id: string;
  employee_id: string;
  first_name: string;
  last_name: string;
  log_date: Date | string;
  entry_time: Date | string;
  exit_time: Date | string;
  worked_hours: string | number;
  summary: string;
  status: string;
  total_count: string;
}

export interface DbWorkLogDetail {
  work_log_id: string;
  employee_id: string;
  log_date: Date | string;
  entry_time: Date | string;
  exit_time: Date | string;
  break_minutes: number;
  worked_hours: string | number;
  summary: string;
  status: string;
  projects: any;
}

export interface DbWorkLogBasic {
  id: string;
  employee_id: string;
  company_id: string;
  log_date: Date | string;
  status: string;
}

export interface IWorkLogRepository {
  getEmployeeByUserId(userId: string): Promise<{ id: string; companyId: string } | null>;
  hasActiveWorkLogForDate(employeeId: string, logDate: string, excludeId?: string): Promise<boolean>;
  createWorkLog(
    employeeId: string,
    logDate: string,
    entryTime: string,
    exitTime: string,
    breakMinutes: number,
    summary: string,
    projectDetailsJson: string | null,
    createdBy: string
  ): Promise<string>;
  updateWorkLog(
    workLogId: string,
    entryTime: string,
    exitTime: string,
    breakMinutes: number,
    summary: string,
    projectDetailsJson: string | null,
    modifiedBy: string
  ): Promise<void>;
  deleteWorkLog(workLogId: string, modifiedBy: string): Promise<void>;
  bulkDeleteWorkLogs(workLogIds: string[], modifiedBy: string): Promise<void>;
  bulkUpdateStatus(workLogIds: string[], action: 'approved' | 'rejected', updatedBy: string): Promise<void>;
  getWorkLogById(workLogId: string): Promise<DbWorkLogDetail | null>;
  getWorkLogBasic(workLogId: string): Promise<DbWorkLogBasic | null>;
  getWorkLogs(
    companyId: string,
    employeeId: string | null,
    fromDate: string | null,
    toDate: string | null,
    status: string | null,
    search: string | null,
    sortBy: string | null,
    sortOrder: string | null,
    limit: number,
    offset: number
  ): Promise<DbWorkLogListItem[]>;
  getEmployeeProjects(userId: string): Promise<{ id: string; name: string }[]>;
}

export class WorkLogRepository implements IWorkLogRepository {
  async getEmployeeByUserId(userId: string): Promise<{ id: string; companyId: string } | null> {
    const result = await pool.query(
      'SELECT id, company_id FROM employee WHERE user_id = $1 AND is_deleted = false',
      [userId]
    );
    const row = result.rows[0];
    if (!row) return null;
    return {
      id: row.id,
      companyId: row.company_id,
    };
  }

  async createWorkLog(
    employeeId: string,
    logDate: string,
    entryTime: string,
    exitTime: string,
    breakMinutes: number,
    summary: string,
    projectDetailsJson: string | null,
    createdBy: string
  ): Promise<string> {
    interface Result {
      p_work_log_id: string;
    }
    const results = await callProcedure<Result>(
      'sp_create_work_log',
      [employeeId, logDate, entryTime, exitTime, breakMinutes, summary, projectDetailsJson, createdBy],
      { type: 'procedure', outParamsCount: 1 }
    );
    const result = results[0];
    if (!result) {
      throw new Error('Failed to retrieve work log ID from stored procedure');
    }
    return result.p_work_log_id;
  }

  async updateWorkLog(
    workLogId: string,
    entryTime: string,
    exitTime: string,
    breakMinutes: number,
    summary: string,
    projectDetailsJson: string | null,
    modifiedBy: string
  ): Promise<void> {
    await callProcedure(
      'sp_update_work_log',
      [workLogId, entryTime, exitTime, breakMinutes, summary, projectDetailsJson, modifiedBy],
      { type: 'procedure', outParamsCount: 0 }
    );
  }

  async deleteWorkLog(workLogId: string, modifiedBy: string): Promise<void> {
    await callProcedure(
      'sp_delete_work_log',
      [workLogId, modifiedBy],
      { type: 'procedure', outParamsCount: 0 }
    );
  }

  async bulkDeleteWorkLogs(workLogIds: string[], modifiedBy: string): Promise<void> {
    await callProcedure(
      'sp_bulk_delete_work_logs',
      [workLogIds, modifiedBy],
      { type: 'procedure', outParamsCount: 0 }
    );
  }

  async bulkUpdateStatus(workLogIds: string[], action: 'approved' | 'rejected', updatedBy: string): Promise<void> {
    await callProcedure(
      'sp_bulk_update_work_logs',
      [workLogIds, action, updatedBy],
      { type: 'procedure', outParamsCount: 0 }
    );
  }

  async getWorkLogById(workLogId: string): Promise<DbWorkLogDetail | null> {
    const results = await callProcedure<DbWorkLogDetail>(
      'sp_get_work_log_by_id',
      [workLogId],
      { type: 'function' }
    );
    return results[0] || null;
  }

  async hasActiveWorkLogForDate(
    employeeId: string,
    logDate: string,
    excludeId?: string
  ): Promise<boolean> {
    const result = await pool.query(
      `SELECT 1
       FROM work_log
       WHERE employee_id = $1
         AND log_date = $2::date
         AND is_deleted = false
         AND ($3::uuid IS NULL OR id <> $3::uuid)
       LIMIT 1`,
      [employeeId, logDate, excludeId ?? null]
    );
    return result.rowCount !== null && result.rowCount > 0;
  }

  async getWorkLogBasic(workLogId: string): Promise<DbWorkLogBasic | null> {
    const result = await pool.query(
      `SELECT wl.id, wl.employee_id, e.company_id, to_char(wl.log_date, 'YYYY-MM-DD') AS log_date, wl.status
       FROM work_log wl
       JOIN employee e ON e.id = wl.employee_id
       WHERE wl.id = $1 AND wl.is_deleted = false`,
      [workLogId]
    );
    const row = result.rows[0];
    if (!row) return null;
    return {
      id: row.id,
      employee_id: row.employee_id,
      company_id: row.company_id,
      log_date: row.log_date,
      status: row.status,
    };
  }

  async getWorkLogs(
    companyId: string,
    employeeId: string | null,
    fromDate: string | null,
    toDate: string | null,
    status: string | null,
    search: string | null,
    sortBy: string | null,
    sortOrder: string | null,
    limit: number,
    offset: number
  ): Promise<DbWorkLogListItem[]> {
    return await callProcedure<DbWorkLogListItem>(
      'sp_get_work_logs',
      [companyId, employeeId, fromDate, toDate, status, search, sortBy, sortOrder, limit, offset],
      { type: 'function' }
    );
  }

  async getEmployeeProjects(userId: string): Promise<{ id: string; name: string }[]> {
    const result = await pool.query(
      `SELECT p.id, p.name 
       FROM project p
       JOIN project_member pm ON pm.project_id = p.id
       JOIN employee e ON e.id = pm.employee_id
       WHERE e.user_id = $1 AND p.is_deleted = false AND pm.is_deleted = false AND e.is_deleted = false`,
      [userId]
    );
    return result.rows;
  }
}
