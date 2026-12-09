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
  MockBridgeAdapter,
} from '../src/adapters/CollegeDataAdapter';
import { createApp } from '../src/app';

describe('CollegeDataAdapter & Bridge Layer', () => {
  it('MockBridgeAdapter returns valid JIT/Rovan student attendance, CIA, SEA, exam apps, and profile', async () => {
    const adapter = new MockBridgeAdapter();
    const userId = 'usr-student-it-1';

    const attendance = await adapter.getAttendance(userId);
    const cia = await adapter.getCIAPerformance(userId);
    const sea = await adapter.getSEAPerformance(userId);
    const apps = await adapter.getExamApplications(userId);
    const profile = await adapter.getStudentProfile(userId);

    expect(() => AttendanceRecordSchema.parse(attendance)).not.toThrow();
    expect(() => ExamPerformanceSchema.parse(cia)).not.toThrow();
    expect(() => ExamPerformanceSchema.parse(sea)).not.toThrow();
    expect(() => apps.forEach((a) => ExamApplicationSchema.parse(a))).not.toThrow();
    expect(() => StudentProfileSchema.parse(profile)).not.toThrow();

    expect(profile.registerNumber).toBe('210622205014');
    expect(profile.department).toBe('IT');
    expect(cia.assessmentType).toBe('CIA');
    expect(sea.assessmentType).toBe('SEA');
  });

  it('supports swapping ICollegeDataAdapter implementation with zero controller changes', async () => {
    const stubAdapter: ICollegeDataAdapter = {
      async getAttendance(userId) {
        return {
          userId,
          registerNumber: '999999999999',
          semester: 8,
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
          registerNumber: '999999999999',
          semester: 8,
          assessmentType: 'CIA',
          academicYear: '2026-2027',
          subjects: [],
          lastSyncedAt: new Date().toISOString(),
        };
      },
      async getSEAPerformance(userId) {
        return {
          userId,
          registerNumber: '999999999999',
          semester: 8,
          assessmentType: 'SEA',
          academicYear: '2026-2027',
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
          registerNumber: '999999999999',
          rollNumber: '22IT999',
          fullName: 'Stub Student',
          department: 'IT',
          batch: '2022-2026',
          regulation: 'R-2021',
          semester: 8,
          section: 'A',
          mentorName: 'Mentor',
          hostelOrDayScholar: 'DAY_SCHOLAR',
          officialEmail: 'stub@jeppiaarinstitute.org',
          phone: '+91 90000 00000',
        };
      },
    };

    const app = createApp({ collegeAdapter: stubAdapter });
    const loginRes = await request(app).post('/api/v1/auth/login').send({
      email: 'aravind.it@jeppiaarinstitute.org',
      password: 'jit@2026',
    });
    const token = loginRes.body.data.token as string;

    const attRes = await request(app)
      .get('/api/v1/bridge/attendance')
      .set('Authorization', `Bearer ${token}`);

    expect(attRes.status).toBe(200);
    expect(attRes.body.data.registerNumber).toBe('999999999999');
    expect(attRes.body.data.overallPercentage).toBe(100);
  });

  it('prevents STUDENT from querying another student bridge data via ?userId=', async () => {
    const app = createApp();
    const loginRes = await request(app).post('/api/v1/auth/login').send({
      email: 'aravind.it@jeppiaarinstitute.org',
      password: 'jit@2026',
    });
    const studentToken = loginRes.body.data.token as string;

    const forbiddenRes = await request(app)
      .get('/api/v1/bridge/profile?userId=usr-student-cse-1')
      .set('Authorization', `Bearer ${studentToken}`);

    expect(forbiddenRes.status).toBe(403);
    expect(forbiddenRes.body.error.code).toBe('FORBIDDEN');

    const facultyLogin = await request(app).post('/api/v1/auth/login').send({
      email: 'karthik.faculty@jeppiaarinstitute.org',
      password: 'jit@2026',
    });
    const facultyToken = facultyLogin.body.data.token as string;

    const allowedRes = await request(app)
      .get('/api/v1/bridge/profile?userId=usr-student-cse-1')
      .set('Authorization', `Bearer ${facultyToken}`);

    expect(allowedRes.status).toBe(200);
    expect(allowedRes.body.data.registerNumber).toBe('210622104088');
  });
});
