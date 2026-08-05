import { DbHolidayRow } from './holiday.repository';
import { HolidayResponse } from './holiday.schema';

const formatDate = (date: Date | string): string => {
  const d = typeof date === 'string' ? new Date(date) : date;
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

export class HolidayMapper {
  static toResponseDTO(row: DbHolidayRow): HolidayResponse {
    return {
      id: row.id,
      name: row.name,
      holidayDate: formatDate(row.holiday_date),
    };
  }

  static toResponseDTOs(rows: DbHolidayRow[]): HolidayResponse[] {
    return rows.map((row) => this.toResponseDTO(row));
  }
}
