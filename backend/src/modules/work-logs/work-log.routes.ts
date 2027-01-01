import { Router } from 'express';
import { WorkLogRepository } from './work-log.repository';
import { WorkLogService } from './work-log.service';
import { WorkLogController } from './work-log.controller';
import { LeaveRepository } from '../leaves/leave.repository';
import { HolidayRepository } from '../holidays/holiday.repository';
import { HalfDayLeaveSync } from '../leaves/half-day-leave-sync';
import config from '../../config/index';
import { authenticate } from '../../shared/middleware/authenticate';
import { requireRole } from '../../shared/middleware/authorize';
import { validateRequest } from '../../shared/middleware/validate-request';
import { asyncHandler } from '../../shared/utils/async-handler';
import {
  createWorkLogRequestSchema,
  updateWorkLogRequestSchema,
  workLogIdParamSchema,
  getWorkLogsQuerySchema,
  bulkUpdateWorkLogsRequestSchema,
  bulkDeleteWorkLogsRequestSchema,
} from './work-log.schema';

const router = Router();

// Instantiate dependencies
const repository = new WorkLogRepository();
const leaveRepository = new LeaveRepository();
const holidayRepository = new HolidayRepository();
const halfDayLeaveSync = new HalfDayLeaveSync(leaveRepository, holidayRepository, config.attendance);
const service = new WorkLogService(repository, halfDayLeaveSync);
const controller = new WorkLogController(service);

// Authenticated route middleware
router.use(authenticate);

// GET /api/work-logs - Retrieve work logs
router.get(
  '/',
  validateRequest({ query: getWorkLogsQuerySchema }),
  asyncHandler(controller.getWorkLogs)
);

// GET /api/work-logs/my-projects - Retrieve projects of logged-in employee
router.get(
  '/my-projects',
  asyncHandler(controller.getMyProjects)
);

// GET /api/work-logs/:id - Retrieve detailed work log by ID
router.get(
  '/:id',
  validateRequest({ params: workLogIdParamSchema }),
  asyncHandler(controller.getWorkLogById)
);

// POST /api/work-logs - Create a work log
router.post(
  '/',
  validateRequest({ body: createWorkLogRequestSchema }),
  asyncHandler(controller.createWorkLog)
);

// PUT /api/work-logs/:id - Update a work log
router.put(
  '/:id',
  validateRequest({
    params: workLogIdParamSchema,
    body: updateWorkLogRequestSchema,
  }),
  asyncHandler(controller.updateWorkLog)
);

// DELETE /api/work-logs/:id - Delete a work log
router.delete(
  '/:id',
  validateRequest({ params: workLogIdParamSchema }),
  asyncHandler(controller.deleteWorkLog)
);

// POST /api/work-logs/bulk-status - Bulk approve or reject work logs (Admin only)
router.post(
  '/bulk-status',
  requireRole('admin'),
  validateRequest({ body: bulkUpdateWorkLogsRequestSchema }),
  asyncHandler(controller.bulkUpdateStatus)
);

// POST /api/work-logs/bulk-delete - Bulk delete work logs (Admin & Employee)
router.post(
  '/bulk-delete',
  validateRequest({ body: bulkDeleteWorkLogsRequestSchema }),
  asyncHandler(controller.bulkDeleteWorkLogs)
);

export default router;
