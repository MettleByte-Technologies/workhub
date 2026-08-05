import {
  IFinanceRepository,
  DbCompanyBankConfig,
  DbStandardDeduction,
  DbEmployeeDeduction,
} from './finance.repository';
import {
  UpsertBankConfigInput,
  StandardDeductionInput,
  AddEmployeeDeductionInput,
  UpdateEmployeeDeductionInput,
} from './finance.schema';
import { EmployeeRepository } from '../employees/employee.repository';
import { NotFoundError, ForbiddenError } from '../../shared/utils/errors';

export interface IFinanceService {
  // Bank Config
  upsertBankConfig(
    companyId: string,
    userId: string,
    data: UpsertBankConfigInput
  ): Promise<void>;
  getBankConfig(companyId: string): Promise<DbCompanyBankConfig | null>;

  // Standard Deductions
  createStandardDeduction(
    companyId: string,
    userId: string,
    data: StandardDeductionInput
  ): Promise<DbStandardDeduction>;
  getStandardDeductions(companyId: string): Promise<DbStandardDeduction[]>;
  updateStandardDeduction(
    id: string,
    companyId: string,
    userId: string,
    data: StandardDeductionInput
  ): Promise<void>;
  deleteStandardDeduction(id: string, companyId: string, userId: string): Promise<void>;

  // Employee Deductions
  addEmployeeDeduction(
    companyId: string,
    userId: string,
    data: AddEmployeeDeductionInput
  ): Promise<string>;
  updateEmployeeDeduction(
    id: string,
    companyId: string,
    userId: string,
    data: UpdateEmployeeDeductionInput
  ): Promise<void>;
  deleteEmployeeDeduction(id: string, companyId: string, userId: string): Promise<void>;
  getEmployeeDeductions(
    employeeId: string,
    companyId: string,
    userRole: string,
    reqUserId: string
  ): Promise<DbEmployeeDeduction[]>;
}

export class FinanceService implements IFinanceService {
  private readonly employeeRepository = new EmployeeRepository();

  constructor(private readonly financeRepository: IFinanceRepository) {}

  // Bank Config
  async upsertBankConfig(
    companyId: string,
    userId: string,
    data: UpsertBankConfigInput
  ): Promise<void> {
    await this.financeRepository.upsertBankConfig(
      companyId,
      data.debitAccountNumber,
      data.transactionType,
      data.beneficiaryCode ?? null,
      userId
    );
  }

  async getBankConfig(companyId: string): Promise<DbCompanyBankConfig | null> {
    const config = await this.financeRepository.getBankConfig(companyId);
    if (!config) return null;

    const typeMap: Record<string, string> = {
      'N': 'NEFT',
      'IMPS': 'IMPS',
      'I': 'IFTO',
      'R': 'RTGS',
    };

    return {
      ...config,
      transaction_type: typeMap[config.transaction_type] || config.transaction_type,
    };
  }

  // Standard Deductions CRUD
  async createStandardDeduction(
    companyId: string,
    userId: string,
    data: StandardDeductionInput
  ): Promise<DbStandardDeduction> {
    return await this.financeRepository.createStandardDeduction(
      companyId,
      data.description,
      data.amount,
      userId
    );
  }

  async getStandardDeductions(companyId: string): Promise<DbStandardDeduction[]> {
    return await this.financeRepository.getStandardDeductions(companyId);
  }

  async updateStandardDeduction(
    id: string,
    companyId: string,
    userId: string,
    data: StandardDeductionInput
  ): Promise<void> {
    const existing = await this.financeRepository.getStandardDeductionById(id);
    if (!existing || existing.company_id !== companyId) {
      throw new NotFoundError('Standard deduction not found');
    }

    await this.financeRepository.updateStandardDeduction(
      id,
      data.description,
      data.amount,
      data.isActive,
      userId
    );
  }

  async deleteStandardDeduction(id: string, companyId: string, userId: string): Promise<void> {
    const existing = await this.financeRepository.getStandardDeductionById(id);
    if (!existing || existing.company_id !== companyId) {
      throw new NotFoundError('Standard deduction not found');
    }

    await this.financeRepository.deleteStandardDeduction(id, userId);
  }

  // Employee Deductions SP calls
  async addEmployeeDeduction(
    companyId: string,
    userId: string,
    data: AddEmployeeDeductionInput
  ): Promise<string> {
    // Validate target employee belongs to admin's company
    const employee = await this.employeeRepository.getEmployeeByIdBasic(data.employeeId);
    if (!employee || employee.company_id !== companyId) {
      throw new NotFoundError('Employee not found');
    }

    return await this.financeRepository.addEmployeeDeduction(
      data.employeeId,
      data.description,
      data.amount,
      userId
    );
  }

  async updateEmployeeDeduction(
    id: string,
    companyId: string,
    userId: string,
    data: UpdateEmployeeDeductionInput
  ): Promise<void> {
    const deduction = await this.financeRepository.getEmployeeDeductionById(id);
    if (!deduction) {
      throw new NotFoundError('Employee deduction not found');
    }

    const employee = await this.employeeRepository.getEmployeeByIdBasic(deduction.employee_id);
    if (!employee || employee.company_id !== companyId) {
      throw new ForbiddenError('Access denied: Employee belongs to a different company');
    }

    await this.financeRepository.updateEmployeeDeduction(
      id,
      data.description,
      data.amount,
      data.isActive,
      userId
    );
  }

  async deleteEmployeeDeduction(id: string, companyId: string, userId: string): Promise<void> {
    const deduction = await this.financeRepository.getEmployeeDeductionById(id);
    if (!deduction) {
      throw new NotFoundError('Employee deduction not found');
    }

    const employee = await this.employeeRepository.getEmployeeByIdBasic(deduction.employee_id);
    if (!employee || employee.company_id !== companyId) {
      throw new ForbiddenError('Access denied: Employee belongs to a different company');
    }

    await this.financeRepository.deleteEmployeeDeduction(id, userId);
  }

  async getEmployeeDeductions(
    employeeId: string,
    companyId: string,
    userRole: string,
    reqUserId: string
  ): Promise<DbEmployeeDeduction[]> {
    const employee = await this.employeeRepository.getEmployeeByIdBasic(employeeId);
    if (!employee || employee.company_id !== companyId) {
      throw new NotFoundError('Employee not found');
    }

    // Role-based check: employees can only fetch their own records
    if (userRole === 'employee' && employee.user_id !== reqUserId) {
      throw new ForbiddenError('Access denied: Cannot retrieve deductions for another user');
    }

    return await this.financeRepository.getEmployeeDeductions(employeeId);
  }
}
