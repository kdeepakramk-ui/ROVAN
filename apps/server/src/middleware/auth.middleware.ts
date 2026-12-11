import { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { Department, Role, User } from '@jit-campus/shared';
import { env } from '../config/env';
import { AppError } from '../utils/errors';

export interface AuthenticatedUser extends User {}

export interface JwtPayload {
  sub: string;
  rollNumber: string;
  email: string | null;
  name: string | null;
  role: Role;
  department: Department | null;
  registerNumber?: string | null;
  employeeId?: string | null;
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthenticatedUser;
    }
  }
}

export function signAuthToken(user: User): string {
  const payload: JwtPayload = {
    sub: user.id,
    rollNumber: user.rollNumber,
    email: user.email,
    name: user.name,
    role: user.role,
    department: user.department,
    registerNumber: user.registerNumber,
    employeeId: user.employeeId,
  };

  return jwt.sign(payload, env.jwtSecret, {
    expiresIn: env.jwtExpiresIn as jwt.SignOptions['expiresIn'],
  });
}

export function authenticateJWT(req: Request, _res: Response, next: NextFunction): void {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    next(new AppError(401, 'UNAUTHORIZED', 'Missing or invalid Authorization header'));
    return;
  }

  const token = authHeader.slice('Bearer '.length).trim();
  try {
    const decoded = jwt.verify(token, env.jwtSecret) as JwtPayload;
    req.user = {
      id: decoded.sub,
      rollNumber: decoded.rollNumber,
      email: decoded.email,
      name: decoded.name,
      role: decoded.role,
      department: decoded.department,
      registerNumber: decoded.registerNumber,
      employeeId: decoded.employeeId,
    };
    next();
  } catch {
    next(new AppError(401, 'INVALID_TOKEN', 'JWT token is expired or invalid'));
  }
}

export function requireRole(...allowedRoles: Role[]) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.user) {
      next(new AppError(401, 'UNAUTHORIZED', 'Authentication required'));
      return;
    }

    if (!allowedRoles.includes(req.user.role)) {
      next(
        new AppError(
          403,
          'FORBIDDEN',
          `Role '${req.user.role}' is not permitted to perform this action. Required: ${allowedRoles.join(', ')}`
        )
      );
      return;
    }

    next();
  };
}
