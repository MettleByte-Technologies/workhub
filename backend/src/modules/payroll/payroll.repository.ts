import { callProcedure } from '../../shared/db/call-procedure';

export interface DbCompanyBankConfig {
  debit_account_number: string;
  transaction_type: string;
  beneficiary_code: string;
}

export interface DbPayrollRecord {
  employee_id: string;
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

export interface IPayrollRepository {
  getCompanyPayroll(companyId: string, year: number, month: number): Promise<DbPayrollRecord[]>;
  getCompanyBankConfig(companyId: string): Promise<DbCompanyBankConfig | null>;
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
}
