import { Router } from 'express';
import { FinanceRepository } from './finance.repository';
import { FinanceService } from './finance.service';
import { FinanceController } from './finance.controller';
import { authenticate } from '../../shared/middleware/authenticate';
import { requireRole } from '../../shared/middleware/authorize';
import { validateRequest } from '../../shared/middleware/validate-request';
import { asyncHandler } from '../../shared/utils/async-handler';
import {
  upsertBankConfigSchema,
  createBankConfigSchema,
  updateBankConfigSchema,
  bankConfigIdParamSchema,
  getBankConfigsQuerySchema,
  standardDeductionSchema,
  addEmployeeDeductionSchema,
  updateEmployeeDeductionSchema,
} from './finance.schema';

const router = Router();

// Instantiate dependencies
const financeRepository = new FinanceRepository();
const financeService = new FinanceService(financeRepository);
const financeController = new FinanceController(financeService);

// All finance routes require authentication
router.use(authenticate);

// --- Company Bank Config Routes ---
// GET /api/finance/company-bank-config
router.get(
  '/company-bank-config',
  requireRole('admin'),
  asyncHandler(financeController.getBankConfig)
);

// POST /api/finance/company-bank-config
router.post(
  '/company-bank-config',
  requireRole('admin'),
  validateRequest({ body: upsertBankConfigSchema }),
  asyncHandler(financeController.upsertBankConfig)
);

// --- Multiple Company Bank Accounts Routes ---
router.get(
  '/company-bank-configs',
  requireRole('admin'),
  validateRequest({ query: getBankConfigsQuerySchema }),
  asyncHandler(financeController.getBankConfigs)
);

router.post(
  '/company-bank-configs',
  requireRole('admin'),
  validateRequest({ body: createBankConfigSchema }),
  asyncHandler(financeController.createBankConfig)
);

router.put(
  '/company-bank-configs/:id',
  requireRole('admin'),
  validateRequest({ params: bankConfigIdParamSchema, body: updateBankConfigSchema }),
  asyncHandler(financeController.updateBankConfig)
);

router.patch(
  '/company-bank-configs/:id/default',
  requireRole('admin'),
  validateRequest({ params: bankConfigIdParamSchema }),
  asyncHandler(financeController.setDefaultBankConfig)
);

router.delete(
  '/company-bank-configs/:id',
  requireRole('admin'),
  validateRequest({ params: bankConfigIdParamSchema }),
  asyncHandler(financeController.deleteBankConfig)
);

// --- Standard Deductions Routes ---
// GET /api/finance/standard-deductions
router.get(
  '/standard-deductions',
  requireRole('admin'),
  asyncHandler(financeController.getStandardDeductions)
);

// POST /api/finance/standard-deductions
router.post(
  '/standard-deductions',
  requireRole('admin'),
  validateRequest({ body: standardDeductionSchema }),
  asyncHandler(financeController.createStandardDeduction)
);

// PUT /api/finance/standard-deductions/:id
router.put(
  '/standard-deductions/:id',
  requireRole('admin'),
  validateRequest({ body: standardDeductionSchema }),
  asyncHandler(financeController.updateStandardDeduction)
);

// DELETE /api/finance/standard-deductions/:id
router.delete(
  '/standard-deductions/:id',
  requireRole('admin'),
  asyncHandler(financeController.deleteStandardDeduction)
);

// --- Employee Deductions Routes ---
// GET /api/finance/employee-deductions/employee/:employeeId
router.get(
  '/employee-deductions/employee/:employeeId',
  asyncHandler(financeController.getEmployeeDeductions)
);

// POST /api/finance/employee-deductions
router.post(
  '/employee-deductions',
  requireRole('admin'),
  validateRequest({ body: addEmployeeDeductionSchema }),
  asyncHandler(financeController.addEmployeeDeduction)
);

// PUT /api/finance/employee-deductions/:id
router.put(
  '/employee-deductions/:id',
  requireRole('admin'),
  validateRequest({ body: updateEmployeeDeductionSchema }),
  asyncHandler(financeController.updateEmployeeDeduction)
);

// DELETE /api/finance/employee-deductions/:id
router.delete(
  '/employee-deductions/:id',
  requireRole('admin'),
  asyncHandler(financeController.deleteEmployeeDeduction)
);

export default router;
