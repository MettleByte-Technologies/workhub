import { callProcedure } from '../../shared/db/call-procedure';

export interface GetPayrollSlipsParams {
  companyId: string;
  userId: string;
  role: string;
  month?: number;
  year?: number;
  employeeId?: string;
  limit: number;
  offset: number;
}

export interface PayrollSlipRow {
  id: string;
  employee_id: string;
  first_name: string;
  last_name: string;
  year: number;
  month: number;
  generated_at: Date;
  total_count: string;
}

export interface PayrollSlipDetailsRow {
  id: string;
  employee_id: string;
  company_id: string;
  user_id: string;
  year: number;
  month: number;
  file_id: string;
  telegram_file_id: string;
  iv: string;
  auth_tag: string;
}

export class PayrollSlipRepository {
  async getPayrollSlips(params: GetPayrollSlipsParams): Promise<PayrollSlipRow[]> {
    return callProcedure<PayrollSlipRow>('sp_get_payroll_slips', [
      params.companyId,
      params.userId,
      params.role,
      params.month ?? null,
      params.year ?? null,
      params.employeeId ?? null,
      params.limit,
      params.offset,
    ], { type: 'function' });
  }

  async getPayrollSlipById(payrollSlipId: string): Promise<PayrollSlipDetailsRow | null> {
    const rows = await callProcedure<PayrollSlipDetailsRow>('sp_get_payroll_slip_by_id', [payrollSlipId], { type: 'function' });
    return rows[0] || null;
  }
}

export const payrollSlipRepository = new PayrollSlipRepository();
