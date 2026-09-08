import { Router } from 'express';
import { LeaveAdjustmentRepository } from './leave-adjustment.repository';
import { LeaveAdjustmentService } from './leave-adjustment.service';
import { LeaveAdjustmentController } from './leave-adjustment.controller';
import { authenticate } from '../../shared/middleware/authenticate';
import { requireRole } from '../../shared/middleware/authorize';
import { validateRequest } from '../../shared/middleware/validate-request';
import { asyncHandler } from '../../shared/utils/async-handler';
import {
  createLeaveAdjustmentRequestSchema,
  updateLeaveAdjustmentRequestSchema,
  leaveAdjustmentIdParamSchema,
  getLeaveAdjustmentsQuerySchema,
  lockLeaveAdjustmentsRequestSchema,
} from './leave-adjustment.schema';

const router = Router();

// Instantiate dependencies
const repository = new LeaveAdjustmentRepository();
const service = new LeaveAdjustmentService(repository);
const controller = new LeaveAdjustmentController(service);

// Authenticated route middleware
router.use(authenticate);

// GET /api/leave-adjustments - Get leave adjustments (Admin queries by employeeId or all, Employee gets their own)
router.get(
  '/',
  validateRequest({ query: getLeaveAdjustmentsQuerySchema }),
  asyncHandler(controller.getAdjustments)
);

// POST /api/leave-adjustments - Create a new leave adjustment (Admin only)
router.post(
  '/',
  requireRole('admin'),
  validateRequest({ body: createLeaveAdjustmentRequestSchema }),
  asyncHandler(controller.createAdjustment)
);

// PUT /api/leave-adjustments/:id - Update an unlocked leave adjustment (Admin only)
router.put(
  '/:id',
  requireRole('admin'),
  validateRequest({
    params: leaveAdjustmentIdParamSchema,
    body: updateLeaveAdjustmentRequestSchema,
  }),
  asyncHandler(controller.updateAdjustment)
);

// DELETE /api/leave-adjustments/:id - Delete an unlocked leave adjustment (Admin only)
router.delete(
  '/:id',
  requireRole('admin'),
  validateRequest({ params: leaveAdjustmentIdParamSchema }),
  asyncHandler(controller.deleteAdjustment)
);

// POST /api/leave-adjustments/lock - Lock leave adjustments up to a month (Admin only)
router.post(
  '/lock',
  requireRole('admin'),
  validateRequest({ body: lockLeaveAdjustmentsRequestSchema }),
  asyncHandler(controller.lockAdjustments)
);

export default router;
