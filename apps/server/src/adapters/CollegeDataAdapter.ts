import fs from 'node:fs';
import path from 'node:path';
import {
  AttendanceRecord,
  Circular,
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
  getPortalCirculars?(userId: string): Promise<Circular[]>;
  syncFromPortal?(
    user: User,
    payload: PortalSyncPayload
  ): Promise<{ syncedModules: string[]; syncedAt: string }>;
}

interface SyncedUserPortalData {
  profile?: StudentProfile;
  attendance?: AttendanceRecord;
  cia?: ExamPerformance;
  sea?: ExamPerformance;
  examApplications?: ExamApplication[];
  circulars?: Circular[];
}

/**
 * Clean bridge adapter backed solely by real data collected from
 * https://jitsriperumbudur.org/studentlogin/.
 * Returns null for any un-synced or missing field — never generates mock/hash/placeholder strings.
 */
export class LivePortalBridgeAdapter implements ICollegeDataAdapter {
  private readonly store = new Map<string, SyncedUserPortalData>();

  constructor(
    private readonly resolveUser?: (userId: string) => Promise<User | null>,
    private readonly persistFilePath?: string
  ) {
    this.loadFromDisk();
  }

  private loadFromDisk(): void {
    if (!this.persistFilePath) return;
    try {
      if (!fs.existsSync(this.persistFilePath)) return;
      const raw = fs.readFileSync(this.persistFilePath, 'utf8');
      const parsed = JSON.parse(raw) as Record<string, SyncedUserPortalData>;
      for (const [key, val] of Object.entries(parsed)) {
        this.store.set(key, val);
      }
    } catch {
      // Ignore corrupt cache file
    }
  }

  private saveToDisk(): void {
    if (!this.persistFilePath) return;
    try {
      fs.mkdirSync(path.dirname(this.persistFilePath), { recursive: true });
      const obj = Object.fromEntries(this.store.entries());
      fs.writeFileSync(this.persistFilePath, JSON.stringify(obj, null, 2), 'utf8');
    } catch {
      // Ignore write failures
    }
  }

  async syncFromPortal(
    user: User,
    payload: PortalSyncPayload
  ): Promise<{ syncedModules: string[]; syncedAt: string }> {
    const existing = this.store.get(user.id) ?? {};
    const syncedAt = new Date().toISOString();
    const syncedModules: string[] = [];

    if (payload.profile) {
      const prev = existing.profile;
      const incoming = payload.profile;
      existing.profile = {
        userId: user.id,
        rollNumber: incoming.rollNumber || prev?.rollNumber || user.rollNumber,
        registerNumber: incoming.registerNumber ?? prev?.registerNumber ?? null,
        fullName: incoming.fullName ?? prev?.fullName ?? null,
        department: incoming.department ?? prev?.department ?? null,
        batch: incoming.batch ?? prev?.batch ?? null,
        regulation: incoming.regulation ?? prev?.regulation ?? null,
        semester: incoming.semester ?? prev?.semester ?? null,
        section: incoming.section ?? prev?.section ?? null,
        mentorName: incoming.mentorName ?? prev?.mentorName ?? null,
        hostelOrDayScholar: incoming.hostelOrDayScholar ?? prev?.hostelOrDayScholar ?? null,
        busRoute: incoming.busRoute ?? prev?.busRoute ?? null,
        officialEmail: incoming.officialEmail ?? prev?.officialEmail ?? null,
        phone: incoming.phone ?? prev?.phone ?? null,
        sourceUrl: incoming.sourceUrl ?? prev?.sourceUrl ?? null,
        rawFields:
          prev?.rawFields || incoming.rawFields
            ? { ...(prev?.rawFields ?? {}), ...(incoming.rawFields ?? {}) }
            : undefined,
      };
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
    if (payload.circulars) {
      existing.circulars = payload.circulars;
      syncedModules.push('circulars');
    }

    this.store.set(user.id, existing);
    this.saveToDisk();
    return { syncedModules, syncedAt };
  }

  private async getUserMeta(userId: string): Promise<{
    rollNumber: string;
    name: string | null;
    department: User['department'];
    email: string | null;
    registerNumber: string | null;
  }> {
    const user = this.resolveUser ? await this.resolveUser(userId) : null;
    return {
      rollNumber: user?.rollNumber ?? '',
      name: user?.name ?? null,
      department: user?.department ?? null,
      email: user?.email ?? null,
      registerNumber: user?.registerNumber ?? null,
    };
  }

  async getAttendance(userId: string): Promise<AttendanceRecord> {
    const synced = this.store.get(userId)?.attendance;
    if (synced) return synced;

    const meta = await this.getUserMeta(userId);
    return {
      userId,
      registerNumber: meta.registerNumber,
      semester: null,
      overallAttended: 0,
      overallTotal: 0,
      overallPercentage: 0,
      odHoursCredited: 0,
      lastSyncedAt: null,
      subjects: [],
    };
  }

  async getCIAPerformance(userId: string): Promise<ExamPerformance> {
    const synced = this.store.get(userId)?.cia;
    if (synced) return synced;

    const meta = await this.getUserMeta(userId);
    return {
      userId,
      registerNumber: meta.registerNumber,
      semester: null,
      assessmentType: 'CIA',
      academicYear: null,
      cgpa: null,
      subjects: [],
      lastSyncedAt: null,
    };
  }

  async getSEAPerformance(userId: string): Promise<ExamPerformance> {
    const synced = this.store.get(userId)?.sea;
    if (synced) return synced;

    const meta = await this.getUserMeta(userId);
    return {
      userId,
      registerNumber: meta.registerNumber,
      semester: null,
      assessmentType: 'SEA',
      academicYear: null,
      cgpa: null,
      subjects: [],
      lastSyncedAt: null,
    };
  }

  async getExamApplications(userId: string): Promise<ExamApplication[]> {
    return this.store.get(userId)?.examApplications ?? [];
  }

  async getPortalCirculars(userId: string): Promise<Circular[]> {
    return this.store.get(userId)?.circulars ?? [];
  }

  async getStudentProfile(userId: string): Promise<StudentProfile> {
    const synced = this.store.get(userId)?.profile;
    if (synced) return synced;

    const meta = await this.getUserMeta(userId);
    return {
      userId,
      registerNumber: meta.registerNumber,
      rollNumber: meta.rollNumber,
      fullName: meta.name,
      department: meta.department,
      batch: null,
      regulation: null,
      semester: null,
      section: null,
      mentorName: null,
      hostelOrDayScholar: null,
      busRoute: null,
      officialEmail: meta.email,
      phone: null,
      sourceUrl: null,
    };
  }
}

/**
 * Future direct server-to-server ERP adapter implementing ICollegeDataAdapter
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
