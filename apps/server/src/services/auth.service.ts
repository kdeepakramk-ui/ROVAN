import bcrypt from 'bcryptjs';
import { AuthResponse, Department, LoginRequest, Role, StudentProfile } from '@jit-campus/shared';
import { ICollegeDataAdapter } from '../adapters/CollegeDataAdapter';
import { RovanPortalClient } from '../adapters/RovanPortalClient';
import { env } from '../config/env';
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
      const passwordHash = await bcrypt.hash(input.password, 10);

      let userRecord = existing;
      if (!userRecord) {
        const created = await this.userRepo.create({
          rollNumber: normalizedRoll,
          passwordHash,
          name: fetchedProfile?.fullName ?? normalizedRoll,
          role: inferRoleFromRoll(normalizedRoll),
          department: fetchedProfile?.department ?? inferDepartmentFromRoll(normalizedRoll),
          registerNumber: fetchedProfile?.registerNumber,
          email: fetchedProfile?.officialEmail,
        });
        userRecord = created;
      } else if (fetchedProfile) {
        const updated = await this.userRepo.updateProfileMeta(userRecord.id, {
          name: fetchedProfile.fullName,
          department: fetchedProfile.department,
          registerNumber: fetchedProfile.registerNumber,
          email: fetchedProfile.officialEmail,
        });
        if (updated) {
          userRecord = { ...userRecord, ...updated };
        }
      }

      const { passwordHash: _pw, ...user } = userRecord;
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
