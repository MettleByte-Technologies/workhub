import { z } from "zod"

export const projectFormSchema = z.object({
  title: z.string().min(1, "Title is required").max(255, "Title must be at most 255 characters"),
  description: z.string().max(2000, "Description must be at most 2000 characters").optional().nullable().or(z.literal("")),
  colorHex: z.string().regex(/^#[0-9A-Fa-f]{6}$/, "Invalid hex color code (e.g. #3B82F6)"),
  startDate: z.string().optional().nullable().or(z.literal("")),
  endDate: z.string().optional().nullable().or(z.literal("")),
  memberIds: z.array(z.string().uuid("Invalid member ID")).optional().nullable(),
})

export type ProjectFormInput = z.infer<typeof projectFormSchema>
