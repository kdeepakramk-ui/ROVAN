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

function detectDepartment(text: string, fallback: Department): Department {
  const upper = text.toUpperCase();
  for (const dept of DEPARTMENTS) {
    if (upper.includes(dept)) return dept;
  }
  if (upper.includes('INFORMATION TECHNOLOGY')) return 'IT';
  if (upper.includes('COMPUTER SCIENCE')) return 'CSE';
  if (upper.includes('ARTIFICIAL INTELLIGENCE')) return 'AI&DS';
  if (upper.includes('ELECTRONICS')) return 'ECE';
  if (upper.includes('MECHANICAL')) return 'MECH';
  return fallback;
}

function extractLabeledField(docText: string, labels: string[]): string | undefined {
  for (const label of labels) {
    const regex = new RegExp(`${label}\\s*[:\\-]\\s*([^\\n\\r|]+)`, 'i');
    const match = docText.match(regex);
    if (match?.[1]) {
      const cleaned = normalizeText(match[1]);
      if (cleaned.length > 0 && cleaned.length < 80) {
        return cleaned;
      }
    }
  }
  return undefined;
}

function collectAttendanceFromTables(user: User): AttendanceRecord | undefined {
  const tables = Array.from(document.querySelectorAll('table'));
  const subjects: SubjectAttendance[] = [];

  for (const table of tables) {
    const headers = Array.from(table.querySelectorAll('th')).map((th) =>
      normalizeText(th.textContent).toLowerCase()
    );
    const hasAttendanceHeaders =
      headers.some((h) => h.includes('subject') || h.includes('course')) &&
      headers.some(
        (h) =>
          h.includes('attend') ||
          h.includes('present') ||
          h.includes('total') ||
          h.includes('%') ||
          h.includes('percentage')
      );

    if (!hasAttendanceHeaders) continue;

    const rows = Array.from(table.querySelectorAll('tbody tr, tr')).slice(headers.length ? 0 : 1);
    for (const row of rows) {
      const cells = Array.from(row.querySelectorAll('td')).map((td) =>
        normalizeText(td.textContent)
      );
      if (cells.length < 3) continue;

      const numericCells = cells
        .map((c) => Number.parseFloat(c.replace('%', '')))
        .filter((n) => Number.isFinite(n));

      if (numericCells.length < 2) continue;

      const subjectCode = cells[0] ?? 'SUB';
      const subjectName = cells[1] ?? subjectCode;
      const attended = Math.max(0, Math.round(numericCells[0] ?? 0));
      const total = Math.max(attended, Math.round(numericCells[1] ?? 0));
      const pct =
        total > 0
          ? Math.round((attended / total) * 10000) / 100
          : Math.min(100, Math.max(0, numericCells[numericCells.length - 1] ?? 0));

      if (total > 0 || pct > 0) {
        subjects.push({
          subjectCode,
          subjectName,
          facultyName: '',
          attendedClasses: attended,
          totalClasses: total,
          percentage: pct,
        });
      }
    }
  }

  if (subjects.length === 0) return undefined;

  const overallAttended = subjects.reduce((sum, s) => sum + s.attendedClasses, 0);
  const overallTotal = subjects.reduce((sum, s) => sum + s.totalClasses, 0);
  const overallPercentage =
    overallTotal > 0 ? Math.round((overallAttended / overallTotal) * 10000) / 100 : 0;

  return {
    userId: user.id,
    registerNumber: user.registerNumber ?? user.rollNumber,
    semester: 1,
    overallAttended,
    overallTotal,
    overallPercentage,
    odHoursCredited: 0,
    lastSyncedAt: new Date().toISOString(),
    subjects,
  };
}

/**
 * Inspects the currently open authenticated page (e.g. jitsriperumbudur.org/studentlogin/)
 * and extracts real student profile & attendance tables rendered in the DOM.
 */
export function collectPortalDataFromDom(user: User): PortalCollectResult {
  const host = window.location.hostname || 'localhost';
  const passwordInputs = document.querySelectorAll('input[type="password"]');
  const isLoginPage = passwordInputs.length > 0;

  const bodyText = document.body?.innerText ?? '';
  const detectedName = extractLabeledField(bodyText, ['Student Name', 'Name']) ?? user.name;
  const detectedRoll =
    extractLabeledField(bodyText, ['Roll No', 'Roll Number']) ?? user.rollNumber;
  const detectedReg =
    extractLabeledField(bodyText, ['Register No', 'Reg No', 'Registration Number']) ??
    user.registerNumber ??
    detectedRoll;
  const detectedDept = detectDepartment(bodyText, user.department);
  const semRaw = extractLabeledField(bodyText, ['Semester', 'Sem']);
  const parsedSem = semRaw ? Number.parseInt(semRaw, 10) : 1;
  const semester = Number.isFinite(parsedSem) && parsedSem >= 1 && parsedSem <= 8 ? parsedSem : 1;

  const profile: StudentProfile = {
    userId: user.id,
    registerNumber: detectedReg,
    rollNumber: detectedRoll,
    fullName: detectedName,
    department: detectedDept,
    batch: extractLabeledField(bodyText, ['Batch']) ?? '',
    regulation: extractLabeledField(bodyText, ['Regulation']) ?? '',
    semester,
    section: extractLabeledField(bodyText, ['Section', 'Sec']) ?? '',
    mentorName: extractLabeledField(bodyText, ['Mentor', 'Advisor']) ?? '',
    hostelOrDayScholar: bodyText.toLowerCase().includes('hostel') ? 'HOSTELLER' : 'DAY_SCHOLAR',
    officialEmail: user.email ?? `${detectedRoll.toLowerCase()}@jitsriperumbudur.org`,
    phone: extractLabeledField(bodyText, ['Mobile', 'Phone']) ?? '',
  };

  const attendance = collectAttendanceFromTables(user);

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
