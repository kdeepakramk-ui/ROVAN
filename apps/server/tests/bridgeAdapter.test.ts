import bcrypt from 'bcryptjs';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import {
  AttendanceRecordSchema,
  ExamApplicationSchema,
  ExamPerformanceSchema,
  StudentProfileSchema,
} from '@jit-campus/shared';
import {
  ICollegeDataAdapter,
  LivePortalBridgeAdapter,
} from '../src/adapters/CollegeDataAdapter';
import { createApp } from '../src/app';
import { createMemoryRepositories } from '../src/repositories/memory/MemoryRepositories';

const TEST_PASSWORD_HASH = bcrypt.hashSync('test-pass-123', 6);

function createTestRepos() {
  return createMemoryRepositories({
    users: [
      {
        id: 'usr-it-1',
        rollNumber: '22IT014',
        passwordHash: TEST_PASSWORD_HASH,
        name: 'Test Student IT',
        role: 'STUDENT',
        department: 'IT',
      },
      {
        id: 'usr-cse-1',
        rollNumber: '22CS088',
        passwordHash: TEST_PASSWORD_HASH,
        name: 'Test Student CSE',
        role: 'STUDENT',
        department: 'CSE',
      },
      {
        id: 'usr-fac-1',
        rollNumber: 'FAC104',
        passwordHash: TEST_PASSWORD_HASH,
        name: 'Test Faculty',
        role: 'FACULTY',
        department: 'IT',
      },
    ],
  });
}

describe('CollegeDataAdapter & Live Portal Sync Bridge', () => {
  it('LivePortalBridgeAdapter starts clean (empty) and persists real synced portal data', async () => {
    const repos = createTestRepos();
    const app = createApp({ repos });

    const loginRes = await request(app).post('/api/v1/auth/login').send({
      rollNumber: '22IT014',
      password: 'test-pass-123',
    });
    expect(loginRes.status).toBe(200);
    const token = loginRes.body.data.token as string;

    // Starts clean before sync
    const initialAtt = await request(app)
      .get('/api/v1/bridge/attendance')
      .set('Authorization', `Bearer ${token}`);
    expect(initialAtt.status).toBe(200);
    expect(initialAtt.body.data.overallTotal).toBe(0);
    expect(initialAtt.body.data.subjects).toEqual([]);

    // Sync real data collected from jitsriperumbudur.org/studentlogin/
    const syncRes = await request(app)
      .post('/api/v1/bridge/sync')
      .set('Authorization', `Bearer ${token}`)
      .send({
        sourceUrl: 'https://jitsriperumbudur.org/studentlogin/attendance',
        attendance: {
          userId: 'usr-it-1',
          registerNumber: '210622205014',
          semester: 6,
          overallAttended: 36,
          overallTotal: 40,
          overallPercentage: 90,
          odHoursCredited: 2,
          lastSyncedAt: new Date().toISOString(),
          subjects: [
            {
              subjectCode: 'CCS356',
              subjectName: 'Object Oriented Software Engineering',
              facultyName: 'Dr. Faculty',
              attendedClasses: 36,
              totalClasses: 40,
              percentage: 90,
            },
          ],
        },
      });

    expect(syncRes.status).toBe(200);
    expect(syncRes.body.data.syncedModules).toContain('attendance');

    const syncedAtt = await request(app)
      .get('/api/v1/bridge/attendance')
      .set('Authorization', `Bearer ${token}`);
    expect(syncedAtt.status).toBe(200);
    expect(() => AttendanceRecordSchema.parse(syncedAtt.body.data)).not.toThrow();
    expect(syncedAtt.body.data.overallPercentage).toBe(90);
    expect(syncedAtt.body.data.subjects).toHaveLength(1);
  });

  it('supports swapping ICollegeDataAdapter implementation with zero controller changes', async () => {
    const repos = createTestRepos();
    const customAdapter: ICollegeDataAdapter = {
      async getAttendance(userId) {
        return {
          userId,
          registerNumber: '210622205099',
          semester: 6,
          overallAttended: 40,
          overallTotal: 40,
          overallPercentage: 100,
          odHoursCredited: 0,
          lastSyncedAt: new Date().toISOString(),
          subjects: [],
        };
      },
      async getCIAPerformance(userId) {
        return {
          userId,
          registerNumber: '210622205099',
          semester: 6,
          assessmentType: 'CIA',
          academicYear: '2026',
          subjects: [],
          lastSyncedAt: new Date().toISOString(),
        };
      },
      async getSEAPerformance(userId) {
        return {
          userId,
          registerNumber: '210622205099',
          semester: 6,
          assessmentType: 'SEA',
          academicYear: '2026',
          subjects: [],
          lastSyncedAt: new Date().toISOString(),
        };
      },
      async getExamApplications() {
        return [];
      },
      async getStudentProfile(userId) {
        return {
          userId,
          registerNumber: '210622205099',
          rollNumber: '22IT099',
          fullName: 'Adapter Verification User',
          department: 'IT',
          batch: '2022-2026',
          regulation: 'R-2021',
          semester: 6,
          section: 'A',
          mentorName: 'Mentor',
          hostelOrDayScholar: 'DAY_SCHOLAR',
          officialEmail: 'verify@jitsriperumbudur.org',
          phone: '',
        };
      },
    };

    const app = createApp({ repos, collegeAdapter: customAdapter });
    const loginRes = await request(app).post('/api/v1/auth/login').send({
      rollNumber: '22IT014',
      password: 'test-pass-123',
    });
    const token = loginRes.body.data.token as string;

    const attRes = await request(app)
      .get('/api/v1/bridge/attendance')
      .set('Authorization', `Bearer ${token}`);
    expect(attRes.status).toBe(200);
    expect(attRes.body.data.overallPercentage).toBe(100);

    const adapter = new LivePortalBridgeAdapter();
    const cia = await adapter.getCIAPerformance('u1');
    const sea = await adapter.getSEAPerformance('u1');
    const apps = await adapter.getExamApplications('u1');
    const profile = await adapter.getStudentProfile('u1');

    expect(() => ExamPerformanceSchema.parse(cia)).not.toThrow();
    expect(() => ExamPerformanceSchema.parse(sea)).not.toThrow();
    expect(() => apps.forEach((a) => ExamApplicationSchema.parse(a))).not.toThrow();
    expect(() => StudentProfileSchema.parse(profile)).not.toThrow();
  });

  it('prevents STUDENT from querying another student bridge data via ?userId=', async () => {
    const repos = createTestRepos();
    const app = createApp({ repos });

    const studentLogin = await request(app).post('/api/v1/auth/login').send({
      rollNumber: '22IT014',
      password: 'test-pass-123',
    });
    const studentToken = studentLogin.body.data.token as string;

    const forbiddenRes = await request(app)
      .get('/api/v1/bridge/profile?userId=usr-cse-1')
      .set('Authorization', `Bearer ${studentToken}`);
    expect(forbiddenRes.status).toBe(403);

    const facultyLogin = await request(app).post('/api/v1/auth/login').send({
      rollNumber: 'FAC104',
      password: 'test-pass-123',
    });
    const facultyToken = facultyLogin.body.data.token as string;

    const allowedRes = await request(app)
      .get('/api/v1/bridge/profile?userId=usr-cse-1')
      .set('Authorization', `Bearer ${facultyToken}`);
    expect(allowedRes.status).toBe(200);
    expect(allowedRes.body.data.rollNumber).toBe('22CS088');
  });
});
