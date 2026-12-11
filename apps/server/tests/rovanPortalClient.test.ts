import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { RovanPortalClient } from '../src/adapters/RovanPortalClient';
import { createApp } from '../src/app';
import { createMemoryRepositories } from '../src/repositories/memory/MemoryRepositories';

const MOCK_LOGIN_HTML = `
<html><body>
  <form name="frmLogin" method="POST" action="">
    <input type="hidden" name="act" id="act" value="">
    <input type="hidden" name="assign_value" id="assign_value" value="N">
    <input type="hidden" id="continue" name="continue" value="/studentlogin/">
    <input type="hidden" id="captcha_security" name="captcha_security" value="N">
    <input type="text" id="user_name" name="user_name">
    <input type="password" id="pass_word" name="pass_word">
  </form>
</body></html>`;

const MOCK_DASHBOARD_HTML = `
<html><body>
  <nav>
    <a href="profile.php">Student Profile</a>
    <a href="attendance.php">Attendance</a>
  </nav>
  <div>Welcome, Student Dashboard</div>
</body></html>`;

const MOCK_PROFILE_HTML = `
<html><body>
  <table>
    <tr><td>Student Name</td><td>Karthikeyan R</td></tr>
    <tr><td>Register No</td><td>210622205042</td></tr>
    <tr><td>Department</td><td>Information Technology</td></tr>
    <tr><td>Semester</td><td>6</td></tr>
    <tr><td>Mentor</td><td>Dr. Revathi S</td></tr>
  </table>
</body></html>`;

const MOCK_ATTENDANCE_HTML = `
<html><body>
  <table>
    <tr><th>Subject Code</th><th>Subject Name</th><th>Attended</th><th>Total</th></tr>
    <tr><td>CCS356</td><td>OOSE</td><td>36</td><td>40</td></tr>
  </table>
</body></html>`;

describe('RovanPortalClient (jitsriperumbudur.org/studentlogin/ integration)', () => {
  it('authenticates on studentlogin, fetches profile first, and hydrates /api/v1/bridge/profile', async () => {
    const fakeFetch: typeof fetch = async (input, init) => {
      const url = typeof input === 'string' ? input : input.toString();

      if (url === 'https://jitsriperumbudur.org/studentlogin/' && (!init?.method || init.method === 'GET')) {
        return new Response(MOCK_LOGIN_HTML, {
          status: 200,
          headers: { 'set-cookie': 'PHPSESSID=sess-123; path=/' },
        });
      }

      if (url.includes('?action=process') && init?.method === 'POST') {
        const body = String(init.body ?? '');
        if (body.includes('user_name=22IT042') && body.includes('pass_word=realpass')) {
          return new Response('', {
            status: 302,
            headers: { location: 'dashboard.php' },
          });
        }
        return new Response(MOCK_LOGIN_HTML, { status: 200 });
      }

      if (url.endsWith('dashboard.php')) {
        return new Response(MOCK_DASHBOARD_HTML, { status: 200 });
      }
      if (url.endsWith('profile.php')) {
        return new Response(MOCK_PROFILE_HTML, { status: 200 });
      }
      if (url.endsWith('attendance.php')) {
        return new Response(MOCK_ATTENDANCE_HTML, { status: 200 });
      }

      return new Response('Not Found', { status: 404 });
    };

    const portalClient = new RovanPortalClient(
      'https://jitsriperumbudur.org/studentlogin/',
      fakeFetch
    );
    const repos = createMemoryRepositories();
    const app = createApp({
      repos,
      portalAuthMode: 'live',
      portalClient,
    });

    // Wrong password rejected with 401
    const failLogin = await request(app).post('/api/v1/auth/login').send({
      rollNumber: '22IT042',
      password: 'wrongpass',
    });
    expect(failLogin.status).toBe(401);

    // Valid login fetches profile immediately from website
    const okLogin = await request(app).post('/api/v1/auth/login').send({
      rollNumber: '22IT042',
      password: 'realpass',
    });
    expect(okLogin.status).toBe(200);
    expect(okLogin.body.data.user.name).toBe('Karthikeyan R');
    expect(okLogin.body.data.user.department).toBe('IT');
    expect(okLogin.body.data.profile.registerNumber).toBe('210622205042');
    expect(okLogin.body.data.profile.mentorName).toBe('Dr. Revathi S');

    const token = okLogin.body.data.token as string;
    const profileRes = await request(app)
      .get('/api/v1/bridge/profile')
      .set('Authorization', `Bearer ${token}`);
    expect(profileRes.status).toBe(200);
    expect(profileRes.body.data.fullName).toBe('Karthikeyan R');
    expect(profileRes.body.data.section).toBeNull();
    expect(profileRes.body.data.batch).toBeNull();
    expect(profileRes.body.data.officialEmail).toBeNull();

    const attRes = await request(app)
      .get('/api/v1/bridge/attendance')
      .set('Authorization', `Bearer ${token}`);
    expect(attRes.status).toBe(200);
    expect(attRes.body.data.overallPercentage).toBe(90);
  });

  it('refuses with 403 PORTAL_CAPTCHA_REQUIRED when captcha_security is Y', async () => {
    const captchaHtml = MOCK_LOGIN_HTML.replace('value="N"', 'value="Y"').replace(
      'id="captcha_security" name="captcha_security" value="N"',
      'id="captcha_security" name="captcha_security" value="Y"'
    );

    const fakeFetch: typeof fetch = async () =>
      new Response(captchaHtml, { status: 200 });

    const portalClient = new RovanPortalClient(
      'https://jitsriperumbudur.org/studentlogin/',
      fakeFetch
    );
    const app = createApp({
      repos: createMemoryRepositories(),
      portalAuthMode: 'live',
      portalClient,
    });

    const res = await request(app).post('/api/v1/auth/login').send({
      rollNumber: '22IT042',
      password: 'anypassword',
    });
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('PORTAL_CAPTCHA_REQUIRED');
  });
});
