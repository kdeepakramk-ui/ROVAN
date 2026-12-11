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
  LeaveStatus,
  Role,
  TicketComment,
  TicketStatus,
  User,
} from '@jit-campus/shared';

export interface StoredUser extends User {}

export interface IUserRepository {
  findByIdentifier(identifier: string): Promise<StoredUser | null>;
  findById(id: string): Promise<StoredUser | null>;
  upsertPortalUser(user: Omit<StoredUser, 'id'>): Promise<StoredUser>;
  updateProfileMeta(
    id: string,
    patch: Partial<Pick<User, 'name' | 'department' | 'registerNumber' | 'email'>>
  ): Promise<User | null>;
  listPublicUsers(): Promise<User[]>;
}

export interface ILeaveRepository {
  listAll(filter?: { applicantId?: string; department?: Department | null }): Promise<LeaveRequest[]>;
  findById(id: string): Promise<LeaveRequest | null>;
  create(applicant: User, input: CreateLeaveRequestInput): Promise<LeaveRequest>;
  update(leave: LeaveRequest): Promise<LeaveRequest>;
}

export interface IGeoCheckInRepository {
  listByUser(userId: string): Promise<GeoCheckInRecord[]>;
  listAll(): Promise<GeoCheckInRecord[]>;
  create(record: Omit<GeoCheckInRecord, 'id'>): Promise<GeoCheckInRecord>;
}

export interface IHelpDeskRepository {
  listAll(filter?: { requesterId?: string; department?: Department | null; status?: TicketStatus }): Promise<HelpDeskTicket[]>;
  findById(id: string): Promise<HelpDeskTicket | null>;
  create(requester: User, input: CreateTicketInput): Promise<HelpDeskTicket>;
  updateStatus(id: string, status: TicketStatus, assignedTo?: string): Promise<HelpDeskTicket | null>;
  addComment(
    ticketId: string,
    author: { id: string; name: string | null; role: Role },
    message: string
  ): Promise<TicketComment | null>;
}

export interface ICircularRepository {
  list(department?: CircularAudience): Promise<Circular[]>;
  create(author: User, input: CreateCircularInput): Promise<Circular>;
}

export interface RepositoryContainer {
  users: IUserRepository;
  leaves: ILeaveRepository;
  checkIns: IGeoCheckInRepository;
  helpDesk: IHelpDeskRepository;
  circulars: ICircularRepository;
}

export type LeaveStatusValue = LeaveStatus;
