import pool from '../../shared/db/pool';
import { callProcedure } from '../../shared/db/call-procedure';
import type { BankType } from './bank-config.constants';

export interface DbCompanyBankConfig {
  id?: string;
  label?: string;
  bank?: BankType;
  debit_account_number: string;
  transaction_type: string;
  beneficiary_code: string | null;
  is_default?: boolean;
  created_at?: Date;
  modified_at?: Date | null;
}

export interface DbCompanyBankAccount {
  id: string;
  label: string;
  bank: BankType;
  debit_account_number: string;
  transaction_type: string;
  beneficiary_code: string | null;
  is_default: boolean;
  created_at: Date;
  modified_at: Date | null;
}

export interface DbStandardDeduction {
  id: string;
  company_id: string;
  description: string;
  amount: number;
  is_active: boolean;
  created_at: Date;
  created_by: string | null;
  modified_at: Date | null;
  modified_by: string | null;
}

export interface DbEmployeeDeduction {
  id: string;
  description: string;
  amount: number;
  is_active: boolean;
}

export interface DbEmployeeDeductionRaw {
  id: string;
  employee_id: string;
  description: string;
  amount: number;
  is_active: boolean;
  created_at: Date;
  created_by: string | null;
  modified_at: Date | null;
  modified_by: string | null;
  is_deleted: boolean;
}

export interface IFinanceRepository {
  // Bank Config
  upsertBankConfig(
    companyId: string,
    debitAccountNumber: string,
    transactionType: string,
    beneficiaryCode: string | null,
    userId: string
  ): Promise<void>;
  getBankConfig(companyId: string): Promise<DbCompanyBankConfig | null>;
  getBankConfigs(companyId: string, bank?: BankType): Promise<DbCompanyBankAccount[]>;
  getBankConfigById(id: string, companyId: string): Promise<DbCompanyBankAccount | null>;
  createBankConfig(params: {
    companyId: string;
    label: string;
    bank: BankType;
    debitAccountNumber: string;
    transactionType: string;
    beneficiaryCode: string | null;
    isDefault: boolean;
    userId: string;
  }): Promise<string>;
  updateBankConfig(params: {
    id: string;
    companyId: string;
    label: string;
    bank: BankType;
    debitAccountNumber: string;
    transactionType: string;
    beneficiaryCode: string | null;
    isDefault: boolean;
    userId: string;
  }): Promise<void>;
  setDefaultBankConfig(id: string, companyId: string, userId: string): Promise<void>;
  deleteBankConfig(id: string, companyId: string, userId: string): Promise<void>;

  // Standard Deductions
  createStandardDeduction(
    companyId: string,
    description: string,
    amount: number,
    userId: string
  ): Promise<DbStandardDeduction>;
  getStandardDeductions(companyId: string): Promise<DbStandardDeduction[]>;
  getStandardDeductionById(id: string): Promise<DbStandardDeduction | null>;
  updateStandardDeduction(
    id: string,
    description: string,
    amount: number,
    isActive: boolean,
    userId: string
  ): Promise<void>;
  deleteStandardDeduction(id: string, userId: string): Promise<void>;

  // Employee Deductions
  addEmployeeDeduction(
    employeeId: string,
    description: string,
    amount: number,
    userId: string
  ): Promise<string>;
  updateEmployeeDeduction(
    id: string,
    description: string,
    amount: number,
    isActive: boolean,
    userId: string
  ): Promise<void>;
  deleteEmployeeDeduction(id: string, userId: string): Promise<void>;
  getEmployeeDeductions(employeeId: string): Promise<DbEmployeeDeduction[]>;
  getEmployeeDeductionById(id: string): Promise<DbEmployeeDeductionRaw | null>;
}

export class FinanceRepository implements IFinanceRepository {
  // Bank Config
  async upsertBankConfig(
    companyId: string,
    debitAccountNumber: string,
    transactionType: string,
    beneficiaryCode: string | null,
    userId: string
  ): Promise<void> {
    await callProcedure(
      'sp_upsert_company_bank_config',
      [companyId, debitAccountNumber, transactionType, beneficiaryCode, userId],
      { type: 'procedure', outParamsCount: 0 }
    );
  }

  async getBankConfig(companyId: string): Promise<DbCompanyBankConfig | null> {
    const results = await callProcedure<DbCompanyBankConfig>(
      'sp_get_company_bank_config',
      [companyId],
      { type: 'function' }
    );
    return results[0] || null;
  }

  async getBankConfigs(companyId: string, bank?: BankType): Promise<DbCompanyBankAccount[]> {
    return await callProcedure<DbCompanyBankAccount>(
      'sp_get_company_bank_configs',
      [companyId, bank ?? null],
      { type: 'function' }
    );
  }

  async getBankConfigById(id: string, companyId: string): Promise<DbCompanyBankAccount | null> {
    const results = await callProcedure<DbCompanyBankAccount>(
      'sp_get_company_bank_config_by_id',
      [id, companyId],
      { type: 'function' }
    );
    return results[0] || null;
  }

  async createBankConfig(params: {
    companyId: string;
    label: string;
    bank: BankType;
    debitAccountNumber: string;
    transactionType: string;
    beneficiaryCode: string | null;
    isDefault: boolean;
    userId: string;
  }): Promise<string> {
    interface CreateBankResult {
      p_id: string;
    }
    const results = await callProcedure<CreateBankResult>(
      'sp_create_company_bank_config',
      [
        params.companyId,
        params.label,
        params.bank,
        params.debitAccountNumber,
        params.transactionType,
        params.beneficiaryCode,
        params.isDefault,
        params.userId,
      ],
      { type: 'procedure', outParamsCount: 1 }
    );
    const result = results[0];
    if (!result?.p_id) {
      throw new Error('Failed to retrieve created bank account ID from procedure');
    }
    return result.p_id;
  }

  async updateBankConfig(params: {
    id: string;
    companyId: string;
    label: string;
    bank: BankType;
    debitAccountNumber: string;
    transactionType: string;
    beneficiaryCode: string | null;
    isDefault: boolean;
    userId: string;
  }): Promise<void> {
    await callProcedure(
      'sp_update_company_bank_config',
      [
        params.id,
        params.companyId,
        params.label,
        params.bank,
        params.debitAccountNumber,
        params.transactionType,
        params.beneficiaryCode,
        params.isDefault,
        params.userId,
      ],
      { type: 'procedure', outParamsCount: 0 }
    );
  }

  async setDefaultBankConfig(id: string, companyId: string, userId: string): Promise<void> {
    await callProcedure(
      'sp_set_default_company_bank_config',
      [id, companyId, userId],
      { type: 'procedure', outParamsCount: 0 }
    );
  }

  async deleteBankConfig(id: string, companyId: string, userId: string): Promise<void> {
    await callProcedure(
      'sp_delete_company_bank_config',
      [id, companyId, userId],
      { type: 'procedure', outParamsCount: 0 }
    );
  }

  // Standard Deductions CRUD
  async createStandardDeduction(
    companyId: string,
    description: string,
    amount: number,
    userId: string
  ): Promise<DbStandardDeduction> {
    const query = `
      INSERT INTO company_standard_deduction (company_id, description, amount, created_by)
      VALUES ($1, $2, $3, $4)
      RETURNING id, company_id, description, amount, is_active, created_at, created_by, modified_at, modified_by
    `;
    const res = await pool.query(query, [companyId, description, amount, userId]);
    return res.rows[0];
  }

  async getStandardDeductions(companyId: string): Promise<DbStandardDeduction[]> {
    const query = `
      SELECT id, company_id, description, amount, is_active, created_at, created_by, modified_at, modified_by
      FROM company_standard_deduction
      WHERE company_id = $1 AND is_deleted = false
      ORDER BY created_at
    `;
    const res = await pool.query(query, [companyId]);
    return res.rows;
  }

  async getStandardDeductionById(id: string): Promise<DbStandardDeduction | null> {
    const query = `
      SELECT id, company_id, description, amount, is_active, created_at, created_by, modified_at, modified_by
      FROM company_standard_deduction
      WHERE id = $1 AND is_deleted = false
    `;
    const res = await pool.query(query, [id]);
    return res.rows[0] || null;
  }

  async updateStandardDeduction(
    id: string,
    description: string,
    amount: number,
    isActive: boolean,
    userId: string
  ): Promise<void> {
    const query = `
      UPDATE company_standard_deduction
      SET description = $1, amount = $2, is_active = $3, modified_at = now(), modified_by = $4
      WHERE id = $5 AND is_deleted = false
    `;
    await pool.query(query, [description, amount, isActive, userId, id]);
  }

  async deleteStandardDeduction(id: string, userId: string): Promise<void> {
    const query = `
      UPDATE company_standard_deduction
      SET is_deleted = true, modified_at = now(), modified_by = $1
      WHERE id = $2
    `;
    await pool.query(query, [userId, id]);
  }

  // Employee Deductions Stored Procedures
  async addEmployeeDeduction(
    employeeId: string,
    description: string,
    amount: number,
    userId: string
  ): Promise<string> {
    interface AddDeductionResult {
      p_id: string;
    }
    const results = await callProcedure<AddDeductionResult>(
      'sp_add_employee_deduction',
      [employeeId, description, amount, userId],
      { type: 'procedure', outParamsCount: 1 }
    );
    const result = results[0];
    if (!result) {
      throw new Error('Failed to retrieve employee deduction id from procedure');
    }
    return result.p_id;
  }

  async updateEmployeeDeduction(
    id: string,
    description: string,
    amount: number,
    isActive: boolean,
    userId: string
  ): Promise<void> {
    await callProcedure(
      'sp_update_employee_deduction',
      [id, description, amount, isActive, userId],
      { type: 'procedure', outParamsCount: 0 }
    );
  }

  async deleteEmployeeDeduction(id: string, userId: string): Promise<void> {
    await callProcedure(
      'sp_delete_employee_deduction',
      [id, userId],
      { type: 'procedure', outParamsCount: 0 }
    );
  }

  async getEmployeeDeductions(employeeId: string): Promise<DbEmployeeDeduction[]> {
    return await callProcedure<DbEmployeeDeduction>(
      'sp_get_employee_deductions',
      [employeeId],
      { type: 'function' }
    );
  }

  async getEmployeeDeductionById(id: string): Promise<DbEmployeeDeductionRaw | null> {
    const query = `
      SELECT id, employee_id, description, amount, is_active, created_at, created_by, modified_at, modified_by, is_deleted
      FROM employee_deduction
      WHERE id = $1 AND is_deleted = false
    `;
    const res = await pool.query(query, [id]);
    return res.rows[0] || null;
  }
}
