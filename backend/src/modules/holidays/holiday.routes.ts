import { Router } from 'express';
import { HolidayRepository } from './holiday.repository';
import { HolidayService } from './holiday.service';
import { HolidayController } from './holiday.controller';
import { authenticate } from '../../shared/middleware/authenticate';
import { requireRole } from '../../shared/middleware/authorize';
import { validateRequest } from '../../shared/middleware/validate-request';
import { asyncHandler } from '../../shared/utils/async-handler';
import {
  createHolidayRequestSchema,
  updateHolidayRequestSchema,
  holidayIdParamSchema,
  getHolidaysQuerySchema,
  bulkDeleteHolidaysRequestSchema,
} from './holiday.schema';

const router = Router();

// Instantiate dependencies
const repository = new HolidayRepository();
const service = new HolidayService(repository);
const controller = new HolidayController(service);

// Authenticated route middleware
router.use(authenticate);

// GET /api/holidays - Retrieve all holidays (Admins and Employees)
router.get(
  '/',
  validateRequest({ query: getHolidaysQuerySchema }),
  asyncHandler(controller.getHolidays)
);

// GET /api/holidays/:id - Retrieve holiday by ID (Admins and Employees)
router.get(
  '/:id',
  validateRequest({ params: holidayIdParamSchema }),
  asyncHandler(controller.getHolidayById)
);

// POST /api/holidays - Create a holiday (Admin only)
router.post(
  '/',
  requireRole('admin'),
  validateRequest({ body: createHolidayRequestSchema }),
  asyncHandler(controller.createHoliday)
);

// POST /api/holidays/bulk-delete - Bulk delete holidays (Admin only)
router.post(
  '/bulk-delete',
  requireRole('admin'),
  validateRequest({ body: bulkDeleteHolidaysRequestSchema }),
  asyncHandler(controller.bulkDeleteHolidays)
);

// PUT /api/holidays/:id - Update a holiday (Admin only)
router.put(
  '/:id',
  requireRole('admin'),
  validateRequest({
    params: holidayIdParamSchema,
    body: updateHolidayRequestSchema,
  }),
  asyncHandler(controller.updateHoliday)
);

// DELETE /api/holidays/:id - Delete a holiday (Admin only)
router.delete(
  '/:id',
  requireRole('admin'),
  validateRequest({ params: holidayIdParamSchema }),
  asyncHandler(controller.deleteHoliday)
);

export default router;
