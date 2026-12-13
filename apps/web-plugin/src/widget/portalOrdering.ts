import {
  Circular,
  ExamApplication,
  ExamPerformance,
  StudentProfile,
  SubjectAssessment,
  SubjectAttendance,
} from '@jit-campus/shared';

export interface StructuredFieldRow {
  label: string;
  value: string;
}

export interface StructuredFieldGroup {
  id: string;
  title: string;
  rows: StructuredFieldRow[];
}

export function formatPortalValue(value: string | number | boolean | null | undefined): string {
  if (value === null || value === undefined || value === '') {
    return 'null';
  }
  return String(value);
}

const ASSESSMENT_PRIORITY: string[] = [
  'internal mark',
  'cie i',
  'cie ii',
  'model exam',
  'assignment1',
  'assignment2',
  'assignment3',
  'skill based test',
  'lab assessments',
  'model practical(only lab)',
  'attendance-lab',
  'attendance',
];

export function sortAssessments(
  assessments: SubjectAssessment['assessments']
): SubjectAssessment['assessments'] {
  return [...assessments].sort((a, b) => {
    const aKey = a.label.toLowerCase().trim();
    const bKey = b.label.toLowerCase().trim();
    const aIdx = ASSESSMENT_PRIORITY.indexOf(aKey);
    const bIdx = ASSESSMENT_PRIORITY.indexOf(bKey);
    if (aIdx !== -1 && bIdx !== -1) return aIdx - bIdx;
    if (aIdx !== -1) return -1;
    if (bIdx !== -1) return 1;
    return aKey.localeCompare(bKey);
  });
}

export function sortSubjectsByCode<T extends { subjectCode: string }>(subjects: T[]): T[] {
  return [...subjects].sort((a, b) =>
    a.subjectCode.localeCompare(b.subjectCode, undefined, { numeric: true, sensitivity: 'base' })
  );
}

export function sortExamApplications(apps: ExamApplication[]): ExamApplication[] {
  return [...apps].sort((a, b) => {
    if (b.semester !== a.semester) return b.semester - a.semester;
    return a.subjectCode.localeCompare(b.subjectCode, undefined, {
      numeric: true,
      sensitivity: 'base',
    });
  });
}

export function sortAttendanceSubjects(subjects: SubjectAttendance[]): SubjectAttendance[] {
  return sortSubjectsByCode(subjects);
}

export function sortCircularsNewestFirst(circulars: Circular[]): Circular[] {
  return [...circulars].sort((a, b) => {
    if (a.isPinned !== b.isPinned) return a.isPinned ? -1 : 1;
    const aTime = Date.parse(a.publishedAt);
    const bTime = Date.parse(b.publishedAt);
    if (Number.isFinite(aTime) && Number.isFinite(bTime) && bTime !== aTime) {
      return bTime - aTime;
    }
    return b.publishedAt.localeCompare(a.publishedAt);
  });
}

export interface MarksOverviewStats {
  totalScored: number;
  totalMax: number;
  percentage: number;
  passedCount: number;
  reappearCount: number;
  pendingCount: number;
}

export function computeMarksOverview(perf: ExamPerformance | null): MarksOverviewStats {
  if (!perf || perf.subjects.length === 0) {
    return {
      totalScored: 0,
      totalMax: 0,
      percentage: 0,
      passedCount: 0,
      reappearCount: 0,
      pendingCount: 0,
    };
  }
  const totalScored = perf.subjects.reduce((sum, s) => sum + s.totalScored, 0);
  const totalMax = perf.subjects.reduce((sum, s) => sum + s.totalMax, 0);
  const percentage = totalMax > 0 ? Math.round((totalScored / totalMax) * 10000) / 100 : 0;
  return {
    totalScored: Math.round(totalScored * 100) / 100,
    totalMax: Math.round(totalMax * 100) / 100,
    percentage,
    passedCount: perf.subjects.filter((s) => s.gradeStatus === 'PASS').length,
    reappearCount: perf.subjects.filter((s) => s.gradeStatus === 'REAPPEAR').length,
    pendingCount: perf.subjects.filter((s) => s.gradeStatus === 'PENDING').length,
  };
}

function normalizeKey(label: string): string {
  return label.toLowerCase().replace(/[^a-z0-9]/g, '');
}

const PERSONAL_KEYS = [
  'dob',
  'date of birth',
  'gender',
  'blood',
  'nationality',
  'religion',
  'community',
  'caste',
  'mother tongue',
  'aadhar',
  'aadhaar',
  'emis',
  'abc id',
  'umis',
];

const PARENT_KEYS = ['father', 'mother', 'guardian', 'parent', 'occupation', 'annual income'];

const ADDRESS_AND_EDU_KEYS = [
  'address',
  'street',
  'city',
  'district',
  'taluk',
  'state',
  'pin',
  'sslc',
  'hsc',
  '10th',
  '12th',
  'medium',
  'school',
  'board',
  'quota',
  'first graduate',
];

/**
 * Orders every student profile field and raw ROVAN portal field into structured groups
 * with deterministic intra-group ordering and deduplication.
 */
export function groupProfileFields(profile: StudentProfile): StructuredFieldGroup[] {
  const seen = new Set<string>();

  const claimRow = (label: string, value: string): StructuredFieldRow | null => {
    const norm = normalizeKey(label);
    if (!norm || seen.has(norm)) return null;
    seen.add(norm);
    return { label, value };
  };

  const academicIdentityRows: StructuredFieldRow[] = [
    claimRow('Full Name', formatPortalValue(profile.fullName)),
    claimRow('Roll No', formatPortalValue(profile.rollNumber)),
    claimRow('Register No', formatPortalValue(profile.registerNumber)),
    claimRow('Department', formatPortalValue(profile.department)),
    claimRow('Batch', formatPortalValue(profile.batch)),
    claimRow('Regulation', formatPortalValue(profile.regulation)),
    claimRow(
      'Semester',
      profile.semester !== null ? `Semester ${profile.semester}` : 'null'
    ),
    claimRow('Section', formatPortalValue(profile.section)),
    claimRow('Mentor', formatPortalValue(profile.mentorName)),
  ].filter((r): r is StructuredFieldRow => r !== null);

  // Reserve aliases already covered by top-level canonical rows
  for (const alias of [
    'name',
    'studentname',
    'rollno',
    'rollnumber',
    'registerno',
    'registernumber',
    'regno',
    'dept',
    'branch',
    'programme',
    'course',
    'advisor',
    'mentorname',
    'classincharge',
    'studentmobileno',
    'mobileno',
    'emailid',
    'officialemail',
    'transport',
  ]) {
    seen.add(alias);
  }

  const contactCampusRows: StructuredFieldRow[] = [
    claimRow('Hostel / Day Scholar', formatPortalValue(profile.hostelOrDayScholar)),
    claimRow('Bus Route', formatPortalValue(profile.busRoute)),
    claimRow('Official Email', formatPortalValue(profile.officialEmail)),
    claimRow('Student Phone', formatPortalValue(profile.phone)),
    claimRow('Portal Source URL', formatPortalValue(profile.sourceUrl)),
  ].filter((r): r is StructuredFieldRow => r !== null);

  const personalRows: StructuredFieldRow[] = [];
  const parentRows: StructuredFieldRow[] = [];
  const addressEduRows: StructuredFieldRow[] = [];
  const semesterAttendanceRows: StructuredFieldRow[] = [];
  const otherRows: StructuredFieldRow[] = [];

  const rawEntries = Object.entries(profile.rawFields ?? {}).sort(([a], [b]) =>
    a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' })
  );

  for (const [rawKey, rawVal] of rawEntries) {
    const row = claimRow(rawKey, formatPortalValue(rawVal));
    if (!row) continue;

    const lower = rawKey.toLowerCase();
    if (lower.startsWith('attendance sem')) {
      semesterAttendanceRows.push(row);
    } else if (PARENT_KEYS.some((k) => lower.includes(k))) {
      parentRows.push(row);
    } else if (PERSONAL_KEYS.some((k) => lower.includes(k))) {
      personalRows.push(row);
    } else if (ADDRESS_AND_EDU_KEYS.some((k) => lower.includes(k))) {
      addressEduRows.push(row);
    } else {
      otherRows.push(row);
    }
  }

  // Order Attendance SEM IV -> SEM III -> SEM II -> SEM I
  const romanOrder: Record<string, number> = {
    'attendance sem viii': 8,
    'attendance sem vii': 7,
    'attendance sem vi': 6,
    'attendance sem v': 5,
    'attendance sem iv': 4,
    'attendance sem iii': 3,
    'attendance sem ii': 2,
    'attendance sem i': 1,
  };
  semesterAttendanceRows.sort((a, b) => {
    const aRank = romanOrder[a.label.toLowerCase()] ?? 0;
    const bRank = romanOrder[b.label.toLowerCase()] ?? 0;
    return bRank - aRank;
  });

  const groups: StructuredFieldGroup[] = [
    { id: 'academic', title: '1. Academic Identity', rows: academicIdentityRows },
    { id: 'contact', title: '2. Campus Mode & Contact', rows: contactCampusRows },
  ];

  if (personalRows.length > 0) {
    groups.push({ id: 'personal', title: '3. Personal Details', rows: personalRows });
  }
  if (parentRows.length > 0) {
    groups.push({ id: 'parent', title: '4. Parent / Guardian Details', rows: parentRows });
  }
  if (addressEduRows.length > 0) {
    groups.push({ id: 'address', title: '5. Address & Academic History', rows: addressEduRows });
  }
  if (semesterAttendanceRows.length > 0) {
    groups.push({
      id: 'sem-attendance',
      title: '6. Semester Attendance History',
      rows: semesterAttendanceRows,
    });
  }
  if (otherRows.length > 0) {
    groups.push({ id: 'other', title: '7. Additional Portal Fields', rows: otherRows });
  }

  return groups;
}
