import {
  AttendanceRecord,
  Circular,
  DEPARTMENTS,
  Department,
  ExamPerformance,
  PortalSyncPayload,
  SemesterMarks,
  StudentProfile,
  SubjectAssessment,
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

export function extractRedirectTargetFromHtml(html: string, baseUrl: string): string | null {
  const metaMatch = html.match(
    /<meta\b[^>]*http-equiv\s*=\s*["']refresh["'][^>]*content\s*=\s*["'][^"']*url\s*=\s*([^"'\s>]+)/i
  );
  if (metaMatch?.[1]) {
    try {
      return new URL(metaMatch[1].trim(), baseUrl).toString();
    } catch {
      // ignore
    }
  }

  const jsMatch = html.match(
    /(?:(?:window|parent|top)\.location(?:\.href)?|location\.href|location\.replace)\s*(?:=|\()\s*["']([^"']+)["']/i
  );
  if (jsMatch?.[1]) {
    const candidate = jsMatch[1].trim();
    if (!candidate.toLowerCase().startsWith('javascript:')) {
      try {
        return new URL(candidate, baseUrl).toString();
      } catch {
        // ignore
      }
    }
  }

  return null;
}

export function extractFrameAndLinkUrls(
  html: string,
  baseUrl: string
): Array<{ label: string; url: string; isFrame: boolean }> {
  const results: Array<{ label: string; url: string; isFrame: boolean }> = [];
  const seen = new Set<string>();

  const frameRegex = /<i?frame\b[^>]*src\s*=\s*["']([^"']+)["'][^>]*>/gi;
  let frameMatch: RegExpExecArray | null;
  while ((frameMatch = frameRegex.exec(html)) !== null) {
    const rawSrc = frameMatch[1]?.trim();
    if (!rawSrc || rawSrc.toLowerCase().startsWith('javascript:')) continue;
    try {
      const resolved = new URL(rawSrc, baseUrl).toString();
      if (!seen.has(resolved)) {
        seen.add(resolved);
        results.push({ label: 'frame', url: resolved, isFrame: true });
      }
    } catch {
      // ignore
    }
  }

  const linkRegex = /<a\b[^>]*href\s*=\s*["']([^"'#]+)["'][^>]*>([\s\S]*?)<\/a>/gi;
  let linkMatch: RegExpExecArray | null;
  while ((linkMatch = linkRegex.exec(html)) !== null) {
    const rawHref = linkMatch[1]?.trim();
    if (!rawHref || rawHref.toLowerCase().startsWith('javascript:')) continue;
    try {
      const resolved = new URL(rawHref, baseUrl).toString();
      if (!resolved.startsWith('http') || seen.has(resolved)) continue;
      seen.add(resolved);
      const label = stripHtmlTags(linkMatch[2] ?? '').replace(/\s+/g, ' ').trim();
      results.push({ label, url: resolved, isFrame: false });
    } catch {
      // ignore
    }
  }

  return results;
}

export function parseSemesterNumber(raw: string | null): number | null {
  if (!raw) return null;
  const trimmed = raw.trim().toUpperCase();
  const romanMap: Record<string, number> = {
    VIII: 8,
    VII: 7,
    VI: 6,
    V: 5,
    IV: 4,
    III: 3,
    II: 2,
    I: 1,
  };
  for (const [roman, num] of Object.entries(romanMap)) {
    if (new RegExp(`\\b${roman}\\b`).test(trimmed)) {
      return num;
    }
  }
  const digits = Number.parseInt(trimmed.replace(/\D/g, ''), 10);
  return Number.isFinite(digits) && digits >= 1 && digits <= 8 ? digits : null;
}

function detectDepartment(text: string): Department | null {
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
  if (upper.includes('SCIENCE AND HUMANITIES')) return 'S&H';
  if (upper.includes('MANAGEMENT') || upper.includes('MBA')) return 'MBA';
  return null;
}

function extractTableCells(rowHtml: string): string[] {
  const cells: string[] = [];
  const cellRegex = /<t[dh]\b[^>]*>([\s\S]*?)<\/t[dh]>/gi;
  let cellMatch: RegExpExecArray | null;
  while ((cellMatch = cellRegex.exec(rowHtml)) !== null) {
    cells.push(stripHtmlTags(cellMatch[1] ?? '').replace(/\s+/g, ' ').trim());
  }
  return cells;
}

function extractKeyValueFromRow(cells: string[]): [string, string] | null {
  if (cells.length === 2) {
    const key = (cells[0] ?? '').replace(/[:\-*]+$/g, '').trim();
    const val = (cells[1] ?? '').trim();
    if (key && val) return [key, val];
  }

  if (cells.length === 3 && (cells[1] === '' || cells[1] === ':')) {
    const key = (cells[0] ?? '').replace(/[:\-*]+$/g, '').trim();
    const val = (cells[2] ?? '').trim();
    if (key && val) return [key, val];
  }

  return null;
}

function extractRawTableFields(html: string): Record<string, string> {
  const fields: Record<string, string> = {};
  const rowRegex = /<tr\b[^>]*>([\s\S]*?)<\/tr>/gi;
  let rowMatch: RegExpExecArray | null;

  while ((rowMatch = rowRegex.exec(html)) !== null) {
    const cells = extractTableCells(rowMatch[1] ?? '');
    const pair = extractKeyValueFromRow(cells);
    if (!pair) continue;
    const [key, val] = pair;
    if (key.length > 1 && key.length <= 45 && val.length > 0 && val.length <= 120) {
      fields[key] = val;
    }
  }

  return fields;
}

function findFieldByLabels(
  rawFields: Record<string, string>,
  html: string,
  labels: string[],
  excludeSubstrings: string[] = []
): string | null {
  for (const label of labels) {
    const target = label.toLowerCase().replace(/\./g, '').trim();
    for (const [k, v] of Object.entries(rawFields)) {
      const normalizedKey = k.toLowerCase().replace(/\./g, '').trim();
      if (excludeSubstrings.some((ex) => normalizedKey.includes(ex.toLowerCase()))) {
        continue;
      }
      if (normalizedKey === target || normalizedKey.includes(target)) {
        return v;
      }
    }
  }

  const plainText = stripHtmlTags(html);
  for (const label of labels) {
    const escaped = label.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(`(?:^|\\n)\\s*${escaped}\\s*[:\\-]\\s*([^\\n\\r|]+)`, 'i');
    const match = plainText.match(regex);
    if (match?.[1]) {
      const val = match[1].trim();
      if (val.length > 0 && val.length <= 100) {
        return val;
      }
    }
  }

  return null;
}

function isPersonalProfileHtml(html: string): boolean {
  const lower = html.toLowerCase();
  return (
    lower.includes('personal details') ||
    (lower.includes('roll no') && lower.includes('father name')) ||
    (lower.includes('register no.') && lower.includes('date of joining'))
  );
}

export function parseProfileFromPortalHtml(
  htmlPages: string[],
  rollNumber: string,
  userId: string,
  sourceUrl: string
): StudentProfile {
  const personalPages = htmlPages.filter(isPersonalProfileHtml);
  const profileSourcePages = personalPages.length > 0 ? personalPages : htmlPages;
  const combinedHtml = profileSourcePages.join('\n');
  const combinedText = stripHtmlTags(combinedHtml);
  const rawFields = extractRawTableFields(combinedHtml);

  const fullName = findFieldByLabels(rawFields, combinedHtml, [
    'Student Name',
    'Candidate Name',
    'Name',
  ], ['father', 'mother']);
  const registerNumber = findFieldByLabels(rawFields, combinedHtml, [
    'Register No.',
    'Register No',
    'Reg No',
    'Registration No',
  ]);
  const deptRaw = findFieldByLabels(rawFields, combinedHtml, [
    'Department',
    'Branch',
    'Programme',
    'Course',
  ]);
  const department = deptRaw ? detectDepartment(deptRaw) : detectDepartment(combinedText);
  const batch = findFieldByLabels(rawFields, combinedHtml, ['Batch', 'Academic Year']);
  const regulation = findFieldByLabels(rawFields, combinedHtml, ['Regulation']);
  const semRaw = findFieldByLabels(rawFields, combinedHtml, [
    'Semester',
    'Current Semester',
    'Sem',
  ]);
  const semester = parseSemesterNumber(semRaw);
  const section = findFieldByLabels(rawFields, combinedHtml, ['Section', 'Sec']);
  const mentorName = findFieldByLabels(rawFields, combinedHtml, [
    'Mentor',
    'Faculty Advisor',
    'Class Advisor',
  ]);
  const emailRaw = findFieldByLabels(rawFields, combinedHtml, ['Email', 'E-Mail', 'Mail ID']);
  const officialEmail = emailRaw && emailRaw.includes('@') ? emailRaw : null;
  // Strictly match student mobile/phone — never fall back to Father/Mother Mobile No
  const phone = findFieldByLabels(
    rawFields,
    combinedHtml,
    ['Student Mobile No', 'Student Mobile', 'Mobile', 'Phone', 'Contact No'],
    ['father', 'mother', 'parent']
  );
  const busRoute = findFieldByLabels(rawFields, combinedHtml, ['Bus Route', 'Route']);

  let hostelOrDayScholar: 'HOSTELLER' | 'DAY_SCHOLAR' | null = null;
  const lowerText = combinedText.toLowerCase();
  if (lowerText.includes('hosteller')) {
    hostelOrDayScholar = 'HOSTELLER';
  } else if (lowerText.includes('day scholar') || lowerText.includes('dayscholar')) {
    hostelOrDayScholar = 'DAY_SCHOLAR';
  }

  return {
    userId,
    registerNumber,
    rollNumber: findFieldByLabels(rawFields, combinedHtml, ['Roll No']) ?? rollNumber,
    fullName,
    department,
    batch,
    regulation,
    semester,
    section,
    mentorName,
    hostelOrDayScholar,
    busRoute,
    officialEmail,
    phone,
    sourceUrl,
    rawFields: Object.keys(rawFields).length > 0 ? rawFields : undefined,
  };
}

/**
 * Slices a `#show_<N>_attdtl` or `#show_int_<N>_dtl` block cleanly up to the next
 * sibling block (`show_<N+1>_...`) or boundary container, avoiding unclosed-div traps.
 */
function sliceSemesterBlock(html: string, prefix: string, index: number): string | null {
  const startMatch = new RegExp(`id\\s*=\\s*["']${prefix}${index}[^"']*["']`, 'i').exec(html);
  if (!startMatch) return null;

  const startIdx = startMatch.index;
  const nextIdxMatch = new RegExp(
    `id\\s*=\\s*["'](?:${prefix}${index + 1}|show_on_duty_button|div_onduty|div_absent|div_leave)[^"']*["']`,
    'i'
  ).exec(html.slice(startIdx + 10));

  const endIdx = nextIdxMatch ? startIdx + 10 + nextIdxMatch.index : html.length;
  return html.slice(startIdx, endIdx);
}

function parseSingleAttendanceBlock(
  scopeHtml: string,
  registerNumber: string | null,
  semester: number | null,
  userId: string
): AttendanceRecord | undefined {
  const rowRegex = /<tr\b[^>]*>([\s\S]*?)<\/tr>/gi;
  let rowMatch: RegExpExecArray | null;
  let isRovanMonthlyTable = false;
  let isSubjectTable = false;
  const subjects: SubjectAttendance[] = [];
  let totalDelivered: number | null = null;
  let totalPresent: number | null = null;
  let totalPerc: number | null = null;

  while ((rowMatch = rowRegex.exec(scopeHtml)) !== null) {
    const cells = extractTableCells(rowMatch[1] ?? '');
    if (cells.length === 0 || cells.length > 6) continue;

    const upperCells = cells.map((c) => c.toUpperCase());
    if (upperCells[0] === 'MONTH' && upperCells.includes('D') && upperCells.includes('P')) {
      isRovanMonthlyTable = true;
      isSubjectTable = false;
      continue;
    }

    if (
      !isRovanMonthlyTable &&
      upperCells.some((c) => c.includes('SUBJECT') || c.includes('COURSE')) &&
      upperCells.some((c) => c.includes('ATTEND') || c.includes('PRESENT') || c.includes('TOTAL'))
    ) {
      isSubjectTable = true;
      continue;
    }

    if (isRovanMonthlyTable && cells.length >= 4) {
      const label = (cells[0] ?? '').trim().toUpperCase();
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
        }
        // Stop immediately after PERC so no subsequent semester rows bleed in
        break;
      }
      if (/^[A-Z]{3,9}$/.test(label) && Number.isFinite(d) && Number.isFinite(p) && d > 0) {
        subjects.push({
          subjectCode: label,
          subjectName: 'Monthly Attendance',
          facultyName: '',
          attendedClasses: Math.round(p),
          totalClasses: Math.round(d),
          percentage: Math.round((p / d) * 10000) / 100,
        });
      }
    } else if (isSubjectTable && cells.length >= 3) {
      const numbers = cells
        .map((c) => Number.parseFloat(c.replace('%', '')))
        .filter((n) => Number.isFinite(n));
      if (numbers.length >= 2) {
        const attended = Math.max(0, Math.round(numbers[0] ?? 0));
        const total = Math.max(attended, Math.round(numbers[1] ?? 0));
        if (total > 0) {
          subjects.push({
            subjectCode: cells[0] ?? 'SUB',
            subjectName: cells[1] ?? cells[0] ?? 'Subject',
            facultyName: '',
            attendedClasses: attended,
            totalClasses: total,
            percentage: Math.round((attended / total) * 10000) / 100,
          });
        }
      }
    }
  }

  if (subjects.length === 0 && totalDelivered === null) {
    return undefined;
  }

  const overallAttended = totalPresent ?? subjects.reduce((sum, s) => sum + s.attendedClasses, 0);
  const overallTotal = totalDelivered ?? subjects.reduce((sum, s) => sum + s.totalClasses, 0);
  const overallPercentage =
    totalPerc ??
    (overallTotal > 0 ? Math.round((overallAttended / overallTotal) * 10000) / 100 : 0);

  return {
    userId,
    registerNumber,
    semester,
    overallAttended,
    overallTotal,
    overallPercentage,
    odHoursCredited: 0,
    lastSyncedAt: new Date().toISOString(),
    subjects,
  };
}

export function parseAttendanceFromPortalHtml(
  htmlPages: string[],
  registerNumber: string | null,
  semester: number | null,
  userId: string
): AttendanceRecord | undefined {
  for (const html of htmlPages) {
    if (!html.toLowerCase().includes('attendance') && !html.includes('show_1_attdtl')) {
      continue;
    }
    const sem1Scope = sliceSemesterBlock(html, 'show_', 1) ?? html;
    const parsed = parseSingleAttendanceBlock(sem1Scope, registerNumber, semester, userId);
    if (parsed) return parsed;
  }
  return undefined;
}

export function parseSelectSemesterOptions(
  html: string
): Array<{ value: string; semester: number }> {
  const selectRegex = /<select\b[^>]*>([\s\S]*?)<\/select>/gi;
  let selMatch: RegExpExecArray | null;
  while ((selMatch = selectRegex.exec(html)) !== null) {
    const options: Array<{ value: string; semester: number }> = [];
    const optRegex = /<option\b([^>]*)>([\s\S]*?)<\/option>/gi;
    let m: RegExpExecArray | null;
    while ((m = optRegex.exec(selMatch[1] ?? '')) !== null) {
      const attrs = m[1] ?? '';
      const valMatch = attrs.match(/\bvalue\s*=\s*["']([^"']*)["']/i);
      const semNum = parseSemesterNumber(stripHtmlTags(m[2] ?? ''));
      if (semNum !== null) {
        options.push({
          value: valMatch?.[1]?.trim() || String(options.length + 1),
          semester: semNum,
        });
      }
    }
    if (options.length > 0) {
      return options;
    }
  }
  return [];
}

function parseSingleCiaBlock(scopeHtml: string): SubjectAssessment[] {
  const tblMatch = scopeHtml.match(
    /<table\b[^>]*class\s*=\s*["'][^"']*tbl_int[^"']*["'][^>]*>([\s\S]*?)<\/table>/i
  );
  if (!tblMatch?.[1]) return [];

  const subjects: SubjectAssessment[] = [];
  const subjectMap = new Map<string, SubjectAssessment>();
  const rowRegex = /<tr\b[^>]*>([\s\S]*?)<\/tr>/gi;
  let rowMatch: RegExpExecArray | null;

  while ((rowMatch = rowRegex.exec(tblMatch[1])) !== null) {
    const cells = extractTableCells(rowMatch[1] ?? '');
    if (cells.length < 3) continue;
    if ((cells[0] ?? '').toLowerCase().includes('course code')) continue;

    const score = Number.parseFloat(cells[2] ?? '');
    if (!Number.isFinite(score)) continue;

    const code = cells[0] ?? 'SUB';
    const maxInternal = score > 40 ? 60 : 40;
    const item: SubjectAssessment = {
      subjectCode: code,
      subjectName: cells[1] ?? code,
      credits: 3,
      assessments: [{ label: 'Internal Mark', scoredMarks: score, maxMarks: maxInternal }],
      totalScored: score,
      totalMax: maxInternal,
      gradeStatus: score >= Math.round(maxInternal * 0.4) ? 'PASS' : 'PENDING',
    };
    subjects.push(item);
    if (!subjectMap.has(code)) {
      subjectMap.set(code, item);
    }
  }

  const componentLabels = [
    'Assignment1',
    'Assignment2',
    'Skill Based Test',
    'Assignment3',
    'LAB ASSESSMENTS',
    'MODEL PRACTICAL\\(ONLY LAB\\)',
    'CIE I',
    'CIE II',
    'MODEL EXAM',
    'ATTENDANCE-LAB',
    'ATTENDANCE',
  ];
  const headingRegex = new RegExp(`(${componentLabels.join('|')})`, 'gi');
  let headingMatch: RegExpExecArray | null;
  while ((headingMatch = headingRegex.exec(scopeHtml)) !== null) {
    const sectionLabel = headingMatch[1] ?? 'Component';
    const afterHeading = scopeHtml.slice(headingMatch.index + sectionLabel.length);
    const tableMatch = afterHeading.match(
      /<table\b[^>]*>([\s\S]*?Course Code[\s\S]*?)<\/table>/i
    );
    if (!tableMatch?.[1]) continue;

    const innerRowRegex = /<tr\b[^>]*>([\s\S]*?)<\/tr>/gi;
    let secRow: RegExpExecArray | null;
    while ((secRow = innerRowRegex.exec(tableMatch[1])) !== null) {
      const cells = extractTableCells(secRow[1] ?? '');
      if (cells.length < 4) continue;
      if ((cells[0] ?? '').toLowerCase().includes('course code')) continue;

      const code = cells[0] ?? '';
      const conducted = Number.parseFloat(cells[2] ?? '');
      const obtained = Number.parseFloat(cells[3] ?? '');
      const targetSub = subjectMap.get(code);
      if (
        targetSub &&
        Number.isFinite(conducted) &&
        conducted > 0 &&
        Number.isFinite(obtained) &&
        !targetSub.assessments.some((a) => a.label.toLowerCase() === sectionLabel.toLowerCase())
      ) {
        targetSub.assessments.push({
          label: sectionLabel,
          scoredMarks: obtained,
          maxMarks: conducted,
        });
      }
    }
  }

  return subjects;
}

/**
 * Parses ROVAN IMS CIA performance page (`show_int_<N>_dtl`: `table.tbl_int` + breakdown sections)
 * across all available semester blocks.
 */
export function parseCiaFromPortalHtml(
  htmlPages: string[],
  registerNumber: string | null,
  fallbackSemester: number | null,
  userId: string
): ExamPerformance | undefined {
  const semesterRecords: SemesterMarks[] = [];
  const seenSemesters = new Set<number>();

  for (const html of htmlPages) {
    if (!html.includes('tbl_int') && !html.includes('Internal Mark')) continue;

    const tagMatch = html.match(/<!--\s*JIT_SEMESTER:(\d+)\s*-->/);
    const explicitSem = tagMatch?.[1] ? Number.parseInt(tagMatch[1], 10) : null;
    const options = parseSelectSemesterOptions(html);

    if (options.length > 0) {
      let matchedAnyOption = false;
      for (let i = 0; i < options.length; i++) {
        const opt = options[i]!;
        const idxNum = Number.parseInt(opt.value, 10);
        const blockIdx = Number.isFinite(idxNum) && idxNum >= 1 ? idxNum : i + 1;
        const scopeHtml = sliceSemesterBlock(html, 'show_int_', blockIdx);
        if (!scopeHtml) continue;
        const blockSubjects = parseSingleCiaBlock(scopeHtml);
        if (blockSubjects.length > 0) {
          matchedAnyOption = true;
          if (!seenSemesters.has(opt.semester)) {
            seenSemesters.add(opt.semester);
            semesterRecords.push({
              semester: opt.semester,
              academicYear: null,
              cgpa: null,
              subjects: blockSubjects,
            });
          }
        }
      }
      if (matchedAnyOption) continue;
    }

    const ciaSemester = explicitSem ?? options[0]?.semester ?? fallbackSemester;
    const scopeHtml = sliceSemesterBlock(html, 'show_int_', 1) ?? html;
    const subjects = parseSingleCiaBlock(scopeHtml);
    if (subjects.length > 0 && ciaSemester !== null && !seenSemesters.has(ciaSemester)) {
      seenSemesters.add(ciaSemester);
      semesterRecords.push({
        semester: ciaSemester,
        academicYear: null,
        cgpa: null,
        subjects,
      });
    } else if (subjects.length > 0 && ciaSemester === null && semesterRecords.length === 0) {
      return {
        userId,
        registerNumber,
        semester: null,
        assessmentType: 'CIA',
        academicYear: null,
        cgpa: null,
        subjects,
        lastSyncedAt: new Date().toISOString(),
      };
    }
  }

  if (semesterRecords.length > 0) {
    semesterRecords.sort((a, b) => b.semester - a.semester);
    const primary = semesterRecords[0]!;
    return {
      userId,
      registerNumber,
      semester: primary.semester,
      assessmentType: 'CIA',
      academicYear: primary.academicYear ?? null,
      cgpa: primary.cgpa ?? null,
      subjects: primary.subjects,
      semesterRecords,
      lastSyncedAt: new Date().toISOString(),
    };
  }

  return undefined;
}

/**
 * Parses ROVAN IMS SEA / End-Semester grade page (`type=ESA`) across semester blocks when published.
 */
export function parseSeaFromPortalHtml(
  htmlPages: string[],
  registerNumber: string | null,
  fallbackSemester: number | null,
  userId: string
): ExamPerformance | undefined {
  const gradeToPoints: Record<string, number> = {
    O: 100,
    'A+': 90,
    A: 80,
    'B+': 70,
    B: 60,
    C: 50,
    P: 50,
  };

  for (const html of htmlPages) {
    const lower = html.toLowerCase();
    if (!lower.includes('grade') && !lower.includes('end sem') && !lower.includes('esa')) {
      continue;
    }
    if (lower.includes('tbl_int') || lower.includes('internal mark')) continue;

    const options = parseSelectSemesterOptions(html);
    const parseSeaTable = (scopeHtml: string): SubjectAssessment[] => {
      const subjects: SubjectAssessment[] = [];
      const rowRegex = /<tr\b[^>]*>([\s\S]*?)<\/tr>/gi;
      let isGradeTable = false;
      let rowMatch: RegExpExecArray | null;
      while ((rowMatch = rowRegex.exec(scopeHtml)) !== null) {
        const cells = extractTableCells(rowMatch[1] ?? '');
        if (cells.length < 3) continue;
        const headerText = cells.join(' ').toLowerCase();
        if (headerText.includes('course code') && (headerText.includes('grade') || headerText.includes('result'))) {
          isGradeTable = true;
          continue;
        }
        if (!isGradeTable) continue;

        const code = cells[0] ?? '';
        const name = cells[1] ?? code;
        if (!code || code.toLowerCase().includes('course code')) continue;

        const lastCells = cells.slice(2).map((c) => c.trim().toUpperCase());
        const gradeToken = lastCells.find((c) => gradeToPoints[c] !== undefined || c === 'RA' || c === 'U' || c === 'W' || c === 'AB');
        const numericScore = cells
          .slice(2)
          .map((c) => Number.parseFloat(c))
          .find((n) => Number.isFinite(n) && n >= 0 && n <= 100);

        const isReappear =
          lastCells.some((c) => c === 'RA' || c === 'U' || c === 'FAIL' || c === 'REAPPEAR' || c === 'AB');
        const scored =
          numericScore ?? (gradeToken && gradeToPoints[gradeToken] !== undefined ? gradeToPoints[gradeToken]! : 0);

        subjects.push({
          subjectCode: code,
          subjectName: name,
          credits: 3,
          assessments: [
            {
              label: gradeToken ? `Grade (${gradeToken})` : 'End Sem',
              scoredMarks: scored,
              maxMarks: 100,
            },
          ],
          totalScored: scored,
          totalMax: 100,
          gradeStatus: isReappear ? 'REAPPEAR' : scored > 0 || gradeToken ? 'PASS' : 'PENDING',
        });
      }
      return subjects;
    };

    const semesterRecords: SemesterMarks[] = [];
    const seen = new Set<number>();
    if (options.length > 0) {
      for (let i = 0; i < options.length; i++) {
        const opt = options[i]!;
        const idxNum = Number.parseInt(opt.value, 10);
        const blockIdx = Number.isFinite(idxNum) && idxNum >= 1 ? idxNum : i + 1;
        const scopeHtml =
          sliceSemesterBlock(html, 'show_ext_', blockIdx) ??
          sliceSemesterBlock(html, 'show_esa_', blockIdx) ??
          sliceSemesterBlock(html, 'show_', blockIdx);
        if (!scopeHtml) continue;
        const subs = parseSeaTable(scopeHtml);
        if (subs.length > 0 && !seen.has(opt.semester)) {
          seen.add(opt.semester);
          semesterRecords.push({
            semester: opt.semester,
            academicYear: null,
            cgpa: null,
            subjects: subs,
          });
        }
      }
    }

    if (semesterRecords.length === 0) {
      const subs = parseSeaTable(html);
      if (subs.length > 0) {
        const sem = options[0]?.semester ?? fallbackSemester;
        return {
          userId,
          registerNumber,
          semester: sem,
          assessmentType: 'SEA',
          academicYear: null,
          cgpa: null,
          subjects: subs,
          semesterRecords: sem ? [{ semester: sem, academicYear: null, cgpa: null, subjects: subs }] : undefined,
          lastSyncedAt: new Date().toISOString(),
        };
      }
    } else {
      semesterRecords.sort((a, b) => b.semester - a.semester);
      const primary = semesterRecords[0]!;
      return {
        userId,
        registerNumber,
        semester: primary.semester,
        assessmentType: 'SEA',
        academicYear: null,
        cgpa: null,
        subjects: primary.subjects,
        semesterRecords,
        lastSyncedAt: new Date().toISOString(),
      };
    }
  }

  return undefined;
}

/**
 * Parses ROVAN IMS `notice_board.php` cards (`div#width > div#<id>`).
 */
export function parseNoticesFromPortalHtml(htmlPages: string[]): Circular[] {
  const circulars: Circular[] = [];
  for (const html of htmlPages) {
    const lowerHtml = html.toLowerCase();
    if (!lowerHtml.includes('notice board') && !lowerHtml.includes('notice_board')) continue;

    const widthIdx = html.search(/id\s*=\s*["']width["']/i);
    const scope = widthIdx >= 0 ? html.slice(widthIdx) : html;

    const cardRegex =
      /<div\b[^>]*id\s*=\s*["'](\d+)["'][^>]*>([\s\S]*?)(?=<div\b[^>]*id\s*=\s*["']\d+["']|<\/form>|$)/gi;
    let cardMatch: RegExpExecArray | null;
    while ((cardMatch = cardRegex.exec(scope)) !== null) {
      const cardId = cardMatch[1] ?? String(circulars.length + 1);
      const innerDivs = Array.from(
        (cardMatch[2] ?? '').matchAll(/<div\b[^>]*>([\s\S]*?)<\/div>/gi)
      ).map((m) => stripHtmlTags(m[1] ?? '').replace(/\s+/g, ' ').trim());

      if (innerDivs.length >= 2) {
        const publishedAt = innerDivs[0] ?? new Date().toISOString();
        const content = innerDivs[1] ?? '';
        const issuedBy = innerDivs[2] ?? 'JIT Portal';
        if (content.length >= 4) {
          circulars.push({
            id: `portal-notice-${cardId}`,
            referenceCode: `PORTAL/${cardId}`,
            title: content.slice(0, 72) + (content.length > 72 ? '...' : ''),
            content,
            department: 'ALL',
            issuedBy,
            authorRole: 'ADMIN',
            isPinned: false,
            publishedAt,
          });
        }
      }
    }
  }
  return circulars;
}

export function buildSyncPayloadFromPortalPages(
  htmlPages: string[],
  rollNumber: string,
  userId: string,
  sourceUrl: string
): PortalSyncPayload {
  const profile = parseProfileFromPortalHtml(htmlPages, rollNumber, userId, sourceUrl);
  const attendance = parseAttendanceFromPortalHtml(
    htmlPages,
    profile.registerNumber,
    profile.semester,
    userId
  );
  const cia = parseCiaFromPortalHtml(
    htmlPages,
    profile.registerNumber,
    profile.semester,
    userId
  );
  const sea = parseSeaFromPortalHtml(
    htmlPages,
    profile.registerNumber,
    profile.semester,
    userId
  );
  const circulars = parseNoticesFromPortalHtml(htmlPages);

  // Add accurate per-semester attendance summaries from attendance.php
  const extraFields: Record<string, string> = { ...(profile.rawFields ?? {}) };
  for (const html of htmlPages) {
    if (!html.includes('show_1_attdtl')) continue;
    const semLabels: Record<number, string> = {
      1: 'Attendance SEM IV',
      2: 'Attendance SEM III',
      3: 'Attendance SEM II',
      4: 'Attendance SEM I',
    };
    for (const semIdx of [1, 2, 3, 4]) {
      const scope = sliceSemesterBlock(html, 'show_', semIdx);
      if (!scope) continue;
      const parsed = parseSingleAttendanceBlock(scope, profile.registerNumber, null, userId);
      if (parsed && parsed.overallTotal > 0) {
        extraFields[semLabels[semIdx] ?? `Attendance Block ${semIdx}`] =
          `${parsed.overallAttended}/${parsed.overallTotal} (${parsed.overallPercentage}%)`;
      }
    }
  }

  return {
    sourceUrl,
    profile: {
      ...profile,
      rawFields: Object.keys(extraFields).length > 0 ? extraFields : undefined,
    },
    attendance,
    cia,
    sea,
    circulars: circulars.length > 0 ? circulars : undefined,
  };
}
