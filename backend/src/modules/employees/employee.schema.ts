import { z } from 'zod';

// ==========================================
// Request Schemas & Input Types
// ==========================================

export const inviteEmployeeSchema = z.object({
  email: z.string().email('Invalid email address'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
  firstName: z.string().min(1, 'First name is required'),
  lastName: z.string().min(1, 'Last name is required'),
  designation: z.string().min(1, 'Designation is required'),
  joiningDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Invalid joining date format (YYYY-MM-DD)'),
  employeeId: z
    .preprocess(
      (val) => (val === '' || val === null || val === undefined ? undefined : val),
      z.coerce.number().int('Employee ID must be an integer').positive('Employee ID must be a positive integer')
    )
    .optional()
    .nullable(),
  panCard: z
    .string()
    .length(10, 'PAN card must be exactly 10 characters')
    .regex(/^[A-Z]{5}[0-9]{4}[A-Z]{1}$/, 'Invalid PAN card format'),
  bankAccountNo: z
    .string()
    .min(1, 'Bank account number is required')
    .max(35, 'Bank account number must be at most 35 characters')
    .regex(/^[a-zA-Z0-9]+$/, 'Bank account number must be alphanumeric'),
  components: z
    .array(
      z.object({
        componentId: z.string().uuid('Invalid component ID'),
        amount: z.coerce.number().min(0, 'Amount must be positive'),
      })
    )
    .min(1, 'At least one salary component is required'),
});

export const completeOnboardingSchema = z.object({
  employeeId: z.string().uuid('Invalid employee ID'),
  bankAccountNo: z
    .string()
    .min(1, 'Bank account number is required')
    .max(35, 'Bank account number must be at most 35 characters')
    .regex(/^[a-zA-Z0-9]+$/, 'Bank account number must be alphanumeric'),
  ifscCode: z
    .string()
    .min(1, 'IFSC code is required')
    .max(11, 'IFSC code must be at most 11 characters')
    .regex(/^[a-zA-Z0-9]+$/, 'IFSC code must be alphanumeric'),
  bankCustomerRefNo: z.string().min(1, 'Bank customer reference number is required'),
  dateOfBirth: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Date of birth must be in YYYY-MM-DD format'),
  phoneNumber: z
    .string()
    .min(1, 'Phone number is required')
    .regex(/^\+?[0-9\s\-()]{10,20}$/, 'Phone number must be a valid format (10-20 digits, spaces/hyphens/parentheses allowed)'),
  photoUrl: z.string().url('Invalid photo URL').or(z.literal('')).optional().nullable(),
  beneficiaryName: z
    .string()
    .min(1, 'Beneficiary name is required')
    .max(35, 'Beneficiary name must be at most 35 characters')
    .regex(/^[a-zA-Z0-9 ]+$/, 'Beneficiary name must be alphanumeric')
    .optional(),
  beneficiaryEmail: z
    .string()
    .email('Invalid email format')
    .max(70, 'Beneficiary email must be at most 70 characters')
    .optional()
    .or(z.literal('')),
  beneficiaryMobile: z
    .string()
    .max(12, 'Beneficiary mobile number must be at most 12 digits')
    .regex(/^\d*$/, 'Beneficiary mobile number must contain only numeric digits')
    .optional()
    .or(z.literal('')),
});

export const getEmployeesQuerySchema = z.object({
  status: z.enum(['active', 'inactive']).optional().nullable(),
  search: z.string().optional().nullable(),
  sortBy: z.enum(['firstName', 'email', 'designation', 'joiningDate', 'salary', 'status', 'employeeId','panCard','bankAccountNo']).optional().nullable(),
  sortOrder: z.enum(['asc', 'desc']).optional().nullable(),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  offset: z.coerce.number().int().min(0).default(0),
});

export const updateEmployeeRequestSchema = z.object({
  firstName: z.string().min(1, 'First name is required'),
  lastName: z.string().min(1, 'Last name is required'),
  designation: z.string().min(1, 'Designation is required'),
  joiningDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Invalid joining date format (YYYY-MM-DD)'),
  employeeId: z
    .preprocess(
      (val) => (val === '' || val === null || val === undefined ? undefined : val),
      z.coerce.number().int('Employee ID must be an integer').positive('Employee ID must be a positive integer')
    )
    .optional()
    .nullable(),
  panCard: z
    .string()
    .length(10, 'PAN card must be exactly 10 characters')
    .regex(/^[A-Z]{5}[0-9]{4}[A-Z]{1}$/, 'Invalid PAN card format'),
  bankAccountNo: z
    .string()
    .min(1, 'Bank account number is required')
    .max(35, 'Bank account number must be at most 35 characters')
    .regex(/^[a-zA-Z0-9]+$/, 'Bank account number must be alphanumeric'),
  components: z
    .array(
      z.object({
        componentId: z.string().uuid('Invalid component ID'),
        amount: z.coerce.number().min(0, 'Amount must be positive'),
      })
    )
    .min(1, 'At least one salary component is required'),
});

export const employeeIdParamSchema = z.object({
  id: z.string().uuid('Invalid employee ID format'),
});

export const updateEmployeeStatusSchema = z.object({
  status: z.enum(['active', 'inactive']),
});

export const updateProfileRequestSchema = z.object({
  firstName: z.string().min(1, 'First name is required'),
  lastName: z.string().min(1, 'Last name is required'),
  dateOfBirth: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Date of birth must be in YYYY-MM-DD format')
    .optional()
    .nullable(),
  phoneNumber: z
    .string()
    .regex(/^\+?[0-9\s\-()]{10,20}$/, 'Phone number must be a valid format (10-20 digits, spaces/hyphens/parentheses allowed)')
    .optional()
    .nullable(),
  photoUrl: z.string().url('Invalid photo URL').or(z.literal('')).or(z.null()).optional(),
  beneficiaryName: z
    .string()
    .max(35, 'Beneficiary name must be at most 35 characters')
    .regex(/^[a-zA-Z0-9 ]+$/, 'Beneficiary name must be alphanumeric')
    .optional()
    .nullable(),
  bankCustomerRefNo: z.string().optional().nullable(),
  bankAccountNo: z
    .string()
    .max(35, 'Bank account number must be at most 35 characters')
    .regex(/^[a-zA-Z0-9]+$/, 'Bank account number must be alphanumeric')
    .optional()
    .nullable(),
  ifscCode: z
    .string()
    .max(11, 'IFSC code must be at most 11 characters')
    .regex(/^[a-zA-Z0-9]+$/, 'IFSC code must be alphanumeric')
    .optional()
    .nullable(),
  beneficiaryEmail: z
    .string()
    .email('Invalid email format')
    .max(70, 'Beneficiary email must be at most 70 characters')
    .optional()
    .or(z.literal(''))
    .or(z.null()),
  beneficiaryMobile: z
    .string()
    .max(12, 'Beneficiary mobile number must be at most 12 digits')
    .regex(/^\d*$/, 'Beneficiary mobile number must contain only numeric digits')
    .optional()
    .or(z.literal(''))
    .or(z.null()),
});

export const resendInviteSchema = z.object({
  employeeId: z.string().uuid('Invalid employee ID format').optional(),
  password: z.string().min(6, 'Password must be at least 6 characters').optional(),
});


export const employeeDashboardStatsQuerySchema = z.object({
  year: z.coerce.number().int().min(2000).max(2100).optional(),
  month: z.coerce.number().int().min(1).max(12).optional(),
});

export const bulkDeleteEmployeesSchema = z.object({
  ids: z.array(z.string().uuid('Invalid employee ID format')).min(1, 'At least one employee ID is required'),
});

export type InviteEmployeeInput = z.infer<typeof inviteEmployeeSchema>;
export type CompleteOnboardingInput = z.infer<typeof completeOnboardingSchema>;
export type GetEmployeesQuery = z.infer<typeof getEmployeesQuerySchema>;
export type UpdateEmployeeRequest = z.infer<typeof updateEmployeeRequestSchema>;
export type EmployeeIdParam = z.infer<typeof employeeIdParamSchema>;
export type UpdateEmployeeStatusInput = z.infer<typeof updateEmployeeStatusSchema>;
export type UpdateProfileRequest = z.infer<typeof updateProfileRequestSchema>;
export type ResendInviteInput = z.infer<typeof resendInviteSchema>;
export type EmployeeDashboardStatsQuery = z.infer<typeof employeeDashboardStatsQuerySchema>;
export type BulkDeleteEmployeesInput = z.infer<typeof bulkDeleteEmployeesSchema>;
export type BulkDeleteEmployeesRequest = z.infer<typeof bulkDeleteEmployeesSchema>;

// ==========================================
// Response Schemas & Output Types
// ==========================================

export const employeeSalaryComponentSchema = z.object({
  componentId: z.string().uuid(),
  name: z.string(),
  category: z.enum(['addition', 'deduction']),
  schedule: z.enum(['every_month', 'annual']),
  releaseMonth: z.number().nullable(),
  amount: z.coerce.number(),
});

export const employeeResponseSchema = z.object({
  id: z.string().uuid(),
  email: z.string().email(),
  status: z.enum(['active', 'inactive', 'pending']),
  firstName: z.string(),
  lastName: z.string(),
  designation: z.string().nullable(),
  joiningDate: z.string().nullable(),
  salary: z.number().nullable(),
  employeeId: z.number().nullable(),
  panCard: z.string().nullable(),
  bankAccountNo: z.string().nullable(),
  ifscCode: z.string().nullable(),
  bankCustomerRefNo: z.string().nullable(),
  dateOfBirth: z.string().nullable(),
  phoneNumber: z.string().nullable(),
  photoUrl: z.string().nullable(),
  onboardingCompleted: z.boolean(),
  lastLoginAt: z.string().nullable(),
  mustChangePassword: z.boolean(),
  components: z.array(employeeSalaryComponentSchema),
});

export const employeeListItemSchema = z.object({
  id: z.string().uuid(),
  userId: z.string().uuid(),
  firstName: z.string(),
  lastName: z.string(),
  email: z.string().email(),
  photoUrl: z.string().nullable(),
  designation: z.string().nullable(),
  joiningDate: z.string().nullable(),
  salary: z.number().nullable(),
  status: z.enum(['active', 'inactive']),
  onboardingCompleted: z.boolean(),
  employeeId: z.number().nullable(),
  panCard: z.string().nullable(),
  bankAccountNo: z.string().nullable(),
  lastLoginAt: z.string().nullable(),
  mustChangePassword: z.boolean(),
});

export const getEmployeesResponseSchema = z.object({
  employees: z.array(employeeListItemSchema),
  total: z.number().int().nonnegative(),
  limit: z.number().int().positive(),
  offset: z.number().int().nonnegative(),
});

export const employeeProfileResponseSchema = z.object({
  id: z.string().uuid(),
  userId: z.string().uuid(),
  companyId: z.string().uuid(),
  email: z.string().email(),
  firstName: z.string(),
  lastName: z.string(),
  designation: z.string().nullable(),
  joiningDate: z.string().nullable(),
  salary: z.number().nullable(),
  employeeId: z.number().nullable(),
  panCard: z.string().nullable(),
  bankAccountNo: z.string().nullable(),
  ifscCode: z.string().nullable(),
  bankCustomerRefNo: z.string().nullable(),
  dateOfBirth: z.string().nullable(),
  phoneNumber: z.string().nullable(),
  photoUrl: z.string().nullable(),
  onboardingCompleted: z.boolean(),
  status: z.enum(['active', 'inactive']),
  beneficiaryName: z.string().nullable(),
  beneficiaryEmail: z.string().nullable(),
  beneficiaryMobile: z.string().nullable(),
  // Backward-compatibility keys for legacy frontend settings page readers
  first_name: z.string().optional(),
  last_name: z.string().optional(),
  date_of_birth: z.string().nullable().optional(),
  phone_number: z.string().nullable().optional(),
  photo_url: z.string().nullable().optional(),
  beneficiary_name: z.string().nullable().optional(),
  bank_customer_ref_no: z.string().nullable().optional(),
  bank_account_no: z.string().nullable().optional(),
  ifsc_code: z.string().nullable().optional(),
  beneficiary_email: z.string().nullable().optional(),
  beneficiary_mobile: z.string().nullable().optional(),
});

export const resendInviteResponseSchema = z.object({
  email: z.string().email(),
  employeeId: z.string().uuid(),
});

export const nextEmployeeIdResponseSchema = z.object({
  nextEmployeeId: z.number().int().positive(),
});

export const inviteEmployeeResponseSchema = z.object({
  userId: z.string().uuid(),
  employeeId: z.string().uuid(),
});

export const employeeDashboardStatsResponseSchema = z.object({
  leavesUsedYtd: z.number(),
  leavesProvided: z.number(),
  leavesRemaining: z.number(),
  activeTasks: z.number().int(),
  assignedProjects: z.number().int(),
});

export const employeeComponentItemSchema = z.object({
  componentId: z.string().uuid(),
  componentName: z.string(),
  category: z.enum(['addition', 'deduction']),
  schedule: z.enum(['every_month', 'annual']),
  amount: z.number(),
});

export const employeeComponentsResponseSchema = z.array(employeeComponentItemSchema);

export type EmployeeResponse = z.infer<typeof employeeResponseSchema>;
export type EmployeeListItem = z.infer<typeof employeeListItemSchema>;
export type GetEmployeesResponse = z.infer<typeof getEmployeesResponseSchema>;
export type EmployeeProfileResponse = z.infer<typeof employeeProfileResponseSchema>;
export type ResendInviteResponse = z.infer<typeof resendInviteResponseSchema>;
export type NextEmployeeIdResponse = z.infer<typeof nextEmployeeIdResponseSchema>;
export type InviteEmployeeResponse = z.infer<typeof inviteEmployeeResponseSchema>;
export type EmployeeDashboardStatsResponse = z.infer<typeof employeeDashboardStatsResponseSchema>;
export type EmployeeComponentItem = z.infer<typeof employeeComponentItemSchema>;
export type EmployeeComponentsResponse = z.infer<typeof employeeComponentsResponseSchema>;
