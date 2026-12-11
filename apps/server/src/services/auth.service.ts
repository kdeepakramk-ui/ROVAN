import bcrypt from 'bcryptjs';
import { AuthResponse, Department, LoginRequest, Role } from '@jit-campus/shared';
import { signAuthToken } from '../middleware/auth.middleware';
import { IUserRepository } from '../repositories';
import { AppError } from '../utils/errors';

function inferDepartmentFromRoll(rollNumber: string): Department {
  const upper = rollNumber.toUpperCase();
  if (upper.includes('CSBS')) return 'CSBS';
  if (upper.includes('AIDS') || upper.includes('AI')) return 'AI&DS';
  if (upper.includes('CSE') || upper.includes('CS')) return 'CSE';
  if (upper.includes('ECE') || upper.includes('EC')) return 'ECE';
  if (upper.includes('MECH') || upper.includes('ME')) return 'MECH';
  if (upper.includes('MBA')) return 'MBA';
  return 'IT';
}

function inferRoleFromRoll(rollNumber: string): Role {
  const upper = rollNumber.toUpperCase();
  if (upper.startsWith('ADMIN')) return 'ADMIN';
  if (upper.startsWith('HOD')) return 'HOD';
  if (upper.startsWith('FAC')) return 'FACULTY';
  return 'STUDENT';
}

export class AuthService {
  constructor(private readonly userRepo: IUserRepository) {}

  /**
   * Signs in using JIT Portal Roll No + Password.
   * For a first-time Roll No in local companion mode (no separate Create Account step),
   * initializes the companion session from the Roll No; subsequent logins strictly verify
   * the stored password hash.
   */
  async login(input: LoginRequest): Promise<AuthResponse> {
    const normalizedRoll = input.rollNumber.trim().toUpperCase();
    const existing = await this.userRepo.findByIdentifier(normalizedRoll);

    if (existing) {
      const valid = await bcrypt.compare(input.password, existing.passwordHash);
      if (!valid) {
        throw new AppError(401, 'INVALID_CREDENTIALS', 'Invalid Roll No or password');
      }
      const { passwordHash: _pw, ...user } = existing;
      return { token: signAuthToken(user), user };
    }

    const passwordHash = await bcrypt.hash(input.password, 10);
    const created = await this.userRepo.create({
      rollNumber: normalizedRoll,
      passwordHash,
      name: normalizedRoll,
      role: inferRoleFromRoll(normalizedRoll),
      department: inferDepartmentFromRoll(normalizedRoll),
    });

    const { passwordHash: _pw, ...user } = created;
    return { token: signAuthToken(user), user };
  }
}
