import { callProcedure } from '../../shared/db/call-procedure';
import pool from '../../shared/db/pool';

export interface DbCompanyBankConfig {
  debit_account_number: string;
  transaction_type: string;
  beneficiary_code: string;
}

export interface DbPayrollRecord {
  pymt_prod_type_code: string;
  pymt_mode: string;
  debit_acc_no: string;
  bnf_name: string;
  bene_acc_no: string;
  bene_ifsc: string;
  amount: number;
  debit_narr: string;
  credit_narr: string;
  mobile_num: string;
  email_id: string;
  remark: string;
  pymt_date: string | Date;
  ref_no: string;
  addl_info1: string;
  addl_info2: string;
  addl_info3: string;
  addl_info4: string;
  addl_info5: string;
  bank_customer_ref_no?: string | null;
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


