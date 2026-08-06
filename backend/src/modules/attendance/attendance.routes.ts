import { Router } from 'express';
import { AttendanceRepository } from './attendance.repository';
import { AttendanceService } from './attendance.service';
import { AttendanceController } from './attendance.controller';
import { authenticate } from '../../shared/middleware/authenticate';
import { validateRequest } from '../../shared/middleware/validate-request';
import { asyncHandler } from '../../shared/utils/async-handler';
import { checkoutRequestSchema } from './attendance.schema';

const router = Router();

// Instantiate dependencies
const repository = new AttendanceRepository();
const service = new AttendanceService(repository);
const controller = new AttendanceController(service);

// Authenticated route middleware
router.use(authenticate);

// POST /api/attendance/check-in - Employee check-in
router.post(
  '/check-in',
  asyncHandler(controller.checkIn)
);

// POST /api/attendance/check-out - Employee check-out (requires validation)
router.post(
  '/check-out',
  validateRequest({ body: checkoutRequestSchema }),
  asyncHandler(controller.checkOut)
);

// GET /api/attendance/status - Retrieve today's attendance status
router.get(
  '/status',
  asyncHandler(controller.getStatus)
);

export default router;
