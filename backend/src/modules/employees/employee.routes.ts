import { Router } from 'express';
import { EmployeeRepository } from './employee.repository';
import { EmployeeService } from './employee.service';
import { EmployeeController } from './employee.controller';
import { authenticate } from '../../shared/middleware/authenticate';
import { requireRole } from '../../shared/middleware/authorize';
import { validateRequest } from '../../shared/middleware/validate-request';
import { asyncHandler } from '../../shared/utils/async-handler';
import {
  inviteEmployeeSchema,
  completeOnboardingSchema,
  getEmployeesQuerySchema,
  employeeIdParamSchema,
  updateEmployeeRequestSchema,
  updateProfileRequestSchema,
  updateEmployeeStatusSchema,
  resendInviteSchema,
  employeeDashboardStatsQuerySchema,
  bulkDeleteEmployeesSchema,
} from './employee.schema';

const router = Router();

// Instantiate dependencies
const employeeRepository = new EmployeeRepository();
const employeeService = new EmployeeService(employeeRepository);
const employeeController = new EmployeeController(employeeService);

import { uploadMemory } from '../../shared/middleware/upload';

// GET /api/employees/profile - Retrieve current employee's detailed profile
router.get(
  '/profile',
  authenticate,
  asyncHandler(employeeController.getEmployeeProfile)
);

// POST /api/employees/profile/image - Upload profile image
router.post(
  '/profile/image',
  authenticate,
  uploadMemory.single('file'),
  asyncHandler(employeeController.uploadProfileImage)
);

// GET /api/employees/profile/image/:userId - Get profile image
router.get(
  '/profile/image/:userId',
  asyncHandler(employeeController.getProfileImage)
);

// PUT /api/employees/profile - Update current employee's detailed profile
router.put(
  '/profile',
  authenticate,
  validateRequest({ body: updateProfileRequestSchema }),
  asyncHandler(employeeController.updateEmployeeProfile)
);

// GET /api/employees - Get all employees of the company (Admin & Employee)
router.get(
  '/',
  authenticate,
  validateRequest({ query: getEmployeesQuerySchema }),
  asyncHandler(employeeController.getEmployees)
);

// POST /api/employees/invite - Invite employee (Admin only)
router.post(
  '/invite',
  authenticate,
  requireRole('admin'),
  validateRequest({ body: inviteEmployeeSchema }),
  asyncHandler(employeeController.inviteEmployee)
);

// POST /api/employees/resend-invite - Resend invite to employee with payload (Admin only)
router.post(
  '/resend-invite',
  authenticate,
  requireRole('admin'),
  validateRequest({ body: resendInviteSchema }),
  asyncHandler(employeeController.resendInvite)
);

// POST /api/employees/:id/resend-invite - Resend invite to employee by ID (Admin only)
router.post(
  '/:id/resend-invite',
  authenticate,
  requireRole('admin'),
  validateRequest({
    params: employeeIdParamSchema,
    body: resendInviteSchema,
  }),
  asyncHandler(employeeController.resendInvite)
);

// GET /api/employees/next-id - Get next suggested Employee ID (Admin only)
router.get(
  '/next-id',
  authenticate,
  requireRole('admin'),
  asyncHandler(employeeController.getNextEmployeeId)
);

// POST /api/employees/bulk-delete - Bulk hard delete employees (Admin only)
router.post(
  '/bulk-delete',
  authenticate,
  requireRole('admin'),
  validateRequest({ body: bulkDeleteEmployeesSchema }),
  asyncHandler(employeeController.bulkDeleteEmployees)
);

// POST /api/employees/onboard - Complete employee onboarding (Employee or Admin)
router.post(
  '/onboard',
  authenticate,
  validateRequest({ body: completeOnboardingSchema }),
  asyncHandler(employeeController.completeOnboarding)
);

// GET /api/employees/:id/dashboard-stats - Retrieve dashboard quick stats (Admin or Employee owner)
router.get(
  '/:id/dashboard-stats',
  authenticate,
  validateRequest({
    params: employeeIdParamSchema,
    query: employeeDashboardStatsQuerySchema,
  }),
  asyncHandler(employeeController.getEmployeeDashboardStats)
);

// GET /api/employees/:id/components - Retrieve employee salary components (Admin or Employee owner)
router.get(
  '/:id/components',
  authenticate,
  validateRequest({ params: employeeIdParamSchema }),
  asyncHandler(employeeController.getEmployeeComponents)
);

// GET /api/employees/:id - Retrieve employee by ID (Admin or Employee owner)
router.get(
  '/:id',
  authenticate,
  validateRequest({ params: employeeIdParamSchema }),
  asyncHandler(employeeController.getEmployeeById)
);

// PUT /api/employees/:id - Update employee (Admin only)
router.put(
  '/:id',
  authenticate,
  requireRole('admin'),
  validateRequest({
    params: employeeIdParamSchema,
    body: updateEmployeeRequestSchema,
  }),
  asyncHandler(employeeController.updateEmployee)
);

// PATCH /api/employees/:id/status - Update employee status (Admin only)
router.patch(
  '/:id/status',
  authenticate,
  requireRole('admin'),
  validateRequest({
    params: employeeIdParamSchema,
    body: updateEmployeeStatusSchema,
  }),
  asyncHandler(employeeController.updateEmployeeStatus)
);

// DELETE /api/employees/:id - Delete employee (Admin only)
router.delete(
  '/:id',
  authenticate,
  requireRole('admin'),
  validateRequest({ params: employeeIdParamSchema }),
  asyncHandler(employeeController.deleteEmployee)
);

export default router;
