import { Request, Response, NextFunction } from 'express';
import { AppDataSource } from '../../data-source';
import { User } from '../entities/User';
import { AuthService } from '../../../services/authService';
import { UnauthorizedError } from '../errors';

const userRepository = AppDataSource.getRepository(User);

export interface AdminRequest extends Request {
  adminId?: number;
}

/**
 * Allows the request only if it carries a valid JWT
 * and the user in the database has role = 'admin'.
 */
export const requireAdmin = async (
  req: AdminRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const header = req.headers.authorization;
    if (!header || !header.startsWith('Bearer ')) {
      throw new UnauthorizedError('Authentication required');
    }

    const payload = await AuthService.verifyToken(header.slice(7));

    const user = await userRepository.findOne({
      where: { id: payload.userId },
      select: { id: true, role: true, isActive: true },
    });

    if (!user || !user.isActive) {
      throw new UnauthorizedError('Account not found or deactivated');
    }

    if (user.role !== 'admin') {
      res.status(403).json({ success: false, message: 'Admin access required' });
      return;
    }

    req.adminId = user.id;
    next();
  } catch (error) {
    next(error);
  }
};