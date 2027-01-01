import cron from 'node-cron';
import config from '../../config/index';
import type { WorkLogReminderService } from './work-log-reminder.service';

export function startLocalWorkLogReminderScheduler(
  service: WorkLogReminderService
): (() => void) | null {
  if (!config.reminders.enableLocalCron) {
    return null;
  }

  const schedule = config.reminders.localCronSchedule;
  const timezone = config.reminders.timezone;

  const task = cron.schedule(
    schedule,
    async () => {
      try {
        const summary = await service.runDailyReminders();
        console.log('[WorkLogReminders] Local cron run completed:', summary);
      } catch (error) {
        console.error('[WorkLogReminders] Local cron run failed:', error);
      }
    },
    { timezone }
  );

  console.log(
    `[WorkLogReminders] Local cron enabled (${schedule}, timezone=${timezone})`
  );

  return () => {
    task.stop();
  };
}
