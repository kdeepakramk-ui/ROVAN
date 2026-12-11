import { z } from 'zod';
import {
  DepartmentSchema,
  RoleSchema,
  TicketCategorySchema,
  TicketPrioritySchema,
  TicketStatusSchema,
} from '../types/enums';

export const TicketCommentSchema = z.object({
  id: z.string(),
  authorId: z.string(),
  authorName: z.string().nullable(),
  authorRole: RoleSchema,
  message: z.string().min(1),
  createdAt: z.string(),
});

export type TicketComment = z.infer<typeof TicketCommentSchema>;

export const HelpDeskTicketSchema = z.object({
  id: z.string(),
  ticketNumber: z.string(),
  requesterId: z.string(),
  requesterName: z.string().nullable(),
  department: DepartmentSchema.nullable(),
  category: TicketCategorySchema,
  priority: TicketPrioritySchema,
  status: TicketStatusSchema,
  subject: z.string().min(4),
  description: z.string().min(10),
  assignedTo: z.string().optional(),
  comments: z.array(TicketCommentSchema),
  createdAt: z.string(),
  updatedAt: z.string(),
});

export type HelpDeskTicket = z.infer<typeof HelpDeskTicketSchema>;

export const CreateTicketSchema = z.object({
  category: TicketCategorySchema,
  priority: TicketPrioritySchema.default('MEDIUM'),
  subject: z.string().min(4).max(120),
  description: z.string().min(10).max(1000),
});

export type CreateTicketInput = z.infer<typeof CreateTicketSchema>;

export const UpdateTicketStatusSchema = z.object({
  status: TicketStatusSchema,
  assignedTo: z.string().optional(),
});

export type UpdateTicketStatusInput = z.infer<typeof UpdateTicketStatusSchema>;

export const AddTicketCommentSchema = z.object({
  message: z.string().min(1).max(600),
});

export type AddTicketCommentInput = z.infer<typeof AddTicketCommentSchema>;
