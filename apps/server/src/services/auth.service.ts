import bcrypt from 'bcryptjs';
import { AuthResponse, LoginRequest, RegisterRequest } from '@jit-campus/shared';
import { signAuthToken } from '../middleware/auth.middleware';
import { IUserRepository } from '../repositories';
import { AppError } from '../utils/errors';

export class AuthService {
  constructor(private readonly userRepo: IUserRepository) {}

  async register(input: RegisterRequest): Promise<AuthResponse> {
    const existing = await this.userRepo.findByIdentifier(input.rollNumber);
    if (existing) {
      throw new AppError(
        409,
        'USER_EXISTS',
        `An account with Roll No '${input.rollNumber}' already exists`
      );
    }

    if (input.email) {
      const existingByEmail = await this.userRepo.findByIdentifier(input.email);
      if (existingByEmail) {
        throw new AppError(409, 'USER_EXISTS', 'An account with this email already exists');
      }
    }

    const passwordHash = await bcrypt.hash(input.password, 10);
    const created = await this.userRepo.create({
      rollNumber: input.rollNumber.trim().toUpperCase(),
      email: input.email,
      passwordHash,
      name: input.name.trim(),
      role: input.role,
      department: input.department,
      registerNumber: input.registerNumber?.trim(),
      employeeId: input.employeeId?.trim(),
    });

    const { passwordHash: _pw, ...user } = created;
    const token = signAuthToken(user);
    return { token, user };
  }

  async login(input: LoginRequest): Promise<AuthResponse> {
    const stored = await this.userRepo.findByIdentifier(input.rollNumber);
    if (!stored) {
      throw new AppError(401, 'INVALID_CREDENTIALS', 'Invalid Roll No or password');
    }

    const valid = await bcrypt.compare(input.password, stored.passwordHash);
    if (!valid) {
      throw new AppError(401, 'INVALID_CREDENTIALS', 'Invalid Roll No or password');
    }

    const { passwordHash: _pw, ...user } = stored;
    const token = signAuthToken(user);
    return { token, user };
  }
}
