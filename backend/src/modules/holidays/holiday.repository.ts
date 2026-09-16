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

  createHolidays(
    companyId: string,
    name: string,
    holidayDates: string[],
    createdBy: string
  ): Promise<string[]>;

  updateHoliday(
    id: string,
    name: string,
    holidayDate: string,
    modifiedBy: string
  ): Promise<void>;

  deleteHoliday(id: string, modifiedBy: string): Promise<void>;
  
  bulkDeleteHolidays(holidayIds: string[], modifiedBy: string): Promise<void>;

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

  checkDuplicateDates(
    companyId: string,
    holidayDates: string[],
    excludeId?: string
  ): Promise<string[]>;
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

  async createHolidays(
    companyId: string,
    name: string,
    holidayDates: string[],
    createdBy: string
  ): Promise<string[]> {
    if (holidayDates.length === 0) return [];

    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      const createdIds: string[] = [];

      for (const holidayDate of holidayDates) {
        interface Result {
          p_id: string;
        }
        const results = await callProcedure<Result>(
          'sp_add_holiday',
          [companyId, name, holidayDate, createdBy],
          { type: 'procedure', outParamsCount: 1, client }
        );
        const result = results[0];
        if (result?.p_id) {
          createdIds.push(result.p_id);
        }
      }

      await client.query('COMMIT');
      return createdIds;
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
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

  async bulkDeleteHolidays(holidayIds: string[], modifiedBy: string): Promise<void> {
    await callProcedure(
      'sp_bulk_delete_holidays',
      [holidayIds, modifiedBy],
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

  async checkDuplicateDates(
    companyId: string,
    holidayDates: string[],
    excludeId?: string
  ): Promise<string[]> {
    if (holidayDates.length === 0) return [];
    const query = excludeId
      ? `SELECT holiday_date FROM holiday WHERE company_id = $1 AND holiday_date = ANY($2::date[]) AND id != $3 AND is_deleted = false`
      : `SELECT holiday_date FROM holiday WHERE company_id = $1 AND holiday_date = ANY($2::date[]) AND is_deleted = false`;
    const params = excludeId ? [companyId, holidayDates, excludeId] : [companyId, holidayDates];
    const result = await pool.query(query, params);
    return result.rows.map((r: { holiday_date: Date | string }) => {
      const d = new Date(r.holiday_date);
      const y = d.getFullYear();
      const m = String(d.getMonth() + 1).padStart(2, '0');
      const day = String(d.getDate()).padStart(2, '0');
      return `${y}-${m}-${day}`;
    });
  }
}
