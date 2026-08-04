import { Router } from 'express';
import { SalaryComponentRepository } from './salary-component.repository';
import { SalaryComponentService } from './salary-component.service';
import { SalaryComponentController } from './salary-component.controller';
import { authenticate } from '../../shared/middleware/authenticate';
import { requireRole } from '../../shared/middleware/authorize';
import { validateRequest } from '../../shared/middleware/validate-request';
import { asyncHandler } from '../../shared/utils/async-handler';
import {
  createSalaryComponentRequestSchema,
  updateSalaryComponentRequestSchema,
  salaryComponentIdParamSchema,
} from './salary-component.schema';

const router = Router();

// Instantiate dependencies
const repository = new SalaryComponentRepository();
const service = new SalaryComponentService(repository);
const controller = new SalaryComponentController(service);

// All routes require authentication and admin role
router.use(authenticate);
router.use(requireRole('admin'));

// GET /api/salary-components
router.get(
  '/',
  asyncHandler(controller.getSalaryComponents)
);

// POST /api/salary-components
router.post(
  '/',
  validateRequest({ body: createSalaryComponentRequestSchema }),
  asyncHandler(controller.createSalaryComponent)
);

// PUT /api/salary-components/:id
router.put(
  '/:id',
  validateRequest({
    params: salaryComponentIdParamSchema,
    body: updateSalaryComponentRequestSchema,
  }),
  asyncHandler(controller.updateSalaryComponent)
);

// DELETE /api/salary-components/:id
router.delete(
  '/:id',
  validateRequest({ params: salaryComponentIdParamSchema }),
  asyncHandler(controller.deleteSalaryComponent)
);

export default router;
