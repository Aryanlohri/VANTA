// ============================================
// Shared Package — Public API
// ============================================

// Types
export * from './types';

// Constants
export * from './constants';

// Utilities
export { createLogger } from './utils/logger';
export type { Logger } from './utils/logger';
export { requireEnv, optionalEnv, isProduction } from './utils/env';
export {
  getJwtSecret,
  getInternalServiceSecret,
  verifyInternalSecretHeader,
  getConfiguredAdminUsernames,
  isConfiguredAdmin,
  resolveEffectiveRole,
  isValidUuid,
  isValidRepoFullName,
  isSafeGitRef,
  isSafeRepoFilePath,
  isValidReviewMode,
  sanitizeReturnUrl,
  sanitizeUserSettings,
  shouldIgnoreFilePath,
  getAllowedOrigins,
  isOriginAllowed,
  resolvePort,
  buildRedisOptions,
  buildPgConnection,
} from './utils/security';
export {
  AppError,
  AuthError,
  ForbiddenError,
  NotFoundError,
  ConflictError,
  ValidationError,
  RateLimitError,
  ServiceUnavailableError,
} from './utils/errors';
