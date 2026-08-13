import { callProcedure } from '../../shared/db/call-procedure';
import pool from '../../shared/db/pool';

export interface DbHolidayRow {
  id: string;
  name: string;
  holiday_date: Date | string;
}

export interface DbHolidayListItem {
  id: string;
  name: string;
  holiday_date: Date | string;
  total_count: string;
}

export interface DbHolidayBasic {
  id: string;
  company_id: string;
}

export interface IHolidayRepository {
  createHoliday(
    companyId: string,
    name: string,
    holidayDate: string,
    createdBy: string
  ): Promise<string>;

  updateHoliday(
    id: string,
    name: string,
    holidayDate: string,
    modifiedBy: string
  ): Promise<void>;

  deleteHoliday(id: string, modifiedBy: string): Promise<void>;

  getHolidayById(id: string): Promise<DbHolidayRow | null>;

  getHolidayByIdBasic(id: string): Promise<DbHolidayBasic | null>;

  getHolidays(
    companyId: string,
    year: number | null,
    search: string | null,
    sortBy: string | null,
    sortOrder: string | null,
    limit: number,
    offset: number
  ): Promise<DbHolidayListItem[]>;

  checkDuplicateDate(
    companyId: string,
    holidayDate: string,
    excludeId?: string
  ): Promise<boolean>;
}

export class HolidayRepository implements IHolidayRepository {
  async createHoliday(
    companyId: string,
    name: string,
    holidayDate: string,
    createdBy: string
  ): Promise<string> {
    interface Result {
      p_id: string;
    }
    const results = await callProcedure<Result>(
      'sp_add_holiday',
      [companyId, name, holidayDate, createdBy],
      { type: 'procedure', outParamsCount: 1 }
    );
    const result = results[0];
    if (!result) {
      throw new Error('Failed to retrieve holiday ID from database procedure');
    }
    return result.p_id;
  }

  async updateHoliday(
    id: string,
    name: string,
    holidayDate: string,
    modifiedBy: string
  ): Promise<void> {
    await callProcedure(
      'sp_update_holiday',
      [id, name, holidayDate, modifiedBy],
      { type: 'procedure', outParamsCount: 0 }
    );
  }

  async deleteHoliday(id: string, modifiedBy: string): Promise<void> {
    await callProcedure(
      'sp_delete_holiday',
      [id, modifiedBy],
      { type: 'procedure', outParamsCount: 0 }
    );
  }

  async getHolidayById(id: string): Promise<DbHolidayRow | null> {
    const results = await callProcedure<DbHolidayRow>(
      'sp_get_holiday_by_id',
      [id],
      { type: 'function' }
    );
    return results[0] || null;
  }

  async getHolidayByIdBasic(id: string): Promise<DbHolidayBasic | null> {
    const result = await pool.query(
      'SELECT id, company_id FROM holiday WHERE id = $1 AND is_deleted = false',
      [id]
    );
    return result.rows[0] || null;
  }

  async getHolidays(
    companyId: string,
    year: number | null,
    search: string | null,
    sortBy: string | null,
    sortOrder: string | null,
    limit: number,
    offset: number
  ): Promise<DbHolidayListItem[]> {
    return await callProcedure<DbHolidayListItem>(
      'sp_get_holidays',
      [companyId, year, search || null, sortBy || null, sortOrder || null, limit, offset],
      { type: 'function' }
    );
  }

  async checkDuplicateDate(
    companyId: string,
    holidayDate: string,
    excludeId?: string
  ): Promise<boolean> {
    const query = excludeId
      ? 'SELECT 1 FROM holiday WHERE company_id = $1 AND holiday_date = $2 AND id != $3 AND is_deleted = false'
      : 'SELECT 1 FROM holiday WHERE company_id = $1 AND holiday_date = $2 AND is_deleted = false';
    const params = excludeId ? [companyId, holidayDate, excludeId] : [companyId, holidayDate];
    const result = await pool.query(query, params);
    return (result.rowCount ?? 0) > 0;
  }
}
