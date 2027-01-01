import { DbLeaveRow, DbLeaveSummaryRow, DbAdminLeaveSummaryRow } from './leave.repository';
import { LeaveResponse, LeaveSummaryResponse, AdminLeaveSummaryResponse } from './leave.schema';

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

  static toSummaryDTO(
    row: DbLeaveSummaryRow | null,
    year: number,
    currentYear: number,
    currentMonth: number
  ): LeaveSummaryResponse {
    const toNumber = (val: string | number | undefined): number => {
      if (val === undefined || val === null) return 0;
      const n = typeof val === 'string' ? parseFloat(val) : val;
      return Number.isNaN(n) ? 0 : Math.round(n * 100) / 100;
    };

    if (!row) {
      return {
        year,
        baseAllowance: 12,
        adjustmentDays: 0,
        totalAllowance: 12,
        usedDays: 0,
        remainingDays: 12,
        currentMonthDays: 0,
        currentYear,
        currentMonth,
        pendingCount: 0,
      };
    }

    return {
      year,
      baseAllowance: toNumber(row.base_allowance),
      adjustmentDays: toNumber(row.adjustment_days),
      totalAllowance: toNumber(row.total_allowance),
      usedDays: toNumber(row.used_days),
      remainingDays: toNumber(row.remaining_days),
      currentMonthDays: toNumber(row.current_month_days),
      currentYear,
      currentMonth,
      pendingCount: Math.trunc(toNumber(row.pending_count)),
    };
  }

  static toAdminSummaryDTO(
    row: DbAdminLeaveSummaryRow | null,
    year: number,
    month: number | null,
    employeeId: string | null
  ): AdminLeaveSummaryResponse {
    const toNumber = (val: string | number | undefined): number => {
      if (val === undefined || val === null) return 0;
      const n = typeof val === 'string' ? parseFloat(val) : val;
      return Number.isNaN(n) ? 0 : Math.round(n * 100) / 100;
    };

    if (!row) {
      return {
        year,
        month,
        employeeId,
        approvedDays: 0,
        employeesWithLeave: 0,
        pendingCount: 0,
      };
    }

    return {
      year,
      month,
      employeeId,
      approvedDays: toNumber(row.approved_days),
      employeesWithLeave: Math.trunc(toNumber(row.employees_with_leave)),
      pendingCount: Math.trunc(toNumber(row.pending_count)),
    };
  }
}
