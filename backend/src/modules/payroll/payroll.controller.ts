import type { Request, Response } from 'express';
import { IPayrollService } from './payroll.service';
import { sendSuccess } from '../../shared/utils/response';
import { UnauthorizedError } from '../../shared/utils/errors';

export class PayrollController {
  constructor(private readonly payrollService: IPayrollService) {}

  getCompanyPayroll = async (req: Request, res: Response): Promise<void> => {
    if (!req.user) {
      throw new UnauthorizedError('User context is missing');
    }
    const { companyId } = req.user;
    const year = Number(req.query.year);
    const month = Number(req.query.month);

    const report = await this.payrollService.getCompanyPayrollReport(companyId, year, month);
    sendSuccess(res, report, 'Company payroll report retrieved successfully');
  };
}
