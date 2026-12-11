import { z } from 'zod';
import {
  DepartmentSchema,
  LeaveStatusSchema,
  LeaveTypeSchema,
  RoleSchema,
} from '../types/enums';

export const LeaveApprovalStepSchema = z.object({
  stage: z.enum(['HOD', 'ADMIN']),
  decision: z.enum(['PENDING', 'APPROVED', 'REJECTED']),
  reviewedBy: z.string().optional(),
  reviewerName: z.string().nullable().optional(),
  remarks: z.string().optional(),
  reviewedAt: z.string().optional(),
});

export type LeaveApprovalStep = z.infer<typeof LeaveApprovalStepSchema>;

export const LeaveRequestSchema = z.object({
  id: z.string(),
  applicantId: z.string(),
  applicantName: z.string().nullable(),
  applicantRole: RoleSchema,
  department: DepartmentSchema.nullable(),
  type: LeaveTypeSchema,
  startDate: z.string(),
  endDate: z.string(),
  reason: z.string().min(5),
  eventName: z.string().optional(),
  status: LeaveStatusSchema,
  approvals: z.array(LeaveApprovalStepSchema),
  createdAt: z.string(),
  updatedAt: z.string(),
});

export type LeaveRequest = z.infer<typeof LeaveRequestSchema>;

export const CreateLeaveRequestSchema = z
  .object({
    type: LeaveTypeSchema,
    startDate: z.string().min(8),
    endDate: z.string().min(8),
    reason: z.string().min(5).max(500),
    eventName: z.string().max(150).optional(),
  })
  .refine(
    (data) => data.type !== 'ON_DUTY' || (data.eventName && data.eventName.trim().length >= 3),
    {
      message: 'Event/Hackathon name is required for On-Duty (OD) requests',
      path: ['eventName'],
    }
  );

export type CreateLeaveRequestInput = z.infer<typeof CreateLeaveRequestSchema>;

export const ReviewLeaveRequestSchema = z.object({
  decision: z.enum(['APPROVED', 'REJECTED']),
  remarks: z.string().max(300).optional(),
});

export type ReviewLeaveRequestInput = z.infer<typeof ReviewLeaveRequestSchema>;
