import {
  AttendanceRecord,
  DEPARTMENTS,
  Department,
  PortalSyncPayload,
  StudentProfile,
  SubjectAttendance,
} from '@jit-campus/shared';

function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'");
}

export function stripHtmlTags(html: string): string {
  return decodeHtmlEntities(
    html
      .replace(/<script[\s\S]*?<\/script>/gi, ' ')
      .replace(/<style[\s\S]*?<\/style>/gi, ' ')
      .replace(/<br\s*\/?>/gi, '\n')
      .replace(/<\/(tr|p|div|li|h[1-6])>/gi, '\n')
      .replace(/<\/(td|th)>/gi, ' | ')
      .replace(/<[^>]+>/g, ' ')
  )
    .replace(/[ \t]+/g, ' ')
    .replace(/\n\s*\n+/g, '\n')
    .trim();
}

export function extractHiddenInputs(html: string): Record<string, string> {
  const result: Record<string, string> = {};
  const inputRegex = /<input\b[^>]*>/gi;
  let match: RegExpExecArray | null;

  while ((match = inputRegex.exec(html)) !== null) {
    const tag = match[0];
    const nameMatch = tag.match(/\bname\s*=\s*["']([^"']+)["']/i);
    if (!nameMatch?.[1]) continue;
    const typeMatch = tag.match(/\btype\s*=\s*["']([^"']+)["']/i);
    const inputType = (typeMatch?.[1] ?? 'text').toLowerCase();
    if (inputType !== 'hidden') continue;
    const valueMatch = tag.match(/\bvalue\s*=\s*["']([^"']*)["']/i);
    result[nameMatch[1]] = valueMatch?.[1] ?? '';
  }

  return result;
}

export function extractPortalLinks(html: string, baseUrl: string): Array<{ label: string; url: string }> {
  const links: Array<{ label: string; url: string }> = [];
  const seen = new Set<string>();
  const linkRegex = /<a\b[^>]*href\s*=\s*["']([^"'#]+)["'][^>]*>([\s\S]*?)<\/a>/gi;
  let match: RegExpExecArray | null;

  while ((match = linkRegex.exec(html)) !== null) {
    const rawHref = match[1]?.trim();
    if (!rawHref || rawHref.toLowerCase().startsWith('javascript:')) continue;
    try {
      const resolved = new URL(rawHref, baseUrl).toString();
      if (!resolved.startsWith('http')) continue;
      if (seen.has(resolved)) continue;
      seen.add(resolved);
      const label = stripHtmlTags(match[2] ?? '').replace(/\s+/g, ' ').trim();
      links.push({ label, url: resolved });
    } catch {
      // Ignore malformed href
    }
  }

  return links;
}

function detectDepartment(text: string, fallback: Department = 'IT'): Department {
  const upper = text.toUpperCase();
  for (const dept of DEPARTMENTS) {
    const escaped = dept.replace('&', '\\&');
    if (new RegExp(`\\b${escaped}\\b`).test(upper)) {
      return dept;
    }
  }
  if (upper.includes('INFORMATION TECHNOLOGY')) return 'IT';
  if (upper.includes('COMPUTER SCIENCE AND BUSINESS')) return 'CSBS';
  if (upper.includes('COMPUTER SCIENCE')) return 'CSE';
  if (upper.includes('ARTIFICIAL INTELLIGENCE')) return 'AI&DS';
  if (upper.includes('ELECTRONICS AND COMMUNICATION')) return 'ECE';
  if (upper.includes('MECHANICAL')) return 'MECH';
  if (upper.includes('MANAGEMENT') || upper.includes('MBA')) return 'MBA';
  return fallback;
}

function extractFieldFromTablesAndLines(html: string, labels: string[]): string | undefined {
  // 1. Check <tr><td>Label</td><td>Value</td></tr> pairs
  const rowRegex = /<tr\b[^>]*>([\s\S]*?)<\/tr>/gi;
  let rowMatch: RegExpExecArray | null;
  while ((rowMatch = rowRegex.exec(html)) !== null) {
    const cells: string[] = [];
    const cellRegex = /<t[dh]\b[^>]*>([\s\S]*?)<\/t[dh]>/gi;
    let cellMatch: RegExpExecArray | null;
    while ((cellMatch = cellRegex.exec(rowMatch[1] ?? '')) !== null) {
      cells.push(stripHtmlTags(cellMatch[1] ?? '').replace(/\s+/g, ' ').trim());
    }

    for (let i = 0; i < cells.length - 1; i++) {
      const cellLabel = (cells[i] ?? '').toLowerCase().replace(/[:\-*]/g, '').trim();
      const cellValue = (cells[i + 1] ?? '').trim();
      if (!cellValue) continue;
      if (labels.some((lbl) => cellLabel === lbl.toLowerCase() || cellLabel.includes(lbl.toLowerCase()))) {
        if (cellValue.length <= 100 && !cellValue.includes('|')) {
          return cellValue;
        }
      }
    }
  }

  // 2. Fallback to "Label : Value" text lines
  const plainText = stripHtmlTags(html);
  for (const label of labels) {
    const regex = new RegExp(`${label}\\s*[:\\-]\\s*([^\\n\\r|]+)`, 'i');
    const match = plainText.match(regex);
    if (match?.[1]) {
      const val = match[1].trim();
      if (val.length > 0 && val.length <= 100) {
        return val;
      }
    }
  }

  return undefined;
}

export function parseProfileFromPortalHtml(
  htmlPages: string[],
  rollNumber: string,
  userId: string
): StudentProfile {
  const combinedHtml = htmlPages.join('\n');
  const combinedText = stripHtmlTags(combinedHtml);

  const fullName =
    extractFieldFromTablesAndLines(combinedHtml, ['Student Name', 'Candidate Name', 'Name']) ??
    rollNumber;
  const registerNumber =
    extractFieldFromTablesAndLines(combinedHtml, [
      'Register No',
      'Reg No',
      'Registration No',
      'University Register No',
    ]) ?? rollNumber;
  const deptRaw =
    extractFieldFromTablesAndLines(combinedHtml, ['Department', 'Branch', 'Programme', 'Course']) ??
    combinedText;
  const department = detectDepartment(deptRaw, 'IT');
  const batch = extractFieldFromTablesAndLines(combinedHtml, ['Batch', 'Academic Year']) ?? '';
  const regulation = extractFieldFromTablesAndLines(combinedHtml, ['Regulation']) ?? '';
  const semRaw = extractFieldFromTablesAndLines(combinedHtml, ['Semester', 'Current Semester', 'Sem']);
  const parsedSem = semRaw ? Number.parseInt(semRaw.replace(/\D/g, ''), 10) : 1;
  const semester = Number.isFinite(parsedSem) && parsedSem >= 1 && parsedSem <= 8 ? parsedSem : 1;
  const section = extractFieldFromTablesAndLines(combinedHtml, ['Section', 'Sec']) ?? '';
  const mentorName =
    extractFieldFromTablesAndLines(combinedHtml, ['Mentor', 'Faculty Advisor', 'Class Advisor']) ?? '';
  const emailRaw = extractFieldFromTablesAndLines(combinedHtml, ['Email', 'E-Mail', 'Mail ID']);
  const officialEmail =
    emailRaw && emailRaw.includes('@')
      ? emailRaw
      : `${rollNumber.toLowerCase()}@jitsriperumbudur.org`;
  const phone =
    extractFieldFromTablesAndLines(combinedHtml, ['Mobile', 'Phone', 'Contact No', 'Student Mobile']) ??
    '';
  const busRoute = extractFieldFromTablesAndLines(combinedHtml, ['Bus Route', 'Route']);

  return {
    userId,
    registerNumber,
    rollNumber,
    fullName,
    department,
    batch,
    regulation,
    semester,
    section,
    mentorName,
    hostelOrDayScholar: combinedText.toLowerCase().includes('hostel') ? 'HOSTELLER' : 'DAY_SCHOLAR',
    busRoute,
    officialEmail,
    phone,
  };
}

export function parseAttendanceFromPortalHtml(
  htmlPages: string[],
  rollNumber: string,
  registerNumber: string,
  semester: number,
  userId: string
): AttendanceRecord | undefined {
  const subjects: SubjectAttendance[] = [];

  for (const html of htmlPages) {
    const tableRegex = /<table\b[^>]*>([\s\S]*?)<\/table>/gi;
    let tableMatch: RegExpExecArray | null;
    while ((tableMatch = tableRegex.exec(html)) !== null) {
      const tableHtml = tableMatch[1] ?? '';
      const rowRegex = /<tr\b[^>]*>([\s\S]*?)<\/tr>/gi;
      let rowMatch: RegExpExecArray | null;
      let headers: string[] = [];

      while ((rowMatch = rowRegex.exec(tableHtml)) !== null) {
        const rowHtml = rowMatch[1] ?? '';
        const ths = Array.from(rowHtml.matchAll(/<th\b[^>]*>([\s\S]*?)<\/th>/gi)).map((m) =>
          stripHtmlTags(m[1] ?? '').toLowerCase().trim()
        );
        if (ths.length > 0) {
          headers = ths;
          continue;
        }

        const tds = Array.from(rowHtml.matchAll(/<td\b[^>]*>([\s\S]*?)<\/td>/gi)).map((m) =>
          stripHtmlTags(m[1] ?? '').replace(/\s+/g, ' ').trim()
        );
        if (tds.length < 3) continue;

        const hasAttHeader =
          headers.some((h) => h.includes('subject') || h.includes('course')) &&
          headers.some((h) => h.includes('attend') || h.includes('present') || h.includes('total') || h.includes('%'));
        if (!hasAttHeader) continue;

        const numbers = tds
          .map((c) => Number.parseFloat(c.replace('%', '')))
          .filter((n) => Number.isFinite(n));
        if (numbers.length < 2) continue;

        const subjectCode = tds[0] ?? 'SUB';
        const subjectName = tds[1] ?? subjectCode;
        const attended = Math.max(0, Math.round(numbers[0] ?? 0));
        const total = Math.max(attended, Math.round(numbers[1] ?? 0));
        const pct =
          total > 0
            ? Math.round((attended / total) * 10000) / 100
            : Math.min(100, Math.max(0, numbers[numbers.length - 1] ?? 0));

        if (total > 0) {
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
  }

  if (subjects.length === 0) return undefined;

  const overallAttended = subjects.reduce((sum, s) => sum + s.attendedClasses, 0);
  const overallTotal = subjects.reduce((sum, s) => sum + s.totalClasses, 0);

  return {
    userId,
    registerNumber,
    semester,
    overallAttended,
    overallTotal,
    overallPercentage:
      overallTotal > 0 ? Math.round((overallAttended / overallTotal) * 10000) / 100 : 0,
    odHoursCredited: 0,
    lastSyncedAt: new Date().toISOString(),
    subjects,
  };
}

export function buildSyncPayloadFromPortalPages(
  htmlPages: string[],
  rollNumber: string,
  userId: string,
  sourceUrl: string
): PortalSyncPayload {
  const profile = parseProfileFromPortalHtml(htmlPages, rollNumber, userId);
  const attendance = parseAttendanceFromPortalHtml(
    htmlPages,
    rollNumber,
    profile.registerNumber,
    profile.semester,
    userId
  );

  return {
    sourceUrl,
    profile,
    attendance,
  };
}
