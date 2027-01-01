export const AUTO_HALF_DAY_LEAVE_REASON_PREFIX = 'Auto-generated half-day leave';

export interface HalfDayThresholds {
  halfDayMinHours: number;
  halfDayMaxHours: number;
}

export interface IHalfDayLeaveStore {
  hasOverlappingLeave(
    employeeId: string,
    fromDate: string,
    toDate: string,
    excludeId?: string
  ): Promise<boolean>;
  findPendingAutoHalfDayLeaveId(
    employeeId: string,
    logDate: string,
    reasonPrefix: string
  ): Promise<string | null>;
  createLeave(
    employeeId: string,
    fromDate: string,
    toDate: string,
    totalDays: number,
    reason: string | null,
    createdBy: string
  ): Promise<string>;
  deleteLeave(id: string, modifiedBy: string): Promise<void>;
}

export interface IHolidayLookup {
  checkDuplicateDate(
    companyId: string,
    holidayDate: string,
    excludeId?: string
  ): Promise<boolean>;
}

export interface SyncWorkLogInput {
  companyId: string;
  employeeId: string;
  logDate: string;
  workedHours: number;
  actorUserId: string;
  trigger: 'create' | 'update';
}

export type HalfDaySyncResult =
  | { action: 'created'; leaveId: string }
  | { action: 'deleted'; leaveId: string }
  | {
      action: 'skipped';
      reason: 'not_half_day' | 'weekend' | 'holiday' | 'leave_already_exists';
    };

/**
 * Computes worked hours matching sp_create_work_log / sp_update_work_log:
 * ROUND((EXTRACT(EPOCH FROM (exit_time - entry_time)) - (break_minutes * 60)) / 3600.0, 2)
 */
export function calculateWorkedHours(
  entryTime: string,
  exitTime: string,
  breakMinutes: number
): number {
  const entryMs = new Date(entryTime).getTime();
  const exitMs = new Date(exitTime).getTime();
  const rawHours = ((exitMs - entryMs) / 1000 - breakMinutes * 60) / 3600;
  return Math.round(rawHours * 100) / 100;
}

export function isHalfDayHours(
  workedHours: number,
  thresholds: HalfDayThresholds
): boolean {
  return (
    Number.isFinite(workedHours) &&
    workedHours >= thresholds.halfDayMinHours &&
    workedHours < thresholds.halfDayMaxHours
  );
}

export function isFullDayHours(
  workedHours: number,
  thresholds: HalfDayThresholds
): boolean {
  return Number.isFinite(workedHours) && workedHours >= thresholds.halfDayMaxHours;
}

/**
 * Checks whether a YYYY-MM-DD date string falls on Saturday or Sunday in UTC,
 * avoiding server local-timezone shifts.
 */
export function isWeekendDate(logDate: string): boolean {
  const [y, m, d] = logDate.split('-').map(Number);
  if (!y || !m || !d) return false;
  const day = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  return day === 0 || day === 6;
}

export class HalfDayLeaveSync {
  constructor(
    private readonly leaveStore: IHalfDayLeaveStore,
    private readonly holidayLookup: IHolidayLookup,
    private readonly thresholds: HalfDayThresholds
  ) {}

  async syncForWorkLog(input: SyncWorkLogInput): Promise<HalfDaySyncResult> {
    if (!isHalfDayHours(input.workedHours, this.thresholds)) {
      if (input.trigger === 'update' && isFullDayHours(input.workedHours, this.thresholds)) {
        const pendingLeaveId = await this.leaveStore.findPendingAutoHalfDayLeaveId(
          input.employeeId,
          input.logDate,
          AUTO_HALF_DAY_LEAVE_REASON_PREFIX
        );
        if (pendingLeaveId) {
          await this.leaveStore.deleteLeave(pendingLeaveId, input.actorUserId);
          return { action: 'deleted', leaveId: pendingLeaveId };
        }
      }
      return { action: 'skipped', reason: 'not_half_day' };
    }

    if (isWeekendDate(input.logDate)) {
      return { action: 'skipped', reason: 'weekend' };
    }

    const isHoliday = await this.holidayLookup.checkDuplicateDate(
      input.companyId,
      input.logDate
    );
    if (isHoliday) {
      return { action: 'skipped', reason: 'holiday' };
    }

    const exists = await this.leaveStore.hasOverlappingLeave(
      input.employeeId,
      input.logDate,
      input.logDate
    );
    if (exists) {
      return { action: 'skipped', reason: 'leave_already_exists' };
    }

    try {
      const leaveId = await this.leaveStore.createLeave(
        input.employeeId,
        input.logDate,
        input.logDate,
        0.5,
        `${AUTO_HALF_DAY_LEAVE_REASON_PREFIX} (${input.workedHours}h worked)`,
        input.actorUserId
      );
      return { action: 'created', leaveId };
    } catch (err: unknown) {
      const pgErr = err as { code?: string; constraint?: string };
      if (
        pgErr?.code === '23P01' &&
        pgErr?.constraint === 'excl_leave_request_employee_dates_active'
      ) {
        return { action: 'skipped', reason: 'leave_already_exists' };
      }
      throw err;
    }
  }
}
