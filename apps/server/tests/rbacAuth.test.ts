import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../src/app';

async function loginAs(
  app: ReturnType<typeof createApp>,
  email: string
): Promise<string> {
  const res = await request(app).post('/api/v1/auth/login').send({
    email,
    password: 'jit@2026',
  });
  expect(res.status).toBe(200);
  return res.body.data.token as string;
}

describe('JWT Authentication & RBAC Integration Routes', () => {
  it('rejects unauthenticated requests with 401 and invalid login with 401', async () => {
    const app = createApp();

    const unauth = await request(app).get('/api/v1/leaves');
    expect(unauth.status).toBe(401);

    const badLogin = await request(app).post('/api/v1/auth/login').send({
      email: 'aravind.it@jeppiaarinstitute.org',
      password: 'wrong-password',
    });
    expect(badLogin.status).toBe(401);
    expect(badLogin.body.error.code).toBe('INVALID_CREDENTIALS');
  });

  it('enforces multi-step Leave/OD approval workflow (STUDENT -> HOD -> ADMIN)', async () => {
    const app = createApp();
    const studentToken = await loginAs(app, 'aravind.it@jeppiaarinstitute.org');
    const hodCseToken = await loginAs(app, 'hod.cse@jeppiaarinstitute.org');
    const hodItToken = await loginAs(app, 'hod.it@jeppiaarinstitute.org');
    const adminToken = await loginAs(app, 'admin@jeppiaarinstitute.org');

    // 1. Student submits On-Duty (OD) request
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

    // 2. Student cannot approve their own leave
    const studentApprove = await request(app)
      .patch(`/api/v1/leaves/${leaveId}/review`)
      .set('Authorization', `Bearer ${studentToken}`)
      .send({ decision: 'APPROVED' });
    expect(studentApprove.status).toBe(403);

    // 3. Admin cannot skip HOD stage
    const adminEarlyApprove = await request(app)
      .patch(`/api/v1/leaves/${leaveId}/review`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ decision: 'APPROVED' });
    expect(adminEarlyApprove.status).toBe(403);
    expect(adminEarlyApprove.body.error.code).toBe('HOD_STAGE_REQUIRED');

    // 4. Wrong department HOD cannot approve IT student request
    const wrongHodApprove = await request(app)
      .patch(`/api/v1/leaves/${leaveId}/review`)
      .set('Authorization', `Bearer ${hodCseToken}`)
      .send({ decision: 'APPROVED' });
    expect(wrongHodApprove.status).toBe(403);
    expect(wrongHodApprove.body.error.code).toBe('DEPARTMENT_MISMATCH');

    // 5. IT HOD approves -> moves to PENDING_ADMIN
    const hodApprove = await request(app)
      .patch(`/api/v1/leaves/${leaveId}/review`)
      .set('Authorization', `Bearer ${hodItToken}`)
      .send({ decision: 'APPROVED', remarks: 'Recommended by IT HOD' });
    expect(hodApprove.status).toBe(200);
    expect(hodApprove.body.data.status).toBe('PENDING_ADMIN');

    // 6. Admin gives final approval -> APPROVED
    const adminApprove = await request(app)
      .patch(`/api/v1/leaves/${leaveId}/review`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ decision: 'APPROVED', remarks: 'OD sanctioned' });
    expect(adminApprove.status).toBe(200);
    expect(adminApprove.body.data.status).toBe('APPROVED');
  });

  it('enforces JIT campus 300m geo-fence on attendance check-in', async () => {
    const app = createApp();
    const studentToken = await loginAs(app, 'aravind.it@jeppiaarinstitute.org');

    // Inside campus (exact campus coords)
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

    // Outside campus (~2km away)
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
    const app = createApp();
    const studentToken = await loginAs(app, 'aravind.it@jeppiaarinstitute.org');
    const hodItToken = await loginAs(app, 'hod.it@jeppiaarinstitute.org');

    // Student creates ticket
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

    // Student cannot mark ticket RESOLVED
    const studentResolve = await request(app)
      .patch(`/api/v1/helpdesk/${ticketId}/status`)
      .set('Authorization', `Bearer ${studentToken}`)
      .send({ status: 'RESOLVED' });
    expect(studentResolve.status).toBe(403);

    // HOD can mark ticket IN_PROGRESS and add comment
    const hodResolve = await request(app)
      .patch(`/api/v1/helpdesk/${ticketId}/status`)
      .set('Authorization', `Bearer ${hodItToken}`)
      .send({ status: 'IN_PROGRESS', assignedTo: 'IT Dept Office' });
    expect(hodResolve.status).toBe(200);
    expect(hodResolve.body.data.status).toBe('IN_PROGRESS');

    // Student cannot publish circular
    const studentCircular = await request(app)
      .post('/api/v1/circulars')
      .set('Authorization', `Bearer ${studentToken}`)
      .send({
        title: 'Unauthorized Notice',
        content: 'Should be rejected by RBAC middleware.',
        department: 'IT',
      });
    expect(studentCircular.status).toBe(403);

    // HOD can publish circular for own department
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

    // Filter circulars by IT department returns IT + ALL circulars
    const listIt = await request(app)
      .get('/api/v1/circulars?department=IT')
      .set('Authorization', `Bearer ${studentToken}`);
    expect(listIt.status).toBe(200);
    expect(
      listIt.body.data.every((c: { department: string }) => c.department === 'IT' || c.department === 'ALL')
    ).toBe(true);
  });
});
