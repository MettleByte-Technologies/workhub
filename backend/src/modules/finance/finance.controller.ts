import type { Request, Response } from 'express';
import { IFinanceService } from './finance.service';
import type { BankType } from './bank-config.constants';
import { sendSuccess } from '../../shared/utils/response';
import { BadRequestError, UnauthorizedError } from '../../shared/utils/errors';

export class FinanceController {
  constructor(private readonly financeService: IFinanceService) {}

  // Bank Config
  getBankConfig = async (req: Request, res: Response): Promise<void> => {
    if (!req.user) {
      throw new UnauthorizedError('User context is missing');
    }
    const { companyId } = req.user;
    const config = await this.financeService.getBankConfig(companyId);
    sendSuccess(res, { config }, 'Company bank configuration retrieved successfully');
  };

  upsertBankConfig = async (req: Request, res: Response): Promise<void> => {
    if (!req.user) {
      throw new UnauthorizedError('User context is missing');
    }
    const { companyId, id: userId } = req.user;
    const data = req.body;
    await this.financeService.upsertBankConfig(companyId, userId, data);
    sendSuccess(res, null, 'Company bank configuration updated successfully');
  };

  getBankConfigs = async (req: Request, res: Response): Promise<void> => {
    if (!req.user) {
      throw new UnauthorizedError('User context is missing');
    }
    const { companyId } = req.user;
    const bank = typeof req.query.bank === 'string' ? (req.query.bank as BankType) : undefined;
    const configs = await this.financeService.getBankConfigs(companyId, bank);
    sendSuccess(res, { configs }, 'Company bank accounts retrieved successfully');
  };

  createBankConfig = async (req: Request, res: Response): Promise<void> => {
    if (!req.user) {
      throw new UnauthorizedError('User context is missing');
    }
    const { companyId, id: userId } = req.user;
    const config = await this.financeService.createBankConfig(companyId, userId, req.body);
    sendSuccess(res, { config }, 'Company bank account created successfully', 201);
  };

  updateBankConfig = async (req: Request, res: Response): Promise<void> => {
    if (!req.user) {
      throw new UnauthorizedError('User context is missing');
    }
    const { companyId, id: userId } = req.user;
    const { id } = req.params;
    const config = await this.financeService.updateBankConfig(id, companyId, userId, req.body);
    sendSuccess(res, { config }, 'Company bank account updated successfully');
  };

  setDefaultBankConfig = async (req: Request, res: Response): Promise<void> => {
    if (!req.user) {
      throw new UnauthorizedError('User context is missing');
    }
    const { companyId, id: userId } = req.user;
    const { id } = req.params;
    await this.financeService.setDefaultBankConfig(id, companyId, userId);
    sendSuccess(res, null, 'Default bank account updated successfully');
  };

  deleteBankConfig = async (req: Request, res: Response): Promise<void> => {
    if (!req.user) {
      throw new UnauthorizedError('User context is missing');
    }
    const { companyId, id: userId } = req.user;
    const { id } = req.params;
    await this.financeService.deleteBankConfig(id, companyId, userId);
    sendSuccess(res, null, 'Company bank account deleted successfully');
  };

  // Standard Deductions CRUD
  getStandardDeductions = async (req: Request, res: Response): Promise<void> => {
    if (!req.user) {
      throw new UnauthorizedError('User context is missing');
    }
    const { companyId } = req.user;
    const deductions = await this.financeService.getStandardDeductions(companyId);
    sendSuccess(res, { deductions }, 'Company standard deductions retrieved successfully');
  };

  createStandardDeduction = async (req: Request, res: Response): Promise<void> => {
    if (!req.user) {
      throw new UnauthorizedError('User context is missing');
    }
    const { companyId, id: userId } = req.user;
    const data = req.body;
    const deduction = await this.financeService.createStandardDeduction(companyId, userId, data);
    sendSuccess(res, { deduction }, 'Company standard deduction created successfully', 201);
  };

  updateStandardDeduction = async (req: Request, res: Response): Promise<void> => {
    if (!req.user) {
      throw new UnauthorizedError('User context is missing');
    }
    const { companyId, id: userId } = req.user;
    const { id } = req.params;
    const data = req.body;
    if (!id) {
      throw new BadRequestError('Deduction ID parameter is required');
    }
    await this.financeService.updateStandardDeduction(id, companyId, userId, data);
    sendSuccess(res, null, 'Company standard deduction updated successfully');
  };

  deleteStandardDeduction = async (req: Request, res: Response): Promise<void> => {
    if (!req.user) {
      throw new UnauthorizedError('User context is missing');
    }
    const { companyId, id: userId } = req.user;
    const { id } = req.params;
    if (!id) {
      throw new BadRequestError('Deduction ID parameter is required');
    }
    await this.financeService.deleteStandardDeduction(id, companyId, userId);
    sendSuccess(res, null, 'Company standard deduction deleted successfully');
  };

  // Employee Deductions
  getEmployeeDeductions = async (req: Request, res: Response): Promise<void> => {
    if (!req.user) {
      throw new UnauthorizedError('User context is missing');
    }
    const { companyId, role, id: reqUserId } = req.user;
    const { employeeId } = req.params;
    if (!employeeId) {
      throw new BadRequestError('Employee ID parameter is required');
    }
    const deductions = await this.financeService.getEmployeeDeductions(
      employeeId,
      companyId,
      role,
      reqUserId
    );
    sendSuccess(res, { deductions }, 'Employee deductions retrieved successfully');
  };

  addEmployeeDeduction = async (req: Request, res: Response): Promise<void> => {
    if (!req.user) {
      throw new UnauthorizedError('User context is missing');
    }
    const { companyId, id: userId } = req.user;
    const data = req.body;
    const id = await this.financeService.addEmployeeDeduction(companyId, userId, data);
    sendSuccess(res, { id }, 'Employee deduction added successfully', 201);
  };

  updateEmployeeDeduction = async (req: Request, res: Response): Promise<void> => {
    if (!req.user) {
      throw new UnauthorizedError('User context is missing');
    }
    const { companyId, id: userId } = req.user;
    const { id } = req.params;
    const data = req.body;
    if (!id) {
      throw new BadRequestError('Deduction ID parameter is required');
    }
    await this.financeService.updateEmployeeDeduction(id, companyId, userId, data);
    sendSuccess(res, null, 'Employee deduction updated successfully');
  };

  deleteEmployeeDeduction = async (req: Request, res: Response): Promise<void> => {
    if (!req.user) {
      throw new UnauthorizedError('User context is missing');
    }
    const { companyId, id: userId } = req.user;
    const { id } = req.params;
    if (!id) {
      throw new BadRequestError('Deduction ID parameter is required');
    }
    await this.financeService.deleteEmployeeDeduction(id, companyId, userId);
    sendSuccess(res, null, 'Employee deduction deleted successfully');
  };
}
