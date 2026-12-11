import fs from 'node:fs';
import path from 'node:path';
import {
  Circular,
  CircularAudience,
  CreateCircularInput,
  CreateLeaveRequestInput,
  CreateTicketInput,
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

export interface MemorySeedInput {
  users?: StoredUser[];
  leaves?: LeaveRequest[];
  checkIns?: GeoCheckInRecord[];
  tickets?: HelpDeskTicket[];
  circulars?: Circular[];
  persistFilePath?: string;
}

export function createMemoryRepositories(initial: MemorySeedInput = {}): RepositoryContainer {
  const store = {
    users: [...(initial.users ?? [])],
    leaves: [...(initial.leaves ?? [])],
    checkIns: [...(initial.checkIns ?? [])],
    tickets: [...(initial.tickets ?? [])],
    circulars: [...(initial.circulars ?? [])],
  };

  if (initial.persistFilePath) {
    try {
      if (fs.existsSync(initial.persistFilePath)) {
        const parsed = JSON.parse(fs.readFileSync(initial.persistFilePath, 'utf8')) as Partial<
          typeof store
        >;
        if (Array.isArray(parsed.users)) store.users = parsed.users;
        if (Array.isArray(parsed.leaves)) store.leaves = parsed.leaves;
        if (Array.isArray(parsed.checkIns)) store.checkIns = parsed.checkIns;
        if (Array.isArray(parsed.tickets)) store.tickets = parsed.tickets;
        if (Array.isArray(parsed.circulars)) store.circulars = parsed.circulars;
      }
    } catch {
      // Ignore corrupt local store
    }
  }

  const persist = () => {
    if (!initial.persistFilePath) return;
    try {
      fs.mkdirSync(path.dirname(initial.persistFilePath), { recursive: true });
      fs.writeFileSync(initial.persistFilePath, JSON.stringify(store, null, 2), 'utf8');
    } catch {
      // Ignore disk persistence errors
    }
  };

  let idCounter = 1000;
  let ticketCounter = 1001;
  let circularCounter = 1;

  const nextId = (prefix: string) => `${prefix}-${++idCounter}`;

  const users: IUserRepository = {
    async findByIdentifier(identifier) {
      const normalized = identifier.trim().toLowerCase();
      return (
        store.users.find(
          (u) =>
            u.rollNumber.toLowerCase() === normalized ||
            (u.email && u.email.toLowerCase() === normalized) ||
            (u.registerNumber && u.registerNumber.toLowerCase() === normalized) ||
            (u.employeeId && u.employeeId.toLowerCase() === normalized)
        ) ?? null
      );
    },
    async findById(id) {
      return store.users.find((u) => u.id === id) ?? null;
    },
    async upsertPortalUser(input) {
      const normalizedRoll = input.rollNumber.trim().toUpperCase();
      const existing = store.users.find((u) => u.rollNumber.toUpperCase() === normalizedRoll);
      if (existing) {
        if (input.name !== undefined) existing.name = input.name;
        if (input.department !== undefined) existing.department = input.department;
        if (input.registerNumber !== undefined) existing.registerNumber = input.registerNumber;
        if (input.email !== undefined) existing.email = input.email ? input.email.toLowerCase() : null;
        persist();
        return existing;
      }

      const created: StoredUser = {
        ...input,
        id: nextId('usr'),
        rollNumber: normalizedRoll,
        email: input.email ? input.email.toLowerCase() : null,
      };
      store.users.push(created);
      persist();
      return created;
    },
    async updateProfileMeta(id, patch) {
      const target = store.users.find((u) => u.id === id);
      if (!target) return null;
      if (patch.name !== undefined) target.name = patch.name;
      if (patch.department !== undefined) target.department = patch.department;
      if (patch.registerNumber !== undefined) target.registerNumber = patch.registerNumber;
      if (patch.email !== undefined) target.email = patch.email ? patch.email.toLowerCase() : null;
      persist();
      return target;
    },
    async listPublicUsers() {
      return [...store.users];
    },
  };

  const leaves: ILeaveRepository = {
    async listAll(filter) {
      return store.leaves
        .filter((item) => {
          if (filter?.applicantId && item.applicantId !== filter.applicantId) return false;
          if (filter?.department && item.department !== filter.department) return false;
          return true;
        })
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    },
    async findById(id) {
      return store.leaves.find((l) => l.id === id) ?? null;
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
      store.leaves.unshift(created);
      return created;
    },
    async update(leave) {
      const idx = store.leaves.findIndex((l) => l.id === leave.id);
      if (idx >= 0) {
        store.leaves[idx] = leave;
      }
      return leave;
    },
  };

  const checkIns: IGeoCheckInRepository = {
    async listByUser(userId) {
      return store.checkIns
        .filter((c) => c.userId === userId)
        .sort((a, b) => b.checkedInAt.localeCompare(a.checkedInAt));
    },
    async listAll() {
      return [...store.checkIns].sort((a, b) => b.checkedInAt.localeCompare(a.checkedInAt));
    },
    async create(record) {
      const created: GeoCheckInRecord = {
        ...record,
        id: nextId('chk'),
      };
      store.checkIns.unshift(created);
      return created;
    },
  };

  const helpDesk: IHelpDeskRepository = {
    async listAll(filter) {
      return store.tickets
        .filter((t) => {
          if (filter?.requesterId && t.requesterId !== filter.requesterId) return false;
          if (filter?.department && t.department !== filter.department) return false;
          if (filter?.status && t.status !== filter.status) return false;
          return true;
        })
        .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
    },
    async findById(id) {
      return store.tickets.find((t) => t.id === id || t.ticketNumber === id) ?? null;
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
      store.tickets.unshift(created);
      return created;
    },
    async updateStatus(id, status: TicketStatus, assignedTo) {
      const ticket = store.tickets.find((t) => t.id === id || t.ticketNumber === id);
      if (!ticket) return null;
      ticket.status = status;
      if (assignedTo !== undefined) {
        ticket.assignedTo = assignedTo;
      }
      ticket.updatedAt = new Date().toISOString();
      return ticket;
    },
    async addComment(
      ticketId,
      author: { id: string; name: string | null; role: Role },
      message: string
    ) {
      const ticket = store.tickets.find((t) => t.id === ticketId || t.ticketNumber === ticketId);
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
      return store.circulars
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
        referenceCode: `JIT/${input.department}/${new Date().getFullYear()}/${String(circularCounter++).padStart(3, '0')}`,
        title: input.title,
        content: input.content,
        department: input.department,
        issuedBy: author.name ?? author.rollNumber,
        authorRole: author.role,
        isPinned: input.isPinned,
        publishedAt: new Date().toISOString(),
      };
      store.circulars.unshift(created);
      return created;
    },
  };

  return { users, leaves, checkIns, helpDesk, circulars };
}
