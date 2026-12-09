import { z } from 'zod';
import { DepartmentSchema, RoleSchema } from '../types/enums';

export const UserSchema = z.object({
  id: z.string(),
  email: z.string().email(),
  name: z.string().min(2),
  role: RoleSchema,
  department: DepartmentSchema,
  registerNumber: z.string().optional(),
  employeeId: z.string().optional(),
  avatarUrl: z.string().optional(),
});

export type User = z.infer<typeof UserSchema>;

export const LoginRequestSchema = z.object({
  email: z.string().email(),
  password: z.string().min(4),
});

export type LoginRequest = z.infer<typeof LoginRequestSchema>;

export const AuthResponseSchema = z.object({
  token: z.string(),
  user: UserSchema,
});

export type AuthResponse = z.infer<typeof AuthResponseSchema>;

export interface DemoAccountInfo {
  email: string;
  password: string;
  role: z.infer<typeof RoleSchema>;
  department: z.infer<typeof DepartmentSchema>;
  name: string;
}
