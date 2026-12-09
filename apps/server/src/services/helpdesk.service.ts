import {
  AddTicketCommentInput,
  CreateTicketInput,
  HelpDeskTicket,
  TicketComment,
  TicketStatus,
  UpdateTicketStatusInput,
  User,
} from '@jit-campus/shared';
import { IHelpDeskRepository } from '../repositories';
import { AppError } from '../utils/errors';

export class HelpDeskService {
  constructor(private readonly helpDeskRepo: IHelpDeskRepository) {}

  async listTickets(user: User, statusFilter?: TicketStatus): Promise<HelpDeskTicket[]> {
    if (user.role === 'ADMIN') {
      return this.helpDeskRepo.listAll({ status: statusFilter });
    }
    if (user.role === 'HOD' || user.role === 'FACULTY') {
      return this.helpDeskRepo.listAll({ department: user.department, status: statusFilter });
    }
    return this.helpDeskRepo.listAll({ requesterId: user.id, status: statusFilter });
  }

  async getTicket(user: User, ticketId: string): Promise<HelpDeskTicket> {
    const ticket = await this.helpDeskRepo.findById(ticketId);
    if (!ticket) {
      throw new AppError(404, 'TICKET_NOT_FOUND', `Help desk ticket ${ticketId} not found`);
    }

    if (user.role === 'STUDENT' && ticket.requesterId !== user.id) {
      throw new AppError(403, 'FORBIDDEN', 'You can only view your own help desk tickets');
    }
    if ((user.role === 'HOD' || user.role === 'FACULTY') && ticket.department !== user.department) {
      throw new AppError(403, 'FORBIDDEN', 'You can only view tickets in your department');
    }

    return ticket;
  }

  async createTicket(user: User, input: CreateTicketInput): Promise<HelpDeskTicket> {
    return this.helpDeskRepo.create(user, input);
  }

  async updateStatus(
    user: User,
    ticketId: string,
    input: UpdateTicketStatusInput
  ): Promise<HelpDeskTicket> {
    if (user.role === 'STUDENT') {
      throw new AppError(403, 'FORBIDDEN', 'Students cannot modify ticket resolution status');
    }

    const updated = await this.helpDeskRepo.updateStatus(
      ticketId,
      input.status,
      input.assignedTo
    );
    if (!updated) {
      throw new AppError(404, 'TICKET_NOT_FOUND', `Help desk ticket ${ticketId} not found`);
    }
    return updated;
  }

  async addComment(
    user: User,
    ticketId: string,
    input: AddTicketCommentInput
  ): Promise<TicketComment> {
    await this.getTicket(user, ticketId);
    const comment = await this.helpDeskRepo.addComment(
      ticketId,
      { id: user.id, name: user.name, role: user.role },
      input.message
    );
    if (!comment) {
      throw new AppError(404, 'TICKET_NOT_FOUND', `Help desk ticket ${ticketId} not found`);
    }
    return comment;
  }
}
