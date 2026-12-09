import { z } from 'zod';
import { DepartmentSchema } from '../types/enums';
import { AttendanceRecordSchema } from './attendance.schema';

export const SubjectAssessmentSchema = z.object({
  subjectCode: z.string(),
  subjectName: z.string(),
  credits: z.number().positive(),
  assessments: z.array(
    z.object({
      label: z.string(),
      scoredMarks: z.number().nonnegative(),
      maxMarks: z.number().positive(),
    })
  ),
  totalScored: z.number().nonnegative(),
  totalMax: z.number().positive(),
  gradeStatus: z.enum(['PASS', 'REAPPEAR', 'PENDING']),
});

export type SubjectAssessment = z.infer<typeof SubjectAssessmentSchema>;

export const ExamPerformanceSchema = z.object({
  userId: z.string(),
  registerNumber: z.string(),
  semester: z.number().int().min(1).max(8),
  assessmentType: z.enum(['CIA', 'SEA']),
  academicYear: z.string(),
  cgpa: z.number().min(0).max(10).optional(),
  subjects: z.array(SubjectAssessmentSchema),
  lastSyncedAt: z.string(),
});

export type ExamPerformance = z.infer<typeof ExamPerformanceSchema>;

export const ExamApplicationSchema = z.object({
  id: z.string(),
  examSession: z.string(),
  subjectCode: z.string(),
  subjectName: z.string(),
  semester: z.number().int().min(1).max(8),
  examType: z.enum(['REGULAR', 'ARREAR']),
  feeAmountInr: z.number().nonnegative(),
  paymentStatus: z.enum(['PAID', 'PENDING']),
  hallTicketReady: z.boolean(),
});

export type ExamApplication = z.infer<typeof ExamApplicationSchema>;

export const StudentProfileSchema = z.object({
  userId: z.string(),
  registerNumber: z.string(),
  rollNumber: z.string(),
  fullName: z.string(),
  department: DepartmentSchema,
  batch: z.string(),
  regulation: z.string(),
  semester: z.number().int().min(1).max(8),
  section: z.string(),
  mentorName: z.string(),
  hostelOrDayScholar: z.enum(['HOSTELLER', 'DAY_SCHOLAR']),
  busRoute: z.string().optional(),
  officialEmail: z.string().email(),
  phone: z.string(),
});

export type StudentProfile = z.infer<typeof StudentProfileSchema>;

export const PortalSyncPayloadSchema = z.object({
  sourceUrl: z.string().url().optional(),
  profile: StudentProfileSchema.optional(),
  attendance: AttendanceRecordSchema.optional(),
  cia: ExamPerformanceSchema.optional(),
  sea: ExamPerformanceSchema.optional(),
  examApplications: z.array(ExamApplicationSchema).optional(),
});

export type PortalSyncPayload = z.infer<typeof PortalSyncPayloadSchema>;
