import { z } from "zod"

export const inviteEmployeeSchema = z
  .object({
    email: z.string().email("Invalid email address"),
    password: z.string().min(6, "Password must be at least 6 characters"),
    firstName: z.string().min(1, "First name is required"),
    lastName: z.string().min(1, "Last name is required"),
    designation: z.string().min(1, "Designation is required"),
    joiningDate: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/, "Invalid date format (YYYY-MM-DD)"),
    // NEW FIELDS
    employeeId: z
      .union([z.string(), z.number(), z.null(), z.undefined()])
      .optional()
      .refine((val) => val === undefined || val === null || val === "" || /^[1-9]\d*$/.test(String(val)), {
        message: "Employee ID must be a positive integer",
      }),
    panCard: z.string().length(10, "PAN card must be exactly 10 characters").regex(/^[A-Z]{5}[0-9]{4}[A-Z]{1}$/, "Invalid PAN card format"),
    bankAccountNo: z.string().min(1, "Bank account number is required").max(35, "Bank account number must be at most 35 characters").regex(/^[a-zA-Z0-9]+$/, "Bank account number must be alphanumeric"),
    confirmBankAccountNo: z.string().min(1, "Confirm bank account number is required"),
    components: z
      .array(
        z.object({
          componentId: z.string().min(1, "Component is required"),
          amount: z.coerce.number().min(0, "Amount must be positive"),
        })
      )
      .min(1, "At least one salary component is required"),
  })
  .refine((data) => data.bankAccountNo === data.confirmBankAccountNo, {
    message: "Bank account numbers do not match.",
    path: ["confirmBankAccountNo"],
  })

export const updateEmployeeSchema = z
  .object({
    email: z.string().email("Invalid email address").optional(),
    firstName: z.string().min(1, "First name is required"),
    lastName: z.string().min(1, "Last name is required"),
    designation: z.string().min(1, "Designation is required"),
    joiningDate: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/, "Invalid date format (YYYY-MM-DD)"),
    // NEW FIELDS
    employeeId: z
      .union([z.string(), z.number(), z.null(), z.undefined()])
      .optional()
      .refine((val) => val === undefined || val === null || val === "" || /^[1-9]\d*$/.test(String(val)), {
        message: "Employee ID must be a positive integer",
      }),
    panCard: z.string().length(10, "PAN card must be exactly 10 characters").regex(/^[A-Z]{5}[0-9]{4}[A-Z]{1}$/, "Invalid PAN card format"),
    bankAccountNo: z.string().min(1, "Bank account number is required").max(35, "Bank account number must be at most 35 characters").regex(/^[a-zA-Z0-9]+$/, "Bank account number must be alphanumeric"),
    confirmBankAccountNo: z.string().min(1, "Confirm bank account number is required"),
    components: z
      .array(
        z.object({
          componentId: z.string().min(1, "Component is required"),
          amount: z.coerce.number().min(0, "Amount must be positive"),
        })
      )
      .min(1, "At least one salary component is required"),
  })
  .refine((data) => data.bankAccountNo === data.confirmBankAccountNo, {
    message: "Bank account numbers do not match.",
    path: ["confirmBankAccountNo"],
  })

export const completeOnboardingSchema = z.object({
  bankAccountNo: z
    .string()
    .min(1, "Bank account number is required")
    .max(35, "Bank account number must be at most 35 characters")
    .regex(/^[a-zA-Z0-9]+$/, "Bank account number must be alphanumeric"),
  confirmBankAccountNo: z
    .string()
    .min(1, "Confirm bank account number is required"),
  ifscCode: z
    .string()
    .min(1, "IFSC code is required")
    .max(11, "IFSC code must be at most 11 characters")
    .regex(/^[a-zA-Z0-9]+$/, "IFSC code must be alphanumeric"),
  bankCustomerRefNo: z.string().min(1, "Bank customer reference number is required"),
  dateOfBirth: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Date of birth must be in YYYY-MM-DD format"),
  phoneNumber: z
    .string()
    .min(1, "Phone number is required")
    .regex(/^\+?[0-9\s\-()]{10,20}$/, "Phone number must be a valid format (10-20 digits, spaces/hyphens/parentheses allowed)"),
  photoUrl: z.string().optional().or(z.literal("")),
  beneficiaryName: z
    .string()
    .min(1, "Beneficiary name is required")
    .max(35, "Beneficiary name must be at most 35 characters")
    .regex(/^[a-zA-Z0-9 ]+$/, "Beneficiary name must be alphanumeric"),
  beneficiaryEmail: z
    .string()
    .email("Invalid email format")
    .max(70, "Beneficiary email must be at most 70 characters")
    .optional()
    .or(z.literal("")),
  beneficiaryMobile: z
    .string()
    .max(12, "Beneficiary mobile number must be at most 12 digits")
    .regex(/^\d*$/, "Beneficiary mobile number must contain only numeric digits")
    .optional()
    .or(z.literal("")),
}).refine((data) => data.bankAccountNo === data.confirmBankAccountNo, {
  message: "Bank account numbers do not match",
  path: ["confirmBankAccountNo"],
})

export type InviteEmployeeInput = z.infer<typeof inviteEmployeeSchema>
export type UpdateEmployeeInput = z.infer<typeof updateEmployeeSchema>
export type CompleteOnboardingInput = z.infer<typeof completeOnboardingSchema>

export const updateProfileRequestSchema = z.object({
  firstName: z.string().min(1, 'First name is required'),
  lastName: z.string().min(1, 'Last name is required'),
  dateOfBirth: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Date of birth must be in YYYY-MM-DD format'),
  phoneNumber: z
    .string()
    .min(1, 'Phone number is required')
    .regex(/^\+?[0-9\s\-()]{10,20}$/, 'Phone number must be a valid format (10-20 digits, spaces/hyphens/parentheses allowed)'),
  photoUrl: z.string().url('Invalid photo URL').or(z.literal('')).or(z.null()).optional(),
  beneficiaryName: z
    .string()
    .min(1, 'Beneficiary name is required')
    .max(35, 'Beneficiary name must be at most 35 characters')
    .regex(/^[a-zA-Z0-9 ]+$/, 'Beneficiary name must be alphanumeric'),
  bankCustomerRefNo: z.string().min(1, 'Bank customer reference number is required'),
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
})

export type UpdateProfileRequest = z.infer<typeof updateProfileRequestSchema>

export const employeeProfileResponseSchema = z.any();

