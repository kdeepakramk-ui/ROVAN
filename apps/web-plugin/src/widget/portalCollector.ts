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

function extractLabeledField(docText: string, labels: string[]): string | null {
  for (const label of labels) {
    const regex = new RegExp(`(?:^|\\n)\\s*${label}\\s*[:\\-]\\s*([^\\n\\r|]+)`, 'i');
    const match = docText.match(regex);
    if (match?.[1]) {
      const cleaned = normalizeText(match[1]);
      if (cleaned.length > 0 && cleaned.length < 100) {
        return cleaned;
      }
    }
  }
  return null;
}

function extractRawTableFields(): Record<string, string> {
  const fields: Record<string, string> = {};
  const rows = Array.from(document.querySelectorAll('table tr'));
  for (const row of rows) {
    const cells = Array.from(row.querySelectorAll('th, td')).map((c) =>
      normalizeText(c.textContent)
    );
    if (cells.length === 2) {
      const key = (cells[0] ?? '').replace(/[:\-*]+$/g, '').trim();
      const val = (cells[1] ?? '').trim();
      if (key.length > 1 && key.length <= 45 && val.length > 0 && val.length <= 120) {
        fields[key] = val;
      }
    }
  }
  return fields;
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

/**
 * Inspects the currently open authenticated portal DOM and extracts only real
 * rendered values (returns null for any field not present in the DOM).
 */
export function collectPortalDataFromDom(user: User): PortalCollectResult {
  const host = window.location.hostname || 'localhost';
  const passwordInputs = document.querySelectorAll('input[type="password"]');
  const isLoginPage = passwordInputs.length > 0;

  const bodyText = document.body?.innerText ?? '';
  const rawFields = extractRawTableFields();

  const detectedName = extractLabeledField(bodyText, ['Student Name', 'Candidate Name', 'Name']);
  const detectedRoll =
    extractLabeledField(bodyText, ['Roll No', 'Roll Number']) ?? user.rollNumber;
  const detectedReg = extractLabeledField(bodyText, [
    'Register No',
    'Reg No',
    'Registration Number',
  ]);
  const detectedDept = detectDepartment(bodyText);
  const semRaw = extractLabeledField(bodyText, ['Semester', 'Sem']);
  const parsedSem = semRaw ? Number.parseInt(semRaw.replace(/\D/g, ''), 10) : NaN;
  const semester =
    Number.isFinite(parsedSem) && parsedSem >= 1 && parsedSem <= 8 ? parsedSem : null;

  const emailRaw = extractLabeledField(bodyText, ['Email', 'E-Mail', 'Mail ID']);
  const officialEmail = emailRaw && emailRaw.includes('@') ? emailRaw : null;

  let hostelOrDayScholar: 'HOSTELLER' | 'DAY_SCHOLAR' | null = null;
  const lower = bodyText.toLowerCase();
  if (lower.includes('hosteller') || lower.includes('hostel')) {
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
    batch: extractLabeledField(bodyText, ['Batch', 'Academic Year']),
    regulation: extractLabeledField(bodyText, ['Regulation']),
    semester,
    section: extractLabeledField(bodyText, ['Section', 'Sec']),
    mentorName: extractLabeledField(bodyText, ['Mentor', 'Faculty Advisor', 'Class Advisor']),
    hostelOrDayScholar,
    busRoute: extractLabeledField(bodyText, ['Bus Route', 'Route']),
    officialEmail,
    phone: extractLabeledField(bodyText, ['Mobile', 'Phone', 'Contact No']),
    sourceUrl: window.location.href,
    rawFields: Object.keys(rawFields).length > 0 ? rawFields : undefined,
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
