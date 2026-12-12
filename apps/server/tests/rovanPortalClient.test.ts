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

const MOCK_SHELL_HTML = `
<html><body>
  <iframe id="forms" name="forms" src="home.php"></iframe>
</body></html>`;

const MOCK_PERSONAL_PHP_HTML = `
<html><body>
  <div class="jumbotron">PROFILE</div>
  <table>
    <tr><td>Roll No</td><td class="horizontal_gap1"></td><td>22IT042</td></tr>
    <tr></tr>
    <tr><td>Name</td><td class="horizontal_gap1"></td><td>Karthikeyan R</td></tr>
    <tr><td>Admission No.</td><td class="horizontal_gap1"></td><td>JIT22-042</td></tr>
    <tr><td>Register No.</td><td class="horizontal_gap1"></td><td>210622205042</td></tr>
    <tr><td>Batch</td><td class="horizontal_gap1"></td><td>2022-2026</td></tr>
    <tr><td>Semester</td><td class="horizontal_gap1"></td><td>IV</td></tr>
    <tr><td>Department</td><td class="horizontal_gap1"></td><td>B.Tech Information Technology</td></tr>
    <tr><td>Student Mobile No</td><td class="horizontal_gap1"></td><td>9876543210</td></tr>
  </table>
</body></html>`;

const MOCK_ATTENDANCE_PHP_HTML = `
<html><body>
  <div id="div_attendance">
    <table class="display_font"><tr><td>
      <table><tr><td><select><option value="1">SEM IV</option></select></td></tr></table>
      <div id="show_1_attdtl" class="aa">
        <table class="display_font">
          <tr><td>MONTH</td><td>D</td><td>A</td><td>P</td></tr>
          <tr><td>NOV</td><td>20</td><td>2</td><td>18</td></tr>
          <tr><td>DEC</td><td>20</td><td>2</td><td>18</td></tr>
          <tr><td>TOT</td><td>40</td><td>4</td><td>36</td></tr>
          <tr><td>PERC</td><td>100</td><td>10.00</td><td>90.00</td></tr>
        </table>
      </div>
    </td></tr></table>
  </div>
</body></html>`;

const MOCK_CIA_HTML = `
<html><body>
  <div class="jumbotron">EXAM - CIA</div>
  <table class="tbl_int">
    <tr><td>Course Code</td><td>Course Name</td><td>Internal Mark</td></tr>
    <tr><td>CCS356</td><td>Object Oriented Software Engineering</td><td>36</td></tr>
  </table>
</body></html>`;

const MOCK_NOTICE_BOARD_HTML = `
<html><body>
  <div class="jumbotron">NOTICE BOARD</div>
  <form id="frmSOReg"><div id="width">
    <div id="1" style="background-color:#F6F7F8;">
      <div>10 - Dec - 2026</div>
      <div>End semester practical exam schedule published</div>
      <div><b>JIT COE OFFICE</b></div>
    </div>
  </div></form>
</body></html>`;

describe('RovanPortalClient (jitsriperumbudur.org/studentlogin/ ROVAN IMS integration)', () => {
  it('authenticates on login.php, fetches personal.php/attendance.php/CIA/notices, and returns null for absent fields', async () => {
    const fakeFetch: typeof fetch = async (input, init) => {
      const url = typeof input === 'string' ? input : input.toString();

      if (url === 'https://jitsriperumbudur.org/studentlogin/' && (!init?.method || init.method === 'GET')) {
        return new Response('', {
          status: 302,
          headers: {
            location: 'login.php?done=/studentlogin/',
            'set-cookie': 'PHPSESSID=sess-123; path=/',
          },
        });
      }

      if (url.includes('login.php') && (!init?.method || init.method === 'GET')) {
        return new Response(MOCK_LOGIN_HTML, { status: 200 });
      }

      if (url.includes('action=process') && init?.method === 'POST') {
        expect(url).toContain('done=%2Fstudentlogin%2F');
        const body = String(init.body ?? '');
        if (body.includes('user_name=22IT042') && body.includes('pass_word=realpass')) {
          return new Response(MOCK_SHELL_HTML, { status: 200 });
        }
        return new Response(MOCK_LOGIN_HTML, { status: 200 });
      }

      if (url.endsWith('personal.php')) {
        return new Response(MOCK_PERSONAL_PHP_HTML, { status: 200 });
      }
      if (url.endsWith('attendance.php')) {
        return new Response(MOCK_ATTENDANCE_PHP_HTML, { status: 200 });
      }
      if (url.includes('type=CA')) {
        return new Response(MOCK_CIA_HTML, { status: 200 });
      }
      if (url.includes('type=ESA')) {
        return new Response('<html><body>No recent records</body></html>', { status: 200 });
      }
      if (url.endsWith('notice_board.php')) {
        return new Response(MOCK_NOTICE_BOARD_HTML, { status: 200 });
      }
      if (url.endsWith('view_exam_application.php')) {
        return new Response('<html><body>Please Contact College Office</body></html>', { status: 200 });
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

    const failLogin = await request(app).post('/api/v1/auth/login').send({
      rollNumber: '22IT042',
      password: 'wrongpass',
    });
    expect(failLogin.status).toBe(401);

    const okLogin = await request(app).post('/api/v1/auth/login').send({
      rollNumber: '22IT042',
      password: 'realpass',
    });
    expect(okLogin.status).toBe(200);
    expect(okLogin.body.data.user.name).toBe('Karthikeyan R');
    expect(okLogin.body.data.user.department).toBe('IT');
    expect(okLogin.body.data.profile.registerNumber).toBe('210622205042');
    expect(okLogin.body.data.profile.semester).toBe(4);
    expect(okLogin.body.data.profile.batch).toBe('2022-2026');
    expect(okLogin.body.data.profile.phone).toBe('9876543210');
    expect(okLogin.body.data.profile.rawFields['Admission No.']).toBe('JIT22-042');
    // Fields absent from personal.php strictly stay null
    expect(okLogin.body.data.profile.section).toBeNull();
    expect(okLogin.body.data.profile.mentorName).toBeNull();
    expect(okLogin.body.data.profile.officialEmail).toBeNull();

    const token = okLogin.body.data.token as string;
    const attRes = await request(app)
      .get('/api/v1/bridge/attendance')
      .set('Authorization', `Bearer ${token}`);
    expect(attRes.status).toBe(200);
    expect(attRes.body.data.overallTotal).toBe(40);
    expect(attRes.body.data.overallAttended).toBe(36);
    expect(attRes.body.data.overallPercentage).toBe(90);

    const ciaRes = await request(app)
      .get('/api/v1/bridge/cia')
      .set('Authorization', `Bearer ${token}`);
    expect(ciaRes.status).toBe(200);
    expect(ciaRes.body.data.subjects[0].subjectCode).toBe('CCS356');
    expect(ciaRes.body.data.subjects[0].totalScored).toBe(36);

    const noticeRes = await request(app)
      .get('/api/v1/circulars')
      .set('Authorization', `Bearer ${token}`);
    expect(noticeRes.status).toBe(200);
    expect(noticeRes.body.data.some((c: { issuedBy: string }) => c.issuedBy === 'JIT COE OFFICE')).toBe(true);

    // Subsequent null sync must never overwrite existing real profile fields
    const nullSync = await request(app)
      .post('/api/v1/bridge/sync')
      .set('Authorization', `Bearer ${token}`)
      .send({
        sourceUrl: 'http://localhost:5173/',
        profile: {
          userId: 'usr-1',
          registerNumber: null,
          rollNumber: '22IT042',
          fullName: null,
          department: null,
          batch: null,
          regulation: null,
          semester: null,
          section: null,
          mentorName: null,
          hostelOrDayScholar: null,
          officialEmail: null,
          phone: null,
        },
      });
    expect(nullSync.status).toBe(200);

    const allValuesRes = await request(app)
      .get('/api/v1/bridge/all-values')
      .set('Authorization', `Bearer ${token}`);
    expect(allValuesRes.status).toBe(200);
    expect(allValuesRes.body.data.profile.fullName).toBe('Karthikeyan R');
    expect(allValuesRes.body.data.attendance.overallPercentage).toBe(90);
    expect(allValuesRes.body.data.cia.subjects).toHaveLength(1);
    expect(allValuesRes.body.data.circulars).toHaveLength(1);
  });

  it('refuses with 403 PORTAL_CAPTCHA_REQUIRED when captcha_security is Y', async () => {
    const captchaHtml = MOCK_LOGIN_HTML.replace(
      'id="captcha_security" name="captcha_security" value="N"',
      'id="captcha_security" name="captcha_security" value="Y"'
    );

    const fakeFetch: typeof fetch = async () => new Response(captchaHtml, { status: 200 });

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
