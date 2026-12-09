import {
  GeoCheckInRecord,
  GeoCheckInRequest,
  isWithinCampusGeoFence,
  JIT_CAMPUS_COORDS,
  User,
} from '@jit-campus/shared';
import { IGeoCheckInRepository } from '../repositories';
import { AppError } from '../utils/errors';

export class CheckInService {
  constructor(private readonly checkInRepo: IGeoCheckInRepository) {}

  async checkIn(user: User, input: GeoCheckInRequest): Promise<GeoCheckInRecord> {
    const { withinGeoFence, distanceMeters } = isWithinCampusGeoFence(
      input.latitude,
      input.longitude
    );

    if (!withinGeoFence) {
      throw new AppError(
        403,
        'OUTSIDE_GEO_FENCE',
        `Check-in denied: you are ${distanceMeters}m away from ${JIT_CAMPUS_COORDS.campusName} (allowed radius: ${JIT_CAMPUS_COORDS.radiusMeters}m).`,
        {
          distanceMeters,
          allowedRadiusMeters: JIT_CAMPUS_COORDS.radiusMeters,
          campusCoordinates: {
            latitude: JIT_CAMPUS_COORDS.latitude,
            longitude: JIT_CAMPUS_COORDS.longitude,
          },
        }
      );
    }

    return this.checkInRepo.create({
      userId: user.id,
      userName: user.name,
      userRole: user.role,
      department: user.department,
      latitude: input.latitude,
      longitude: input.longitude,
      distanceMeters,
      withinGeoFence,
      note: input.note,
      checkedInAt: new Date().toISOString(),
    });
  }

  async listCheckIns(user: User): Promise<GeoCheckInRecord[]> {
    if (user.role === 'ADMIN' || user.role === 'HOD') {
      const all = await this.checkInRepo.listAll();
      return user.role === 'ADMIN'
        ? all
        : all.filter((record) => record.department === user.department);
    }
    return this.checkInRepo.listByUser(user.id);
  }
}
