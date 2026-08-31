import type { Request, Response } from 'express';
import { IPayrollService } from './payroll.service';
import { sendSuccess } from '../../shared/utils/response';
import { UnauthorizedError, BadRequestError } from '../../shared/utils/errors';
import { mapPayrollToExcelRows, payrollExcelColumns } from './payroll-excel.mapper';
import { ExcelBuilderService } from '../../shared/file-generation/excel-builder.service';

export class PayrollController {
  private readonly excelBuilderService = new ExcelBuilderService();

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

  downloadExcel = async (req: Request, res: Response): Promise<void> => {
    const { year, month } = req.query;
    const data = await this.payrollService.getCompanyPayrollReport(req.user!.companyId, Number(year), Number(month));

    const rows = mapPayrollToExcelRows(data);
    const buffer = await this.excelBuilderService.build(payrollExcelColumns, rows);

    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', `attachment; filename=payroll-${year}-${month}.xlsx`);
    res.send(buffer);
  };

  sendPayrollSlips = async (req: Request, res: Response): Promise<void> => {
    if (!req.user) {
      throw new UnauthorizedError('User context is missing');
    }
    const { companyId } = req.user;
    const year = Number(req.body.year);
    const month = Number(req.body.month);

    if (!year || !month) {
      throw new BadRequestError('Year and month are required in body parameters');
    }

    // Trigger the batch generation asynchronously in the background
    this.payrollService.processMonthlyPayslipsBatch(companyId, year, month).catch((err) => {
      console.error('[PayrollController] Error processing batch payslips in background:', err);
    });

    sendSuccess(res, null, 'Payslip generation and emailing process initiated successfully in the background');
  };

  downloadPayrollSlips = async (req: Request, res: Response): Promise<void> => {
  if (!req.user) {
    throw new UnauthorizedError('User context is missing');
  }
  const { companyId } = req.user;
  const year = Number(req.query.year);
  const month = Number(req.query.month);

  if (!year || !month) {
    throw new BadRequestError('Year and month are required as query parameters');
  }

  const zipBuffer = await this.payrollService.downloadPayrollSlipsAsZip(companyId, year, month);

  res.setHeader('Content-Type', 'application/zip');
  res.setHeader('Content-Disposition', `attachment; filename=payroll-slips-${year}-${month}.zip`);
  res.send(zipBuffer);
};
}

