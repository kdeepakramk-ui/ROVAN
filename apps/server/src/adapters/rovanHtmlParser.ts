import {
  AttendanceRecord,
  Circular,
  DEPARTMENTS,
  Department,
  ExamPerformance,
  PortalSyncPayload,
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

/**
 * Supports both standard 2-cell [label, value] rows and ROVAN IMS personal.php
 * 3-cell [label, td.horizontal_gap1 spacer, value] rows.
 */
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
  labels: string[]
): string | null {
  for (const label of labels) {
    const target = label.toLowerCase();
    for (const [k, v] of Object.entries(rawFields)) {
      const normalizedKey = k.toLowerCase().replace(/\./g, '').trim();
      const normalizedTarget = target.replace(/\./g, '').trim();
      if (normalizedKey === normalizedTarget || normalizedKey.includes(normalizedTarget)) {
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

export function parseProfileFromPortalHtml(
  htmlPages: string[],
  rollNumber: string,
  userId: string,
  sourceUrl: string
): StudentProfile {
  const combinedHtml = htmlPages.join('\n');
  const combinedText = stripHtmlTags(combinedHtml);
  const rawFields = extractRawTableFields(combinedHtml);

  const fullName = findFieldByLabels(rawFields, combinedHtml, [
    'Student Name',
    'Candidate Name',
    'Name',
  ]);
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
  const phone = findFieldByLabels(rawFields, combinedHtml, [
    'Student Mobile No',
    'Mobile',
    'Phone',
    'Contact No',
  ]);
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
 * Parses ROVAN IMS attendance.php monthly summary table (`MONTH | D | A | P`, `TOT`, `PERC`)
 * inside `div#show_1_attdtl` (current semester), or falls back to subject-wise tables if present.
 */
export function parseAttendanceFromPortalHtml(
  htmlPages: string[],
  registerNumber: string | null,
  semester: number | null,
  userId: string
): AttendanceRecord | undefined {
  for (const html of htmlPages) {
    // Prefer active semester block div#show_1_attdtl using balanced div matching
    const sem1Idx = html.search(/<div\b[^>]*id\s*=\s*["']show_1_attdtl["'][^>]*>/i);
    const scopeHtml =
      sem1Idx >= 0 ? (extractBalancedDivInnerHtml(html, sem1Idx)?.inner ?? html) : html;

    const tableRegex = /<table\b[^>]*>([\s\S]*?)<\/table>/gi;
    let tableMatch: RegExpExecArray | null;
    while ((tableMatch = tableRegex.exec(scopeHtml)) !== null) {
      const tableHtml = tableMatch[1] ?? '';
      const rowRegex = /<tr\b[^>]*>([\s\S]*?)<\/tr>/gi;
      let rowMatch: RegExpExecArray | null;
      let isRovanMonthlyTable = false;
      let isSubjectTable = false;
      const subjects: SubjectAttendance[] = [];
      let totalDelivered: number | null = null;
      let totalPresent: number | null = null;
      let totalPerc: number | null = null;

      while ((rowMatch = rowRegex.exec(tableHtml)) !== null) {
        const cells = extractTableCells(rowMatch[1] ?? '');
        if (cells.length === 0) continue;

        const upperCells = cells.map((c) => c.toUpperCase());
        if (
          !isRovanMonthlyTable &&
          upperCells[0] === 'MONTH' &&
          upperCells.includes('D') &&
          upperCells.includes('P')
        ) {
          isRovanMonthlyTable = true;
          continue;
        }

        if (
          !isSubjectTable &&
          upperCells.some((c) => c.includes('SUBJECT') || c.includes('COURSE')) &&
          upperCells.some(
            (c) => c.includes('ATTEND') || c.includes('PRESENT') || c.includes('TOTAL')
          )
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
            // ROVAN attendance.php columns: MONTH | D (100) | A (Absent %) | P (Present %)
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

      if (subjects.length > 0 || (totalDelivered !== null && totalPresent !== null)) {
        const overallAttended =
          totalPresent ?? subjects.reduce((sum, s) => sum + s.attendedClasses, 0);
        const overallTotal =
          totalDelivered ?? subjects.reduce((sum, s) => sum + s.totalClasses, 0);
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
    }
  }

  return undefined;
}

/**
 * Parses ROVAN IMS CIA performance page (`table.tbl_int` with `Course Code | Course Name | Internal Mark`).
 */
export function parseCiaFromPortalHtml(
  htmlPages: string[],
  registerNumber: string | null,
  semester: number | null,
  userId: string
): ExamPerformance | undefined {
  for (const html of htmlPages) {
    if (!html.includes('tbl_int') && !html.includes('Internal Mark')) continue;

    const tblMatch = html.match(/<table\b[^>]*class\s*=\s*["'][^"']*tbl_int[^"']*["'][^>]*>([\s\S]*?)<\/table>/i);
    if (!tblMatch?.[1]) continue;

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
      const item: SubjectAssessment = {
        subjectCode: code,
        subjectName: cells[1] ?? code,
        credits: 3,
        assessments: [{ label: 'Internal Mark', scoredMarks: score, maxMarks: 40 }],
        totalScored: score,
        totalMax: 40,
        gradeStatus: score >= 16 ? 'PASS' : 'PENDING',
      };
      subjects.push(item);
      if (!subjectMap.has(code)) {
        subjectMap.set(code, item);
      }
    }

    // Parse breakdown tables (Assignment1..3, CIE I, CIE II, MODEL EXAM, LAB ASSESSMENTS, etc.)
    const sectionRegex =
      /(?:Assignment1|Assignment2|Assignment3|Skill Based Test|LAB ASSESSMENTS|MODEL PRACTICAL\(ONLY LAB\)|CIE I|CIE II|MODEL EXAM|ATTENDANCE-LAB|ATTENDANCE)[\s\S]*?<table\b[^>]*>([\s\S]*?)<\/table>/gi;
    let secMatch: RegExpExecArray | null;
    while ((secMatch = sectionRegex.exec(html)) !== null) {
      const labelHeaderMatch = secMatch[0].match(
        /^(Assignment1|Assignment2|Assignment3|Skill Based Test|LAB ASSESSMENTS|MODEL PRACTICAL\(ONLY LAB\)|CIE I|CIE II|MODEL EXAM|ATTENDANCE-LAB|ATTENDANCE)/i
      );
      const sectionLabel = labelHeaderMatch?.[1] ?? 'Component';
      const innerTable = secMatch[1] ?? '';
      let secRow: RegExpExecArray | null;
      const innerRowRegex = /<tr\b[^>]*>([\s\S]*?)<\/tr>/gi;
      while ((secRow = innerRowRegex.exec(innerTable)) !== null) {
        const cells = extractTableCells(secRow[1] ?? '');
        if (cells.length < 4) continue;
        if ((cells[0] ?? '').toLowerCase().includes('course code')) continue;
        const code = cells[0] ?? '';
        const conducted = Number.parseFloat(cells[2] ?? '');
        const obtained = Number.parseFloat(cells[3] ?? '');
        const targetSub = subjectMap.get(code);
        if (targetSub && Number.isFinite(conducted) && conducted > 0 && Number.isFinite(obtained)) {
          targetSub.assessments.push({
            label: sectionLabel,
            scoredMarks: obtained,
            maxMarks: conducted,
          });
        }
      }
    }

    if (subjects.length > 0) {
      return {
        userId,
        registerNumber,
        semester,
        assessmentType: 'CIA',
        academicYear: null,
        cgpa: null,
        subjects,
        lastSyncedAt: new Date().toISOString(),
      };
    }
  }

  return undefined;
}

function extractBalancedDivInnerHtml(html: string, startTagIndex: number): { inner: string; endIndex: number } | null {
  const openEnd = html.indexOf('>', startTagIndex);
  if (openEnd < 0) return null;

  let depth = 1;
  const tagRegex = /<\/?div\b[^>]*>/gi;
  tagRegex.lastIndex = openEnd + 1;

  let match: RegExpExecArray | null;
  while ((match = tagRegex.exec(html)) !== null) {
    if (match[0].startsWith('</')) {
      depth--;
      if (depth === 0) {
        return {
          inner: html.slice(openEnd + 1, match.index),
          endIndex: tagRegex.lastIndex,
        };
      }
    } else {
      depth++;
    }
  }
  return null;
}

/**
 * Parses ROVAN IMS `notice_board.php` cards (`div#width > div` with [date, message, issuer]).
 */
export function parseNoticesFromPortalHtml(htmlPages: string[]): Circular[] {
  const circulars: Circular[] = [];
  for (const html of htmlPages) {
    if (!html.includes('NOTICE BOARD') && !html.includes('notice_board')) continue;

    const widthIdx = html.search(/<div\b[^>]*id\s*=\s*["']width["'][^>]*>/i);
    const scope =
      widthIdx >= 0 ? (extractBalancedDivInnerHtml(html, widthIdx)?.inner ?? html) : html;

    const cardStartRegex = /<div\b[^>]*id\s*=\s*["'](\d+)["'][^>]*>/gi;
    let cardStart: RegExpExecArray | null;
    while ((cardStart = cardStartRegex.exec(scope)) !== null) {
      const cardId = cardStart[1] ?? String(circulars.length + 1);
      const block = extractBalancedDivInnerHtml(scope, cardStart.index);
      if (!block) continue;
      cardStartRegex.lastIndex = block.endIndex;

      const innerDivs = Array.from(block.inner.matchAll(/<div\b[^>]*>([\s\S]*?)<\/div>/gi)).map(
        (m) => stripHtmlTags(m[1] ?? '').replace(/\s+/g, ' ').trim()
      );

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
  const circulars = parseNoticesFromPortalHtml(htmlPages);

  return {
    sourceUrl,
    profile: {
      ...profile,
      rawFields: (() => {
        const extra: Record<string, string> = { ...(profile.rawFields ?? {}) };
        for (const html of htmlPages) {
          for (const semIndex of [1, 2, 3, 4]) {
            const idx = html.search(
              new RegExp(`<div\\b[^>]*id\\s*=\\s*["']show_${semIndex}_attdtl["'][^>]*>`, 'i')
            );
            if (idx < 0) continue;
            const block = extractBalancedDivInnerHtml(html, idx)?.inner;
            if (!block) continue;
            const totRow = block.match(/<tr\b[^>]*>[\s\S]*?<td[^>]*>\s*TOT\s*<\/td>([\s\S]*?)<\/tr>/i);
            const percRow = block.match(/<tr\b[^>]*>[\s\S]*?<td[^>]*>\s*PERC\s*<\/td>([\s\S]*?)<\/tr>/i);
            const totCells = totRow ? extractTableCells(totRow[0]) : [];
            const percCells = percRow ? extractTableCells(percRow[0]) : [];
            if (totCells.length >= 4 && percCells.length >= 4) {
              extra[`Attendance Block ${semIndex}`] = `${totCells[3]}/${totCells[1]} (${percCells[3]}%)`;
            }
          }
        }
        return Object.keys(extra).length > 0 ? extra : undefined;
      })(),
    },
    attendance,
    cia,
    circulars: circulars.length > 0 ? circulars : undefined,
  };
}
