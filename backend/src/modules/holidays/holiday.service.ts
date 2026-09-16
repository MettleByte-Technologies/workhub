import { BadRequestError, ConflictError, ForbiddenError, NotFoundError } from '../../shared/utils/errors';
import type { IHolidayRepository, DbHolidayRow, DbHolidayListItem } from './holiday.repository';

export interface CreateHolidayDTO {
  name: string;
  holidayDate?: string;
  startDate?: string;
  endDate?: string;
}

export interface CreateHolidayResult {
  ids: string[];
  count: number;
}

function getDatesBetween(startDateStr: string, endDateStr: string): string[] {
  const dates: string[] = [];
  const [sYear, sMonth, sDay] = startDateStr.split('-').map(Number);
  const [eYear, eMonth, eDay] = endDateStr.split('-').map(Number);

  const current = new Date(Date.UTC(sYear, sMonth - 1, sDay));
  const end = new Date(Date.UTC(eYear, eMonth - 1, eDay));

  while (current <= end) {
    const y = current.getUTCFullYear();
    const m = String(current.getUTCMonth() + 1).padStart(2, '0');
    const d = String(current.getUTCDate()).padStart(2, '0');
    dates.push(`${y}-${m}-${d}`);
    current.setUTCDate(current.getUTCDate() + 1);
  }
  return dates;
}

export interface IHolidayService {
  createHoliday(
    companyId: string,
    data: CreateHolidayDTO,
    createdBy: string
  ): Promise<CreateHolidayResult>;

  updateHoliday(
    id: string,
    companyId: string,
    name: string,
    holidayDate: string,
    modifiedBy: string
  ): Promise<void>;

  deleteHoliday(id: string, companyId: string, modifiedBy: string): Promise<void>;

  bulkDeleteHolidays(ids: string[], companyId: string, modifiedBy: string): Promise<void>;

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
    data: CreateHolidayDTO,
    createdBy: string
  ): Promise<CreateHolidayResult> {
    const startDate = data.startDate || data.holidayDate;
    const endDate = data.endDate || data.holidayDate || data.startDate;

    if (!startDate) {
      throw new BadRequestError('Holiday date is required');
    }

    const dates = endDate && startDate <= endDate
      ? getDatesBetween(startDate, endDate)
      : [startDate];

    const duplicateDates = await this.repository.checkDuplicateDates(companyId, dates);
    if (duplicateDates.length > 0) {
      if (duplicateDates.length === 1) {
        throw new ConflictError(`A holiday is already scheduled on ${duplicateDates[0]}`);
      }
      throw new ConflictError(`Holidays are already scheduled on: ${duplicateDates.join(', ')}`);
    }

    const ids = await this.repository.createHolidays(companyId, data.name.trim(), dates, createdBy);
    return { ids, count: ids.length };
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

    await this.repository.updateHoliday(id, name.trim(), holidayDate, modifiedBy);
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

  async bulkDeleteHolidays(
    ids: string[],
    companyId: string,
    modifiedBy: string
  ): Promise<void> {
    for (const id of ids) {
      const basicHoliday = await this.repository.getHolidayByIdBasic(id);
      if (!basicHoliday) {
        throw new NotFoundError(`Holiday with ID ${id} not found`);
      }

      if (basicHoliday.company_id !== companyId) {
        throw new ForbiddenError(`Access denied: Holiday with ID ${id} belongs to a different company`);
      }
    }

    await this.repository.bulkDeleteHolidays(ids, modifiedBy);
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
