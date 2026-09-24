import { PayrollSlipRow } from './payroll-slip.repository';
import { PayrollSlipResponse } from './payroll-slip.schema';

export function mapPayrollSlipRowToResponse(row: PayrollSlipRow): PayrollSlipResponse {
  return {
    id: row.id,
    employeeId: row.employee_id,
    firstName: row.first_name,
    lastName: row.last_name,
    year: row.year,
    month: row.month,
    generatedAt: row.generated_at.toISOString(),
  };
}
