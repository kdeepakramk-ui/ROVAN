import {
  AttendanceRecord,
  ExamApplication,
  ExamPerformance,
  StudentProfile,
} from '@jit-campus/shared';

/**
 * Strict bridge contract decoupling legacy Rovan/ERP portal modules
 * from REST controllers and frontend clients.
 */
export interface ICollegeDataAdapter {
  getAttendance(userId: string): Promise<AttendanceRecord>;
  getCIAPerformance(userId: string): Promise<ExamPerformance>;
  getSEAPerformance(userId: string): Promise<ExamPerformance>;
  getExamApplications(userId: string): Promise<ExamApplication[]>;
  getStudentProfile(userId: string): Promise<StudentProfile>;
}

interface MockStudentBundle {
  profile: StudentProfile;
  attendance: AttendanceRecord;
  cia: ExamPerformance;
  sea: ExamPerformance;
  examApplications: ExamApplication[];
}

function buildMockBundles(): Record<string, MockStudentBundle> {
  const now = new Date().toISOString();

  const aravindProfile: StudentProfile = {
    userId: 'usr-student-it-1',
    registerNumber: '210622205014',
    rollNumber: '22IT014',
    fullName: 'Aravind Kumar S',
    department: 'IT',
    batch: '2022-2026',
    regulation: 'Anna University R-2021',
    semester: 6,
    section: 'A',
    mentorName: 'Dr. Karthik Raja V',
    hostelOrDayScholar: 'DAY_SCHOLAR',
    busRoute: 'Route 14 - Tambaram',
    officialEmail: 'aravind.it@jeppiaarinstitute.org',
    phone: '+91 98401 22314',
  };

  const aravindSubjects = [
    {
      subjectCode: 'CCS356',
      subjectName: 'Object Oriented Software Engineering',
      facultyName: 'Dr. Karthik Raja V',
      attendedClasses: 38,
      totalClasses: 44,
    },
    {
      subjectCode: 'CS3691',
      subjectName: 'Embedded Systems and IoT',
      facultyName: 'Prof. Deepika N',
      attendedClasses: 31,
      totalClasses: 42,
    },
    {
      subjectCode: 'IT3681',
      subjectName: 'Mobile Applications Development Lab',
      facultyName: 'Prof. Vigneshwaran K',
      attendedClasses: 22,
      totalClasses: 24,
    },
    {
      subjectCode: 'CCS334',
      subjectName: 'Big Data Analytics',
      facultyName: 'Dr. Revathi Sundaram',
      attendedClasses: 35,
      totalClasses: 40,
    },
    {
      subjectCode: 'CCS346',
      subjectName: 'Exploratory Data Analysis',
      facultyName: 'Prof. Sangeetha R',
      attendedClasses: 32,
      totalClasses: 40,
    },
  ].map((s) => ({
    ...s,
    percentage: Math.round((s.attendedClasses / s.totalClasses) * 10000) / 100,
  }));

  const aravindAttended = aravindSubjects.reduce((acc, s) => acc + s.attendedClasses, 0);
  const aravindTotal = aravindSubjects.reduce((acc, s) => acc + s.totalClasses, 0);

  const priyaProfile: StudentProfile = {
    userId: 'usr-student-cse-1',
    registerNumber: '210622104088',
    rollNumber: '22CS088',
    fullName: 'Priyadharshini M',
    department: 'CSE',
    batch: '2022-2026',
    regulation: 'Anna University R-2021',
    semester: 6,
    section: 'B',
    mentorName: 'Prof. Anitha Devi T',
    hostelOrDayScholar: 'HOSTELLER',
    officialEmail: 'priya.cse@jeppiaarinstitute.org',
    phone: '+91 97890 55412',
  };

  const priyaSubjects = [
    {
      subjectCode: 'CCS356',
      subjectName: 'Object Oriented Software Engineering',
      facultyName: 'Prof. Anitha Devi T',
      attendedClasses: 41,
      totalClasses: 44,
    },
    {
      subjectCode: 'CS3691',
      subjectName: 'Embedded Systems and IoT',
      facultyName: 'Dr. Mohanraj P',
      attendedClasses: 39,
      totalClasses: 42,
    },
    {
      subjectCode: 'CCS335',
      subjectName: 'Cloud Computing',
      facultyName: 'Prof. Divya Bharathi S',
      attendedClasses: 36,
      totalClasses: 40,
    },
  ].map((s) => ({
    ...s,
    percentage: Math.round((s.attendedClasses / s.totalClasses) * 10000) / 100,
  }));

  const priyaAttended = priyaSubjects.reduce((acc, s) => acc + s.attendedClasses, 0);
  const priyaTotal = priyaSubjects.reduce((acc, s) => acc + s.totalClasses, 0);

  return {
    'usr-student-it-1': {
      profile: aravindProfile,
      attendance: {
        userId: 'usr-student-it-1',
        registerNumber: aravindProfile.registerNumber,
        semester: 6,
        overallAttended: aravindAttended,
        overallTotal: aravindTotal,
        overallPercentage: Math.round((aravindAttended / aravindTotal) * 10000) / 100,
        odHoursCredited: 12,
        lastSyncedAt: now,
        subjects: aravindSubjects,
      },
      cia: {
        userId: 'usr-student-it-1',
        registerNumber: aravindProfile.registerNumber,
        semester: 6,
        assessmentType: 'CIA',
        academicYear: '2025-2026 (Even)',
        cgpa: 8.42,
        lastSyncedAt: now,
        subjects: [
          {
            subjectCode: 'CCS356',
            subjectName: 'Object Oriented Software Engineering',
            credits: 3,
            assessments: [
              { label: 'CIA-1', scoredMarks: 43, maxMarks: 50 },
              { label: 'CIA-2', scoredMarks: 45, maxMarks: 50 },
              { label: 'Model Exam', scoredMarks: 84, maxMarks: 100 },
            ],
            totalScored: 172,
            totalMax: 200,
            gradeStatus: 'PASS',
          },
          {
            subjectCode: 'CS3691',
            subjectName: 'Embedded Systems and IoT',
            credits: 4,
            assessments: [
              { label: 'CIA-1', scoredMarks: 34, maxMarks: 50 },
              { label: 'CIA-2', scoredMarks: 38, maxMarks: 50 },
              { label: 'Model Exam', scoredMarks: 71, maxMarks: 100 },
            ],
            totalScored: 143,
            totalMax: 200,
            gradeStatus: 'PASS',
          },
          {
            subjectCode: 'CCS334',
            subjectName: 'Big Data Analytics',
            credits: 3,
            assessments: [
              { label: 'CIA-1', scoredMarks: 41, maxMarks: 50 },
              { label: 'CIA-2', scoredMarks: 44, maxMarks: 50 },
              { label: 'Model Exam', scoredMarks: 82, maxMarks: 100 },
            ],
            totalScored: 167,
            totalMax: 200,
            gradeStatus: 'PASS',
          },
        ],
      },
      sea: {
        userId: 'usr-student-it-1',
        registerNumber: aravindProfile.registerNumber,
        semester: 6,
        assessmentType: 'SEA',
        academicYear: '2025-2026 (Even)',
        cgpa: 8.42,
        lastSyncedAt: now,
        subjects: [
          {
            subjectCode: 'IT3681',
            subjectName: 'Mobile Applications Development Lab',
            credits: 2,
            assessments: [
              { label: 'Observation & Record', scoredMarks: 24, maxMarks: 25 },
              { label: 'Model Practical', scoredMarks: 46, maxMarks: 50 },
              { label: 'Viva Voce', scoredMarks: 22, maxMarks: 25 },
            ],
            totalScored: 92,
            totalMax: 100,
            gradeStatus: 'PASS',
          },
          {
            subjectCode: 'CCS346',
            subjectName: 'Exploratory Data Analysis',
            credits: 3,
            assessments: [
              { label: 'Assignment / Case Study', scoredMarks: 18, maxMarks: 20 },
              { label: 'Mini Project Review', scoredMarks: 27, maxMarks: 30 },
            ],
            totalScored: 45,
            totalMax: 50,
            gradeStatus: 'PASS',
          },
        ],
      },
      examApplications: [
        {
          id: 'EXM-2026-001',
          examSession: 'Apr/May 2026 End Semester',
          subjectCode: 'CCS356',
          subjectName: 'Object Oriented Software Engineering',
          semester: 6,
          examType: 'REGULAR',
          feeAmountInr: 225,
          paymentStatus: 'PAID',
          hallTicketReady: true,
        },
        {
          id: 'EXM-2026-002',
          examSession: 'Apr/May 2026 End Semester',
          subjectCode: 'CS3691',
          subjectName: 'Embedded Systems and IoT',
          semester: 6,
          examType: 'REGULAR',
          feeAmountInr: 225,
          paymentStatus: 'PAID',
          hallTicketReady: true,
        },
        {
          id: 'EXM-2026-003',
          examSession: 'Apr/May 2026 End Semester',
          subjectCode: 'IT3681',
          subjectName: 'Mobile Applications Development Lab',
          semester: 6,
          examType: 'REGULAR',
          feeAmountInr: 225,
          paymentStatus: 'PENDING',
          hallTicketReady: false,
        },
      ],
    },
    'usr-student-cse-1': {
      profile: priyaProfile,
      attendance: {
        userId: 'usr-student-cse-1',
        registerNumber: priyaProfile.registerNumber,
        semester: 6,
        overallAttended: priyaAttended,
        overallTotal: priyaTotal,
        overallPercentage: Math.round((priyaAttended / priyaTotal) * 10000) / 100,
        odHoursCredited: 8,
        lastSyncedAt: now,
        subjects: priyaSubjects,
      },
      cia: {
        userId: 'usr-student-cse-1',
        registerNumber: priyaProfile.registerNumber,
        semester: 6,
        assessmentType: 'CIA',
        academicYear: '2025-2026 (Even)',
        cgpa: 9.12,
        lastSyncedAt: now,
        subjects: [
          {
            subjectCode: 'CCS356',
            subjectName: 'Object Oriented Software Engineering',
            credits: 3,
            assessments: [
              { label: 'CIA-1', scoredMarks: 47, maxMarks: 50 },
              { label: 'CIA-2', scoredMarks: 48, maxMarks: 50 },
              { label: 'Model Exam', scoredMarks: 91, maxMarks: 100 },
            ],
            totalScored: 186,
            totalMax: 200,
            gradeStatus: 'PASS',
          },
        ],
      },
      sea: {
        userId: 'usr-student-cse-1',
        registerNumber: priyaProfile.registerNumber,
        semester: 6,
        assessmentType: 'SEA',
        academicYear: '2025-2026 (Even)',
        cgpa: 9.12,
        lastSyncedAt: now,
        subjects: [
          {
            subjectCode: 'CCS335',
            subjectName: 'Cloud Computing',
            credits: 3,
            assessments: [
              { label: 'Lab Exercises', scoredMarks: 24, maxMarks: 25 },
              { label: 'Mini Project', scoredMarks: 23, maxMarks: 25 },
            ],
            totalScored: 47,
            totalMax: 50,
            gradeStatus: 'PASS',
          },
        ],
      },
      examApplications: [
        {
          id: 'EXM-2026-101',
          examSession: 'Apr/May 2026 End Semester',
          subjectCode: 'CCS335',
          subjectName: 'Cloud Computing',
          semester: 6,
          examType: 'REGULAR',
          feeAmountInr: 225,
          paymentStatus: 'PAID',
          hallTicketReady: true,
        },
      ],
    },
  };
}

/**
 * Phase 1 MockBridgeAdapter returning realistic JIT/Rovan portal payloads.
 * Falls back to the primary IT student template for faculty/HOD/admin preview accounts.
 */
export class MockBridgeAdapter implements ICollegeDataAdapter {
  private readonly bundles: Record<string, MockStudentBundle>;

  constructor() {
    this.bundles = buildMockBundles();
  }

  private resolveBundle(userId: string): MockStudentBundle {
    const exact = this.bundles[userId];
    if (exact) {
      return exact;
    }

    const template = this.bundles['usr-student-it-1'];
    if (!template) {
      throw new Error('MockBridgeAdapter seed template missing');
    }

    return {
      ...template,
      profile: {
        ...template.profile,
        userId,
      },
      attendance: {
        ...template.attendance,
        userId,
      },
      cia: {
        ...template.cia,
        userId,
      },
      sea: {
        ...template.sea,
        userId,
      },
    };
  }

  async getAttendance(userId: string): Promise<AttendanceRecord> {
    return this.resolveBundle(userId).attendance;
  }

  async getCIAPerformance(userId: string): Promise<ExamPerformance> {
    return this.resolveBundle(userId).cia;
  }

  async getSEAPerformance(userId: string): Promise<ExamPerformance> {
    return this.resolveBundle(userId).sea;
  }

  async getExamApplications(userId: string): Promise<ExamApplication[]> {
    return this.resolveBundle(userId).examApplications;
  }

  async getStudentProfile(userId: string): Promise<StudentProfile> {
    return this.resolveBundle(userId).profile;
  }
}

/**
 * Phase 2/3 placeholder demonstrating how OfficialApiAdapter plugs into ICollegeDataAdapter
 * without changing REST routes or frontend clients.
 */
export class OfficialApiAdapter implements ICollegeDataAdapter {
  constructor(private readonly rovanBaseUrl: string) {}

  async getAttendance(_userId: string): Promise<AttendanceRecord> {
    throw new Error(`OfficialApiAdapter not yet wired to ${this.rovanBaseUrl}`);
  }
  async getCIAPerformance(_userId: string): Promise<ExamPerformance> {
    throw new Error(`OfficialApiAdapter not yet wired to ${this.rovanBaseUrl}`);
  }
  async getSEAPerformance(_userId: string): Promise<ExamPerformance> {
    throw new Error(`OfficialApiAdapter not yet wired to ${this.rovanBaseUrl}`);
  }
  async getExamApplications(_userId: string): Promise<ExamApplication[]> {
    throw new Error(`OfficialApiAdapter not yet wired to ${this.rovanBaseUrl}`);
  }
  async getStudentProfile(_userId: string): Promise<StudentProfile> {
    throw new Error(`OfficialApiAdapter not yet wired to ${this.rovanBaseUrl}`);
  }
}
