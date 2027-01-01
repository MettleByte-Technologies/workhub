import { BadRequestError, NotFoundError } from '../../shared/utils/errors';
import {
  computeMissingDates,
  computeReminderWindowStart,
  getIstDateString,
  isWeekend,
  toDateString,
  type LeaveRange,
} from './work-log-reminder.dates';
import {
  deliverReminder,
  type NotificationSender,
} from './work-log-reminder.notifier';
import type { IWorkLogReminderRepository } from './work-log-reminder.repository';
import type {
  ReminderRunSummary,
  ReminderSettingsResponse,
  TestReminderResponse,
} from './work-log-reminder.schema';

export interface WorkLogReminderServiceOptions {
  slackConfigured: boolean;
  resendConfigured: boolean;
  workLogsUrl: string;
}

function getPreviousMonthStart(dateStr: string): string {
  const [y, m] = dateStr.split('-').map(Number);
  if (m === 1) {
    return `${y - 1}-12-01`;
  }
  return `${y}-${String(m - 1).padStart(2, '0')}-01`;
}

export class WorkLogReminderService {
  constructor(
    private readonly repository: IWorkLogReminderRepository,
    private readonly sender: NotificationSender,
    private readonly options: WorkLogReminderServiceOptions
  ) {}

  async getSettings(companyId: string): Promise<ReminderSettingsResponse> {
    const settings = await this.repository.getSettings(companyId);
    if (!settings) {
      throw new NotFoundError('Company not found');
    }

    return {
      slackRemindersEnabled: settings.slackRemindersEnabled,
      slackConfigured: this.options.slackConfigured,
      resendConfigured: this.options.resendConfigured,
    };
  }

  async updateSettings(
    companyId: string,
    slackRemindersEnabled: boolean,
    modifiedBy: string
  ): Promise<ReminderSettingsResponse> {
    if (slackRemindersEnabled && !this.options.slackConfigured) {
      throw new BadRequestError(
        'Cannot enable Slack reminders because SLACK_BOT_TOKEN is not configured on the server'
      );
    }

    const existing = await this.repository.getSettings(companyId);
    if (!existing) {
      throw new NotFoundError('Company not found');
    }

    await this.repository.updateSettings(companyId, slackRemindersEnabled, modifiedBy);

    return {
      slackRemindersEnabled,
      slackConfigured: this.options.slackConfigured,
      resendConfigured: this.options.resendConfigured,
    };
  }

  async sendTestMessage(
    companyId: string,
    recipientEmail: string,
    recipientName: string,
    now: Date = new Date()
  ): Promise<TestReminderResponse> {
    const settings = await this.getSettings(companyId);
    const useSlack = settings.slackRemindersEnabled && this.options.slackConfigured;
    const todayIst = getIstDateString(now);

    const result = await deliverReminder(
      {
        toEmail: recipientEmail,
        name: recipientName,
        missingDates: [todayIst],
        link: this.options.workLogsUrl,
      },
      {
        useSlack,
        sender: this.sender,
      }
    );

    if (result.status === 'failed') {
      throw new BadRequestError(
        result.errorMessage || 'Failed to send test reminder'
      );
    }

    const message = result.fallbackFrom
      ? `Slack delivery failed; test reminder sent via email to ${recipientEmail}`
      : `Test reminder sent via ${result.channel} to ${recipientEmail}`;

    return {
      channel: result.channel,
      fallbackFrom: result.fallbackFrom,
      message,
    };
  }

  async runDailyReminders(now: Date = new Date()): Promise<ReminderRunSummary> {
    const todayIst = getIstDateString(now);
    const summary: ReminderRunSummary = {
      reminderDate: todayIst,
      skippedReason: null,
      companiesProcessed: 0,
      employeesChecked: 0,
      sentSlack: 0,
      sentEmail: 0,
      fallbackToEmail: 0,
      failed: 0,
    };

    if (isWeekend(todayIst)) {
      summary.skippedReason = 'weekend';
      return summary;
    }

    const companies = await this.repository.getCompaniesForReminder();
    const earliestPossibleStart = getPreviousMonthStart(todayIst);

    for (const company of companies) {
      try {
        await this.processCompany(company.id, company.slack_reminders_enabled, earliestPossibleStart, todayIst, summary);
        summary.companiesProcessed += 1;
      } catch (error) {
        console.error(
          `[WorkLogReminders] Failed processing company ${company.id}:`,
          error
        );
      }
    }

    return summary;
  }

  private async processCompany(
    companyId: string,
    slackRemindersEnabled: boolean,
    earliestPossibleStart: string,
    todayIst: string,
    summary: ReminderRunSummary
  ): Promise<void> {
    const holidayRows = await this.repository.getHolidaysInRange(
      companyId,
      earliestPossibleStart,
      todayIst
    );
    const holidaySet = new Set(holidayRows.map((h) => toDateString(h.holiday_date)));

    if (holidaySet.has(todayIst)) {
      return;
    }

    const windowStart = computeReminderWindowStart(todayIst, holidaySet);
    const [employees, workLogs, leaves] = await Promise.all([
      this.repository.getReminderEmployees(companyId, todayIst),
      this.repository.getWorkLogsInRange(companyId, windowStart, todayIst),
      this.repository.getLeavesInRange(companyId, windowStart, todayIst),
    ]);

    const workLogDatesByEmployee = new Map<string, Set<string>>();
    for (const log of workLogs) {
      let set = workLogDatesByEmployee.get(log.employee_id);
      if (!set) {
        set = new Set<string>();
        workLogDatesByEmployee.set(log.employee_id, set);
      }
      set.add(toDateString(log.log_date));
    }

    const leavesByEmployee = new Map<string, LeaveRange[]>();
    for (const leave of leaves) {
      let list = leavesByEmployee.get(leave.employee_id);
      if (!list) {
        list = [];
        leavesByEmployee.set(leave.employee_id, list);
      }
      list.push({
        fromDate: toDateString(leave.from_date),
        toDate: toDateString(leave.to_date),
        totalDays: Number(leave.total_days),
      });
    }

    const useSlack = slackRemindersEnabled && this.options.slackConfigured;
    const preferredChannel: 'slack' | 'email' = useSlack ? 'slack' : 'email';

    for (const employee of employees) {
      summary.employeesChecked += 1;
      try {
        const missingDates = computeMissingDates({
          todayIst,
          windowStart,
          joiningDate: employee.joining_date ? toDateString(employee.joining_date) : null,
          holidaySet,
          workLogDateSet: workLogDatesByEmployee.get(employee.employee_id) ?? new Set<string>(),
          leaveRanges: leavesByEmployee.get(employee.employee_id) ?? [],
        });

        if (missingDates.length === 0) {
          continue;
        }

        const reminderId = await this.repository.claimReminder(
          companyId,
          employee.employee_id,
          todayIst,
          missingDates,
          preferredChannel
        );

        if (!reminderId) {
          // Already sent or actively being processed within the last 10 minutes.
          continue;
        }

        const result = await deliverReminder(
          {
            toEmail: employee.email,
            name: employee.first_name,
            missingDates,
            link: this.options.workLogsUrl,
          },
          {
            useSlack,
            sender: this.sender,
          }
        );

        await this.repository.finalizeReminder(
          reminderId,
          result.channel,
          result.status,
          result.fallbackFrom,
          result.errorMessage
        );

        if (result.status === 'failed') {
          summary.failed += 1;
        } else if (result.channel === 'slack') {
          summary.sentSlack += 1;
        } else {
          summary.sentEmail += 1;
          if (result.fallbackFrom === 'slack') {
            summary.fallbackToEmail += 1;
          }
        }
      } catch (error) {
        summary.failed += 1;
        console.error(
          `[WorkLogReminders] Failed processing employee ${employee.employee_id}:`,
          error
        );
      }
    }
  }
}
