import { callProcedure } from '../../shared/db/call-procedure';
import pool from '../../shared/db/pool';

export interface DbCompanyBankConfig {
  debit_account_number: string;
  transaction_type: string;
  beneficiary_code: string;
}

export interface DbPayrollRecord {
  employee_id: string;
  employee_code: number | null;
  first_name: string;
  last_name: string;
  email: string;
  phone: string;
  bank_account_no: string;
  ifsc_code: string;
  bank_customer_ref_no: string;
  gross_salary: number;
  total_additions: number;
  total_deductions: number;
  unpaid_leave_days: number;
  unpaid_leave_deduction: number;
  net_salary: number;
}

export interface DbEarningsRecord {
  label: string;
  rate: number;
  amount: number | null;
  isInformational: boolean;
}

export interface DbDeductionsRecord {
  label: string;
  amount: number;
}

export interface DbPayslipBatchEmployee {
  id: string;
  employeeId: number | null;
  firstName: string;
  lastName: string;
  email: string;
  designation: string;
  joiningDate: string;
  bankAccount: string;
  ifscCode: string;
  panCard?: string | null;
  grossSalary: number;
  unpaidLeaveDays: number;
  unpaidLeaveDeduction: number;
  earnings: DbEarningsRecord[];
  deductions: DbDeductionsRecord[];
  netSalary: number;
}

export interface IPayrollRepository {
  getCompanyPayroll(companyId: string, year: number, month: number): Promise<DbPayrollRecord[]>;
  getCompanyBankConfig(companyId: string): Promise<DbCompanyBankConfig | null>;
  getPayrollSlipsBatch(companyId: string, year: number, month: number): Promise<DbPayslipBatchEmployee[]>;
  getCompanyDetails(companyId: string): Promise<{ name: string; address: string | null } | null>;
  savePayrollSlip(employeeId: string, year: number, month: number, fileId: string, adminId: string): Promise<void>;
}

export class PayrollRepository implements IPayrollRepository {
  async getCompanyPayroll(companyId: string, year: number, month: number): Promise<DbPayrollRecord[]> {
    return await callProcedure<DbPayrollRecord>(
      'sp_get_company_payroll',
      [companyId, year, month],
      { type: 'function' }
    );
  }

  async getCompanyBankConfig(companyId: string): Promise<DbCompanyBankConfig | null> {
    const results = await callProcedure<DbCompanyBankConfig>(
      'sp_get_company_bank_config',
      [companyId],
      { type: 'function' }
    );
    return results[0] || null;
  }

  async getPayrollSlipsBatch(companyId: string, year: number, month: number): Promise<DbPayslipBatchEmployee[]> {
    const results = await callProcedure<{ employees: DbPayslipBatchEmployee[] }>(
      'sp_get_payroll_slips_batch',
      [companyId, year, month],
      { type: 'function' }
    );
    return results[0]?.employees || [];
  }

  async getCompanyDetails(companyId: string): Promise<{ name: string; address: string | null } | null> {
    const result = await pool.query(
      'SELECT name, address FROM company WHERE id = $1 AND is_deleted = false',
      [companyId]
    );
    return result.rows[0] || null;
  }

  async savePayrollSlip(
    employeeId: string,
    year: number,
    month: number,
    fileId: string,
    adminId: string
  ): Promise<void> {
    await callProcedure(
      'sp_save_payroll_slip',
      [employeeId, year, month, fileId, adminId],
      { type: 'procedure', outParamsCount: 0 }
    );
  }
}


