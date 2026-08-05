import { Router } from 'express';
import { LeaveRepository } from './leave.repository';
import { LeaveService } from './leave.service';
import { LeaveController } from './leave.controller';
import { authenticate } from '../../shared/middleware/authenticate';
import { requireRole } from '../../shared/middleware/authorize';
import { validateRequest } from '../../shared/middleware/validate-request';
import { asyncHandler } from '../../shared/utils/async-handler';
import {
  createLeaveRequestSchema,
  updateLeaveRequestSchema,
  leaveIdParamSchema,
  getLeavesQuerySchema,
  bulkUpdateLeavesSchema,
} from './leave.schema';

const router = Router();

// Instantiate dependencies
const repository = new LeaveRepository();
const service = new LeaveService(repository);
const controller = new LeaveController(service);

// Authenticated route middleware
router.use(authenticate);

// GET /api/leaves - Retrieve leaves lists (Admins get all company leaves, Employees get their own)
router.get(
  '/',
  validateRequest({ query: getLeavesQuerySchema }),
  asyncHandler(controller.getLeaves)
);

// GET /api/leaves/:id - Retrieve leave details
router.get(
  '/:id',
  validateRequest({ params: leaveIdParamSchema }),
  asyncHandler(controller.getLeaveById)
);

// POST /api/leaves - Submit a new leave request (Employees/Users)
router.post(
  '/',
  validateRequest({ body: createLeaveRequestSchema }),
  asyncHandler(controller.createLeave)
);

// PUT /api/leaves/:id - Update a pending leave request
router.put(
  '/:id',
  validateRequest({
    params: leaveIdParamSchema,
    body: updateLeaveRequestSchema,
  }),
  asyncHandler(controller.updateLeave)
);

// DELETE /api/leaves/:id - Delete (cancel) a pending leave request
router.delete(
  '/:id',
  validateRequest({ params: leaveIdParamSchema }),
  asyncHandler(controller.deleteLeave)
);

// POST /api/leaves/:id/approve - Approve a pending leave request (Admin only)
router.post(
  '/:id/approve',
  requireRole('admin'),
  validateRequest({ params: leaveIdParamSchema }),
  asyncHandler(controller.approveLeave)
);

// POST /api/leaves/:id/reject - Reject a pending leave request (Admin only)
router.post(
  '/:id/reject',
  requireRole('admin'),
  validateRequest({ params: leaveIdParamSchema }),
  asyncHandler(controller.rejectLeave)
);

// POST /api/leaves/bulk-status - Bulk approve or reject leave requests (Admin only)
router.post(
  '/bulk-status',
  requireRole('admin'),
  validateRequest({ body: bulkUpdateLeavesSchema }),
  asyncHandler(controller.bulkUpdateStatus)
);

export default router;
