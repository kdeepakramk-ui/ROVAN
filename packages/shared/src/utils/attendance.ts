export interface AttendanceMarginResult {
  currentPercentage: number;
  targetPercentage: number;
  isSafe: boolean;
  /** How many consecutive classes can be missed while staying >= targetPercentage */
  canMissClasses: number;
  /** How many consecutive classes must be attended to reach >= targetPercentage */
  classesNeeded: number;
}

/**
 * Calculates attendance margin against Anna University / JIT 75% threshold.
 */
export function calculateAttendanceMargin(
  attendedClasses: number,
  totalClasses: number,
  targetPercentage = 75
): AttendanceMarginResult {
  if (totalClasses <= 0) {
    return {
      currentPercentage: 100,
      targetPercentage,
      isSafe: true,
      canMissClasses: 0,
      classesNeeded: 0,
    };
  }

  const clampedAttended = Math.min(Math.max(0, attendedClasses), totalClasses);
  const currentPercentage = Math.round((clampedAttended / totalClasses) * 10000) / 100;
  const targetRatio = targetPercentage / 100;

  if (targetRatio <= 0 || targetRatio >= 1) {
    return {
      currentPercentage,
      targetPercentage,
      isSafe: currentPercentage >= targetPercentage,
      canMissClasses: 0,
      classesNeeded: 0,
    };
  }

  const isSafe = currentPercentage >= targetPercentage;

  if (isSafe) {
    // Solve: attended / (total + x) >= targetRatio  =>  x <= attended/targetRatio - total
    const canMissClasses = Math.max(0, Math.floor(clampedAttended / targetRatio - totalClasses));
    return {
      currentPercentage,
      targetPercentage,
      isSafe: true,
      canMissClasses,
      classesNeeded: 0,
    };
  }

  // Solve: (attended + x) / (total + x) >= targetRatio => x >= (targetRatio*total - attended)/(1 - targetRatio)
  const classesNeeded = Math.max(
    1,
    Math.ceil((targetRatio * totalClasses - clampedAttended) / (1 - targetRatio))
  );

  return {
    currentPercentage,
    targetPercentage,
    isSafe: false,
    canMissClasses: 0,
    classesNeeded,
  };
}
