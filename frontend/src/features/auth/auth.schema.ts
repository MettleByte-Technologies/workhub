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
  adminName: z.string().min(2, "Admin name must be at least 2 characters"),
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
})

export const authResponseSchema = z.object({
  success: z.boolean(),
  data: z
    .object({
      user: userResponseSchema,
      accessToken: z.string(),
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

export const signupFormSchema = adminSignupRequestSchema
  .extend({
    confirmPassword: z.string().min(1, "Confirm password is required"),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Passwords do not match",
    path: ["confirmPassword"],
  })

export type SignupFormInput = z.infer<typeof signupFormSchema>
