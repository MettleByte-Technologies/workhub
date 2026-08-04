import { z } from 'zod';

export const inviteEmployeeSchema = z.object({
  email: z.string().email('Invalid email address'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
  firstName: z.string().min(1, 'First name is required'),
  lastName: z.string().min(1, 'Last name is required'),
  designation: z.string().min(1, 'Designation is required'),
  joiningDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Invalid joining date format (YYYY-MM-DD)'),
  salary: z.coerce.number().min(0, 'Salary must be a positive number'),
  components: z.array(
    z.object({
      componentId: z.string().uuid('Invalid component ID'),
      amount: z.coerce.number().min(0, 'Amount must be positive'),
    })
  ).optional().nullable(),
});

export const completeOnboardingSchema = z.object({
  employeeId: z.string().uuid('Invalid employee ID'),
  bankAccountNo: z.string().min(1, 'Bank account number is required'),
  ifscCode: z.string().min(1, 'IFSC code is required'),
  bankCustomerRefNo: z.string().min(1, 'Bank customer reference number is required'),
  dateOfBirth: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Date of birth must be in YYYY-MM-DD format'),
  phoneNumber: z.string().min(1, 'Phone number is required'),
  photoUrl: z.string().url('Invalid photo URL').or(z.literal('')),
});

export const getEmployeesQuerySchema = z.object({
  status: z.enum(['active', 'inactive']).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  offset: z.coerce.number().int().min(0).default(0),
});

export type InviteEmployeeInput = z.infer<typeof inviteEmployeeSchema>;
export type CompleteOnboardingInput = z.infer<typeof completeOnboardingSchema>;
export type GetEmployeesQuery = z.infer<typeof getEmployeesQuerySchema>;
