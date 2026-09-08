import type { DbLeaveAdjustmentRow } from './leave-adjustment.repository';
import type { LeaveAdjustmentResponse } from './leave-adjustment.schema';

const formatDateTime = (date: Date | string | null | undefined): string | null => {
  if (!date) return null;
  const d = typeof date === 'string' ? new Date(date) : date;
  if (isNaN(d.getTime())) return null;
  return d.toISOString();
};

export class LeaveAdjustmentMapper {
  static toResponseDTO(row: DbLeaveAdjustmentRow): LeaveAdjustmentResponse {
    return {
      adjustmentId: row.adjustment_id,
      employeeId: row.employee_id ?? null,
      employeeName: row.employee_name ?? null,
      fromMonth: row.from_month,
      adjustmentDays:
        typeof row.adjustment_days === 'string'
          ? parseFloat(row.adjustment_days)
          : Number(row.adjustment_days),
      reason: row.reason,
      isLocked: Boolean(row.is_locked),
      createdByName: row.created_by_name,
      createdAt: formatDateTime(row.created_at),
      modifiedByName: row.modified_by_name,
      modifiedAt: formatDateTime(row.modified_at),
    };
  }

  static toResponseDTOs(rows: DbLeaveAdjustmentRow[]): LeaveAdjustmentResponse[] {
    return rows.map((row) => this.toResponseDTO(row));
  }
}
