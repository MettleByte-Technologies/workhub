import { Router } from 'express';
import { asyncHandler } from '../../shared/utils/async-handler';
import { authenticate } from '../../shared/middleware/authenticate';
import { validateRequest } from '../../shared/middleware/validate-request';
import {
  getPayrollSlips,
  downloadPayrollSlip,
  bulkDownloadPayrollSlips,
  emailPayrollSlip,
  bulkEmailPayrollSlips,
} from './payroll-slip.controller';
import {
  getPayrollSlipsQuerySchema,
  bulkDownloadPayrollSlipsSchema,
} from './payroll-slip.schema';

const router = Router();

router.use(authenticate);

router.get(
  '/',
  validateRequest({ query: getPayrollSlipsQuerySchema }),
  asyncHandler(getPayrollSlips)
);

router.get(
  '/:id/download',
  asyncHandler(downloadPayrollSlip)
);

router.post(
  '/:id/email',
  asyncHandler(emailPayrollSlip)
);

router.post(
  '/bulk-download',
  validateRequest({ body: bulkDownloadPayrollSlipsSchema }),
  asyncHandler(bulkDownloadPayrollSlips)
);

router.post(
  '/bulk-email',
  validateRequest({ body: bulkDownloadPayrollSlipsSchema }),
  asyncHandler(bulkEmailPayrollSlips)
);

export default router;
