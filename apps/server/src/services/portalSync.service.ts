import fs from 'node:fs';
import path from 'node:path';
import { User } from '@jit-campus/shared';
import { ICollegeDataAdapter } from '../adapters/CollegeDataAdapter';
import { RovanPortalClient } from '../adapters/RovanPortalClient';
import { env } from '../config/env';
import { IUserRepository } from '../repositories';
import { AppError } from '../utils/errors';

export interface PortalSyncSettings {
  autoSyncEnabled: boolean;
  syncHour: number;
  syncMinute: number;
  lastAutoSyncAt: string | null;
  lastManualSyncAt: string | null;
  lastSyncStatus: 'OK' | 'SESSION_EXPIRED' | 'ERROR' | null;
  lastSyncMessage: string | null;
  hasActiveSession: boolean;
  nextScheduledSyncAt: string | null;
}

interface PersistedUserSyncPref {
  autoSyncEnabled: boolean;
  syncHour: number;
  syncMinute: number;
  lastAutoSyncAt: string | null;
  lastManualSyncAt: string | null;
  lastSyncStatus: 'OK' | 'SESSION_EXPIRED' | 'ERROR' | null;
  lastSyncMessage: string | null;
}

const DEFAULT_PREF: PersistedUserSyncPref = {
  autoSyncEnabled: true,
  syncHour: 9,
  syncMinute: 0,
  lastAutoSyncAt: null,
  lastManualSyncAt: null,
  lastSyncStatus: null,
  lastSyncMessage: null,
};

export function computeNextDailyRun(hour: number, minute: number, now = new Date()): Date {
  const next = new Date(now);
  next.setHours(hour, minute, 0, 0);
  if (next.getTime() <= now.getTime()) {
    next.setDate(next.getDate() + 1);
  }
  return next;
}

/**
 * Coordinates automatic daily 09:00 AM server-side syncing from JIT ROVAN and
 * user-initiated syncs from Settings without accepting client-forged payloads
 * or storing plaintext passwords.
 */
export class PortalSyncService {
  private readonly sessionCookies = new Map<string, Array<[string, string]>>();
  private readonly prefs = new Map<string, PersistedUserSyncPref>();
  private dailyTimer: NodeJS.Timeout | null = null;

  constructor(
    private readonly userRepo: IUserRepository,
    private readonly collegeAdapter: ICollegeDataAdapter,
    private readonly portalClient: RovanPortalClient = new RovanPortalClient(env.portalUrl),
    private readonly persistFilePath?: string
  ) {
    this.loadPrefs();
  }

  private loadPrefs(): void {
    if (!this.persistFilePath) return;
    try {
      if (!fs.existsSync(this.persistFilePath)) return;
      const parsed = JSON.parse(fs.readFileSync(this.persistFilePath, 'utf8')) as Record<
        string,
        PersistedUserSyncPref
      >;
      for (const [k, v] of Object.entries(parsed)) {
        this.prefs.set(k, { ...DEFAULT_PREF, ...v });
      }
    } catch {
      // Ignore corrupt preferences cache
    }
  }

  private savePrefs(): void {
    if (!this.persistFilePath) return;
    try {
      fs.mkdirSync(path.dirname(this.persistFilePath), { recursive: true });
      fs.writeFileSync(
        this.persistFilePath,
        JSON.stringify(Object.fromEntries(this.prefs.entries()), null, 2),
        'utf8'
      );
    } catch {
      // Ignore disk write failures
    }
  }

  private getOrCreatePref(userId: string): PersistedUserSyncPref {
    const existing = this.prefs.get(userId);
    if (existing) return existing;
    const created: PersistedUserSyncPref = { ...DEFAULT_PREF };
    this.prefs.set(userId, created);
    return created;
  }

  registerActiveSession(user: User, cookies: Array<[string, string]>): void {
    if (cookies.length > 0) {
      this.sessionCookies.set(user.id, cookies);
    }
    const pref = this.getOrCreatePref(user.id);
    pref.lastManualSyncAt = new Date().toISOString();
    pref.lastSyncStatus = 'OK';
    pref.lastSyncMessage = 'Synced directly from jitsriperumbudur.org during sign-in.';
    this.savePrefs();
  }

  getSyncSettings(userId: string): PortalSyncSettings {
    const pref = this.getOrCreatePref(userId);
    return {
      ...pref,
      hasActiveSession: (this.sessionCookies.get(userId)?.length ?? 0) > 0,
      nextScheduledSyncAt: pref.autoSyncEnabled
        ? computeNextDailyRun(pref.syncHour, pref.syncMinute).toISOString()
        : null,
    };
  }

  updateSyncSettings(
    userId: string,
    patch: { autoSyncEnabled?: boolean; syncHour?: number; syncMinute?: number }
  ): PortalSyncSettings {
    const pref = this.getOrCreatePref(userId);
    if (typeof patch.autoSyncEnabled === 'boolean') {
      pref.autoSyncEnabled = patch.autoSyncEnabled;
    }
    if (typeof patch.syncHour === 'number' && patch.syncHour >= 0 && patch.syncHour <= 23) {
      pref.syncHour = Math.floor(patch.syncHour);
    }
    if (typeof patch.syncMinute === 'number' && patch.syncMinute >= 0 && patch.syncMinute <= 59) {
      pref.syncMinute = Math.floor(patch.syncMinute);
    }
    this.savePrefs();
    return this.getSyncSettings(userId);
  }

  async refreshUser(
    user: User,
    options: { password?: string; isScheduled?: boolean } = {}
  ): Promise<{ syncedModules: string[]; syncedAt: string; settings: PortalSyncSettings }> {
    if (!this.collegeAdapter.syncFromPortal) {
      throw new AppError(
        501,
        'SYNC_NOT_SUPPORTED',
        'Active college adapter does not support portal sync'
      );
    }

    const pref = this.getOrCreatePref(user.id);
    const activeCookies = this.sessionCookies.get(user.id) ?? [];

    try {
      const result = options.password
        ? await this.portalClient.authenticateAndFetchProfile(
            user.rollNumber,
            options.password,
            user.id
          )
        : await this.portalClient.refreshWithCookies(user.rollNumber, user.id, activeCookies);

      if (result.cookies.length > 0) {
        this.sessionCookies.set(user.id, result.cookies);
      }

      const syncRes = await this.collegeAdapter.syncFromPortal(user, result.payload);
      if (result.payload.profile) {
        const p = result.payload.profile;
        await this.userRepo.updateProfileMeta(user.id, {
          ...(p.fullName ? { name: p.fullName } : {}),
          ...(p.department ? { department: p.department } : {}),
          ...(p.registerNumber ? { registerNumber: p.registerNumber } : {}),
          ...(p.officialEmail ? { email: p.officialEmail } : {}),
        });
      }

      if (options.isScheduled) {
        pref.lastAutoSyncAt = syncRes.syncedAt;
        pref.lastSyncMessage = 'Automatic daily scheduled sync succeeded.';
      } else {
        pref.lastManualSyncAt = syncRes.syncedAt;
        pref.lastSyncMessage = 'Manual sync from Settings succeeded.';
      }
      pref.lastSyncStatus = 'OK';
      this.savePrefs();

      return { ...syncRes, settings: this.getSyncSettings(user.id) };
    } catch (err) {
      const isExpired =
        err instanceof AppError && err.code === 'PORTAL_SESSION_FAILED';
      if (isExpired) {
        this.sessionCookies.delete(user.id);
        pref.lastSyncStatus = 'SESSION_EXPIRED';
      } else {
        pref.lastSyncStatus = 'ERROR';
      }
      pref.lastSyncMessage = err instanceof Error ? err.message : 'Portal sync failed';
      this.savePrefs();
      throw err;
    }
  }

  /**
   * Executes one scheduled daily poll sweep across active sessions matching target HH:MM.
   */
  async runScheduledSweep(now = new Date()): Promise<number> {
    const currentHour = now.getHours();
    const currentMinute = now.getMinutes();
    let syncedCount = 0;

    for (const [userId, cookies] of this.sessionCookies.entries()) {
      if (cookies.length === 0) continue;
      const pref = this.getOrCreatePref(userId);
      if (!pref.autoSyncEnabled) continue;
      if (pref.syncHour !== currentHour || pref.syncMinute !== currentMinute) continue;

      const user = await this.userRepo.findById(userId);
      if (!user) continue;
      try {
        await this.refreshUser(user, { isScheduled: true });
        syncedCount += 1;
      } catch {
        // Individual failure recorded in pref.lastSyncStatus
      }
    }

    return syncedCount;
  }

  /**
   * Starts a minute-precision daily scheduler (fires at user-configured HH:MM, default 09:00 AM).
   */
  startDailyScheduler(): void {
    if (this.dailyTimer) return;
    // Check once per minute; unref so it never blocks graceful shutdown
    this.dailyTimer = setInterval(() => {
      void this.runScheduledSweep(new Date());
    }, 60 * 1000);
    this.dailyTimer.unref();
  }

  stopDailyScheduler(): void {
    if (this.dailyTimer) {
      clearInterval(this.dailyTimer);
      this.dailyTimer = null;
    }
  }
}
