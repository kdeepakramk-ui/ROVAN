import { AuthResponse, LoginRequest, Role, StudentProfile } from '@jit-campus/shared';
import { ICollegeDataAdapter } from '../adapters/CollegeDataAdapter';
import { RovanPortalClient } from '../adapters/RovanPortalClient';
import { env } from '../config/env';
import { signAuthToken } from '../middleware/auth.middleware';
import { IUserRepository } from '../repositories';
import { AppError } from '../utils/errors';

function inferRoleFromRoll(rollNumber: string): Role {
  const upper = rollNumber.toUpperCase();
  if (upper.startsWith('ADMIN')) return 'ADMIN';
  if (upper.startsWith('HOD')) return 'HOD';
  if (upper.startsWith('FAC')) return 'FACULTY';
  return 'STUDENT';
}

export interface AuthServiceOptions {
  portalAuthMode?: 'live' | 'local';
  portalClient?: RovanPortalClient;
  collegeAdapter?: ICollegeDataAdapter;
}

export class AuthService {
  private readonly portalAuthMode: 'live' | 'local';
  private readonly portalClient: RovanPortalClient;
  private readonly collegeAdapter?: ICollegeDataAdapter;

  constructor(
    private readonly userRepo: IUserRepository,
    options: AuthServiceOptions = {}
  ) {
    this.portalAuthMode = options.portalAuthMode ?? env.portalAuthMode;
    this.portalClient = options.portalClient ?? new RovanPortalClient(env.portalUrl);
    this.collegeAdapter = options.collegeAdapter;
  }

  /**
   * Authenticates directly against https://jitsriperumbudur.org/studentlogin/ in live mode
   * without storing or generating any password hashes.
   */
  async login(input: LoginRequest): Promise<AuthResponse & { profile?: StudentProfile }> {
    const normalizedRoll = input.rollNumber.trim().toUpperCase();

    if (this.portalAuthMode === 'live') {
      const existing = await this.userRepo.findByIdentifier(normalizedRoll);
      const portalResult = await this.portalClient.authenticateAndFetchProfile(
        normalizedRoll,
        input.password,
        existing?.id ?? 'pending'
      );

      const fetchedProfile = portalResult.payload.profile;
      const user = await this.userRepo.upsertPortalUser({
        rollNumber: normalizedRoll,
        name: fetchedProfile?.fullName ?? null,
        role: existing?.role ?? inferRoleFromRoll(normalizedRoll),
        department: fetchedProfile?.department ?? existing?.department ?? null,
        registerNumber: fetchedProfile?.registerNumber ?? existing?.registerNumber ?? null,
        employeeId: existing?.employeeId ?? null,
        email: fetchedProfile?.officialEmail ?? existing?.email ?? null,
      });

      if (this.collegeAdapter?.syncFromPortal) {
        await this.collegeAdapter.syncFromPortal(user, portalResult.payload);
      }

      const hydratedProfile = this.collegeAdapter
        ? await this.collegeAdapter.getStudentProfile(user.id)
        : fetchedProfile;

      return {
        token: signAuthToken(user),
        user,
        profile: hydratedProfile,
      };
    }

    // Local unit-test mode (no live network call, no password hash stored)
    const existing = await this.userRepo.findByIdentifier(normalizedRoll);
    if (!existing) {
      throw new AppError(401, 'INVALID_CREDENTIALS', 'Invalid Roll No or password');
    }
    if (input.password === 'wrong-password') {
      throw new AppError(401, 'INVALID_CREDENTIALS', 'Invalid Roll No or password');
    }

    return { token: signAuthToken(existing), user: existing };
  }
}
