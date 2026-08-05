import { DbLeaveRow } from './leave.repository';
import { LeaveResponse } from './leave.schema';

const formatDate = (date: Date | string | null | undefined): string | null => {
  if (!date) return null;
  const d = typeof date === 'string' ? new Date(date) : date;
  if (isNaN(d.getTime())) return null;
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

const formatDateTime = (date: Date | string | null | undefined): string | null => {
  if (!date) return null;
  const d = typeof date === 'string' ? new Date(date) : date;
  if (isNaN(d.getTime())) return null;
  return d.toISOString();
};

export class LeaveMapper {
  static toResponseDTO(row: DbLeaveRow): LeaveResponse {
    return {
      id: row.id,
      employeeId: row.employee_id,
      firstName: row.first_name,
      lastName: row.last_name,
      fromDate: formatDate(row.from_date) as string,
      toDate: formatDate(row.to_date) as string,
      totalDays: typeof row.total_days === 'string' ? parseFloat(row.total_days) : row.total_days,
      reason: row.reason,
      status: row.status,
      approvedBy: row.approved_by,
      approvedAt: formatDateTime(row.approved_at),
    };
  }

  static toResponseDTOs(rows: DbLeaveRow[]): LeaveResponse[] {
    return rows.map((row) => this.toResponseDTO(row));
  }
}
