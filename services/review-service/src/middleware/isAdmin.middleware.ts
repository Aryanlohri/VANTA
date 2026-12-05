import { Request, Response, NextFunction } from 'express';
import { AppError, ERROR_CODES, isConfiguredAdmin } from '@aicr/shared';

export function isAdmin(req: Request, _res: Response, next: NextFunction) {
  const role = req.headers['x-user-role'];
  const username = req.headers['x-username'];
  const hasAdminConfig = Boolean(process.env.ADMIN_GITHUB_USERNAMES?.trim());

  if (role !== 'admin' || (hasAdminConfig && !isConfiguredAdmin(username))) {
    return next(new AppError('Forbidden: Admin access required', 403, ERROR_CODES.UNAUTHORIZED));
  }
  next();
}
