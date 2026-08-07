import { z } from "zod"

export const taskFormSchema = z.object({
  name: z
    .string()
    .min(1, "Task name is required")
    .max(255, "Task name must be at most 255 characters"),
  description: z
    .string()
    .max(5000, "Description must be at most 5000 characters")
    .optional()
    .nullable()
    .or(z.literal("")),
  priority: z.enum(["low", "medium", "high", "critical"]),
  status: z.enum(["todo", "in_progress", "in_review", "done", "cancelled"]).optional(),
  dueDate: z.string().optional().nullable().or(z.literal("")),
  assigneeIds: z.array(z.string()).optional().nullable(),
})

export type TaskFormInput = z.infer<typeof taskFormSchema>
