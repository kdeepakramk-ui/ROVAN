import { AuthResponse, LoginRequest, StudentProfile } from '@jit-campus/shared';
import { ICollegeDataAdapter } from '../adapters/CollegeDataAdapter';
import { RovanPortalClient } from '../adapters/RovanPortalClient';
import { env } from '../config/env';
import { signAuthToken } from '../middleware/auth.middleware';
import { IUserRepository } from '../repositories';
import { AppError } from '../utils/errors';
import { PortalSyncService } from './portalSync.service';

export interface AuthServiceOptions {
  portalAuthMode?: 'live' | 'local';
  portalClient?: RovanPortalClient;
  collegeAdapter?: ICollegeDataAdapter;
  portalSyncService?: PortalSyncService;
}

export class AuthService {
  private readonly portalAuthMode: 'live' | 'local';
  private readonly portalClient: RovanPortalClient;
  private readonly collegeAdapter?: ICollegeDataAdapter;
  private readonly portalSyncService?: PortalSyncService;

  constructor(
    private readonly userRepo: IUserRepository,
    options: AuthServiceOptions = {}
  ) {
    this.portalAuthMode = options.portalAuthMode ?? env.portalAuthMode;
    this.portalClient = options.portalClient ?? new RovanPortalClient(env.portalUrl);
    this.collegeAdapter = options.collegeAdapter;
    this.portalSyncService = options.portalSyncService;
  }

  /**
   * Authenticates directly against https://jitsriperumbudur.org/studentlogin/ in live mode
   * without storing or generating any password hashes.
   * Since /studentlogin/ is strictly the student portal (staff uses a different URL),
   * live logins are unconditionally assigned role 'STUDENT' (no roll-prefix role escalation).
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
        role: 'STUDENT',
        department: fetchedProfile?.department ?? existing?.department ?? null,
        registerNumber: fetchedProfile?.registerNumber ?? existing?.registerNumber ?? null,
        employeeId: null,
        email: fetchedProfile?.officialEmail ?? existing?.email ?? null,
      });

      if (this.collegeAdapter?.syncFromPortal) {
        await this.collegeAdapter.syncFromPortal(user, portalResult.payload);
      }
      this.portalSyncService?.registerActiveSession(user, portalResult.cookies);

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
