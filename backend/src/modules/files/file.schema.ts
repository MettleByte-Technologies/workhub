import { z } from 'zod';

export const uploadFileResponseSchema = z.object({
  fileUrl: z.string().url(),
  filename: z.string(),
});

export type UploadFileResponse = z.infer<typeof uploadFileResponseSchema>;
