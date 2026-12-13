import { isWithinCampusGeoFence } from '@jit-campus/shared';
import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';
import { createApp } from '../src/app';
import { createMemoryRepositories } from '../src/repositories/memory/MemoryRepositories';

function createTestApp() {
  const repos = createMemoryRepositories({
    users: [
      {
        id: 'usr-student-it',
        rollNumber: '22IT014',
        email: null,
        name: 'IT Student',
        role: 'STUDENT',
        department: 'IT',
      },
      {
        id: 'usr-hod-it',
        rollNumber: 'HODIT01',
        email: null,
        name: 'IT HOD',
        role: 'HOD',
        department: 'IT',
      },
      {
        id: 'usr-hod-cse',
        rollNumber: 'HODCSE01',
        email: null,
        name: 'CSE HOD',
        role: 'HOD',
        department: 'CSE',
      },
      {
        id: 'usr-admin',
        rollNumber: 'ADMIN01',
        email: null,
        name: 'Campus Admin',
        role: 'ADMIN',
        department: 'S&H',
      },
    ],
  });
  return createApp({ repos });
}

async function loginWithRollNo(
  app: ReturnType<typeof createApp>,
  rollNumber: string
): Promise<string> {
  const res = await request(app).post('/api/v1/auth/login').send({
    rollNumber,
    password: 'portal-password',
  });
  expect(res.status).toBe(200);
  return res.body.data.token as string;
}

describe('Roll No JWT Authentication & RBAC Integration Routes', () => {
  it('rejects unauthenticated requests and wrong password without generating hash values', async () => {
    const app = createTestApp();

    const unauth = await request(app).get('/api/v1/leaves');
    expect(unauth.status).toBe(401);

    const okLogin = await request(app).post('/api/v1/auth/login').send({
      rollNumber: '22IT014',
      password: 'portal-password',
    });
    expect(okLogin.status).toBe(200);
    expect(okLogin.body.data.user.rollNumber).toBe('22IT014');
    expect(okLogin.body.data.user.passwordHash).toBeUndefined();

    const badLogin = await request(app).post('/api/v1/auth/login').send({
      rollNumber: '22IT014',
      password: 'wrong-password',
    });
    expect(badLogin.status).toBe(401);
    expect(badLogin.body.error.code).toBe('INVALID_CREDENTIALS');
  });

  it('enforces multi-step Leave/OD approval workflow (STUDENT -> HOD -> ADMIN)', async () => {
    const app = createTestApp();
    const studentToken = await loginWithRollNo(app, '22IT014');
    const hodCseToken = await loginWithRollNo(app, 'HODCSE01');
    const hodItToken = await loginWithRollNo(app, 'HODIT01');
    const adminToken = await loginWithRollNo(app, 'ADMIN01');

    const createRes = await request(app)
      .post('/api/v1/leaves')
      .set('Authorization', `Bearer ${studentToken}`)
      .send({
        type: 'ON_DUTY',
        startDate: '2026-12-20',
        endDate: '2026-12-21',
        reason: 'Participating in IEEE National AI Symposium',
        eventName: 'IEEE National AI Symposium 2026',
      });

    expect(createRes.status).toBe(201);
    const leaveId = createRes.body.data.id as string;
    expect(createRes.body.data.status).toBe('PENDING_HOD');

    const studentApprove = await request(app)
      .patch(`/api/v1/leaves/${leaveId}/review`)
      .set('Authorization', `Bearer ${studentToken}`)
      .send({ decision: 'APPROVED' });
    expect(studentApprove.status).toBe(403);

    const adminEarlyApprove = await request(app)
      .patch(`/api/v1/leaves/${leaveId}/review`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ decision: 'APPROVED' });
    expect(adminEarlyApprove.status).toBe(403);
    expect(adminEarlyApprove.body.error.code).toBe('HOD_STAGE_REQUIRED');

    const wrongHodApprove = await request(app)
      .patch(`/api/v1/leaves/${leaveId}/review`)
      .set('Authorization', `Bearer ${hodCseToken}`)
      .send({ decision: 'APPROVED' });
    expect(wrongHodApprove.status).toBe(403);
    expect(wrongHodApprove.body.error.code).toBe('DEPARTMENT_MISMATCH');

    const hodApprove = await request(app)
      .patch(`/api/v1/leaves/${leaveId}/review`)
      .set('Authorization', `Bearer ${hodItToken}`)
      .send({ decision: 'APPROVED', remarks: 'Recommended by IT HOD' });
    expect(hodApprove.status).toBe(200);
    expect(hodApprove.body.data.status).toBe('PENDING_ADMIN');

    const adminApprove = await request(app)
      .patch(`/api/v1/leaves/${leaveId}/review`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ decision: 'APPROVED', remarks: 'OD sanctioned' });
    expect(adminApprove.status).toBe(200);
    expect(adminApprove.body.data.status).toBe('APPROVED');
  });

  it('disables manual attendance check-in/checkout on API while preserving shared geo-fence math', async () => {
    const app = createTestApp();
    const studentToken = await loginWithRollNo(app, '22IT014');

    const res = await request(app)
      .post('/api/v1/checkins')
      .set('Authorization', `Bearer ${studentToken}`)
      .send({
        latitude: 12.8732,
        longitude: 79.9462,
        note: 'IT Dept Block',
      });

    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('MANUAL_CHECKIN_DISABLED');

    expect(isWithinCampusGeoFence(12.8732, 79.9462).withinGeoFence).toBe(true);
    expect(isWithinCampusGeoFence(12.8932, 79.9462).withinGeoFence).toBe(false);
  });

  it('enforces RBAC on Help Desk ticket status updates & Department Circulars', async () => {
    const app = createTestApp();
    const studentToken = await loginWithRollNo(app, '22IT014');
    const hodItToken = await loginWithRollNo(app, 'HODIT01');

    const ticketRes = await request(app)
      .post('/api/v1/helpdesk')
      .set('Authorization', `Bearer ${studentToken}`)
      .send({
        category: 'ACADEMIC',
        priority: 'HIGH',
        subject: 'Bonafide Certificate Request',
        description: 'Need bonafide certificate for passport renewal by Monday.',
      });
    expect(ticketRes.status).toBe(201);
    const ticketId = ticketRes.body.data.id as string;

    const studentResolve = await request(app)
      .patch(`/api/v1/helpdesk/${ticketId}/status`)
      .set('Authorization', `Bearer ${studentToken}`)
      .send({ status: 'RESOLVED' });
    expect(studentResolve.status).toBe(403);

    const hodResolve = await request(app)
      .patch(`/api/v1/helpdesk/${ticketId}/status`)
      .set('Authorization', `Bearer ${hodItToken}`)
      .send({ status: 'IN_PROGRESS', assignedTo: 'IT Dept Office' });
    expect(hodResolve.status).toBe(200);
    expect(hodResolve.body.data.status).toBe('IN_PROGRESS');

    const studentCircular = await request(app)
      .post('/api/v1/circulars')
      .set('Authorization', `Bearer ${studentToken}`)
      .send({
        title: 'Unauthorized Notice',
        content: 'Should be rejected by RBAC middleware.',
        department: 'IT',
      });
    expect(studentCircular.status).toBe(403);

    const hodCircular = await request(app)
      .post('/api/v1/circulars')
      .set('Authorization', `Bearer ${hodItToken}`)
      .send({
        title: 'IT Project Review Phase-II Schedule',
        content: 'Batch 1 to 10 project review begins at 10 AM in IT Seminar Hall.',
        department: 'IT',
        isPinned: true,
      });
    expect(hodCircular.status).toBe(201);

    const listIt = await request(app)
      .get('/api/v1/circulars?department=IT')
      .set('Authorization', `Bearer ${studentToken}`);
    expect(listIt.status).toBe(200);
    expect(
      listIt.body.data.every((c: { department: string }) => c.department === 'IT' || c.department === 'ALL')
    ).toBe(true);
  });

  it('throws on startup in production when JWT_SECRET is missing or dev default, and stores data outside repo', async () => {
    const prevNodeEnv = process.env.NODE_ENV;
    const prevSecret = process.env.JWT_SECRET;
    try {
      vi.resetModules();
      process.env.NODE_ENV = 'production';
      delete process.env.JWT_SECRET;
      await expect(import('../src/config/env')).rejects.toThrow(/JWT_SECRET/);

      vi.resetModules();
      process.env.JWT_SECRET = 'jit-campus-suite-dev-secret-change-in-prod';
      await expect(import('../src/config/env')).rejects.toThrow(/JWT_SECRET/);

      vi.resetModules();
      process.env.JWT_SECRET = 'custom-strong-production-secret-value';
      const loaded = await import('../src/config/env');
      expect(loaded.env.dataDir).not.toContain('ROVAN APPLICATION');
    } finally {
      if (prevNodeEnv === undefined) delete process.env.NODE_ENV;
      else process.env.NODE_ENV = prevNodeEnv;
      if (prevSecret === undefined) delete process.env.JWT_SECRET;
      else process.env.JWT_SECRET = prevSecret;
      vi.resetModules();
    }
  });

  it('enforces login rate limiting (429 TOO_MANY_REQUESTS) after max attempts', async () => {
    const repos = createMemoryRepositories({
      users: [
        {
          id: 'usr-rate-1',
          rollNumber: '22IT099',
          email: null,
          name: 'Rate Limit User',
          role: 'STUDENT',
          department: 'IT',
        },
      ],
    });
    const app = createApp({
      repos,
      loginRateLimit: { windowMs: 60_000, maxAttempts: 2 },
    });

    const first = await request(app)
      .post('/api/v1/auth/login')
      .send({ rollNumber: '22IT099', password: 'wrong-password' });
    expect(first.status).toBe(401);

    const second = await request(app)
      .post('/api/v1/auth/login')
      .send({ rollNumber: '22IT099', password: 'wrong-password' });
    expect(second.status).toBe(401);

    const third = await request(app)
      .post('/api/v1/auth/login')
      .send({ rollNumber: '22IT099', password: 'wrong-password' });
    expect(third.status).toBe(429);
    expect(third.body.error.code).toBe('TOO_MANY_REQUESTS');
    expect(third.headers['retry-after']).toBeDefined();
  });
});
