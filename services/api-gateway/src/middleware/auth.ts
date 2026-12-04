// ============================================
// API Gateway — Auth Middleware
// ============================================

import { Request, Response, NextFunction } from 'express';
import axios from 'axios';
import {
  createLogger,
  AuthError,
  ERROR_CODES,
  SERVICE_PORTS,
  getInternalServiceSecret,
} from '@aicr/shared';

const logger = createLogger('api-gateway:auth');

const AUTH_SERVICE_URL =
  process.env.AUTH_SERVICE_URL || `http://localhost:${SERVICE_PORTS.AUTH_SERVICE}`;

/** Routes that don't require authentication (matched against req.path inside /api mount) */
const PUBLIC_ROUTES = [
  '/api/auth/github',
  '/api/auth/github/callback',
  '/api/auth/exchange',   // one-time code exchange — public by design
  '/api/v1/webhooks',
  '/health',
];

/**
 * Headers that an external client MUST NOT be allowed to inject.
 * Stripped BEFORE auth runs — even on public routes.
 */
const PROTECTED_HEADERS = ['x-user-id', 'x-username', 'x-user-role', 'x-internal-secret'];

function getInternalSecret(): string {
  return getInternalServiceSecret();
}

/**
 * Gateway auth middleware.
 *
 * Execution order:
 *   1. Strip any client-injected protected headers (prevents impersonation)
 *   2. Skip auth for public routes
 *   3. Extract and validate the Bearer token with the auth service
 *   4. Forward verified user identity + internal secret to downstream services
 */
export async function gatewayAuthMiddleware(
  req: Request,
  res: Response,
  next: NextFunction
) {
  // Step 1: Always strip protected headers regardless of route.
  for (const header of PROTECTED_HEADERS) {
    delete req.headers[header];
  }

  // Match against normalized URL path (without query string) to avoid prefix/query quirks
  const cleanUrl = req.originalUrl.split('?')[0];

  // Step 2: Skip JWT verification for public routes
  if (PUBLIC_ROUTES.some((route) => cleanUrl === route || cleanUrl.startsWith(`${route}/`))) {
    return next();
  }

  try {
    let token: string | undefined;
    const authHeader = req.headers.authorization;
    if (authHeader && authHeader.startsWith('Bearer ')) {
      token = authHeader.slice(7).trim();
    }

    if (!token) {
      throw new AuthError('No token provided', ERROR_CODES.UNAUTHORIZED);
    }

    // Verify token with auth service, presenting our internal secret
    const response = await axios.post(
      `${AUTH_SERVICE_URL}/auth/verify`,
      { token },
      {
        timeout: 5000,
        headers: {
          'x-internal-secret': getInternalSecret(),
        },
      }
    );

    if (response.data.success) {
      // Set verified user identity + internal secret for downstream services.
      req.headers['x-user-id'] = response.data.data.userId;
      req.headers['x-username'] = response.data.data.username;
      req.headers['x-user-role'] = response.data.data.role;
      req.headers['x-internal-secret'] = getInternalSecret();
      (req as any).userId = response.data.data.userId;
      next();
    } else {
      throw new AuthError('Invalid token', ERROR_CODES.INVALID_TOKEN);
    }
  } catch (error) {
    if (error instanceof AuthError) {
      return res.status(error.statusCode).json(error.toJSON());
    }

    if (axios.isAxiosError(error)) {
      const status = error.response?.status || 500;
      const message = error.response?.data?.error?.message || 'Authentication failed';
      return res.status(status).json({
        success: false,
        error: { code: ERROR_CODES.UNAUTHORIZED, message },
      });
    }

    logger.error({ err: error }, 'Auth middleware error');
    return res.status(500).json({
      success: false,
      error: { code: 'INTERNAL_ERROR', message: 'Authentication check failed' },
    });
  }
}
