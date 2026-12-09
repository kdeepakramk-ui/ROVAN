export const JIT_CAMPUS_COORDS = {
  latitude: 12.8732,
  longitude: 79.9462,
  radiusMeters: 300,
  campusName: 'Jeppiaar Institute of Technology, Kunnam',
} as const;

const EARTH_RADIUS_METERS = 6_371_000;

function toRadians(degrees: number): number {
  return (degrees * Math.PI) / 180;
}

/**
 * Computes Haversine great-circle distance in meters between two WGS-84 coordinates.
 */
export function calculateDistanceMeters(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const dLat = toRadians(lat2 - lat1);
  const dLon = toRadians(lon2 - lon1);

  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRadians(lat1)) *
      Math.cos(toRadians(lat2)) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);

  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(EARTH_RADIUS_METERS * c * 100) / 100;
}

export function isWithinCampusGeoFence(
  latitude: number,
  longitude: number,
  radiusMeters: number = JIT_CAMPUS_COORDS.radiusMeters
): { withinGeoFence: boolean; distanceMeters: number } {
  const distanceMeters = calculateDistanceMeters(
    latitude,
    longitude,
    JIT_CAMPUS_COORDS.latitude,
    JIT_CAMPUS_COORDS.longitude
  );

  return {
    withinGeoFence: distanceMeters <= radiusMeters,
    distanceMeters,
  };
}
