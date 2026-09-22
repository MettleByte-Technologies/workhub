import type { ExcelColumn } from '../../shared/file-generation/excel-builder.service';
import type { DbProjectWorkLog } from './project.mapper';

export const projectWorkLogExcelColumns: ExcelColumn[] = [
  { header: 'Date', key: 'date', width: 16 },
  { header: 'Description', key: 'description', width: 45 },
  { header: 'Start Time', key: 'startTime', width: 16 },
  { header: 'End Time', key: 'endTime', width: 16 },
  { header: 'Hours:Min', key: 'hoursMin', width: 14 },
];

/**
 * Formats a Date object or ISO/date string to MM-DD-YYYY.
 * Avoids UTC timezone shifts by parsing YYYY-MM-DD components directly when available.
 */
export function formatDateMMDDYYYY(dateVal: Date | string | null | undefined): string {
  if (!dateVal) return '';
  if (typeof dateVal === 'string' && /^\d{4}-\d{2}-\d{2}/.test(dateVal)) {
    const [year, month, day] = dateVal.substring(0, 10).split('-');
    return `${month}-${day}-${year}`;
  }
  const d = typeof dateVal === 'string' ? new Date(dateVal) : dateVal;
  if (isNaN(d.getTime())) return String(dateVal);
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  const year = d.getFullYear();
  return `${month}-${day}-${year}`;
}

/**
 * Formats a time string (HH:MM or HH:MM:SS) into 12-hour hh:mm AM/PM format.
 */
export function formatTime12h(timeStr: string | null | undefined): string {
  if (!timeStr) return '';
  const parts = timeStr.trim().split(':');
  if (parts.length < 2) return timeStr;

  let hour = parseInt(parts[0], 10);
  const minute = parts[1];
  if (isNaN(hour)) return timeStr;

  const ampm = hour >= 12 ? 'PM' : 'AM';
  hour = hour % 12;
  if (hour === 0) hour = 12;

  const formattedHour = String(hour).padStart(2, '0');
  return `${formattedHour}:${minute} ${ampm}`;
}

/**
 * Formats numeric hours, returning a rounded number (e.g. 2.5).
 */
export function formatHours(hours: string | number | null | undefined): number {
  if (hours == null) return 0;
  const num = typeof hours === 'number' ? hours : parseFloat(hours);
  return isNaN(num) ? 0 : Math.round(num * 100) / 100;
}

export interface ProjectWorkLogExcelRow {
  [key: string]: unknown;
  date: string;
  description: string;
  startTime: string;
  endTime: string;
  hoursMin: number;
}

export function mapProjectWorkLogsToExcelRows(logs: DbProjectWorkLog[]): ProjectWorkLogExcelRow[] {
  return logs.map((log) => ({
    date: formatDateMMDDYYYY(log.log_date),
    description: log.project_summary || '',
    startTime: formatTime12h(log.start_time),
    endTime: formatTime12h(log.end_time),
    hoursMin: formatHours(log.hours),
  }));
}
