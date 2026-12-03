import {
  IFinanceRepository,
  DbCompanyBankConfig,
  DbCompanyBankAccount,
  DbStandardDeduction,
  DbEmployeeDeduction,
} from './finance.repository';
import {
  UpsertBankConfigInput,
  CreateBankConfigInput,
  UpdateBankConfigInput,
  StandardDeductionInput,
  AddEmployeeDeductionInput,
  UpdateEmployeeDeductionInput,
} from './finance.schema';
import {
  BANK_FIELD_CONFIG,
  normalizeDisplayTransactionType,
  type BankType,
} from './bank-config.constants';
import { EmployeeRepository } from '../employees/employee.repository';
import { NotFoundError, ForbiddenError, ConflictError } from '../../shared/utils/errors';

export interface CompanyBankAccountDTO {
  id: string;
  label: string;
  bank: BankType;
  debitAccountNumber: string;
  transactionType: string;
  beneficiaryCode: string | null;
  isDefault: boolean;
}

export interface IFinanceService {
  // Bank Config
  upsertBankConfig(
    companyId: string,
    userId: string,
    data: UpsertBankConfigInput
  ): Promise<void>;
  getBankConfig(companyId: string): Promise<DbCompanyBankConfig | null>;
  getBankConfigs(companyId: string, bank?: BankType): Promise<CompanyBankAccountDTO[]>;
  createBankConfig(
    companyId: string,
    userId: string,
    data: CreateBankConfigInput
  ): Promise<CompanyBankAccountDTO>;
  updateBankConfig(
    id: string,
    companyId: string,
    userId: string,
    data: UpdateBankConfigInput
  ): Promise<CompanyBankAccountDTO>;
  setDefaultBankConfig(id: string, companyId: string, userId: string): Promise<void>;
  deleteBankConfig(id: string, companyId: string, userId: string): Promise<void>;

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

    return {
      ...config,
      transaction_type: normalizeDisplayTransactionType(config.transaction_type),
    };
  }

  private toBankAccountDTO(row: DbCompanyBankAccount): CompanyBankAccountDTO {
    return {
      id: row.id,
      label: row.label,
      bank: row.bank,
      debitAccountNumber: row.debit_account_number,
      transactionType: normalizeDisplayTransactionType(row.transaction_type) || 'NEFT',
      beneficiaryCode: BANK_FIELD_CONFIG[row.bank].usesBeneficiaryCode ? row.beneficiary_code : null,
      isDefault: Boolean(row.is_default),
    };
  }

  async getBankConfigs(companyId: string, bank?: BankType): Promise<CompanyBankAccountDTO[]> {
    const rows = await this.financeRepository.getBankConfigs(companyId, bank);
    return rows.map((row) => this.toBankAccountDTO(row));
  }

  async createBankConfig(
    companyId: string,
    userId: string,
    data: CreateBankConfigInput
  ): Promise<CompanyBankAccountDTO> {
    const capability = BANK_FIELD_CONFIG[data.bank];
    const beneficiaryCode = capability.usesBeneficiaryCode
      ? data.beneficiaryCode?.trim() || null
      : null;

    let createdId: string;
    try {
      createdId = await this.financeRepository.createBankConfig({
        companyId,
        label: data.label.trim(),
        bank: data.bank,
        debitAccountNumber: data.debitAccountNumber.trim(),
        transactionType: normalizeDisplayTransactionType(data.transactionType) || 'NEFT',
        beneficiaryCode,
        isDefault: Boolean(data.isDefault),
        userId,
      });
    } catch (err: unknown) {
      const dbErr = err as { code?: string };
      if (dbErr.code === '23505') {
        throw new ConflictError(
          `A ${data.bank} account with account number ${data.debitAccountNumber} already exists`
        );
      }
      throw err;
    }

    const created = await this.financeRepository.getBankConfigById(createdId, companyId);
    if (!created) {
      throw new NotFoundError('Bank account not found after creation');
    }
    return this.toBankAccountDTO(created);
  }

  async updateBankConfig(
    id: string,
    companyId: string,
    userId: string,
    data: UpdateBankConfigInput
  ): Promise<CompanyBankAccountDTO> {
    const existing = await this.financeRepository.getBankConfigById(id, companyId);
    if (!existing) {
      throw new NotFoundError('Bank account not found');
    }

    const capability = BANK_FIELD_CONFIG[data.bank];
    const beneficiaryCode = capability.usesBeneficiaryCode
      ? data.beneficiaryCode?.trim() || null
      : null;

    try {
      await this.financeRepository.updateBankConfig({
        id,
        companyId,
        label: data.label.trim(),
        bank: data.bank,
        debitAccountNumber: data.debitAccountNumber.trim(),
        transactionType: normalizeDisplayTransactionType(data.transactionType) || 'NEFT',
        beneficiaryCode,
        isDefault: Boolean(data.isDefault),
        userId,
      });
    } catch (err: unknown) {
      const dbErr = err as { code?: string };
      if (dbErr.code === '23505') {
        throw new ConflictError(
          `A ${data.bank} account with account number ${data.debitAccountNumber} already exists`
        );
      }
      throw err;
    }

    const updated = await this.financeRepository.getBankConfigById(id, companyId);
    if (!updated) {
      throw new NotFoundError('Bank account not found after update');
    }
    return this.toBankAccountDTO(updated);
  }

  async setDefaultBankConfig(id: string, companyId: string, userId: string): Promise<void> {
    const existing = await this.financeRepository.getBankConfigById(id, companyId);
    if (!existing) {
      throw new NotFoundError('Bank account not found');
    }
    await this.financeRepository.setDefaultBankConfig(id, companyId, userId);
  }

  async deleteBankConfig(id: string, companyId: string, userId: string): Promise<void> {
    const existing = await this.financeRepository.getBankConfigById(id, companyId);
    if (!existing) {
      throw new NotFoundError('Bank account not found');
    }
    await this.financeRepository.deleteBankConfig(id, companyId, userId);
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
