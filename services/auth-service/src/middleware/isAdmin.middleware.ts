import { Request, Response, NextFunction } from 'express';
import { AppError, ERROR_CODES, isValidUuid, isConfiguredAdmin } from '@aicr/shared';
import { UserModel } from '../models/user.model';

/**
 * Enforce admin privileges strictly against both database user record and ADMIN_GITHUB_USERNAMES.
 * Never trusts client-supplied `x-user-role` headers directly.
 */
export async function isAdmin(req: Request, _res: Response, next: NextFunction) {
  try {
    const userId = (req as any).userId as string | undefined;
    if (!userId || !isValidUuid(userId)) {
      return next(new AppError('Forbidden: Admin access required', 403, ERROR_CODES.UNAUTHORIZED));
    }

    const user = await UserModel.findById(userId);
    if (!user || user.role !== 'admin' || !isConfiguredAdmin(user.username)) {
      return next(new AppError('Forbidden: Admin access required', 403, ERROR_CODES.UNAUTHORIZED));
    }

    next();
  } catch (error) {
    next(error);
  }
}
