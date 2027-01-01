import app from './app';
import config from './config/index';
import { workLogReminderService } from './modules/work-log-reminders/work-log-reminder.routes';
import { startLocalWorkLogReminderScheduler } from './modules/work-log-reminders/work-log-reminder.scheduler';

const stopReminderScheduler = startLocalWorkLogReminderScheduler(workLogReminderService);

const server = app.listen(config.port, () => {
  console.log(`🚀 Server running in ${config.env} mode on http://localhost:${config.port}`);
});

function shutdown(signal: string): void {
  console.log(`${signal} signal received: closing HTTP server`);
  if (stopReminderScheduler) {
    stopReminderScheduler();
  }
  server.close(() => {
    console.log('HTTP server closed');
    process.exit(0);
  });
}

// Handle graceful shutdown signals
process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));
