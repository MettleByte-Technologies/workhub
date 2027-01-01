const IST_TIMEZONE = 'Asia/Kolkata';

const MONTH_NAMES = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
] as const;

export interface LeaveRange {
  fromDate: string;
  toDate: string;
  totalDays: number;
}

export interface MissingDatesInput {
  todayIst: string;
  windowStart: string;
  joiningDate: string | null;
  holidaySet: ReadonlySet<string>;
  workLogDateSet: ReadonlySet<string>;
  leaveRanges: readonly LeaveRange[];
}

/**
 * Normalizes a Date or date string from Postgres to YYYY-MM-DD using local/calendar parts.
 */
export function toDateString(value: Date | string): string {
  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (/^\d{4}-\d{2}-\d{2}/.test(trimmed)) {
      return trimmed.slice(0, 10);
    }
  }
  const d = new Date(value);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Returns the current date string (YYYY-MM-DD) in Asia/Kolkata (IST).
 */
export function getIstDateString(now: Date = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: IST_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now);
}

function parseUtcDate(dateStr: string): Date {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

function formatUtcDate(date: Date): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  const d = String(date.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function addDays(dateStr: string, days: number): string {
  const dt = parseUtcDate(dateStr);
  dt.setUTCDate(dt.getUTCDate() + days);
  return formatUtcDate(dt);
}

export function isWeekend(dateStr: string): boolean {
  const day = parseUtcDate(dateStr).getUTCDay();
  return day === 0 || day === 6;
}

/**
 * Formats YYYY-MM-DD strings as "28 Dec 2026, 29 Dec 2026".
 */
export function formatReminderDates(dates: readonly string[]): string {
  return dates
    .map((dateStr) => {
      const [y, m, d] = dateStr.split('-').map(Number);
      const day = String(d).padStart(2, '0');
      const monthName = MONTH_NAMES[m - 1] ?? '';
      return `${day} ${monthName} ${y}`;
    })
    .join(', ');
}

function getFirstOfMonth(dateStr: string): string {
  const [y, m] = dateStr.split('-').map(Number);
  return `${y}-${String(m).padStart(2, '0')}-01`;
}

function getFirstOfPreviousMonth(dateStr: string): string {
  const [y, m] = dateStr.split('-').map(Number);
  if (m === 1) {
    return `${y - 1}-12-01`;
  }
  return `${y}-${String(m - 1).padStart(2, '0')}-01`;
}

/**
 * Determines the earliest date to inspect for missing work logs.
 * During the first 3 working days of the month, the previous month is also included.
 */
export function computeReminderWindowStart(
  todayIst: string,
  holidaySet: ReadonlySet<string>
): string {
  const currentMonthStart = getFirstOfMonth(todayIst);
  let workingDaysSoFar = 0;

  for (let d = currentMonthStart; d <= todayIst; d = addDays(d, 1)) {
    if (!isWeekend(d) && !holidaySet.has(d)) {
      workingDaysSoFar += 1;
    }
  }

  return workingDaysSoFar <= 3 ? getFirstOfPreviousMonth(todayIst) : currentMonthStart;
}

/**
 * Checks whether a specific date is covered by full-day leave.
 *
 * Because `leave_request` has no per-date half-day column:
 * - Single-day leave (fromDate === toDate): full-day iff totalDays >= 1 (0.5 stays partial).
 * - Multi-day leave (fromDate < toDate): treated as covering the range when totalDays >= 1
 *   so a single half day does not turn every date in the range into a partial leave.
 */
export function isFullDayLeaveCovered(
  dateStr: string,
  leaveRanges: readonly LeaveRange[]
): boolean {
  for (const leave of leaveRanges) {
    if (dateStr < leave.fromDate || dateStr > leave.toDate) {
      continue;
    }
    if (leave.totalDays >= 1) {
      return true;
    }
  }
  return false;
}

/**
 * Returns all missing working dates (ascending YYYY-MM-DD) for an employee.
 * Returns [] if today is a weekend, company holiday, or covered by full-day leave.
 */
export function computeMissingDates(input: MissingDatesInput): string[] {
  const { todayIst, windowStart, joiningDate, holidaySet, workLogDateSet, leaveRanges } = input;

  if (isWeekend(todayIst) || holidaySet.has(todayIst)) {
    return [];
  }

  if (isFullDayLeaveCovered(todayIst, leaveRanges)) {
    return [];
  }

  const effectiveStart =
    joiningDate && joiningDate > windowStart ? joiningDate : windowStart;

  if (effectiveStart > todayIst) {
    return [];
  }

  const missing: string[] = [];
  for (let d = effectiveStart; d <= todayIst; d = addDays(d, 1)) {
    if (isWeekend(d) || holidaySet.has(d)) {
      continue;
    }
    if (workLogDateSet.has(d)) {
      continue;
    }
    if (isFullDayLeaveCovered(d, leaveRanges)) {
      continue;
    }
    missing.push(d);
  }

  return missing;
}
