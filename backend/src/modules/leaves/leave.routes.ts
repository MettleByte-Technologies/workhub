import { Router } from 'express';
import { LeaveRepository } from './leave.repository';
import { LeaveService } from './leave.service';
import { LeaveController } from './leave.controller';
import { LeaveImportRepository } from './leave-import.repository';
import { LeaveImportService } from './leave-import.service';
import { LeaveImportController } from './leave-import.controller';
import { authenticate } from '../../shared/middleware/authenticate';
import { requireRole } from '../../shared/middleware/authorize';
import { validateRequest } from '../../shared/middleware/validate-request';
import { asyncHandler } from '../../shared/utils/async-handler';
import { uploadCSV } from '../../shared/middleware/upload';
import {
  createLeaveRequestSchema,
  updateLeaveRequestSchema,
  leaveIdParamSchema,
  getLeavesQuerySchema,
  bulkUpdateLeavesSchema,
  bulkDeleteLeavesSchema,
  importLeavesStartSchema,
  importJobIdParamSchema,
  getLeaveSummaryQuerySchema,
  updateLeavePolicySchema,
  getAdminLeaveSummaryQuerySchema,
} from './leave.schema';

const router = Router();

// Instantiate dependencies
const repository = new LeaveRepository();
const service = new LeaveService(repository);
const controller = new LeaveController(service);

const importRepository = new LeaveImportRepository();
const importService = new LeaveImportService(importRepository);
const importController = new LeaveImportController(importService);

// Authenticated route middleware
router.use(authenticate);

// --- Bulk CSV Import Routes (Admin Only) ---
router.post(
  '/import/upload',
  requireRole('admin'),
  uploadCSV.single('file'),
  asyncHandler(importController.uploadCSV)
);

router.post(
  '/import/start',
  requireRole('admin'),
  validateRequest({ body: importLeavesStartSchema }),
  asyncHandler(importController.startImport)
);

router.get(
  '/import/jobs/:id',
  requireRole('admin'),
  validateRequest({ params: importJobIdParamSchema }),
  asyncHandler(importController.getJobStatus)
);

// GET /api/leaves - Retrieve leaves lists (Admins get all company leaves, Employees get their own)
router.get(
  '/',
  validateRequest({ query: getLeavesQuerySchema }),
  asyncHandler(controller.getLeaves)
);

// GET /api/leaves/admin-summary - Retrieve company/filtered leave KPI summary (Admin only)
router.get(
  '/admin-summary',
  requireRole('admin'),
  validateRequest({ query: getAdminLeaveSummaryQuerySchema }),
  asyncHandler(controller.getAdminLeaveSummary)
);

// GET /api/leaves/summary - Retrieve authenticated employee's leave KPI summary
router.get(
  '/summary',
  validateRequest({ query: getLeaveSummaryQuerySchema }),
  asyncHandler(controller.getLeaveSummary)
);

// PUT /api/leaves/policy - Update company annual paid leave quota (Admin only)
router.put(
  '/policy',
  requireRole('admin'),
  validateRequest({ body: updateLeavePolicySchema }),
  asyncHandler(controller.updateLeavePolicy)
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

// POST /api/leaves/bulk-delete - Bulk delete leave requests (Admin only)
router.post(
  '/bulk-delete',
  requireRole('admin'),
  validateRequest({ body: bulkDeleteLeavesSchema }),
  asyncHandler(controller.bulkDelete)
);

export default router;
