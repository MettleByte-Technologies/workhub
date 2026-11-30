import { z } from "zod"

function isValidDateOfBirth(val: string | null | undefined): boolean {
  if (!val) return false
  const [yearStr, monthStr, dayStr] = val.split("-")
  const year = Number(yearStr)
  const month = Number(monthStr)
  const day = Number(dayStr)
  const dob = new Date(year, month - 1, day)
  if (dob.getFullYear() !== year || dob.getMonth() + 1 !== month || dob.getDate() !== day) {
    return false
  }
  const today = new Date()
  const todayStart = new Date(today.getFullYear(), today.getMonth(), today.getDate())
  if (dob >= todayStart) {
    return false
  }
  let age = today.getFullYear() - year
  const m = today.getMonth() - (month - 1)
  if (m < 0 || (m === 0 && today.getDate() < day)) {
    age--
  }
  return age >= 18 && age <= 100
}

export const inviteEmployeeSchema = z
  .object({
    email: z
      .string()
      .email("Invalid email address")
      .max(500, "Email address must be at most 500 characters"),
    password: z.string().min(6, "Password must be at least 6 characters"),
    firstName: z
      .string()
      .min(1, "First name is required")
      .max(500, "First name must be at most 500 characters")
      .regex(/^[a-zA-Z\s]+$/, "First name cannot contain numbers or special characters"),
    lastName: z
      .string()
      .min(1, "Last name is required")
      .max(500, "Last name must be at most 500 characters")
      .regex(/^[a-zA-Z\s]+$/, "Last name cannot contain numbers or special characters"),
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
    phoneNumber: z
      .string()
      .min(1, "Phone number is required")
      .regex(/^[6-9]\d{9}$/, "Phone number must be a valid 10-digit Indian phone number (starts with 6-9)"),
    bankAccountNo: z
      .string()
      .min(1, "Bank account number is required")
      .max(32, "Bank account number must be at most 32 characters")
      .regex(/^\d+$/, "Bank account number must contain only numeric characters"),
    confirmBankAccountNo: z.string().min(1, "Confirm bank account number is required"),
    ifscCode: z
      .string()
      .min(1, "IFSC code is required")
      .regex(/^[A-Z]{4}0[A-Z0-9]{6}$/, "Invalid IFSC code format (e.g., ICIC0000011)"),
    bankCustomerRefNo: z
      .string()
      .trim()
      .max(15, "Customer ref number must be at most 15 characters")
      .refine((val) => val === "" || /^[a-zA-Z0-9]+$/.test(val), {
        message: "Customer ref number must be alphanumeric",
      })
      .optional()
      .or(z.literal("")),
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
    email: z
      .string()
      .email("Invalid email address")
      .max(500, "Email address must be at most 500 characters")
      .optional(),
    firstName: z
      .string()
      .min(1, "First name is required")
      .max(500, "First name must be at most 500 characters")
      .regex(/^[a-zA-Z\s]+$/, "First name cannot contain numbers or special characters"),
    lastName: z
      .string()
      .min(1, "Last name is required")
      .max(500, "Last name must be at most 500 characters")
      .regex(/^[a-zA-Z\s]+$/, "Last name cannot contain numbers or special characters"),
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
    phoneNumber: z
      .string()
      .min(1, "Phone number is required")
      .regex(/^[6-9]\d{9}$/, "Phone number must be a valid 10-digit Indian phone number (starts with 6-9)"),
    bankAccountNo: z
      .string()
      .min(1, "Bank account number is required")
      .max(32, "Bank account number must be at most 32 characters")
      .regex(/^\d+$/, "Bank account number must contain only numeric characters"),
    confirmBankAccountNo: z.string().min(1, "Confirm bank account number is required"),
    ifscCode: z
      .string()
      .min(1, "IFSC code is required")
      .regex(/^[A-Z]{4}0[A-Z0-9]{6}$/, "Invalid IFSC code format (e.g., ICIC0000011)"),
    bankCustomerRefNo: z
      .string()
      .trim()
      .max(15, "Customer ref number must be at most 15 characters")
      .refine((val) => val === "" || /^[a-zA-Z0-9]+$/.test(val), {
        message: "Customer ref number must be alphanumeric",
      })
      .optional()
      .or(z.literal("")),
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
    .max(32, "Bank account number must be at most 32 characters")
    .regex(/^\d+$/, "Bank account number must contain only numeric characters"),
  confirmBankAccountNo: z
    .string()
    .min(1, "Confirm bank account number is required"),
  ifscCode: z
    .string()
    .min(1, "IFSC code is required")
    .regex(/^[A-Z]{4}0[A-Z0-9]{6}$/, "Invalid IFSC code format (e.g., ICIC0000011)"),
  bankCustomerRefNo: z.string().min(1, "Bank customer reference number is required"),
  dateOfBirth: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Date of birth must be in YYYY-MM-DD format")
    .refine(isValidDateOfBirth, {
      message: "Invalid date of birth. Employee must be at least 18 years old and date must be in the past",
    }),
  phoneNumber: z
    .string()
    .min(1, "Phone number is required")
    .regex(/^[6-9]\d{9}$/, "Phone number must be a valid 10-digit Indian phone number (starts with 6-9)"),
  photoUrl: z.string().optional().or(z.literal("")),
  beneficiaryName: z
    .string()
    .min(1, "Beneficiary name is required")
    .max(500, "Beneficiary name must be at most 500 characters")
    .regex(/^[a-zA-Z\s]+$/, "Beneficiary name must contain only alphabetical characters and spaces"),
  beneficiaryEmail: z
    .string()
    .min(1, "Beneficiary email is required")
    .email("Invalid email format")
    .max(500, "Beneficiary email must be at most 500 characters"),
  beneficiaryMobile: z
    .string()
    .min(1, "Beneficiary mobile number is required")
    .regex(/^[6-9]\d{9}$/, "Beneficiary mobile number must be a valid 10-digit Indian mobile number (starts with 6-9)"),
}).refine((data) => data.bankAccountNo === data.confirmBankAccountNo, {
  message: "Bank account numbers do not match",
  path: ["confirmBankAccountNo"],
})

export type InviteEmployeeInput = z.infer<typeof inviteEmployeeSchema>
export type UpdateEmployeeInput = z.infer<typeof updateEmployeeSchema>
export type CompleteOnboardingInput = z.infer<typeof completeOnboardingSchema>

export const updateProfileRequestSchema = z.object({
  firstName: z
    .string()
    .min(1, "First name is required")
    .max(500, "First name must be at most 500 characters")
    .regex(/^[a-zA-Z\s]+$/, "First name cannot contain numbers or special characters"),
  lastName: z
    .string()
    .min(1, "Last name is required")
    .max(500, "Last name must be at most 500 characters")
    .regex(/^[a-zA-Z\s]+$/, "Last name cannot contain numbers or special characters"),
  dateOfBirth: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Date of birth must be in YYYY-MM-DD format")
    .refine((val) => !val || isValidDateOfBirth(val), {
      message: "Invalid date of birth. Employee must be at least 18 years old and date must be in the past",
    }),
  phoneNumber: z
    .string()
    .min(1, "Phone number is required")
    .regex(/^[6-9]\d{9}$/, "Phone number must be a valid 10-digit Indian phone number (starts with 6-9)"),
  photoUrl: z.string().url("Invalid photo URL").or(z.literal("")).or(z.null()).optional(),
  beneficiaryName: z
    .string()
    .min(1, "Beneficiary name is required")
    .max(500, "Beneficiary name must be at most 500 characters")
    .regex(/^[a-zA-Z\s]+$/, "Beneficiary name must contain only alphabetical characters and spaces"),
  bankCustomerRefNo: z.string().min(1, "Bank customer reference number is required"),
  bankAccountNo: z
    .string()
    .min(1, "Bank account number is required")
    .max(32, "Account number of Beneficiary (Max 32 Numeric Characters allowed only)")
    .regex(/^\d+$/, "Account number of Beneficiary (Max 32 Numeric Characters allowed only)"),
  ifscCode: z
    .string()
    .min(1, "IFSC code is required")
    .regex(/^[A-Z]{4}0[A-Z0-9]{6}$/, "Invalid IFSC code format (e.g., ICIC0000011)"),
  beneficiaryEmail: z
    .string()
    .email("Invalid email format")
    .max(500, "Beneficiary email must be at most 500 characters")
    .optional()
    .or(z.literal(""))
    .or(z.null()),
  beneficiaryMobile: z
    .string()
    .regex(/^[6-9]\d{9}$/, "Beneficiary mobile number must be a valid 10-digit Indian mobile number (starts with 6-9)")
    .optional()
    .or(z.literal(""))
    .or(z.null()),
})

export type UpdateProfileRequest = z.infer<typeof updateProfileRequestSchema>

export const employeeProfileResponseSchema = z.any();

