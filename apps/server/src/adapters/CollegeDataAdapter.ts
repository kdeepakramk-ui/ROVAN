import {
  AttendanceRecord,
  ExamApplication,
  ExamPerformance,
  PortalSyncPayload,
  StudentProfile,
  User,
} from '@jit-campus/shared';

/**
 * Strict bridge contract decoupling college portal data modules
 * from REST controllers and frontend clients.
 */
export interface ICollegeDataAdapter {
  getAttendance(userId: string): Promise<AttendanceRecord>;
  getCIAPerformance(userId: string): Promise<ExamPerformance>;
  getSEAPerformance(userId: string): Promise<ExamPerformance>;
  getExamApplications(userId: string): Promise<ExamApplication[]>;
  getStudentProfile(userId: string): Promise<StudentProfile>;
  syncFromPortal?(user: User, payload: PortalSyncPayload): Promise<{ syncedModules: string[]; syncedAt: string }>;
}

interface SyncedUserPortalData {
  profile?: StudentProfile;
  attendance?: AttendanceRecord;
  cia?: ExamPerformance;
  sea?: ExamPerformance;
  examApplications?: ExamApplication[];
}

/**
 * Clean bridge adapter backed by real data collected from the user's
 * authenticated session on https://jitsriperumbudur.org/studentlogin/.
 * Starts completely empty (no hardcoded/mock/demo student records).
 */
export class LivePortalBridgeAdapter implements ICollegeDataAdapter {
  private readonly store = new Map<string, SyncedUserPortalData>();

  constructor(private readonly resolveUser?: (userId: string) => Promise<User | null>) {}

  async syncFromPortal(
    user: User,
    payload: PortalSyncPayload
  ): Promise<{ syncedModules: string[]; syncedAt: string }> {
    const existing = this.store.get(user.id) ?? {};
    const syncedAt = new Date().toISOString();
    const syncedModules: string[] = [];

    if (payload.profile) {
      existing.profile = { ...payload.profile, userId: user.id };
      syncedModules.push('profile');
    }
    if (payload.attendance) {
      existing.attendance = { ...payload.attendance, userId: user.id, lastSyncedAt: syncedAt };
      syncedModules.push('attendance');
    }
    if (payload.cia) {
      existing.cia = { ...payload.cia, userId: user.id, lastSyncedAt: syncedAt };
      syncedModules.push('cia');
    }
    if (payload.sea) {
      existing.sea = { ...payload.sea, userId: user.id, lastSyncedAt: syncedAt };
      syncedModules.push('sea');
    }
    if (payload.examApplications) {
      existing.examApplications = payload.examApplications;
      syncedModules.push('examApplications');
    }

    this.store.set(user.id, existing);
    return { syncedModules, syncedAt };
  }

  private async getUserMeta(userId: string): Promise<{ rollNumber: string; name: string; department: User['department']; email?: string; registerNumber?: string }> {
    const user = this.resolveUser ? await this.resolveUser(userId) : null;
    return {
      rollNumber: user?.rollNumber ?? '',
      name: user?.name ?? '',
      department: user?.department ?? 'IT',
      email: user?.email,
      registerNumber: user?.registerNumber,
    };
  }

  async getAttendance(userId: string): Promise<AttendanceRecord> {
    const synced = this.store.get(userId)?.attendance;
    if (synced) return synced;

    const meta = await this.getUserMeta(userId);
    return {
      userId,
      registerNumber: meta.registerNumber ?? meta.rollNumber,
      semester: 1,
      overallAttended: 0,
      overallTotal: 0,
      overallPercentage: 0,
      odHoursCredited: 0,
      lastSyncedAt: '',
      subjects: [],
    };
  }

  async getCIAPerformance(userId: string): Promise<ExamPerformance> {
    const synced = this.store.get(userId)?.cia;
    if (synced) return synced;

    const meta = await this.getUserMeta(userId);
    return {
      userId,
      registerNumber: meta.registerNumber ?? meta.rollNumber,
      semester: 1,
      assessmentType: 'CIA',
      academicYear: '',
      subjects: [],
      lastSyncedAt: '',
    };
  }

  async getSEAPerformance(userId: string): Promise<ExamPerformance> {
    const synced = this.store.get(userId)?.sea;
    if (synced) return synced;

    const meta = await this.getUserMeta(userId);
    return {
      userId,
      registerNumber: meta.registerNumber ?? meta.rollNumber,
      semester: 1,
      assessmentType: 'SEA',
      academicYear: '',
      subjects: [],
      lastSyncedAt: '',
    };
  }

  async getExamApplications(userId: string): Promise<ExamApplication[]> {
    return this.store.get(userId)?.examApplications ?? [];
  }

  async getStudentProfile(userId: string): Promise<StudentProfile> {
    const synced = this.store.get(userId)?.profile;
    if (synced) return synced;

    const meta = await this.getUserMeta(userId);
    return {
      userId,
      registerNumber: meta.registerNumber ?? '',
      rollNumber: meta.rollNumber,
      fullName: meta.name,
      department: meta.department,
      batch: '',
      regulation: '',
      semester: 1,
      section: '',
      mentorName: '',
      hostelOrDayScholar: 'DAY_SCHOLAR',
      officialEmail: meta.email ?? 'pending@jitsriperumbudur.org',
      phone: '',
    };
  }
}

/**
 * Future direct server-to-server Rovan/ERP adapter implementing ICollegeDataAdapter
 * without changing REST routes or frontend clients.
 */
export class OfficialApiAdapter implements ICollegeDataAdapter {
  constructor(private readonly rovanBaseUrl: string) {}

  async getAttendance(_userId: string): Promise<AttendanceRecord> {
    throw new Error(`OfficialApiAdapter not yet wired to ${this.rovanBaseUrl}`);
  }
  async getCIAPerformance(_userId: string): Promise<ExamPerformance> {
    throw new Error(`OfficialApiAdapter not yet wired to ${this.rovanBaseUrl}`);
  }
  async getSEAPerformance(_userId: string): Promise<ExamPerformance> {
    throw new Error(`OfficialApiAdapter not yet wired to ${this.rovanBaseUrl}`);
  }
  async getExamApplications(_userId: string): Promise<ExamApplication[]> {
    throw new Error(`OfficialApiAdapter not yet wired to ${this.rovanBaseUrl}`);
  }
  async getStudentProfile(_userId: string): Promise<StudentProfile> {
    throw new Error(`OfficialApiAdapter not yet wired to ${this.rovanBaseUrl}`);
  }
}
