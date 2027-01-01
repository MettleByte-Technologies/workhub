import type { Request, Response } from 'express';
import type { IEmployeeRepository } from '../employees/employee.repository';
import { ForbiddenError, NotFoundError } from '../../shared/utils/errors';
import { sendSuccess } from '../../shared/utils/response';
import {
  reminderRunSummarySchema,
  reminderSettingsResponseSchema,
  testReminderResponseSchema,
} from './work-log-reminder.schema';
import type { WorkLogReminderService } from './work-log-reminder.service';

export class WorkLogReminderController {
  constructor(
    private readonly service: WorkLogReminderService,
    private readonly employeeRepository: Pick<
      IEmployeeRepository,
      'getEmployeeByIdBasic' | 'getEmployeeById'
    >
  ) {}

  getSettings = async (req: Request, res: Response): Promise<void> => {
    const companyId = req.user!.companyId;
    const settings = await this.service.getSettings(companyId);
    const validated = reminderSettingsResponseSchema.parse(settings);
    sendSuccess(res, validated);
  };

  updateSettings = async (req: Request, res: Response): Promise<void> => {
    const companyId = req.user!.companyId;
    const userId = req.user!.id;
    const { slackRemindersEnabled } = req.body as { slackRemindersEnabled: boolean };

    const updated = await this.service.updateSettings(
      companyId,
      slackRemindersEnabled,
      userId
    );
    const validated = reminderSettingsResponseSchema.parse(updated);
    sendSuccess(res, validated, 'Reminder settings updated');
  };

  sendTestMessage = async (req: Request, res: Response): Promise<void> => {
    const companyId = req.user!.companyId;
    const { employeeId } = req.body as { employeeId: string };

    const basic = await this.employeeRepository.getEmployeeByIdBasic(employeeId);
    if (!basic) {
      throw new NotFoundError('Employee not found');
    }
    if (basic.company_id !== companyId) {
      throw new ForbiddenError('Access denied: Employee belongs to a different company');
    }

    const employee = await this.employeeRepository.getEmployeeById(employeeId);
    if (!employee) {
      throw new NotFoundError('Employee not found');
    }

    const recipientName = employee.first_name?.trim() || employee.email.split('@')[0];

    const result = await this.service.sendTestMessage(companyId, employee.email, recipientName);
    const validated = testReminderResponseSchema.parse(result);
    sendSuccess(res, validated, validated.message);
  };

  runDailyReminders = async (_req: Request, res: Response): Promise<void> => {
    const summary = await this.service.runDailyReminders();
    const validated = reminderRunSummarySchema.parse(summary);
    sendSuccess(res, validated, 'Work log reminder run completed');
  };
}
