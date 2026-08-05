import { IPayrollRepository, DbPayrollRecord } from './payroll.repository';
import { NotFoundError } from '../../shared/utils/errors';

export interface CompanyPayrollData {
  company: {
    debitAccountNumber: string;
    transactionType: string;
    beneficiaryCode: string | null;
    valueDate: string; // DD-MM-YYYY
  };
  employees: Array<{
    employeeId: string;
    beneficiaryName: string;
    beneficiaryAccountNo: string;
    ifscCode: string;
    beneficiaryEmail: string;
    beneMobileNo: string | null; // Optional field for mobile number
    customerRefNo: string;
    grossSalary: number;
    totalAdditions: number;
    totalDeductions: number;
    unpaidLeaveDays: number;
    unpaidLeaveDeduction: number;
    netSalary: number;
  }>;
}

export interface IPayrollService {
  getCompanyPayroll(companyId: string, year: number, month: number): Promise<DbPayrollRecord[]>;
  getCompanyPayrollReport(companyId: string, year: number, month: number): Promise<CompanyPayrollData>;
}

export class PayrollService implements IPayrollService {
  constructor(private readonly payrollRepository: IPayrollRepository) {}

  async getCompanyPayroll(companyId: string, year: number, month: number): Promise<DbPayrollRecord[]> {
    return await this.payrollRepository.getCompanyPayroll(companyId, year, month);
  }

  async getCompanyPayrollReport(companyId: string, year: number, month: number): Promise<CompanyPayrollData> {
    const bankConfig = await this.payrollRepository.getCompanyBankConfig(companyId);
    if (!bankConfig) {
      throw new NotFoundError(
        'Company bank configuration not found. Please set up your bank configuration under Payroll settings first.'
      );
    }

    const payrollRecords = await this.payrollRepository.getCompanyPayroll(companyId, year, month);

    const today = new Date();
    const dd = String(today.getDate()).padStart(2, '0');
    const mm = String(today.getMonth() + 1).padStart(2, '0');
    const yyyy = today.getFullYear();
    const valueDate = `${dd}-${mm}-${yyyy}`;

    return {
      company: {
        debitAccountNumber: bankConfig.debit_account_number,
        transactionType: (() => {
          const typeMap: Record<string, string> = {
            'N': 'NEFT',
            'IMPS': 'IMPS',
            'I': 'IFTO',
            'R': 'RTGS',
          };
          return typeMap[bankConfig.transaction_type] || bankConfig.transaction_type;
        })(),
        beneficiaryCode: bankConfig.beneficiary_code || null,
        valueDate,
      },
      employees: payrollRecords.map((r) => ({
        employeeId: r.employee_id,
        beneficiaryName: `${r.first_name} ${r.last_name}`.trim(),
        beneficiaryAccountNo: r.bank_account_no,
        ifscCode: r.ifsc_code,
        beneficiaryEmail: r.email,
        beneMobileNo: r.phone || null,
        customerRefNo: r.bank_customer_ref_no,
        grossSalary: Number(r.gross_salary),
        totalAdditions: Number(r.total_additions),
        totalDeductions: Number(r.total_deductions),
        unpaidLeaveDays: Number(r.unpaid_leave_days),
        unpaidLeaveDeduction: Number(r.unpaid_leave_deduction),
        netSalary: Number(r.net_salary),
      })),
    };
  }
}
