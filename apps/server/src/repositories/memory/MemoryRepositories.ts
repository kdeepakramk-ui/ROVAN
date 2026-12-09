import bcrypt from 'bcryptjs';
import {
  Circular,
  CircularAudience,
  CreateCircularInput,
  CreateLeaveRequestInput,
  CreateTicketInput,
  Department,
  GeoCheckInRecord,
  HelpDeskTicket,
  LeaveRequest,
  Role,
  TicketComment,
  TicketStatus,
  User,
} from '@jit-campus/shared';
import {
  ICircularRepository,
  IGeoCheckInRepository,
  IHelpDeskRepository,
  ILeaveRepository,
  IUserRepository,
  RepositoryContainer,
  StoredUser,
} from '../interfaces';

const DEFAULT_DEMO_HASH = bcrypt.hashSync('jit@2026', 8);

function createSeedData() {
  const now = new Date();
  const hoursAgo = (h: number) => new Date(now.getTime() - h * 3600_000).toISOString();

  const users: StoredUser[] = [
    {
      id: 'usr-student-it-1',
      email: 'aravind.it@jeppiaarinstitute.org',
      passwordHash: DEFAULT_DEMO_HASH,
      name: 'Aravind Kumar S',
      role: 'STUDENT',
      department: 'IT',
      registerNumber: '210622205014',
    },
    {
      id: 'usr-student-cse-1',
      email: 'priya.cse@jeppiaarinstitute.org',
      passwordHash: DEFAULT_DEMO_HASH,
      name: 'Priyadharshini M',
      role: 'STUDENT',
      department: 'CSE',
      registerNumber: '210622104088',
    },
    {
      id: 'usr-faculty-it-1',
      email: 'karthik.faculty@jeppiaarinstitute.org',
      passwordHash: DEFAULT_DEMO_HASH,
      name: 'Dr. Karthik Raja V',
      role: 'FACULTY',
      department: 'IT',
      employeeId: 'JIT-FAC-104',
    },
    {
      id: 'usr-hod-it-1',
      email: 'hod.it@jeppiaarinstitute.org',
      passwordHash: DEFAULT_DEMO_HASH,
      name: 'Dr. Revathi Sundaram',
      role: 'HOD',
      department: 'IT',
      employeeId: 'JIT-HOD-IT',
    },
    {
      id: 'usr-hod-cse-1',
      email: 'hod.cse@jeppiaarinstitute.org',
      passwordHash: DEFAULT_DEMO_HASH,
      name: 'Dr. Balasubramanian R',
      role: 'HOD',
      department: 'CSE',
      employeeId: 'JIT-HOD-CSE',
    },
    {
      id: 'usr-admin-1',
      email: 'admin@jeppiaarinstitute.org',
      passwordHash: DEFAULT_DEMO_HASH,
      name: 'Principal / Dean Office',
      role: 'ADMIN',
      department: 'S&H',
      employeeId: 'JIT-ADM-001',
    },
  ];

  const leaves: LeaveRequest[] = [
    {
      id: 'leave-seed-1',
      applicantId: 'usr-student-it-1',
      applicantName: 'Aravind Kumar S',
      applicantRole: 'STUDENT',
      department: 'IT',
      type: 'ON_DUTY',
      startDate: '2026-12-14',
      endDate: '2026-12-15',
      reason: 'Representing JIT IT Dept in Smart India Hackathon Regional Finals at Anna University.',
      eventName: 'Smart India Hackathon 2026 - Regional Round',
      status: 'PENDING_HOD',
      approvals: [
        { stage: 'HOD', decision: 'PENDING' },
        { stage: 'ADMIN', decision: 'PENDING' },
      ],
      createdAt: hoursAgo(18),
      updatedAt: hoursAgo(18),
    },
    {
      id: 'leave-seed-2',
      applicantId: 'usr-faculty-it-1',
      applicantName: 'Dr. Karthik Raja V',
      applicantRole: 'FACULTY',
      department: 'IT',
      type: 'CASUAL',
      startDate: '2026-12-18',
      endDate: '2026-12-18',
      reason: 'Attending PhD Doctoral Committee review meeting at MIT Campus, Chromepet.',
      status: 'PENDING_ADMIN',
      approvals: [
        {
          stage: 'HOD',
          decision: 'APPROVED',
          reviewedBy: 'usr-hod-it-1',
          reviewerName: 'Dr. Revathi Sundaram',
          remarks: 'Class alternate arrangement verified.',
          reviewedAt: hoursAgo(10),
        },
        { stage: 'ADMIN', decision: 'PENDING' },
      ],
      createdAt: hoursAgo(24),
      updatedAt: hoursAgo(10),
    },
  ];

  const checkIns: GeoCheckInRecord[] = [
    {
      id: 'chk-seed-1',
      userId: 'usr-student-it-1',
      userName: 'Aravind Kumar S',
      userRole: 'STUDENT',
      department: 'IT',
      latitude: 12.8732,
      longitude: 79.9462,
      distanceMeters: 0,
      withinGeoFence: true,
      note: 'Morning Session - IT Block',
      checkedInAt: hoursAgo(5),
    },
  ];

  const tickets: HelpDeskTicket[] = [
    {
      id: 'tkt-seed-1',
      ticketNumber: 'JIT-HD-1001',
      requesterId: 'usr-student-it-1',
      requesterName: 'Aravind Kumar S',
      department: 'IT',
      category: 'EXAM_CELL',
      priority: 'HIGH',
      status: 'IN_PROGRESS',
      subject: 'Hall Ticket Name Spelling Correction',
      description:
        'Initial letter in my Anna University examination application appears as S. Aravindkumar instead of Aravind Kumar S.',
      assignedTo: 'Exam Cell Coordinator',
      comments: [
        {
          id: 'cmt-seed-1',
          authorId: 'usr-admin-1',
          authorName: 'Principal / Dean Office',
          authorRole: 'ADMIN',
          message: 'Forwarded to CoE verification desk with 10th marksheet attachment.',
          createdAt: hoursAgo(6),
        },
      ],
      createdAt: hoursAgo(20),
      updatedAt: hoursAgo(6),
    },
    {
      id: 'tkt-seed-2',
      ticketNumber: 'JIT-HD-1002',
      requesterId: 'usr-student-cse-1',
      requesterName: 'Priyadharshini M',
      department: 'CSE',
      category: 'IT_SUPPORT',
      priority: 'MEDIUM',
      status: 'OPEN',
      subject: 'Campus Wi-Fi Captive Portal Password Reset',
      description: 'Unable to authenticate on JIT-STUDENTS-5G SSID in CSE Lab 2.',
      comments: [],
      createdAt: hoursAgo(4),
      updatedAt: hoursAgo(4),
    },
  ];

  const circulars: Circular[] = [
    {
      id: 'cir-seed-1',
      referenceCode: 'JIT/CIR/2026/041',
      title: 'Anna University End Semester Exam Registration & Hall Ticket Schedule',
      content:
        'All students must verify CIA & SEA marks on the portal and complete exam fee payments before Friday 4:00 PM.',
      department: 'ALL',
      issuedBy: 'Office of the Controller of Examinations',
      authorRole: 'ADMIN',
      isPinned: true,
      publishedAt: hoursAgo(12),
    },
    {
      id: 'cir-seed-2',
      referenceCode: 'JIT/IT/2026/019',
      title: 'Department of IT — National Level Hackathon OD Guidelines',
      content:
        'Students shortlisted for SIH / IEEE hackathons must submit OD requests at least 48 hours prior with invitation proof for HOD & Principal approval.',
      department: 'IT',
      issuedBy: 'Dr. Revathi Sundaram',
      authorRole: 'HOD',
      isPinned: true,
      publishedAt: hoursAgo(9),
    },
    {
      id: 'cir-seed-3',
      referenceCode: 'JIT/CSE/2026/014',
      title: 'Cloud & DevOps Industry Workshop for III Year CSE',
      content:
        'Hands-on Kubernetes & AWS workshop scheduled on Thursday at Auditorium II from 9:30 AM to 3:30 PM.',
      department: 'CSE',
      issuedBy: 'Dr. Balasubramanian R',
      authorRole: 'HOD',
      isPinned: false,
      publishedAt: hoursAgo(7),
    },
    {
      id: 'cir-seed-4',
      referenceCode: 'JIT/AIDS/2026/008',
      title: 'AI&DS Kaggle Data Sprint & Paper Presentation Call',
      content:
        'Teams from AI&DS and CSBS are invited to submit abstracts for the Annual GenAI Symposium.',
      department: 'AI&DS',
      issuedBy: 'Department of AI&DS',
      authorRole: 'HOD',
      isPinned: false,
      publishedAt: hoursAgo(5),
    },
    {
      id: 'cir-seed-5',
      referenceCode: 'JIT/ECE/2026/011',
      title: 'VLSI & Embedded Systems Lab Calibration Notice',
      content:
        'ECE and MECH students utilizing the IoT Makerspace must log equipment check-out via campus ID.',
      department: 'ECE',
      issuedBy: 'Department of ECE',
      authorRole: 'HOD',
      isPinned: false,
      publishedAt: hoursAgo(3),
    },
    {
      id: 'cir-seed-6',
      referenceCode: 'JIT/MBA/2026/005',
      title: 'MBA Corporate Conclave & Placement Readiness Mock Interviews',
      content:
        'Mandatory mock HR panels for MBA & CSBS pre-final cohorts at Seminar Hall A.',
      department: 'MBA',
      issuedBy: 'School of Management (MBA)',
      authorRole: 'HOD',
      isPinned: false,
      publishedAt: hoursAgo(2),
    },
  ];

  return { users, leaves, checkIns, tickets, circulars };
}

export function createMemoryRepositories(): RepositoryContainer {
  const seed = createSeedData();
  let idCounter = 2000;
  let ticketCounter = 1003;
  let circularCounter = 42;

  const nextId = (prefix: string) => `${prefix}-${++idCounter}`;

  const users: IUserRepository = {
    async findByEmail(email) {
      return seed.users.find((u) => u.email.toLowerCase() === email.toLowerCase()) ?? null;
    },
    async findById(id) {
      return seed.users.find((u) => u.id === id) ?? null;
    },
    async listPublicUsers() {
      return seed.users.map(({ passwordHash: _pw, ...user }) => user);
    },
  };

  const leaves: ILeaveRepository = {
    async listAll(filter) {
      return seed.leaves
        .filter((item) => {
          if (filter?.applicantId && item.applicantId !== filter.applicantId) return false;
          if (filter?.department && item.department !== filter.department) return false;
          return true;
        })
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    },
    async findById(id) {
      return seed.leaves.find((l) => l.id === id) ?? null;
    },
    async create(applicant, input: CreateLeaveRequestInput) {
      const timestamp = new Date().toISOString();
      const created: LeaveRequest = {
        id: nextId('leave'),
        applicantId: applicant.id,
        applicantName: applicant.name,
        applicantRole: applicant.role,
        department: applicant.department,
        type: input.type,
        startDate: input.startDate,
        endDate: input.endDate,
        reason: input.reason,
        eventName: input.eventName,
        status: 'PENDING_HOD',
        approvals: [
          { stage: 'HOD', decision: 'PENDING' },
          { stage: 'ADMIN', decision: 'PENDING' },
        ],
        createdAt: timestamp,
        updatedAt: timestamp,
      };
      seed.leaves.unshift(created);
      return created;
    },
    async update(leave) {
      const idx = seed.leaves.findIndex((l) => l.id === leave.id);
      if (idx >= 0) {
        seed.leaves[idx] = leave;
      }
      return leave;
    },
  };

  const checkIns: IGeoCheckInRepository = {
    async listByUser(userId) {
      return seed.checkIns
        .filter((c) => c.userId === userId)
        .sort((a, b) => b.checkedInAt.localeCompare(a.checkedInAt));
    },
    async listAll() {
      return [...seed.checkIns].sort((a, b) => b.checkedInAt.localeCompare(a.checkedInAt));
    },
    async create(record) {
      const created: GeoCheckInRecord = {
        ...record,
        id: nextId('chk'),
      };
      seed.checkIns.unshift(created);
      return created;
    },
  };

  const helpDesk: IHelpDeskRepository = {
    async listAll(filter) {
      return seed.tickets
        .filter((t) => {
          if (filter?.requesterId && t.requesterId !== filter.requesterId) return false;
          if (filter?.department && t.department !== filter.department) return false;
          if (filter?.status && t.status !== filter.status) return false;
          return true;
        })
        .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
    },
    async findById(id) {
      return seed.tickets.find((t) => t.id === id || t.ticketNumber === id) ?? null;
    },
    async create(requester, input: CreateTicketInput) {
      const timestamp = new Date().toISOString();
      const created: HelpDeskTicket = {
        id: nextId('tkt'),
        ticketNumber: `JIT-HD-${ticketCounter++}`,
        requesterId: requester.id,
        requesterName: requester.name,
        department: requester.department,
        category: input.category,
        priority: input.priority,
        status: 'OPEN',
        subject: input.subject,
        description: input.description,
        comments: [],
        createdAt: timestamp,
        updatedAt: timestamp,
      };
      seed.tickets.unshift(created);
      return created;
    },
    async updateStatus(id, status: TicketStatus, assignedTo) {
      const ticket = seed.tickets.find((t) => t.id === id || t.ticketNumber === id);
      if (!ticket) return null;
      ticket.status = status;
      if (assignedTo !== undefined) {
        ticket.assignedTo = assignedTo;
      }
      ticket.updatedAt = new Date().toISOString();
      return ticket;
    },
    async addComment(ticketId, author: { id: string; name: string; role: Role }, message: string) {
      const ticket = seed.tickets.find((t) => t.id === ticketId || t.ticketNumber === ticketId);
      if (!ticket) return null;
      const comment: TicketComment = {
        id: nextId('cmt'),
        authorId: author.id,
        authorName: author.name,
        authorRole: author.role,
        message,
        createdAt: new Date().toISOString(),
      };
      ticket.comments.push(comment);
      ticket.updatedAt = comment.createdAt;
      return comment;
    },
  };

  const circulars: ICircularRepository = {
    async list(department?: CircularAudience) {
      return seed.circulars
        .filter((c) => {
          if (!department || department === 'ALL') return true;
          return c.department === department || c.department === 'ALL';
        })
        .sort((a, b) => {
          if (a.isPinned !== b.isPinned) return a.isPinned ? -1 : 1;
          return b.publishedAt.localeCompare(a.publishedAt);
        });
    },
    async create(author: User, input: CreateCircularInput) {
      const created: Circular = {
        id: nextId('cir'),
        referenceCode: `JIT/${input.department}/2026/0${circularCounter++}`,
        title: input.title,
        content: input.content,
        department: input.department,
        issuedBy: author.name,
        authorRole: author.role,
        isPinned: input.isPinned,
        publishedAt: new Date().toISOString(),
      };
      seed.circulars.unshift(created);
      return created;
    },
  };

  return { users, leaves, checkIns, helpDesk, circulars };
}
