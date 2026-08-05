import pool from '../../shared/db/pool';
import { callProcedure } from '../../shared/db/call-procedure';

export interface DbCompanyBankConfig {
  debit_account_number: string;
  transaction_type: string;
  beneficiary_code: string | null;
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
