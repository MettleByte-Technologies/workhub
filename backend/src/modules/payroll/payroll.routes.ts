import { Router } from 'express';
import { PayrollRepository } from './payroll.repository';
import { PayrollService } from './payroll.service';
import { PayrollController } from './payroll.controller';
import { authenticate } from '../../shared/middleware/authenticate';
import { requireRole } from '../../shared/middleware/authorize';
import { validateRequest } from '../../shared/middleware/validate-request';
import { asyncHandler } from '../../shared/utils/async-handler';
import { getPayrollSchema, selectedPayrollSlipsSchema } from './payroll.schema';

const router = Router();

// Instantiate dependencies
const payrollRepository = new PayrollRepository();
const payrollService = new PayrollService(payrollRepository);
const payrollController = new PayrollController(payrollService);

// All payroll routes require authentication and admin role
router.use(authenticate);
router.use(requireRole('admin'));

// GET /api/payroll
router.get(
  '/',
  validateRequest({ query: getPayrollSchema }),
  asyncHandler(payrollController.getCompanyPayroll)
);

router.get(
  '/download',
  validateRequest({ query: getPayrollSchema }),
  asyncHandler(payrollController.downloadExcel)
);

router.get(
  '/download-icici',
  validateRequest({ query: getPayrollSchema }),
  asyncHandler(payrollController.downloadIciciExcel)
);

router.get(
  '/download-indusind',
  validateRequest({ query: getPayrollSchema }),
  asyncHandler(payrollController.downloadIndusindExcel)
);

// POST /api/payroll/send-slips
router.post(
  '/send-slips',
  validateRequest({ body: getPayrollSchema }),
  asyncHandler(payrollController.sendPayrollSlips)
);

router.post(
  '/send-slips-selected',
  validateRequest({ body: selectedPayrollSlipsSchema }),
  asyncHandler(payrollController.sendSelectedPayrollSlips)
);

router.get(
  '/download-slips',
  validateRequest({ query: getPayrollSchema }),
  asyncHandler(payrollController.downloadPayrollSlips)
);

router.post(
  '/download-slips-selected',
  validateRequest({ body: selectedPayrollSlipsSchema }),
  asyncHandler(payrollController.downloadSelectedPayrollSlips)
);

router.post(
  '/save-slips',
  validateRequest({ body: getPayrollSchema }),
  asyncHandler(payrollController.savePayrollSlips)
);

router.post(
  '/save-slips-selected',
  validateRequest({ body: selectedPayrollSlipsSchema }),
  asyncHandler(payrollController.saveSelectedPayrollSlips)
);

export default router;
