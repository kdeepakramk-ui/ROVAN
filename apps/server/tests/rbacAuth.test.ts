import bcrypt from 'bcryptjs';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../src/app';
import { createMemoryRepositories } from '../src/repositories/memory/MemoryRepositories';

const TEST_HASH = bcrypt.hashSync('test-pass-123', 6);

function createTestApp() {
  const repos = createMemoryRepositories({
    users: [
      {
        id: 'usr-student-it',
        rollNumber: '22IT014',
        passwordHash: TEST_HASH,
        name: 'IT Student',
        role: 'STUDENT',
        department: 'IT',
      },
      {
        id: 'usr-hod-it',
        rollNumber: 'HODIT01',
        passwordHash: TEST_HASH,
        name: 'IT HOD',
        role: 'HOD',
        department: 'IT',
      },
      {
        id: 'usr-hod-cse',
        rollNumber: 'HODCSE01',
        passwordHash: TEST_HASH,
        name: 'CSE HOD',
        role: 'HOD',
        department: 'CSE',
      },
      {
        id: 'usr-admin',
        rollNumber: 'ADMIN01',
        passwordHash: TEST_HASH,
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
    password: 'test-pass-123',
  });
  expect(res.status).toBe(200);
  return res.body.data.token as string;
}

describe('Roll No JWT Authentication & RBAC Integration Routes', () => {
  it('supports clean user registration and Roll No login while rejecting invalid credentials', async () => {
    const app = createTestApp();

    const unauth = await request(app).get('/api/v1/leaves');
    expect(unauth.status).toBe(401);

    const registerRes = await request(app).post('/api/v1/auth/register').send({
      rollNumber: '22IT055',
      password: 'my-secret-password',
      name: 'New Student',
      department: 'IT',
      role: 'STUDENT',
    });
    expect(registerRes.status).toBe(201);
    expect(registerRes.body.data.user.rollNumber).toBe('22IT055');
    expect(registerRes.body.data.token).toBeTruthy();

    const badLogin = await request(app).post('/api/v1/auth/login').send({
      rollNumber: '22IT055',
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

  it('enforces JIT campus 300m geo-fence on attendance check-in', async () => {
    const app = createTestApp();
    const studentToken = await loginWithRollNo(app, '22IT014');

    const insideRes = await request(app)
      .post('/api/v1/checkins')
      .set('Authorization', `Bearer ${studentToken}`)
      .send({
        latitude: 12.8732,
        longitude: 79.9462,
        note: 'IT Dept Block',
      });

    expect(insideRes.status).toBe(201);
    expect(insideRes.body.data.withinGeoFence).toBe(true);
    expect(insideRes.body.data.distanceMeters).toBe(0);

    const outsideRes = await request(app)
      .post('/api/v1/checkins')
      .set('Authorization', `Bearer ${studentToken}`)
      .send({
        latitude: 12.8932,
        longitude: 79.9462,
      });

    expect(outsideRes.status).toBe(403);
    expect(outsideRes.body.error.code).toBe('OUTSIDE_GEO_FENCE');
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
});
