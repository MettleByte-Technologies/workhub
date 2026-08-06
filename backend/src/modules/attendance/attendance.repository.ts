import { callProcedure } from '../../shared/db/call-procedure';
import pool from '../../shared/db/pool';

export interface DbTimeEntry {
  id: string;
  employee_id: string;
  date: Date | string;
  entry_time: Date | string;
  exit_time: Date | string | null;
  created_at: Date | string;
  created_by: string | null;
  modified_at: Date | string | null;
  modified_by: string | null;
  is_deleted: boolean;
}

export interface DbEmployeeBasic {
  id: string;
  user_id: string;
  company_id: string;
  first_name: string;
  last_name: string;
  designation: string | null;
  joining_date: Date | string;
  salary: string | number | null;
}

export interface DbCheckOutResult {
  p_entry_time: Date | string;
  p_exit_time_out: Date | string;
  p_worked_hours: string | number;
  p_projects: any;
}

export interface IAttendanceRepository {
  getEmployeeByUserId(userId: string): Promise<DbEmployeeBasic | null>;
  getTodayTimeEntry(employeeId: string): Promise<DbTimeEntry | null>;
  checkIn(userId: string): Promise<string>;
  checkOut(userId: string, date: string, exitTime: string): Promise<DbCheckOutResult>;
}

export class AttendanceRepository implements IAttendanceRepository {
  async getEmployeeByUserId(userId: string): Promise<DbEmployeeBasic | null> {
    const result = await pool.query(
      'SELECT id, user_id, company_id, first_name, last_name, designation, joining_date, salary FROM employee WHERE user_id = $1 AND is_deleted = false',
      [userId]
    );
    return result.rows[0] || null;
  }

  async getTodayTimeEntry(employeeId: string): Promise<DbTimeEntry | null> {
    const result = await pool.query(
      'SELECT * FROM time_entry WHERE employee_id = $1 AND date = CURRENT_DATE AND is_deleted = false ORDER BY created_at DESC LIMIT 1',
      [employeeId]
    );
    return result.rows[0] || null;
  }

  async checkIn(userId: string): Promise<string> {
    interface Result {
      p_id: string;
    }
    const results = await callProcedure<Result>(
      'sp_check_in',
      [userId],
      { type: 'procedure', outParamsCount: 1 }
    );
    const result = results[0];
    if (!result) {
      throw new Error('Failed to retrieve time entry ID from check-in procedure');
    }
    return result.p_id;
  }

  async checkOut(userId: string, date: string, exitTime: string): Promise<DbCheckOutResult> {
    const results = await callProcedure<DbCheckOutResult>(
      'sp_check_out',
      [userId, date, exitTime],
      { type: 'procedure', outParamsCount: 4 }
    );
    const result = results[0];
    if (!result) {
      throw new Error('Failed to retrieve check-out result from procedure');
    }
    return result;
  }
}
