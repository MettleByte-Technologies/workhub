import { Request, Response } from 'express';
import { payrollSlipService } from './payroll-slip.service';
import { GetPayrollSlipsQuery, BulkDownloadPayrollSlipsRequest } from './payroll-slip.schema';
import { sendSuccess } from '../../shared/utils/response';

export const getPayrollSlips = async (req: Request, res: Response) => {
  const query = req.query as unknown as GetPayrollSlipsQuery;
  const { year, month, employeeId, limit, offset } = query;
  const user = req.user!;

  const result = await payrollSlipService.getPayrollSlips({
    companyId: user.companyId,
    userId: user.id,
    role: user.role,
    month,
    year,
    employeeId,
    limit,
    offset,
  });

  sendSuccess(res, result);
};

export const downloadPayrollSlip = async (req: Request, res: Response) => {
  const { id } = req.params;
  const user = req.user!;

  const { buffer, fileName, mimeType } = await payrollSlipService.getSinglePayrollSlipFile(
    id,
    user.companyId,
    user.id,
    user.role
  );

  res.setHeader('Content-Type', mimeType);
  res.setHeader('Content-Disposition', `attachment; filename="${fileName}"`);
  res.send(buffer);
};

export const bulkDownloadPayrollSlips = async (req: Request, res: Response) => {
  const { payrollSlipIds } = req.body as BulkDownloadPayrollSlipsRequest;
  const user = req.user!;

  const { stream, fileName } = await payrollSlipService.bulkDownloadPayrollSlips(
    payrollSlipIds,
    user.companyId,
    user.id,
    user.role
  );

  res.setHeader('Content-Type', 'application/zip');
  res.setHeader('Content-Disposition', `attachment; filename="${fileName}"`);
  stream.pipe(res);
};

export const emailPayrollSlip = async (req: Request, res: Response) => {
  const user = req.user!;
  const payrollSlipId = req.params.id;

  await payrollSlipService.emailPayrollSlip(payrollSlipId, user.companyId, user.id, user.role);

  sendSuccess(res, { message: "Payroll slip emailed successfully" });
};

export const bulkEmailPayrollSlips = async (req: Request, res: Response) => {
  const { payrollSlipIds } = req.body as BulkDownloadPayrollSlipsRequest;
  const user = req.user!;

  const result = await payrollSlipService.bulkEmailPayrollSlips(
    payrollSlipIds,
    user.companyId,
    user.id,
    user.role
  );

  sendSuccess(res, result);
};

