import { z } from 'zod';
import { DepartmentSchema } from '../types/enums';
import { AttendanceRecordSchema } from './attendance.schema';
import { CircularSchema } from './circular.schema';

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

export const SemesterMarksSchema = z.object({
  semester: z.number().int().min(1).max(8),
  academicYear: z.string().nullable().optional(),
  cgpa: z.number().min(0).max(10).nullable().optional(),
  subjects: z.array(SubjectAssessmentSchema),
});

export type SemesterMarks = z.infer<typeof SemesterMarksSchema>;

export const ExamPerformanceSchema = z.object({
  userId: z.string(),
  registerNumber: z.string().nullable(),
  semester: z.number().int().min(1).max(8).nullable(),
  assessmentType: z.enum(['CIA', 'SEA']),
  academicYear: z.string().nullable(),
  cgpa: z.number().min(0).max(10).nullable().optional(),
  subjects: z.array(SubjectAssessmentSchema),
  semesterRecords: z.array(SemesterMarksSchema).optional(),
  lastSyncedAt: z.string().nullable(),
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
  registerNumber: z.string().nullable(),
  rollNumber: z.string(),
  fullName: z.string().nullable(),
  department: DepartmentSchema.nullable(),
  batch: z.string().nullable(),
  regulation: z.string().nullable(),
  semester: z.number().int().min(1).max(8).nullable(),
  section: z.string().nullable(),
  mentorName: z.string().nullable(),
  hostelOrDayScholar: z.enum(['HOSTELLER', 'DAY_SCHOLAR']).nullable(),
  busRoute: z.string().nullable().optional(),
  officialEmail: z.string().nullable(),
  phone: z.string().nullable(),
  sourceUrl: z.string().nullable().optional(),
  rawFields: z.record(z.string()).optional(),
});

export type StudentProfile = z.infer<typeof StudentProfileSchema>;

export const PortalSyncPayloadSchema = z.object({
  sourceUrl: z.string().url().optional(),
  profile: StudentProfileSchema.optional(),
  attendance: AttendanceRecordSchema.optional(),
  cia: ExamPerformanceSchema.optional(),
  sea: ExamPerformanceSchema.optional(),
  examApplications: z.array(ExamApplicationSchema).optional(),
  circulars: z.array(CircularSchema).optional(),
});

export type PortalSyncPayload = z.infer<typeof PortalSyncPayloadSchema>;
