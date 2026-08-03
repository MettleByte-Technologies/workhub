import { Router } from 'express';
import { EmployeeRepository } from './employee.repository';
import { EmployeeService } from './employee.service';
import { EmployeeController } from './employee.controller';
import { authenticate } from '../../shared/middleware/authenticate';
import { requireRole } from '../../shared/middleware/authorize';
import { validateRequest } from '../../shared/middleware/validate-request';
import { asyncHandler } from '../../shared/utils/async-handler';
import { inviteEmployeeSchema, completeOnboardingSchema, getEmployeesQuerySchema } from './employee.schema';

const router = Router();

// Instantiate dependencies
const employeeRepository = new EmployeeRepository();
const employeeService = new EmployeeService(employeeRepository);
const employeeController = new EmployeeController(employeeService);

// GET /api/employees/me - Retrieve current employee's profile
router.get(
  '/me',
  authenticate,
  asyncHandler(employeeController.getEmployeeProfile)
);

// GET /api/employees - Get all employees of the company (Admin only)
router.get(
  '/',
  authenticate,
  requireRole('admin'),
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

// POST /api/employees/onboard - Complete employee onboarding (Employee or Admin)
router.post(
  '/onboard',
  authenticate,
  validateRequest({ body: completeOnboardingSchema }),
  asyncHandler(employeeController.completeOnboarding)
);

export default router;
