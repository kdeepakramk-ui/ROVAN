import { z } from 'zod';
import { DepartmentSchema } from '../types/enums';

export const CircularAudienceSchema = z.union([DepartmentSchema, z.literal('ALL')]);
export type CircularAudience = z.infer<typeof CircularAudienceSchema>;

export const CircularSchema = z.object({
  id: z.string(),
  referenceCode: z.string(),
  title: z.string().min(4),
  content: z.string().min(10),
  department: CircularAudienceSchema,
  issuedBy: z.string(),
  authorRole: z.string(),
  isPinned: z.boolean(),
  publishedAt: z.string(),
});

export type Circular = z.infer<typeof CircularSchema>;

export const CreateCircularSchema = z.object({
  title: z.string().min(4).max(150),
  content: z.string().min(10).max(2000),
  department: CircularAudienceSchema,
  isPinned: z.boolean().default(false),
});

export type CreateCircularInput = z.infer<typeof CreateCircularSchema>;
