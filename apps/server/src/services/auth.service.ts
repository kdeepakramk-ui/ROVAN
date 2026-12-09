import bcrypt from 'bcryptjs';
import { AuthResponse, DemoAccountInfo, LoginRequest, User } from '@jit-campus/shared';
import { signAuthToken } from '../middleware/auth.middleware';
import { IUserRepository } from '../repositories';
import { AppError } from '../utils/errors';

export class AuthService {
  constructor(private readonly userRepo: IUserRepository) {}

  async login(input: LoginRequest): Promise<AuthResponse> {
    const stored = await this.userRepo.findByEmail(input.email);
    if (!stored) {
      throw new AppError(401, 'INVALID_CREDENTIALS', 'Invalid email or password');
    }

    const valid = await bcrypt.compare(input.password, stored.passwordHash);
    if (!valid) {
      throw new AppError(401, 'INVALID_CREDENTIALS', 'Invalid email or password');
    }

    const { passwordHash: _pw, ...user } = stored;
    const token = signAuthToken(user);
    return { token, user };
  }

  async getDemoAccounts(): Promise<DemoAccountInfo[]> {
    const users = await this.userRepo.listPublicUsers();
    return users.map((u: User) => ({
      email: u.email,
      password: 'jit@2026',
      role: u.role,
      department: u.department,
      name: u.name,
    }));
  }
}
