import crypto from 'node:crypto';
import { Router, type Request, type Response, type NextFunction } from 'express';
import config from '../../config/index';
import { EmployeeRepository } from '../employees/employee.repository';
import { authenticate } from '../../shared/middleware/authenticate';
import { requireRole } from '../../shared/middleware/authorize';
import { validateRequest } from '../../shared/middleware/validate-request';
import { asyncHandler } from '../../shared/utils/async-handler';
import { AppError, UnauthorizedError } from '../../shared/utils/errors';
import { WorkLogReminderController } from './work-log-reminder.controller';
import { CompositeNotificationSender } from './work-log-reminder.notifier';
import { WorkLogReminderRepository } from './work-log-reminder.repository';
import {
  sendTestReminderRequestSchema,
  updateReminderSettingsRequestSchema,
} from './work-log-reminder.schema';
import { WorkLogReminderService } from './work-log-reminder.service';

const router = Router();

const repository = new WorkLogReminderRepository();
const sender = new CompositeNotificationSender({
  slackBotToken: config.slack.botToken,
  resendApiKey: config.mail.resendApiKey,
  fromEmail: config.mail.from,
});

export const workLogReminderService = new WorkLogReminderService(repository, sender, {
  slackConfigured: Boolean(config.slack.botToken),
  resendConfigured: Boolean(config.mail.resendApiKey),
  workLogsUrl: `${config.frontendUrl.replace(/\/$/, '')}/work-logs`,
});

const employeeRepository = new EmployeeRepository();
const controller = new WorkLogReminderController(workLogReminderService, employeeRepository);

function verifyCronSecret(req: Request, _res: Response, next: NextFunction): void {
  const configuredSecret = config.reminders.cronSecret;
  if (!configuredSecret) {
    return next(
      new AppError(
        503,
        'CRON_NOT_CONFIGURED',
        'Work log reminder cron endpoint is not configured'
      )
    );
  }

  const providedHeader = req.header('X-Cron-Secret');
  if (!providedHeader) {
    return next(new UnauthorizedError('Missing X-Cron-Secret header'));
  }

  const expectedBuf = Buffer.from(configuredSecret);
  const providedBuf = Buffer.from(providedHeader);

  if (
    expectedBuf.length !== providedBuf.length ||
    !crypto.timingSafeEqual(expectedBuf, providedBuf)
  ) {
    return next(new UnauthorizedError('Invalid X-Cron-Secret header'));
  }

  next();
}

// POST /api/work-log-reminders/run - Called by Supabase Cron (pg_cron + pg_net)
router.post('/run', verifyCronSecret, asyncHandler(controller.runDailyReminders));

// Admin-only routes
router.get(
  '/settings',
  authenticate,
  requireRole('admin'),
  asyncHandler(controller.getSettings)
);

router.put(
  '/settings',
  authenticate,
  requireRole('admin'),
  validateRequest({ body: updateReminderSettingsRequestSchema }),
  asyncHandler(controller.updateSettings)
);

router.post(
  '/test',
  authenticate,
  requireRole('admin'),
  validateRequest({ body: sendTestReminderRequestSchema }),
  asyncHandler(controller.sendTestMessage)
);

export default router;
