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
<html><head><title> - PERSONAL DETAILS</title></head><body>
  <div class="jumbotron">PROFILE</div>
  <table>
    <tr><td>Roll No</td><td class="horizontal_gap1"></td><td>22IT042</td></tr>
    <tr></tr>
    <tr><td>Name</td><td class="horizontal_gap1"></td><td>Karthikeyan R</td></tr>
    <tr><td>Admission No.</td><td class="horizontal_gap1"></td><td></td></tr>
    <tr><td>Register No.</td><td class="horizontal_gap1"></td><td>210622205042</td></tr>
    <tr><td>Batch</td><td class="horizontal_gap1"></td><td>2022-2026</td></tr>
    <tr><td>Semester</td><td class="horizontal_gap1"></td><td>SEM IV</td></tr>
    <tr><td>Department</td><td class="horizontal_gap1"></td><td>Information Technology</td></tr>
    <tr><td>Student Mobile No</td><td class="horizontal_gap1"></td><td></td></tr>
    <tr><td>Father Name</td><td class="horizontal_gap1"></td><td>Ramesh</td></tr>
    <tr><td>Father Mobile No</td><td class="horizontal_gap1"></td><td>7305548814</td></tr>
  </table>
</body></html>`;

const MOCK_ATTENDANCE_PHP_HTML = `
<html><head><title> - ATTENDANCE</title></head><body>
  <div id="div_attendance">
    <table class="display_font"><tr><td>
      <table><tr><td><select><option value="1">SEM IV</option></select></td></tr></table>
      <div id="show_1_attdtl" class="aa">
        <table class="display_font">
          <tr><td>MONTH</td><td>D</td><td>A</td><td>P</td></tr>
          <tr><td>NOV</td><td>10</td><td>2</td><td>8</td></tr>
          <tr><td>DEC</td><td>9</td><td>1</td><td>8</td></tr>
          <tr><td>TOT</td><td>19</td><td>3</td><td>16</td></tr>
          <tr><td>PERC</td><td>100</td><td>15.79</td><td>84.21</td></tr>
        </table>
      </div>
      <div id="show_2_attdtl" class="aa">
        <table class="display_font">
          <tr><td>MONTH</td><td>D</td><td>A</td><td>P</td></tr>
          <tr><td>JUN</td><td>70</td><td>2</td><td>68</td></tr>
          <tr><td>TOT</td><td>70</td><td>2</td><td>68</td></tr>
          <tr><td>PERC</td><td>100</td><td>2.86</td><td>97.14</td></tr>
        </table>
      </div>
    </td></tr></table>
  </div>
</body></html>`;

const MOCK_CIA_HTML = `
<html><body>
  <div class="jumbotron">EXAM - CIA</div>
  <select onchange="show_int_exam(this.value);">
    <option value="1">SEM III</option>
    <option value="2">SEM II</option>
  </select>
  <div id="show_int_1_dtl">
    <table class="tbl_int">
      <tr><td>Course Code</td><td>Course Name</td><td>Internal Mark</td></tr>
      <tr><td>CCS356</td><td>Object Oriented Software Engineering</td><td>36</td></tr>
    </table>
    <table><tr><td>CIE I</td></tr></table>
    <table>
      <tr><td>Course Code</td><td>Course Name</td><td>Conducted Mark</td><td>Obtained Mark</td></tr>
      <tr><td>CCS356</td><td>Object Oriented Software Engineering</td><td>50</td><td>42</td></tr>
    </table>
  </div>
  <div id="show_int_2_dtl">
    <table class="tbl_int">
      <tr><td>Course Code</td><td>Course Name</td><td>Internal Mark</td></tr>
      <tr><td>CS3251</td><td>Programming in C</td><td>38</td></tr>
    </table>
  </div>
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
    // Live student portal always assigns STUDENT role regardless of roll prefix
    expect(okLogin.body.data.user.role).toBe('STUDENT');
    expect(okLogin.body.data.user.name).toBe('Karthikeyan R');
    expect(okLogin.body.data.user.department).toBe('IT');
    expect(okLogin.body.data.profile.registerNumber).toBe('210622205042');
    expect(okLogin.body.data.profile.semester).toBe(4);
    expect(okLogin.body.data.profile.batch).toBe('2022-2026');
    // Student Mobile No is blank so phone must stay null (never Father Mobile No)
    expect(okLogin.body.data.profile.phone).toBeNull();
    expect(okLogin.body.data.profile.rawFields['Father Mobile No']).toBe('7305548814');
    expect(okLogin.body.data.profile.rawFields['Course Code']).toBeUndefined();
    expect(okLogin.body.data.profile.rawFields['Attendance SEM IV']).toBe('16/19 (84.21%)');
    // Fields absent from personal.php strictly stay null
    expect(okLogin.body.data.profile.section).toBeNull();
    expect(okLogin.body.data.profile.mentorName).toBeNull();
    expect(okLogin.body.data.profile.officialEmail).toBeNull();

    const token = okLogin.body.data.token as string;
    const attRes = await request(app)
      .get('/api/v1/bridge/attendance')
      .set('Authorization', `Bearer ${token}`);
    expect(attRes.status).toBe(200);
    expect(attRes.body.data.overallTotal).toBe(19);
    expect(attRes.body.data.overallAttended).toBe(16);
    expect(attRes.body.data.overallPercentage).toBe(84.21);

    const ciaRes = await request(app)
      .get('/api/v1/bridge/cia')
      .set('Authorization', `Bearer ${token}`);
    expect(ciaRes.status).toBe(200);
    expect(ciaRes.body.data.semester).toBe(3);
    expect(ciaRes.body.data.subjects[0].subjectCode).toBe('CCS356');
    expect(ciaRes.body.data.subjects[0].totalScored).toBe(36);
    expect(ciaRes.body.data.subjects[0].assessments.some((a: { label: string }) => a.label === 'CIE I')).toBe(true);
    expect(ciaRes.body.data.semesterRecords).toHaveLength(2);
    expect(ciaRes.body.data.semesterRecords[1].semester).toBe(2);
    expect(ciaRes.body.data.semesterRecords[1].subjects[0].subjectCode).toBe('CS3251');

    const noticeRes = await request(app)
      .get('/api/v1/circulars')
      .set('Authorization', `Bearer ${token}`);
    expect(noticeRes.status).toBe(200);
    expect(noticeRes.body.data.some((c: { issuedBy: string }) => c.issuedBy === 'JIT COE OFFICE')).toBe(true);

    // Daily 09:00 AM sync settings and manual Settings refresh work without storing passwords
    const settingsRes = await request(app)
      .get('/api/v1/bridge/sync-settings')
      .set('Authorization', `Bearer ${token}`);
    expect(settingsRes.status).toBe(200);
    expect(settingsRes.body.data.autoSyncEnabled).toBe(true);
    expect(settingsRes.body.data.syncHour).toBe(9);
    expect(settingsRes.body.data.syncMinute).toBe(0);
    expect(settingsRes.body.data.hasActiveSession).toBe(true);

    const refreshRes = await request(app)
      .post('/api/v1/bridge/refresh')
      .set('Authorization', `Bearer ${token}`)
      .send({});
    expect(refreshRes.status).toBe(200);
    expect(refreshRes.body.data.syncedModules).toContain('attendance');

    const allValuesRes = await request(app)
      .get('/api/v1/bridge/all-values')
      .set('Authorization', `Bearer ${token}`);
    expect(allValuesRes.status).toBe(200);
    expect(allValuesRes.body.data.profile.fullName).toBe('Karthikeyan R');
    expect(allValuesRes.body.data.attendance.overallPercentage).toBe(84.21);
    expect(allValuesRes.body.data.cia.subjects).toHaveLength(1);
    expect(allValuesRes.body.data.circulars).toHaveLength(1);
  });

  it('never escalates roles on live studentlogin even with ADMIN-prefixed username', async () => {
    const fakeFetch: typeof fetch = async (input, init) => {
      const url = typeof input === 'string' ? input : input.toString();
      if (url.includes('login.php') && (!init?.method || init.method === 'GET')) {
        return new Response(MOCK_LOGIN_HTML, { status: 200 });
      }
      if (url === 'https://jitsriperumbudur.org/studentlogin/' && (!init?.method || init.method === 'GET')) {
        return new Response(MOCK_LOGIN_HTML, {
          status: 200,
          headers: { 'set-cookie': 'PHPSESSID=sess-admin-test; path=/' },
        });
      }
      if (url.includes('action=process') && init?.method === 'POST') {
        return new Response(MOCK_SHELL_HTML, { status: 200 });
      }
      if (url.endsWith('personal.php')) {
        return new Response(MOCK_PERSONAL_PHP_HTML, { status: 200 });
      }
      return new Response('<html></html>', { status: 200 });
    };

    const app = createApp({
      repos: createMemoryRepositories(),
      portalAuthMode: 'live',
      portalClient: new RovanPortalClient('https://jitsriperumbudur.org/studentlogin/', fakeFetch),
    });

    const res = await request(app).post('/api/v1/auth/login').send({
      rollNumber: 'ADMIN01',
      password: 'anypassword',
    });
    expect(res.status).toBe(200);
    expect(res.body.data.user.role).toBe('STUDENT');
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

  it('dynamically fetches older CIA semesters via show_int_exam AJAX when not pre-rendered in initial HTML', async () => {
    const initialCiaOnlySem3 = `
      <html><body>
        <script>
          function show_int_exam(val) {
            xmlhttp.open("GET", "ajax_cia_marks.php?sem=" + val, true);
          }
        </script>
        <select onchange="show_int_exam(this.value);">
          <option value="1">SEM III</option>
          <option value="2">SEM II</option>
          <option value="3">SEM I</option>
        </select>
        <div id="show_int_1_dtl">
          <table class="tbl_int">
            <tr><td>Course Code</td><td>Course Name</td><td>Internal Mark</td></tr>
            <tr><td>CCS356</td><td>OOSE</td><td>36</td></tr>
          </table>
        </div>
      </body></html>`;

    const ajaxSem2 = `
      <table class="tbl_int">
        <tr><td>Course Code</td><td>Course Name</td><td>Internal Mark</td></tr>
        <tr><td>CS3251</td><td>Programming in C</td><td>39</td></tr>
      </table>`;

    const ajaxSem1 = `
      <table class="tbl_int">
        <tr><td>Course Code</td><td>Course Name</td><td>Internal Mark</td></tr>
        <tr><td>MA3151</td><td>Matrices and Calculus</td><td>35</td></tr>
      </table>`;

    const fakeFetch: typeof fetch = async (input, init) => {
      const url = typeof input === 'string' ? input : input.toString();
      if (url === 'https://jitsriperumbudur.org/studentlogin/' && (!init?.method || init.method === 'GET')) {
        return new Response(MOCK_LOGIN_HTML, {
          status: 200,
          headers: { 'set-cookie': 'PHPSESSID=sess-ajax; path=/' },
        });
      }
      if (url.includes('action=process') && init?.method === 'POST') {
        return new Response(MOCK_SHELL_HTML, { status: 200 });
      }
      if (url.endsWith('personal.php')) {
        return new Response(MOCK_PERSONAL_PHP_HTML, { status: 200 });
      }
      if (url.includes('type=CA')) {
        return new Response(initialCiaOnlySem3, { status: 200 });
      }
      if (url.includes('ajax_cia_marks.php?sem=2')) {
        return new Response(ajaxSem2, { status: 200 });
      }
      if (url.includes('ajax_cia_marks.php?sem=3')) {
        return new Response(ajaxSem1, { status: 200 });
      }
      return new Response('<html></html>', { status: 200 });
    };

    const client = new RovanPortalClient('https://jitsriperumbudur.org/studentlogin/', fakeFetch);
    const result = await client.authenticateAndFetchProfile('22IT042', 'realpass', 'usr-ajax');
    expect(result.payload.cia?.semesterRecords?.map((r) => r.semester)).toEqual([3, 2, 1]);
    expect(result.payload.cia?.semesterRecords?.[1]?.subjects[0]?.subjectCode).toBe('CS3251');
    expect(result.payload.cia?.semesterRecords?.[2]?.subjects[0]?.subjectCode).toBe('MA3151');
  });
});
