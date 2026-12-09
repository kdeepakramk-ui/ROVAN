import { z } from 'zod';

export const RoleSchema = z.enum(['ADMIN', 'HOD', 'FACULTY', 'STUDENT']);
export type Role = z.infer<typeof RoleSchema>;

export const DepartmentSchema = z.enum([
  'IT',
  'CSE',
  'AI&DS',
  'CSBS',
  'ECE',
  'MECH',
  'S&H',
  'MBA',
]);
export type Department = z.infer<typeof DepartmentSchema>;

export const DEPARTMENTS: readonly Department[] = DepartmentSchema.options;
export const ROLES: readonly Role[] = RoleSchema.options;

export const LeaveTypeSchema = z.enum(['MEDICAL', 'CASUAL', 'ON_DUTY']);
export type LeaveType = z.infer<typeof LeaveTypeSchema>;

export const LeaveStatusSchema = z.enum([
  'PENDING_HOD',
  'PENDING_ADMIN',
  'APPROVED',
  'REJECTED',
]);
export type LeaveStatus = z.infer<typeof LeaveStatusSchema>;

export const TicketCategorySchema = z.enum([
  'ACADEMIC',
  'EXAM_CELL',
  'INFRASTRUCTURE',
  'IT_SUPPORT',
  'HOSTEL_TRANSPORT',
  'FEES_ACCOUNTS',
]);
export type TicketCategory = z.infer<typeof TicketCategorySchema>;

export const TicketPrioritySchema = z.enum(['LOW', 'MEDIUM', 'HIGH', 'URGENT']);
export type TicketPriority = z.infer<typeof TicketPrioritySchema>;

export const TicketStatusSchema = z.enum(['OPEN', 'IN_PROGRESS', 'RESOLVED']);
export type TicketStatus = z.infer<typeof TicketStatusSchema>;
