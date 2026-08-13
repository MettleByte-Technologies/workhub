import { ConflictError, ForbiddenError, NotFoundError } from '../../shared/utils/errors';
import type { IHolidayRepository, DbHolidayRow, DbHolidayListItem } from './holiday.repository';

export interface IHolidayService {
  createHoliday(
    companyId: string,
    name: string,
    holidayDate: string,
    createdBy: string
  ): Promise<string>;

  updateHoliday(
    id: string,
    companyId: string,
    name: string,
    holidayDate: string,
    modifiedBy: string
  ): Promise<void>;

  deleteHoliday(id: string, companyId: string, modifiedBy: string): Promise<void>;

  getHolidayById(id: string, companyId: string): Promise<DbHolidayRow>;

  getHolidays(
    companyId: string,
    year: number | null,
    search: string | undefined,
    sortBy: string | undefined,
    sortOrder: 'asc' | 'desc' | undefined,
    limit: number,
    offset: number
  ): Promise<{
    holidays: DbHolidayListItem[];
    total: number;
    limit: number;
    offset: number;
  }>;
}

export class HolidayService implements IHolidayService {
  constructor(private readonly repository: IHolidayRepository) {}

  async createHoliday(
    companyId: string,
    name: string,
    holidayDate: string,
    createdBy: string
  ): Promise<string> {
    const isDuplicate = await this.repository.checkDuplicateDate(companyId, holidayDate);
    if (isDuplicate) {
      throw new ConflictError('A holiday is already scheduled on this date');
    }

    return await this.repository.createHoliday(companyId, name, holidayDate, createdBy);
  }

  async updateHoliday(
    id: string,
    companyId: string,
    name: string,
    holidayDate: string,
    modifiedBy: string
  ): Promise<void> {
    const basicHoliday = await this.repository.getHolidayByIdBasic(id);
    if (!basicHoliday) {
      throw new NotFoundError('Holiday not found');
    }

    if (basicHoliday.company_id !== companyId) {
      throw new ForbiddenError('Access denied: Holiday belongs to a different company');
    }

    const isDuplicate = await this.repository.checkDuplicateDate(companyId, holidayDate, id);
    if (isDuplicate) {
      throw new ConflictError('A holiday is already scheduled on this date');
    }

    await this.repository.updateHoliday(id, name, holidayDate, modifiedBy);
  }

  async deleteHoliday(id: string, companyId: string, modifiedBy: string): Promise<void> {
    const basicHoliday = await this.repository.getHolidayByIdBasic(id);
    if (!basicHoliday) {
      throw new NotFoundError('Holiday not found');
    }

    if (basicHoliday.company_id !== companyId) {
      throw new ForbiddenError('Access denied: Holiday belongs to a different company');
    }

    await this.repository.deleteHoliday(id, modifiedBy);
  }

  async getHolidayById(id: string, companyId: string): Promise<DbHolidayRow> {
    const basicHoliday = await this.repository.getHolidayByIdBasic(id);
    if (!basicHoliday) {
      throw new NotFoundError('Holiday not found');
    }

    if (basicHoliday.company_id !== companyId) {
      throw new ForbiddenError('Access denied: Holiday belongs to a different company');
    }

    const holiday = await this.repository.getHolidayById(id);
    if (!holiday) {
      throw new NotFoundError('Holiday not found');
    }

    return holiday;
  }

  async getHolidays(
    companyId: string,
    year: number | null,
    search: string | undefined,
    sortBy: string | undefined,
    sortOrder: 'asc' | 'desc' | undefined,
    limit: number,
    offset: number
  ): Promise<{
    holidays: DbHolidayListItem[];
    total: number;
    limit: number;
    offset: number;
  }> {
    let dbSortBy: string | null = null;
    if (sortBy) {
      const mapping: Record<string, string> = {
        name: 'name',
        holidayDate: 'holiday_date',
      };
      dbSortBy = mapping[sortBy] || null;
    }

    const list = await this.repository.getHolidays(
      companyId,
      year,
      search || null,
      dbSortBy,
      sortOrder || null,
      limit,
      offset
    );
    const total = list.length > 0 ? parseInt(list[0].total_count, 10) : 0;

    return {
      holidays: list,
      total,
      limit,
      offset,
    };
  }
}
