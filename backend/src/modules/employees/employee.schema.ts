import { z } from 'zod';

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
  sortBy: z.enum(['firstName', 'email', 'designation', 'joiningDate', 'salary', 'status', 'employeeId']).optional().nullable(),
  sortOrder: z.enum(['asc', 'desc']).optional().nullable(),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  offset: z.coerce.number().int().min(0).default(0),
});

export type InviteEmployeeInput = z.infer<typeof inviteEmployeeSchema>;
export type CompleteOnboardingInput = z.infer<typeof completeOnboardingSchema>;
export type GetEmployeesQuery = z.infer<typeof getEmployeesQuerySchema>;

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

export type UpdateEmployeeStatusInput = z.infer<typeof updateEmployeeStatusSchema>;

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
  components: z.array(
    z.object({
      componentId: z.string().uuid(),
      name: z.string(),
      category: z.enum(['addition', 'deduction']),
      schedule: z.enum(['every_month', 'annual']),
      releaseMonth: z.number().nullable(),
      amount: z.coerce.number(),
    })
  ),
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

export type UpdateEmployeeRequest = z.infer<typeof updateEmployeeRequestSchema>;
export type EmployeeIdParam = z.infer<typeof employeeIdParamSchema>;
export type EmployeeResponse = z.infer<typeof employeeResponseSchema>;
export type UpdateProfileRequest = z.infer<typeof updateProfileRequestSchema>;

export const resendInviteSchema = z.object({
  employeeId: z.string().uuid('Invalid employee ID format').optional(),
  password: z
    .string()
    .min(6, 'Password must be at least 6 characters')
    .optional(),
});

export type ResendInviteInput = z.infer<typeof resendInviteSchema>;
export interface ResendInviteResponse {
  email: string;
  employeeId: string;
}



