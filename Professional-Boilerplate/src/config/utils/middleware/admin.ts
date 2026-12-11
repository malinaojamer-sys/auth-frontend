import { Request, Response, NextFunction } from 'express';
import { UnauthorizedError } from '../errors';

export interface AdminRequest extends Request {
  adminId?: number | string;
  authUser?: {
    id?: number | string;
    role?: string;
    [key: string]: unknown;
  };
}

export const requireAdmin = (
  req: AdminRequest,
  _res: Response,
  next: NextFunction
): void => {
  const role = req.authUser?.role ?? (req as Request & { user?: { role?: string } }).user?.role;
  if (role !== 'admin') {
    return next(new UnauthorizedError('Admin access required'));
  }
  next();
};