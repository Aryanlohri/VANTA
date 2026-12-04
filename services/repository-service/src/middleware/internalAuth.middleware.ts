import { Request, Response, NextFunction } from 'express';
import { createLogger, verifyInternalSecretHeader, getInternalServiceSecret } from '@aicr/shared';

const logger = createLogger('repository-service:internal-auth');

export function requireInternalSecret(
  req: Request,
  res: Response,
  next: NextFunction
): void {
  try {
    getInternalServiceSecret();
  } catch (err: any) {
    logger.fatal(err.message);
    process.exit(1);
  }

  if (!verifyInternalSecretHeader(req.headers['x-internal-secret'])) {
    logger.warn({ path: req.path, ip: req.ip }, 'Rejected external/unauthenticated internal call');
    res.status(403).json({
      success: false,
      error: { code: 'FORBIDDEN', message: 'Access denied' },
    });
    return;
  }

  next();
}
