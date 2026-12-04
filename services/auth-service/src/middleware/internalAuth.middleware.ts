// ============================================
// Auth Service — Internal Service Auth Middleware
// ============================================
//
// PURPOSE: Protects endpoints that are ONLY meant to be called by other
// internal microservices (e.g., /auth/verify, /auth/token/:userId).
// External callers — including authenticated users — MUST NOT reach these.
//
// HOW IT WORKS:
//   Caller sends:  X-Internal-Secret: <INTERNAL_SERVICE_SECRET from env>
//   This middleware verifies using timingSafeEqual to prevent timing attacks.
//
// ANY CHANGE TO THIS FILE must be reviewed carefully. Do NOT weaken this check.

import { Request, Response, NextFunction } from 'express';
import { createLogger, verifyInternalSecretHeader, getInternalServiceSecret } from '@aicr/shared';

const logger = createLogger('auth-service:internal-auth');

// Validate secret eagerly on first call
function ensureSecretLoaded(): void {
  try {
    getInternalServiceSecret();
  } catch (err: any) {
    logger.fatal(err.message);
    process.exit(1);
  }
}

/**
 * Middleware that enforces the X-Internal-Secret header using constant-time comparison.
 */
export function requireInternalSecret(
  req: Request,
  res: Response,
  next: NextFunction
): void {
  ensureSecretLoaded();

  const provided = req.headers['x-internal-secret'];
  if (!verifyInternalSecretHeader(provided)) {
    logger.warn(
      { path: req.path, ip: req.ip },
      'Internal endpoint accessed with missing or invalid X-Internal-Secret — rejecting'
    );
    res.status(403).json({
      success: false,
      error: { code: 'FORBIDDEN', message: 'Access denied' },
    });
    return;
  }

  next();
}
