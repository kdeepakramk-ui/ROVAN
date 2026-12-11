import {
  AttendanceRecord,
  DEPARTMENTS,
  Department,
  PortalSyncPayload,
  StudentProfile,
  SubjectAttendance,
  User,
} from '@jit-campus/shared';

export interface PortalCollectResult {
  payload: PortalSyncPayload;
  foundSubjects: number;
  isLoginPage: boolean;
  host: string;
}

function normalizeText(value: string | null | undefined): string {
  return (value ?? '').replace(/\s+/g, ' ').trim();
}

function getAccessibleDocuments(): Document[] {
  const docs: Document[] = [document];
  const frames = Array.from(document.querySelectorAll('iframe, frame'));
  for (const frame of frames) {
    try {
      const frameDoc =
        (frame as HTMLIFrameElement).contentDocument ??
        (frame as HTMLFrameElement).contentDocument;
      if (frameDoc) docs.push(frameDoc);
    } catch {
      // Cross-origin frame ignored
    }
  }
  return docs;
}

function parseRomanOrIntSemester(raw: string | null): number | null {
  if (!raw) return null;
  const upper = raw.trim().toUpperCase();
  const map: Record<string, number> = {
    VIII: 8,
    VII: 7,
    VI: 6,
    V: 5,
    IV: 4,
    III: 3,
    II: 2,
    I: 1,
  };
  for (const [roman, num] of Object.entries(map)) {
    if (new RegExp(`\\b${roman}\\b`).test(upper)) return num;
  }
  const digits = Number.parseInt(upper.replace(/\D/g, ''), 10);
  return Number.isFinite(digits) && digits >= 1 && digits <= 8 ? digits : null;
}

function detectDepartment(text: string): Department | null {
  const upper = text.toUpperCase();
  for (const dept of DEPARTMENTS) {
    if (upper.includes(dept)) return dept;
  }
  if (upper.includes('INFORMATION TECHNOLOGY')) return 'IT';
  if (upper.includes('COMPUTER SCIENCE AND BUSINESS')) return 'CSBS';
  if (upper.includes('COMPUTER SCIENCE')) return 'CSE';
  if (upper.includes('ARTIFICIAL INTELLIGENCE')) return 'AI&DS';
  if (upper.includes('ELECTRONICS')) return 'ECE';
  if (upper.includes('MECHANICAL')) return 'MECH';
  if (upper.includes('SCIENCE AND HUMANITIES')) return 'S&H';
  if (upper.includes('MANAGEMENT') || upper.includes('MBA')) return 'MBA';
  return null;
}

function extractRawTableFields(docs: Document[]): Record<string, string> {
  const fields: Record<string, string> = {};
  for (const doc of docs) {
    const rows = Array.from(doc.querySelectorAll('table tr'));
    for (const row of rows) {
      const cells = Array.from(row.querySelectorAll('th, td')).map((c) =>
        normalizeText(c.textContent)
      );
      let key = '';
      let val = '';
      if (cells.length === 2) {
        key = (cells[0] ?? '').replace(/[:\-*]+$/g, '').trim();
        val = (cells[1] ?? '').trim();
      } else if (cells.length === 3 && (cells[1] === '' || cells[1] === ':')) {
        key = (cells[0] ?? '').replace(/[:\-*]+$/g, '').trim();
        val = (cells[2] ?? '').trim();
      }
      if (key.length > 1 && key.length <= 45 && val.length > 0 && val.length <= 120) {
        fields[key] = val;
      }
    }
  }
  return fields;
}

function findField(rawFields: Record<string, string>, labels: string[]): string | null {
  for (const label of labels) {
    const target = label.toLowerCase().replace(/\./g, '').trim();
    for (const [k, v] of Object.entries(rawFields)) {
      const normalizedKey = k.toLowerCase().replace(/\./g, '').trim();
      if (normalizedKey === target || normalizedKey.includes(target)) {
        return v;
      }
    }
  }
  return null;
}

function collectAttendanceFromDocs(docs: Document[], user: User): AttendanceRecord | undefined {
  for (const doc of docs) {
    const scope = doc.querySelector('#show_1_attdtl') ?? doc;
    const tables = Array.from(scope.querySelectorAll('table'));

    for (const table of tables) {
      const rows = Array.from(table.querySelectorAll('tr'));
      let isRovanMonthly = false;
      const subjects: SubjectAttendance[] = [];
      let totalDelivered: number | null = null;
      let totalPresent: number | null = null;
      let totalPerc: number | null = null;

      for (const row of rows) {
        const cells = Array.from(row.querySelectorAll('th, td')).map((c) =>
          normalizeText(c.textContent)
        );
        if (cells.length === 0) continue;
        const upper = cells.map((c) => c.toUpperCase());

        if (!isRovanMonthly && upper[0] === 'MONTH' && upper.includes('D') && upper.includes('P')) {
          isRovanMonthly = true;
          continue;
        }

        if (isRovanMonthly && cells.length >= 4) {
          const label = (cells[0] ?? '').toUpperCase();
          const d = Number.parseFloat(cells[1] ?? '');
          const p = Number.parseFloat(cells[3] ?? '');

          if (label === 'TOT' && Number.isFinite(d) && Number.isFinite(p)) {
            totalDelivered = Math.round(d);
            totalPresent = Math.round(p);
            continue;
          }
          if (label === 'PERC') {
            const pCell = Number.parseFloat((cells[3] ?? '').replace('%', ''));
            if (Number.isFinite(pCell)) {
              totalPerc = pCell;
            } else {
              const numericCols = cells
                .slice(1)
                .map((c) => Number.parseFloat(c.replace('%', '')))
                .filter((n) => Number.isFinite(n));
              const lastNum = numericCols[numericCols.length - 1];
              if (lastNum !== undefined) totalPerc = lastNum;
            }
            continue;
          }
          if (Number.isFinite(d) && Number.isFinite(p) && d > 0) {
            subjects.push({
              subjectCode: label,
              subjectName: 'Monthly Attendance',
              facultyName: '',
              attendedClasses: Math.round(p),
              totalClasses: Math.round(d),
              percentage: Math.round((p / d) * 10000) / 100,
            });
          }
        }
      }

      if (subjects.length > 0 || (totalDelivered !== null && totalPresent !== null)) {
        const overallAttended =
          totalPresent ?? subjects.reduce((sum, s) => sum + s.attendedClasses, 0);
        const overallTotal =
          totalDelivered ?? subjects.reduce((sum, s) => sum + s.totalClasses, 0);
        const overallPercentage =
          totalPerc ??
          (overallTotal > 0 ? Math.round((overallAttended / overallTotal) * 10000) / 100 : 0);

        return {
          userId: user.id,
          registerNumber: user.registerNumber ?? null,
          semester: null,
          overallAttended,
          overallTotal,
          overallPercentage,
          odHoursCredited: 0,
          lastSyncedAt: new Date().toISOString(),
          subjects,
        };
      }
    }
  }
  return undefined;
}

/**
 * Inspects the currently open authenticated ROVAN IMS page (including iframe#forms)
 * and extracts real values (returns null for any missing field).
 */
export function collectPortalDataFromDom(user: User): PortalCollectResult {
  const host = window.location.hostname || 'localhost';
  const passwordInputs = document.querySelectorAll('input[type="password"]');
  const isLoginPage = passwordInputs.length > 0;

  const docs = getAccessibleDocuments();
  const rawFields = extractRawTableFields(docs);
  const combinedText = docs.map((d) => d.body?.innerText ?? '').join('\n');

  const detectedName = findField(rawFields, ['Student Name', 'Name']);
  const detectedRoll = findField(rawFields, ['Roll No']) ?? user.rollNumber;
  const detectedReg = findField(rawFields, ['Register No.', 'Register No', 'Reg No']);
  const deptRaw = findField(rawFields, ['Department', 'Programme', 'Branch']);
  const detectedDept = deptRaw ? detectDepartment(deptRaw) : detectDepartment(combinedText);
  const semester = parseRomanOrIntSemester(findField(rawFields, ['Semester', 'Sem']));
  const emailRaw = findField(rawFields, ['Email', 'E-Mail', 'Mail ID']);
  const officialEmail = emailRaw && emailRaw.includes('@') ? emailRaw : null;

  let hostelOrDayScholar: 'HOSTELLER' | 'DAY_SCHOLAR' | null = null;
  const lower = combinedText.toLowerCase();
  if (lower.includes('hosteller')) {
    hostelOrDayScholar = 'HOSTELLER';
  } else if (lower.includes('day scholar') || lower.includes('dayscholar')) {
    hostelOrDayScholar = 'DAY_SCHOLAR';
  }

  const profile: StudentProfile = {
    userId: user.id,
    registerNumber: detectedReg,
    rollNumber: detectedRoll,
    fullName: detectedName,
    department: detectedDept,
    batch: findField(rawFields, ['Batch', 'Academic Year']),
    regulation: findField(rawFields, ['Regulation']),
    semester,
    section: findField(rawFields, ['Section', 'Sec']),
    mentorName: findField(rawFields, ['Mentor', 'Faculty Advisor']),
    hostelOrDayScholar,
    busRoute: findField(rawFields, ['Bus Route', 'Route']),
    officialEmail,
    phone: findField(rawFields, ['Student Mobile No', 'Mobile', 'Phone']),
    sourceUrl: window.location.href,
    rawFields: Object.keys(rawFields).length > 0 ? rawFields : undefined,
  };

  const attendance = collectAttendanceFromDocs(docs, user);

  return {
    payload: {
      sourceUrl: window.location.href,
      profile,
      attendance,
    },
    foundSubjects: attendance?.subjects.length ?? 0,
    isLoginPage,
    host,
  };
}
