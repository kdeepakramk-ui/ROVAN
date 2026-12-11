import { z } from 'zod';
import { DepartmentSchema, RoleSchema } from '../types/enums';

export const UserSchema = z.object({
  id: z.string(),
  rollNumber: z.string().min(2),
  email: z.string().nullable(),
  name: z.string().nullable(),
  role: RoleSchema,
  department: DepartmentSchema.nullable(),
  registerNumber: z.string().nullable().optional(),
  employeeId: z.string().nullable().optional(),
  avatarUrl: z.string().nullable().optional(),
});

export type User = z.infer<typeof UserSchema>;

export const LoginRequestSchema = z.object({
  rollNumber: z.string().min(2, 'Roll No is required'),
  password: z.string().min(1, 'Password is required'),
});

export type LoginRequest = z.infer<typeof LoginRequestSchema>;

export const RegisterRequestSchema = z.object({
  rollNumber: z.string().min(2).max(32),
  password: z.string().min(1).max(128),
  name: z.string().min(2).max(100),
  role: RoleSchema.default('STUDENT'),
  department: DepartmentSchema,
  registerNumber: z.string().max(32).optional(),
  employeeId: z.string().max(32).optional(),
  email: z.string().email().optional(),
});

export type RegisterRequest = z.infer<typeof RegisterRequestSchema>;

export const AuthResponseSchema = z.object({
  token: z.string(),
  user: UserSchema,
});

export type AuthResponse = z.infer<typeof AuthResponseSchema>;
