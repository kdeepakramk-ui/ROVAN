import {
  CreateLeaveRequestInput,
  LeaveRequest,
  ReviewLeaveRequestInput,
  User,
} from '@jit-campus/shared';
import { ILeaveRepository } from '../repositories';
import { AppError } from '../utils/errors';

export class LeaveService {
  constructor(private readonly leaveRepo: ILeaveRepository) {}

  async listLeavesForUser(user: User): Promise<LeaveRequest[]> {
    if (user.role === 'ADMIN') {
      return this.leaveRepo.listAll();
    }
    if (user.role === 'HOD') {
      return this.leaveRepo.listAll({ department: user.department });
    }
    return this.leaveRepo.listAll({ applicantId: user.id });
  }

  async applyLeave(user: User, input: CreateLeaveRequestInput): Promise<LeaveRequest> {
    if (user.role !== 'STUDENT' && user.role !== 'FACULTY') {
      throw new AppError(
        403,
        'FORBIDDEN',
        'Only STUDENT and FACULTY accounts can submit Leave/OD applications'
      );
    }

    if (input.endDate < input.startDate) {
      throw new AppError(400, 'INVALID_DATE_RANGE', 'endDate cannot be earlier than startDate');
    }

    return this.leaveRepo.create(user, input);
  }

  async reviewLeave(
    reviewer: User,
    leaveId: string,
    input: ReviewLeaveRequestInput
  ): Promise<LeaveRequest> {
    const leave = await this.leaveRepo.findById(leaveId);
    if (!leave) {
      throw new AppError(404, 'LEAVE_NOT_FOUND', `Leave request ${leaveId} not found`);
    }

    if (leave.status === 'APPROVED' || leave.status === 'REJECTED') {
      throw new AppError(409, 'ALREADY_FINALIZED', `Leave request is already ${leave.status}`);
    }

    const now = new Date().toISOString();

    if (leave.status === 'PENDING_HOD') {
      if (reviewer.role !== 'HOD') {
        throw new AppError(
          403,
          'HOD_STAGE_REQUIRED',
          'This request is awaiting HOD approval before ADMIN review'
        );
      }
      if (reviewer.department !== leave.department) {
        throw new AppError(
          403,
          'DEPARTMENT_MISMATCH',
          `HOD of ${reviewer.department} cannot review requests from ${leave.department}`
        );
      }

      const updatedApprovals = leave.approvals.map((step) =>
        step.stage === 'HOD'
          ? {
              ...step,
              decision: input.decision,
              reviewedBy: reviewer.id,
              reviewerName: reviewer.name,
              remarks: input.remarks,
              reviewedAt: now,
            }
          : step
      );

      return this.leaveRepo.update({
        ...leave,
        status: input.decision === 'APPROVED' ? 'PENDING_ADMIN' : 'REJECTED',
        approvals: updatedApprovals,
        updatedAt: now,
      });
    }

    if (leave.status === 'PENDING_ADMIN') {
      if (reviewer.role !== 'ADMIN') {
        throw new AppError(
          403,
          'ADMIN_STAGE_REQUIRED',
          'Only ADMIN can perform final approval at PENDING_ADMIN stage'
        );
      }

      const updatedApprovals = leave.approvals.map((step) =>
        step.stage === 'ADMIN'
          ? {
              ...step,
              decision: input.decision,
              reviewedBy: reviewer.id,
              reviewerName: reviewer.name,
              remarks: input.remarks,
              reviewedAt: now,
            }
          : step
      );

      return this.leaveRepo.update({
        ...leave,
        status: input.decision === 'APPROVED' ? 'APPROVED' : 'REJECTED',
        approvals: updatedApprovals,
        updatedAt: now,
      });
    }

    throw new AppError(400, 'INVALID_STATE', 'Invalid leave approval state');
  }
}
