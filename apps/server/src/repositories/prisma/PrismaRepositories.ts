import { Prisma, PrismaClient } from '@prisma/client';
import {
  Circular,
  CircularAudience,
  CreateCircularInput,
  CreateLeaveRequestInput,
  CreateTicketInput,
  Department,
  GeoCheckInRecord,
  HelpDeskTicket,
  LeaveApprovalStep,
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

export function createPrismaRepositories(prisma: PrismaClient): RepositoryContainer {
  const users: IUserRepository = {
    async findByIdentifier(identifier) {
      const normalized = identifier.trim();
      const row = await prisma.user.findFirst({
        where: {
          OR: [
            { rollNumber: { equals: normalized, mode: 'insensitive' } },
            { email: { equals: normalized, mode: 'insensitive' } },
            { registerNumber: { equals: normalized, mode: 'insensitive' } },
            { employeeId: { equals: normalized, mode: 'insensitive' } },
          ],
        },
      });
      if (!row) return null;
      return {
        id: row.id,
        rollNumber: row.rollNumber,
        email: row.email,
        name: row.name,
        role: row.role as Role,
        department: (row.department as Department) || null,
        registerNumber: row.registerNumber,
        employeeId: row.employeeId,
      };
    },
    async findById(id) {
      const row = await prisma.user.findUnique({ where: { id } });
      if (!row) return null;
      return {
        id: row.id,
        rollNumber: row.rollNumber,
        email: row.email,
        name: row.name,
        role: row.role as Role,
        department: (row.department as Department) || null,
        registerNumber: row.registerNumber,
        employeeId: row.employeeId,
      };
    },
    async upsertPortalUser(input) {
      const normalizedRoll = input.rollNumber.trim().toUpperCase();
      const row = await prisma.user.upsert({
        where: { rollNumber: normalizedRoll },
        update: {
          name: input.name ?? normalizedRoll,
          department: input.department ?? '',
          registerNumber: input.registerNumber ?? null,
          email: input.email ? input.email.toLowerCase() : null,
        },
        create: {
          rollNumber: normalizedRoll,
          email: input.email ? input.email.toLowerCase() : null,
          passwordHash: '',
          name: input.name ?? normalizedRoll,
          role: input.role,
          department: input.department ?? '',
          registerNumber: input.registerNumber ?? null,
          employeeId: input.employeeId ?? null,
        },
      });
      return {
        id: row.id,
        rollNumber: row.rollNumber,
        email: row.email,
        name: row.name,
        role: row.role as Role,
        department: (row.department as Department) || null,
        registerNumber: row.registerNumber,
        employeeId: row.employeeId,
      };
    },
    async updateProfileMeta(id, patch) {
      const row = await prisma.user.update({
        where: { id },
        data: {
          ...(patch.name !== undefined ? { name: patch.name ?? '' } : {}),
          ...(patch.department !== undefined ? { department: patch.department ?? '' } : {}),
          ...(patch.registerNumber !== undefined ? { registerNumber: patch.registerNumber } : {}),
          ...(patch.email !== undefined ? { email: patch.email ? patch.email.toLowerCase() : null } : {}),
        },
      });
      return {
        id: row.id,
        rollNumber: row.rollNumber,
        email: row.email,
        name: row.name,
        role: row.role as Role,
        department: (row.department as Department) || null,
        registerNumber: row.registerNumber,
        employeeId: row.employeeId,
      };
    },
    async listPublicUsers() {
      const rows = await prisma.user.findMany();
      return rows.map((row) => ({
        id: row.id,
        rollNumber: row.rollNumber,
        email: row.email,
        name: row.name,
        role: row.role as Role,
        department: (row.department as Department) || null,
        registerNumber: row.registerNumber,
        employeeId: row.employeeId,
      }));
    },
  };

  const leaves: ILeaveRepository = {
    async listAll(filter) {
      const rows = await prisma.leaveRequest.findMany({
        where: {
          applicantId: filter?.applicantId,
          department: filter?.department ?? undefined,
        },
        orderBy: { createdAt: 'desc' },
      });
      return rows.map((r) => ({
        id: r.id,
        applicantId: r.applicantId,
        applicantName: r.applicantName,
        applicantRole: r.applicantRole as Role,
        department: r.department as Department,
        type: r.type,
        startDate: r.startDate,
        endDate: r.endDate,
        reason: r.reason,
        eventName: r.eventName ?? undefined,
        status: r.status,
        approvals: r.approvalsJson as unknown as LeaveApprovalStep[],
        createdAt: r.createdAt.toISOString(),
        updatedAt: r.updatedAt.toISOString(),
      }));
    },
    async findById(id) {
      const r = await prisma.leaveRequest.findUnique({ where: { id } });
      if (!r) return null;
      return {
        id: r.id,
        applicantId: r.applicantId,
        applicantName: r.applicantName,
        applicantRole: r.applicantRole as Role,
        department: r.department as Department,
        type: r.type,
        startDate: r.startDate,
        endDate: r.endDate,
        reason: r.reason,
        eventName: r.eventName ?? undefined,
        status: r.status,
        approvals: r.approvalsJson as unknown as LeaveApprovalStep[],
        createdAt: r.createdAt.toISOString(),
        updatedAt: r.updatedAt.toISOString(),
      };
    },
    async create(applicant: User, input: CreateLeaveRequestInput) {
      const initialApprovals: LeaveApprovalStep[] = [
        { stage: 'HOD', decision: 'PENDING' },
        { stage: 'ADMIN', decision: 'PENDING' },
      ];
      const r = await prisma.leaveRequest.create({
        data: {
          applicantId: applicant.id,
          applicantName: applicant.name ?? applicant.rollNumber,
          applicantRole: applicant.role,
          department: applicant.department ?? '',
          type: input.type,
          startDate: input.startDate,
          endDate: input.endDate,
          reason: input.reason,
          eventName: input.eventName,
          status: 'PENDING_HOD',
          approvalsJson: initialApprovals as unknown as Prisma.InputJsonValue,
        },
      });
      return {
        id: r.id,
        applicantId: r.applicantId,
        applicantName: r.applicantName,
        applicantRole: r.applicantRole as Role,
        department: r.department as Department,
        type: r.type,
        startDate: r.startDate,
        endDate: r.endDate,
        reason: r.reason,
        eventName: r.eventName ?? undefined,
        status: r.status,
        approvals: initialApprovals,
        createdAt: r.createdAt.toISOString(),
        updatedAt: r.updatedAt.toISOString(),
      };
    },
    async update(leave: LeaveRequest) {
      const r = await prisma.leaveRequest.update({
        where: { id: leave.id },
        data: {
          status: leave.status,
          approvalsJson: leave.approvals as unknown as Prisma.InputJsonValue,
        },
      });
      return {
        ...leave,
        updatedAt: r.updatedAt.toISOString(),
      };
    },
  };

  const checkIns: IGeoCheckInRepository = {
    async listByUser(userId) {
      const rows = await prisma.geoCheckIn.findMany({
        where: { userId },
        orderBy: { checkedInAt: 'desc' },
      });
      return rows.map((r) => ({
        id: r.id,
        userId: r.userId,
        userName: r.userName,
        userRole: r.userRole as Role,
        department: r.department as Department,
        latitude: r.latitude,
        longitude: r.longitude,
        distanceMeters: r.distanceMeters,
        withinGeoFence: r.withinGeoFence,
        note: r.note ?? undefined,
        checkedInAt: r.checkedInAt.toISOString(),
      }));
    },
    async listAll() {
      const rows = await prisma.geoCheckIn.findMany({ orderBy: { checkedInAt: 'desc' } });
      return rows.map((r) => ({
        id: r.id,
        userId: r.userId,
        userName: r.userName,
        userRole: r.userRole as Role,
        department: r.department as Department,
        latitude: r.latitude,
        longitude: r.longitude,
        distanceMeters: r.distanceMeters,
        withinGeoFence: r.withinGeoFence,
        note: r.note ?? undefined,
        checkedInAt: r.checkedInAt.toISOString(),
      }));
    },
    async create(record: Omit<GeoCheckInRecord, 'id'>) {
      const r = await prisma.geoCheckIn.create({
        data: {
          userId: record.userId,
          userName: record.userName ?? '',
          userRole: record.userRole,
          department: record.department ?? '',
          latitude: record.latitude,
          longitude: record.longitude,
          distanceMeters: record.distanceMeters,
          withinGeoFence: record.withinGeoFence,
          note: record.note,
        },
      });
      return { ...record, id: r.id, checkedInAt: r.checkedInAt.toISOString() };
    },
  };

  const helpDesk: IHelpDeskRepository = {
    async listAll(filter) {
      const rows = await prisma.helpDeskTicket.findMany({
        where: {
          requesterId: filter?.requesterId,
          department: filter?.department ?? undefined,
          status: filter?.status,
        },
        include: { comments: { orderBy: { createdAt: 'asc' } } },
        orderBy: { updatedAt: 'desc' },
      });
      return rows.map((r) => ({
        id: r.id,
        ticketNumber: r.ticketNumber,
        requesterId: r.requesterId,
        requesterName: r.requesterName,
        department: r.department as Department,
        category: r.category,
        priority: r.priority,
        status: r.status,
        subject: r.subject,
        description: r.description,
        assignedTo: r.assignedTo ?? undefined,
        comments: r.comments.map((c) => ({
          id: c.id,
          authorId: c.authorId,
          authorName: c.authorName,
          authorRole: c.authorRole as Role,
          message: c.message,
          createdAt: c.createdAt.toISOString(),
        })),
        createdAt: r.createdAt.toISOString(),
        updatedAt: r.updatedAt.toISOString(),
      }));
    },
    async findById(id) {
      const r = await prisma.helpDeskTicket.findFirst({
        where: { OR: [{ id }, { ticketNumber: id }] },
        include: { comments: { orderBy: { createdAt: 'asc' } } },
      });
      if (!r) return null;
      return {
        id: r.id,
        ticketNumber: r.ticketNumber,
        requesterId: r.requesterId,
        requesterName: r.requesterName,
        department: r.department as Department,
        category: r.category,
        priority: r.priority,
        status: r.status,
        subject: r.subject,
        description: r.description,
        assignedTo: r.assignedTo ?? undefined,
        comments: r.comments.map((c) => ({
          id: c.id,
          authorId: c.authorId,
          authorName: c.authorName,
          authorRole: c.authorRole as Role,
          message: c.message,
          createdAt: c.createdAt.toISOString(),
        })),
        createdAt: r.createdAt.toISOString(),
        updatedAt: r.updatedAt.toISOString(),
      };
    },
    async create(requester: User, input: CreateTicketInput) {
      const ticketNumber = `JIT-HD-${Math.floor(1000 + Math.random() * 9000)}`;
      const r = await prisma.helpDeskTicket.create({
        data: {
          ticketNumber,
          requesterId: requester.id,
          requesterName: requester.name ?? requester.rollNumber,
          department: requester.department ?? '',
          category: input.category,
          priority: input.priority,
          status: 'OPEN',
          subject: input.subject,
          description: input.description,
        },
        include: { comments: true },
      });
      return {
        id: r.id,
        ticketNumber: r.ticketNumber,
        requesterId: r.requesterId,
        requesterName: r.requesterName,
        department: r.department as Department,
        category: r.category,
        priority: r.priority,
        status: r.status,
        subject: r.subject,
        description: r.description,
        comments: [],
        createdAt: r.createdAt.toISOString(),
        updatedAt: r.updatedAt.toISOString(),
      };
    },
    async updateStatus(id, status: TicketStatus, assignedTo) {
      const existing = await prisma.helpDeskTicket.findFirst({
        where: { OR: [{ id }, { ticketNumber: id }] },
      });
      if (!existing) return null;
      const updated = await prisma.helpDeskTicket.update({
        where: { id: existing.id },
        data: { status, assignedTo },
        include: { comments: true },
      });
      return {
        id: updated.id,
        ticketNumber: updated.ticketNumber,
        requesterId: updated.requesterId,
        requesterName: updated.requesterName,
        department: updated.department as Department,
        category: updated.category,
        priority: updated.priority,
        status: updated.status,
        subject: updated.subject,
        description: updated.description,
        assignedTo: updated.assignedTo ?? undefined,
        comments: updated.comments.map((c) => ({
          id: c.id,
          authorId: c.authorId,
          authorName: c.authorName,
          authorRole: c.authorRole as Role,
          message: c.message,
          createdAt: c.createdAt.toISOString(),
        })),
        createdAt: updated.createdAt.toISOString(),
        updatedAt: updated.updatedAt.toISOString(),
      };
    },
    async addComment(ticketId, author, message): Promise<TicketComment | null> {
      const existing = await prisma.helpDeskTicket.findFirst({
        where: { OR: [{ id: ticketId }, { ticketNumber: ticketId }] },
      });
      if (!existing) return null;
      const c = await prisma.ticketComment.create({
        data: {
          ticketId: existing.id,
          authorId: author.id,
          authorName: author.name ?? '',
          authorRole: author.role,
          message,
        },
      });
      return {
        id: c.id,
        authorId: c.authorId,
        authorName: c.authorName,
        authorRole: c.authorRole as Role,
        message: c.message,
        createdAt: c.createdAt.toISOString(),
      };
    },
  };

  const circulars: ICircularRepository = {
    async list(department?: CircularAudience) {
      const rows = await prisma.circular.findMany({
        where:
          !department || department === 'ALL'
            ? undefined
            : { OR: [{ department }, { department: 'ALL' }] },
        orderBy: [{ isPinned: 'desc' }, { publishedAt: 'desc' }],
      });
      return rows.map((r) => ({
        id: r.id,
        referenceCode: r.referenceCode,
        title: r.title,
        content: r.content,
        department: r.department as CircularAudience,
        issuedBy: r.issuedBy,
        authorRole: r.authorRole,
        isPinned: r.isPinned,
        publishedAt: r.publishedAt.toISOString(),
      }));
    },
    async create(author: User, input: CreateCircularInput) {
      const r = await prisma.circular.create({
        data: {
          referenceCode: `JIT/${input.department}/2026/${Math.floor(100 + Math.random() * 900)}`,
          title: input.title,
          content: input.content,
          department: input.department,
          issuedBy: author.name ?? author.rollNumber,
          authorRole: author.role,
          isPinned: input.isPinned,
        },
      });
      return {
        id: r.id,
        referenceCode: r.referenceCode,
        title: r.title,
        content: r.content,
        department: r.department as CircularAudience,
        issuedBy: r.issuedBy,
        authorRole: r.authorRole,
        isPinned: r.isPinned,
        publishedAt: r.publishedAt.toISOString(),
      };
    },
  };

  return { users, leaves, checkIns, helpDesk, circulars };
}
