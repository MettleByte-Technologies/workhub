import { z } from "zod"

// Mirrors backend auth.schema.ts exactly
export const adminSignupRequestSchema = z.object({
  companyName: z.string().min(2, "Company name must be at least 2 characters"),
  companyEmail: z
    .string()
    .email("Invalid company email address")
    .optional()
    .or(z.literal("")),
  companyPhone: z.string().optional().or(z.literal("")),
  companyAddress: z.string().optional().or(z.literal("")),
  adminFirstName: z.string().min(1, "Admin first name is required"),
  adminLastName: z.string().min(1, "Admin last name is required"),
  adminEmail: z.string().email("Invalid admin email address"),
  password: z.string().min(6, "Password must be at least 6 characters"),
})

export const loginRequestSchema = z.object({
  email: z.string().email("Invalid email address"),
  password: z.string().min(1, "Password is required"),
})

export const userResponseSchema = z.object({
  id: z.string().uuid(),
  companyId: z.string().uuid(),
  email: z.string().email(),
  role: z.enum(["admin", "employee"]),
  status: z.enum(["active", "inactive"]),
  onboardingCompleted: z.boolean(),
  mustChangePassword: z.boolean().optional(),
})

export const authResponseSchema = z.object({
  success: z.boolean(),
  data: z
    .object({
      user: userResponseSchema,
      accessToken: z.string().optional(),
      mustChangePassword: z.boolean().optional(),
    })
    .optional(),
  error: z
    .object({
      message: z.string().optional(),
    })
    .optional(),
  message: z.string().optional(),
})


export const userProfileResponseSchema = z.object({
  success: z.boolean(),
  data: z
    .object({
      userId: z.string().uuid(),
      companyId: z.string().uuid(),
      email: z.string().email(),
      role: z.enum(["admin", "employee"]),
      status: z.enum(["active", "inactive"]),
      employeeId: z.string().uuid().nullable(),
      firstName: z.string().nullable(),
      lastName: z.string().nullable(),
      photoUrl: z.string().nullable(),
      onboardingCompleted: z.boolean(),
    })
    .optional(),
  error: z
    .object({
      message: z.string().optional(),
    })
    .optional(),
  message: z.string().optional(),
})

export type AdminSignupRequest = z.infer<typeof adminSignupRequestSchema>
export type LoginRequest = z.infer<typeof loginRequestSchema>
export type AuthUser = z.infer<typeof userResponseSchema>
export type AuthResponse = z.infer<typeof authResponseSchema>
export type UserProfileResponse = z.infer<typeof userProfileResponseSchema>

export const signupFormSchema = adminSignupRequestSchema
  .extend({
    confirmPassword: z.string().min(1, "Confirm password is required"),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Passwords do not match",
    path: ["confirmPassword"],
  })

export type SignupFormInput = z.infer<typeof signupFormSchema>

export const changePasswordRequestSchema = z
  .object({
    currentPassword: z.string().min(1, 'Current password is required'),
    newPassword: z.string().min(6, 'New password must be at least 6 characters'),
    confirmPassword: z.string().min(1, 'Confirm password is required'),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    message: 'New password and confirm password do not match',
    path: ['confirmPassword'],
  })
  .refine((data) => data.newPassword !== data.currentPassword, {
    message: 'New password should not be the same as the current password',
    path: ['newPassword'],
  });

export type ChangePasswordRequest = z.infer<typeof changePasswordRequestSchema>;

export const setNewPasswordFormSchema = z
  .object({
    password: z.string().min(6, "Password must be at least 6 characters"),
    confirmPassword: z.string().min(1, "Confirm password is required"),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Passwords do not match",
    path: ["confirmPassword"],
  });

export type SetNewPasswordFormInput = z.infer<typeof setNewPasswordFormSchema>;

export const forceChangePasswordRequestSchema = z
  .object({
    email: z.string().email("Invalid email address"),
    tempPassword: z.string().min(1, "Current/temporary password is required"),
    newPassword: z.string().min(6, "New password must be at least 6 characters"),
    confirmPassword: z.string().min(1, "Confirm password is required"),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    message: "Passwords do not match",
    path: ["confirmPassword"],
  })
  .refine((data) => data.newPassword !== data.tempPassword, {
    message: "New password should not be the same as the temporary password",
    path: ["newPassword"],
  });

export type ForceChangePasswordRequest = z.infer<typeof forceChangePasswordRequestSchema>;


export const updateCompanyRequestSchema = z.object({
  name: z.string().min(2, "Company name must be at least 2 characters"),
  email: z.string().email("Invalid company email address").optional().or(z.literal("")).or(z.null()),
  phone: z.string().optional().or(z.literal("")).or(z.null()),
  address: z.string().optional().or(z.literal("")).or(z.null()),
})

export type UpdateCompanyRequest = z.infer<typeof updateCompanyRequestSchema>

export const companyResponseSchema = z.object({
  success: z.boolean(),
  data: z
    .object({
      id: z.string().uuid(),
      name: z.string(),
      email: z.string().nullable(),
      phone: z.string().nullable(),
      address: z.string().nullable(),
    })
    .optional(),
  error: z
    .object({
      message: z.string().optional(),
    })
    .optional(),
  message: z.string().optional(),
})

export type CompanyResponse = z.infer<typeof companyResponseSchema>


