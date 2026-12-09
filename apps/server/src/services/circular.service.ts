import {
  Circular,
  CircularAudience,
  CircularAudienceSchema,
  CreateCircularInput,
  User,
} from '@jit-campus/shared';
import { ICircularRepository } from '../repositories';
import { AppError } from '../utils/errors';

export class CircularService {
  constructor(private readonly circularRepo: ICircularRepository) {}

  async listCirculars(departmentParam?: string): Promise<Circular[]> {
    let department: CircularAudience | undefined;
    if (departmentParam) {
      const parsed = CircularAudienceSchema.safeParse(departmentParam);
      if (!parsed.success) {
        throw new AppError(
          400,
          'INVALID_DEPARTMENT',
          `Unsupported department filter: ${departmentParam}`
        );
      }
      department = parsed.data;
    }
    return this.circularRepo.list(department);
  }

  async publishCircular(user: User, input: CreateCircularInput): Promise<Circular> {
    if (user.role !== 'ADMIN' && user.role !== 'HOD') {
      throw new AppError(403, 'FORBIDDEN', 'Only HOD or ADMIN can publish circulars');
    }
    if (user.role === 'HOD' && input.department !== user.department) {
      throw new AppError(
        403,
        'DEPARTMENT_MISMATCH',
        `HOD of ${user.department} can only publish circulars for ${user.department}`
      );
    }
    return this.circularRepo.create(user, input);
  }
}
