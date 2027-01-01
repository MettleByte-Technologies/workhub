import { callProcedure } from '../../shared/db/call-procedure';

export interface DbReminderCompany {
  id: string;
  name: string;
  slack_reminders_enabled: boolean;
}

export interface DbReminderEmployee {
  employee_id: string;
  first_name: string;
  last_name: string;
  email: string;
  joining_date: Date | string | null;
}

export interface DbReminderHoliday {
  holiday_date: Date | string;
}

export interface DbReminderWorkLog {
  employee_id: string;
  log_date: Date | string;
}

export interface DbReminderLeave {
  employee_id: string;
  from_date: Date | string;
  to_date: Date | string;
  total_days: string | number;
}

export interface IWorkLogReminderRepository {
  getSettings(companyId: string): Promise<{ slackRemindersEnabled: boolean } | null>;
  updateSettings(
    companyId: string,
    slackRemindersEnabled: boolean,
    modifiedBy: string
  ): Promise<void>;
  getCompaniesForReminder(): Promise<DbReminderCompany[]>;
  getReminderEmployees(companyId: string, reminderDate: string): Promise<DbReminderEmployee[]>;
  getHolidaysInRange(
    companyId: string,
    fromDate: string,
    toDate: string
  ): Promise<DbReminderHoliday[]>;
  getWorkLogsInRange(
    companyId: string,
    fromDate: string,
    toDate: string
  ): Promise<DbReminderWorkLog[]>;
  getLeavesInRange(
    companyId: string,
    fromDate: string,
    toDate: string
  ): Promise<DbReminderLeave[]>;
  claimReminder(
    companyId: string,
    employeeId: string,
    reminderDate: string,
    missingDates: string[],
    channel: 'slack' | 'email'
  ): Promise<string | null>;
  finalizeReminder(
    reminderId: string,
    channel: 'slack' | 'email',
    status: 'sent' | 'failed',
    fallbackFrom: 'slack' | null,
    errorMessage: string | null
  ): Promise<void>;
}

export class WorkLogReminderRepository implements IWorkLogReminderRepository {
  async getSettings(companyId: string): Promise<{ slackRemindersEnabled: boolean } | null> {
    const rows = await callProcedure<{ slack_reminders_enabled: boolean }>(
      'sp_get_reminder_settings',
      [companyId],
      { type: 'function' }
    );
    const row = rows[0];
    if (!row) return null;
    return { slackRemindersEnabled: row.slack_reminders_enabled };
  }

  async updateSettings(
    companyId: string,
    slackRemindersEnabled: boolean,
    modifiedBy: string
  ): Promise<void> {
    await callProcedure(
      'sp_update_reminder_settings',
      [companyId, slackRemindersEnabled, modifiedBy],
      { type: 'procedure', outParamsCount: 0 }
    );
  }

  async getCompaniesForReminder(): Promise<DbReminderCompany[]> {
    return await callProcedure<DbReminderCompany>(
      'sp_get_companies_for_reminder',
      [],
      { type: 'function' }
    );
  }

  async getReminderEmployees(
    companyId: string,
    reminderDate: string
  ): Promise<DbReminderEmployee[]> {
    return await callProcedure<DbReminderEmployee>(
      'sp_get_work_log_reminder_employees',
      [companyId, reminderDate],
      { type: 'function' }
    );
  }

  async getHolidaysInRange(
    companyId: string,
    fromDate: string,
    toDate: string
  ): Promise<DbReminderHoliday[]> {
    return await callProcedure<DbReminderHoliday>(
      'sp_get_work_log_reminder_holidays',
      [companyId, fromDate, toDate],
      { type: 'function' }
    );
  }

  async getWorkLogsInRange(
    companyId: string,
    fromDate: string,
    toDate: string
  ): Promise<DbReminderWorkLog[]> {
    return await callProcedure<DbReminderWorkLog>(
      'sp_get_work_log_reminder_logs',
      [companyId, fromDate, toDate],
      { type: 'function' }
    );
  }

  async getLeavesInRange(
    companyId: string,
    fromDate: string,
    toDate: string
  ): Promise<DbReminderLeave[]> {
    return await callProcedure<DbReminderLeave>(
      'sp_get_work_log_reminder_leaves',
      [companyId, fromDate, toDate],
      { type: 'function' }
    );
  }

  async claimReminder(
    companyId: string,
    employeeId: string,
    reminderDate: string,
    missingDates: string[],
    channel: 'slack' | 'email'
  ): Promise<string | null> {
    const rows = await callProcedure<{ p_reminder_id: string | null }>(
      'sp_claim_work_log_reminder',
      [companyId, employeeId, reminderDate, missingDates, channel],
      { type: 'procedure', outParamsCount: 1 }
    );
    return rows[0]?.p_reminder_id ?? null;
  }

  async finalizeReminder(
    reminderId: string,
    channel: 'slack' | 'email',
    status: 'sent' | 'failed',
    fallbackFrom: 'slack' | null,
    errorMessage: string | null
  ): Promise<void> {
    await callProcedure(
      'sp_finalize_work_log_reminder',
      [reminderId, channel, status, fallbackFrom, errorMessage],
      { type: 'procedure', outParamsCount: 0 }
    );
  }
}
