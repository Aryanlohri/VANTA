import { Request, Response, NextFunction } from 'express';
import { AppError, ERROR_CODES, isValidUuid } from '@aicr/shared';
import { UserModel } from '../models/user.model';

/**
 * Enforce admin privileges against the database record for the verified JWT user.
 * Never trusts client-supplied `x-user-role` headers directly.
 */
export async function isAdmin(req: Request, _res: Response, next: NextFunction) {
  try {
    const userId = (req as any).userId as string | undefined;
    if (!userId || !isValidUuid(userId)) {
      return next(new AppError('Forbidden: Admin access required', 403, ERROR_CODES.UNAUTHORIZED));
    }

    const user = await UserModel.findById(userId);
    if (!user || user.role !== 'admin') {
      return next(new AppError('Forbidden: Admin access required', 403, ERROR_CODES.UNAUTHORIZED));
    }

    next();
  } catch (error) {
    next(error);
  }
}
