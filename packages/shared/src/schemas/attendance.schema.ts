import { z } from 'zod';
import { DepartmentSchema, RoleSchema } from '../types/enums';
import { GeoCoordinatesSchema } from './common.schema';

export const SubjectAttendanceSchema = z.object({
  subjectCode: z.string(),
  subjectName: z.string(),
  facultyName: z.string(),
  attendedClasses: z.number().int().nonnegative(),
  totalClasses: z.number().int().nonnegative(),
  percentage: z.number().min(0).max(100),
});

export type SubjectAttendance = z.infer<typeof SubjectAttendanceSchema>;

export const AttendanceRecordSchema = z.object({
  userId: z.string(),
  registerNumber: z.string(),
  semester: z.number().int().min(1).max(8),
  overallAttended: z.number().int().nonnegative(),
  overallTotal: z.number().int().nonnegative(),
  overallPercentage: z.number().min(0).max(100),
  odHoursCredited: z.number().int().nonnegative(),
  lastSyncedAt: z.string(),
  subjects: z.array(SubjectAttendanceSchema),
});

export type AttendanceRecord = z.infer<typeof AttendanceRecordSchema>;

export const GeoCheckInRequestSchema = GeoCoordinatesSchema.extend({
  note: z.string().max(120).optional(),
});

export type GeoCheckInRequest = z.infer<typeof GeoCheckInRequestSchema>;

export const GeoCheckInRecordSchema = z.object({
  id: z.string(),
  userId: z.string(),
  userName: z.string(),
  userRole: RoleSchema,
  department: DepartmentSchema,
  latitude: z.number(),
  longitude: z.number(),
  distanceMeters: z.number(),
  withinGeoFence: z.boolean(),
  note: z.string().optional(),
  checkedInAt: z.string(),
});

export type GeoCheckInRecord = z.infer<typeof GeoCheckInRecordSchema>;
