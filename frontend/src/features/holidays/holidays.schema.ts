import { z } from "zod"

export const holidayFormSchema = z.object({
  name: z.string().min(1, "Name is required").max(255, "Name must be at most 255 characters"),
  holidayDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Invalid date format (YYYY-MM-DD)"),
})

export type HolidayFormInput = z.infer<typeof holidayFormSchema>
