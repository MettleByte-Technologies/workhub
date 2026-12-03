import type { Request, Response } from 'express';
import { IPayrollService } from './payroll.service';
import { sendSuccess } from '../../shared/utils/response';
import { UnauthorizedError, BadRequestError } from '../../shared/utils/errors';
import { mapPayrollToExcelRows, payrollExcelColumns } from './payroll-excel.mapper';
import { mapPayrollToIndusindExcelRows, indusindPayrollExcelColumns } from './payroll-indusind-excel.mapper';
import { ExcelBuilderService } from '../../shared/file-generation/excel-builder.service';
import type { BankType } from '../finance/bank-config.constants';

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
    const accountId = typeof req.query.accountId === 'string' ? req.query.accountId : undefined;
    const bank = typeof req.query.bank === 'string' ? (req.query.bank as BankType) : undefined;

    const report = await this.payrollService.getCompanyPayrollReport(companyId, year, month, {
      bank,
      accountId,
      requireAccount: false,
    });
    sendSuccess(res, report, 'Company payroll report retrieved successfully');
  };

  downloadExcel = async (req: Request, res: Response): Promise<void> => {
    const { year, month } = req.query;
    const accountId = typeof req.query.accountId === 'string' ? req.query.accountId : undefined;
    const data = await this.payrollService.getCompanyPayrollReport(req.user!.companyId, Number(year), Number(month), {
      bank: 'ICICI',
      accountId,
      requireAccount: true,
    });

    const rows = mapPayrollToExcelRows(data, Number(year), Number(month));
    const buffer = await this.excelBuilderService.build(payrollExcelColumns, rows);

    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', `attachment; filename=payroll-${year}-${month}.xlsx`);
    res.send(buffer);
  };

  downloadIciciExcel = this.downloadExcel;

  downloadIndusindExcel = async (req: Request, res: Response): Promise<void> => {
    const { year, month } = req.query;
    const accountId = typeof req.query.accountId === 'string' ? req.query.accountId : undefined;
    const data = await this.payrollService.getCompanyPayrollReport(req.user!.companyId, Number(year), Number(month), {
      bank: 'IndusInd',
      accountId,
      requireAccount: true,
    });

    const rows = mapPayrollToIndusindExcelRows(data, Number(year), Number(month));
    const buffer = await this.excelBuilderService.build(indusindPayrollExcelColumns, rows, {
      sheetName: 'IndusInd_Payout',
      headerFillColor: 'FFD2691E',
      headerFontColor: 'FFFFFFFF',
    });

    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', `attachment; filename=payroll-indusind-${year}-${month}.xlsx`);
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

  sendSelectedPayrollSlips = async (req: Request, res: Response): Promise<void> => {
    if (!req.user) {
      throw new UnauthorizedError('User context is missing');
    }

    const { companyId } = req.user;
    const year = Number(req.body.year);
    const month = Number(req.body.month);
    const employeeIds = Array.isArray(req.body.employeeIds) ? req.body.employeeIds : [];

    if (!year || !month) {
      throw new BadRequestError('Year and month are required in body parameters');
    }

    if (!employeeIds.length) {
      throw new BadRequestError('Please select at least one employee');
    }

    this.payrollService.processSelectedPayslipsBatch(companyId, year, month, employeeIds).catch((err) => {
      console.error('[PayrollController] Error processing selected payslips in background:', err);
    });

    sendSuccess(res, null, 'Selected payslips generation and emailing process initiated successfully in the background');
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

  downloadSelectedPayrollSlips = async (req: Request, res: Response): Promise<void> => {
    if (!req.user) {
      throw new UnauthorizedError('User context is missing');
    }

    const { companyId } = req.user;
    const year = Number(req.body.year);
    const month = Number(req.body.month);
    const employeeIds = Array.isArray(req.body.employeeIds) ? req.body.employeeIds : [];

    if (!year || !month) {
      throw new BadRequestError('Year and month are required in body parameters');
    }

    if (!employeeIds.length) {
      throw new BadRequestError('Please select at least one employee');
    }

    const zipBuffer = await this.payrollService.downloadSelectedPayrollSlipsAsZip(companyId, year, month, employeeIds);

    res.setHeader('Content-Type', 'application/zip');
    res.setHeader('Content-Disposition', `attachment; filename=payroll-selected-slips-${year}-${month}.zip`);
    res.send(zipBuffer);
  };

  savePayrollSlips = async (req: Request, res: Response): Promise<void> => {
    if (!req.user) {
      throw new UnauthorizedError('User context is missing');
    }
    const { companyId, id: adminId } = req.user;
    const year = Number(req.body.year);
    const month = Number(req.body.month);

    if (!year || !month) {
      throw new BadRequestError('Year and month are required in body parameters');
    }

    this.payrollService.saveMonthlyPayslipsBatch(companyId, year, month, adminId).catch((err) => {
      console.error('[PayrollController] Error saving batch payslips in background:', err);
    });

    sendSuccess(res, null, 'Payslip generation and save process initiated successfully in the background');
  };

  saveSelectedPayrollSlips = async (req: Request, res: Response): Promise<void> => {
    if (!req.user) {
      throw new UnauthorizedError('User context is missing');
    }

    const { companyId, id: adminId } = req.user;
    const year = Number(req.body.year);
    const month = Number(req.body.month);
    const employeeIds = Array.isArray(req.body.employeeIds) ? req.body.employeeIds : [];

    if (!year || !month) {
      throw new BadRequestError('Year and month are required in body parameters');
    }

    if (!employeeIds.length) {
      throw new BadRequestError('Please select at least one employee');
    }

    this.payrollService.saveSelectedPayslipsBatch(companyId, year, month, employeeIds, adminId).catch((err) => {
      console.error('[PayrollController] Error saving selected payslips in background:', err);
    });

    sendSuccess(res, null, 'Selected payslips generation and save process initiated successfully in the background');
  };
}

