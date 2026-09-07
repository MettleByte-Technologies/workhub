import { DbEmployeeDetail } from './employee.repository';
import { EmployeeResponse } from './employee.schema';

const formatDate = (date: Date | string | null | undefined): string | null => {
  if (!date) return null;
  const d = typeof date === 'string' ? new Date(date) : date;
  if (isNaN(d.getTime())) return null;
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

export class EmployeeMapper {
  static toResponseDTO(row: DbEmployeeDetail): EmployeeResponse {
    return {
      id: row.id,
      email: row.email,
      status: row.status,
      firstName: row.first_name,
      lastName: row.last_name,
      designation: row.designation,
      joiningDate: formatDate(row.joining_date),
      salary: row.salary ? parseFloat(row.salary.toString()) : null,
      employeeId: row.employee_id !== null && row.employee_id !== undefined ? Number(row.employee_id) : null,
      panCard: row.pan_card,
      bankAccountNo: row.bank_account_no,
      ifscCode: row.ifsc_code,
      bankCustomerRefNo: row.bank_customer_ref_no,
      dateOfBirth: formatDate(row.date_of_birth),
      phoneNumber: row.phone_number,
      photoUrl: row.photo_url,
      onboardingCompleted: row.onboarding_completed,
      components: Array.isArray(row.components)
        ? row.components.map((c) => ({
            componentId: c.componentId,
            name: c.name,
            category: c.category,
            schedule: c.schedule,
            releaseMonth: c.releaseMonth,
            amount: c.amount ? parseFloat(c.amount.toString()) : 0,
          }))
        : [],
    };
  }
}
