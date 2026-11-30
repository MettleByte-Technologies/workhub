import type {
  DbEmployeeDetail,
  DbEmployeeListItem,
  DbEmployeeProfile,
  DbEmployeeDashboardStats,
  DbEmployeeComponent,
} from './employee.repository';
import type {
  EmployeeResponse,
  EmployeeListItem,
  EmployeeProfileResponse,
  EmployeeDashboardStatsResponse,
  EmployeeComponentItem,
} from './employee.schema';

const formatDate = (date: Date | string | null | undefined): string | null => {
  if (!date) return null;
  const d = typeof date === 'string' ? new Date(date) : date;
  if (isNaN(d.getTime())) return null;
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

const parseNumber = (val: string | number | null | undefined): number | null => {
  if (val === null || val === undefined || val === '') return null;
  const num = typeof val === 'number' ? val : parseFloat(val);
  return isNaN(num) ? null : num;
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
      salary: parseNumber(row.salary),
      employeeId: row.employee_code !== null && row.employee_code !== undefined ? Number(row.employee_code) : null,
      panCard: row.pan_no || row.pan_card || null,
      bankAccountNo: row.bank_account_no,
      ifscCode: row.ifsc_code,
      bankCustomerRefNo: row.bank_customer_ref_no,
      dateOfBirth: formatDate(row.date_of_birth),
      phoneNumber: row.phone_number,
      photoUrl: row.photo_url,
      onboardingCompleted: Boolean(row.onboarding_completed),
      lastLoginAt: formatDate(row.last_login_at),
      mustChangePassword: Boolean(row.must_change_password),
      components: Array.isArray(row.components)
        ? row.components.map((c) => ({
            componentId: c.componentId,
            name: c.name,
            category: c.category,
            schedule: c.schedule,
            releaseMonth: c.releaseMonth,
            amount: parseNumber(c.amount) || 0,
          }))
        : [],
    };
  }

  static toListItemDTO(row: DbEmployeeListItem): EmployeeListItem {
    return {
      id: row.id,
      userId: row.user_id,
      firstName: row.first_name,
      lastName: row.last_name,
      email: row.email,
      photoUrl: row.photo_url,
      designation: row.designation,
      joiningDate: formatDate(row.joining_date),
      salary: parseNumber(row.salary),
      status: row.status,
      onboardingCompleted: Boolean(row.onboarding_completed),
      employeeId: row.employee_id !== null && row.employee_id !== undefined ? Number(row.employee_id) : null,
      panCard: row.pan_card,
      bankAccountNo: row.bank_account_no,
      bankCustomerRefNo: row.bank_customer_ref_no ?? null,
      lastLoginAt: formatDate(row.last_login_at),
      mustChangePassword: Boolean(row.must_change_password),
    };
  }

  static toProfileDTO(row: DbEmployeeProfile): EmployeeProfileResponse {
    const formattedDob = formatDate(row.date_of_birth);
    return {
      id: row.id,
      userId: row.user_id,
      companyId: row.company_id,
      email: row.email,
      firstName: row.first_name,
      lastName: row.last_name,
      designation: row.designation,
      joiningDate: formatDate(row.joining_date),
      salary: parseNumber(row.salary),
      employeeId: row.employee_id !== null && row.employee_id !== undefined ? Number(row.employee_id) : null,
      panCard: row.pan_card,
      bankAccountNo: row.bank_account_no,
      ifscCode: row.ifsc_code,
      bankCustomerRefNo: row.bank_customer_ref_no,
      dateOfBirth: formattedDob,
      phoneNumber: row.phone_number,
      photoUrl: row.photo_url,
      onboardingCompleted: Boolean(row.onboarding_completed),
      status: row.status,
      beneficiaryName: row.beneficiary_name,
      beneficiaryEmail: row.beneficiary_email,
      beneficiaryMobile: row.beneficiary_mobile,
      // Backward compatibility aliases for existing frontend readers
      first_name: row.first_name,
      last_name: row.last_name,
      date_of_birth: formattedDob,
      phone_number: row.phone_number,
      photo_url: row.photo_url,
      beneficiary_name: row.beneficiary_name,
      bank_customer_ref_no: row.bank_customer_ref_no,
      bank_account_no: row.bank_account_no,
      ifsc_code: row.ifsc_code,
      beneficiary_email: row.beneficiary_email,
      beneficiary_mobile: row.beneficiary_mobile,
    };
  }

  static toDashboardStatsDTO(row: DbEmployeeDashboardStats | null): EmployeeDashboardStatsResponse {
    if (!row) {
      return {
        leavesUsedYtd: 0,
        leavesProvided: 0,
        leavesRemaining: 0,
        activeTasks: 0,
        assignedProjects: 0,
      };
    }
    return {
      leavesUsedYtd: Number(row.leaves_used_ytd) || 0,
      leavesProvided: Number(row.leaves_provided) || 0,
      leavesRemaining: Number(row.leaves_remaining) || 0,
      activeTasks: parseInt(String(row.active_tasks), 10) || 0,
      assignedProjects: parseInt(String(row.assigned_projects), 10) || 0,
    };
  }

  static toComponentItemDTO(row: DbEmployeeComponent): EmployeeComponentItem {
    return {
      componentId: row.component_id,
      componentName: row.component_name,
      category: row.category,
      schedule: row.schedule,
      amount: parseNumber(row.amount) || 0,
    };
  }
}
