// ============================================
// Shared Security, Validation & Config Helpers
// AI Code Review Platform (VANTA)
// ============================================

import crypto from 'crypto';

const PLACEHOLDER_SECRETS = new Set([
  'change_me_to_a_random_32_byte_hex_string',
  'change_me_to_a_random_64_char_hex_string',
  'REPLACE_WITH_GENERATED_SECRET_BEFORE_PRODUCTION',
  'dev-jwt-secret-not-for-production',
  '54c9f8565a629debb1c73d0cd89f14d3',
  'change_me_to_a_32_char_hex_string',
  'your_jwt_secret',
  'secret',
]);

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const GITHUB_FULL_NAME_REGEX = /^[a-zA-Z0-9_.-]+\/[a-zA-Z0-9_.-]+$/;
const SAFE_GIT_REF_REGEX = /^[a-zA-Z0-9_./-]{1,256}$/;
const ALLOWED_MODES = new Set(['standard', 'security', 'performance', 'style']);

function assertStrongSecret(name: string, value: string | undefined, minLength = 32): string {
  const trimmed = value?.trim() || '';
  if (!trimmed) {
    throw new Error(
      `FATAL: ${name} is required and cannot be empty. Generate one with: node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`
    );
  }
  if (PLACEHOLDER_SECRETS.has(trimmed)) {
    throw new Error(`FATAL: ${name} is set to an insecure placeholder value. Generate a cryptographically random secret.`);
  }
  if (trimmed.length < minLength) {
    throw new Error(`FATAL: ${name} must be at least ${minLength} characters long for cryptographic security.`);
  }
  return trimmed;
}

/**
 * Retrieve and validate JWT_SECRET (fail-closed; never falls back to a default secret).
 */
export function getJwtSecret(): string {
  return assertStrongSecret('JWT_SECRET', process.env.JWT_SECRET, 32);
}

/**
 * Retrieve and validate INTERNAL_SERVICE_SECRET (fail-closed).
 */
export function getInternalServiceSecret(): string {
  return assertStrongSecret('INTERNAL_SERVICE_SECRET', process.env.INTERNAL_SERVICE_SECRET, 32);
}

/**
 * Constant-time verification of X-Internal-Secret header using crypto.timingSafeEqual.
 */
export function verifyInternalSecretHeader(provided: string | string[] | undefined): boolean {
  if (typeof provided !== 'string') return false;
  const trimmed = provided.trim();
  if (!trimmed) return false;

  const expected = getInternalServiceSecret();
  const providedBuf = Buffer.from(trimmed, 'utf8');
  const expectedBuf = Buffer.from(expected, 'utf8');

  if (providedBuf.length !== expectedBuf.length) {
    return false;
  }

  return crypto.timingSafeEqual(providedBuf, expectedBuf);
}

/**
 * Return lowercase GitHub usernames configured via ADMIN_GITHUB_USERNAMES.
 * Fails closed (empty list) when unset so nobody has admin access by default.
 */
export function getConfiguredAdminUsernames(
  rawList = process.env.ADMIN_GITHUB_USERNAMES || ''
): string[] {
  return rawList
    .split(',')
    .map((entry) => entry.trim().toLowerCase())
    .filter(Boolean);
}

/**
 * Returns true strictly when the GitHub username is explicitly listed in ADMIN_GITHUB_USERNAMES.
 */
export function isConfiguredAdmin(
  username: unknown,
  rawList = process.env.ADMIN_GITHUB_USERNAMES || ''
): boolean {
  if (typeof username !== 'string' || !username.trim()) return false;
  const allowed = getConfiguredAdminUsernames(rawList);
  return allowed.includes(username.trim().toLowerCase());
}

/**
 * Resolve effective user role against ADMIN_GITHUB_USERNAMES (single source of truth).
 */
export function resolveEffectiveRole(
  username: unknown,
  rawList = process.env.ADMIN_GITHUB_USERNAMES || ''
): 'admin' | 'user' {
  return isConfiguredAdmin(username, rawList) ? 'admin' : 'user';
}

/**
 * Validate strict UUID format (v1-v5 hex hyphenated format).
 */
export function isValidUuid(value: unknown): value is string {
  return typeof value === 'string' && UUID_REGEX.test(value);
}

/**
 * Validate GitHub `owner/repo` format cleanly.
 */
export function isValidRepoFullName(fullName: unknown): fullName is string {
  return typeof fullName === 'string' && GITHUB_FULL_NAME_REGEX.test(fullName) && !fullName.includes('..');
}

/**
 * Validate a git branch/tag/SHA ref string against control characters, query injection, or traversal.
 */
export function isSafeGitRef(ref: unknown): ref is string {
  if (typeof ref !== 'string') return false;
  if (!SAFE_GIT_REF_REGEX.test(ref)) return false;
  if (ref.includes('..') || ref.startsWith('/') || ref.startsWith('-')) return false;
  return true;
}

/**
 * Prevent path traversal, backslash injection, URL-encoded dots, null bytes, and absolute paths.
 */
export function isSafeRepoFilePath(filePath: unknown): filePath is string {
  if (typeof filePath !== 'string') return false;
  if (filePath.length === 0 || filePath.length > 1000) return false;
  if (filePath.includes('\0') || filePath.includes('\\')) return false;

  let decoded: string;
  try {
    decoded = decodeURIComponent(filePath);
  } catch {
    return false;
  }

  if (decoded.includes('\0') || decoded.includes('\\')) return false;
  if (filePath.startsWith('/') || decoded.startsWith('/')) return false;

  const segments = decoded.split('/');
  for (const seg of segments) {
    if (seg === '..' || seg === '.' || seg.length === 0) {
      return false;
    }
  }
  return true;
}

/**
 * Validate allowed AI review modes.
 */
export function isValidReviewMode(mode: unknown): mode is 'standard' | 'security' | 'performance' | 'style' {
  return typeof mode === 'string' && ALLOWED_MODES.has(mode);
}

/**
 * Sanitize client redirect paths to prevent open redirect / protocol-relative attacks.
 */
export function sanitizeReturnUrl(target: unknown, fallback = '/dashboard'): string {
  if (typeof target !== 'string') return fallback;
  const trimmed = target.trim();
  if (!trimmed.startsWith('/')) return fallback;
  // Block protocol-relative URLs (//evil.com), backslashes (/\\evil.com), and control chars
  if (trimmed.startsWith('//') || trimmed.startsWith('/\\') || /[\x00-\x1f\x7f\\]/.test(trimmed)) {
    return fallback;
  }
  return trimmed;
}

/**
 * Sanitize user settings object against prototype pollution, oversized blobs, and unsafe types.
 */
export function sanitizeUserSettings(input: unknown): Record<string, unknown> {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    throw new Error('Settings must be a plain object');
  }

  const raw = input as Record<string, unknown>;
  const safe: Record<string, unknown> = {};

  for (const key of Object.keys(raw)) {
    if (key === '__proto__' || key === 'constructor' || key === 'prototype') {
      continue;
    }

    switch (key) {
      case 'emailNotifications':
      case 'autoCommitReview':
      case 'autoReviewPRs':
      case 'autoPostPrComments':
      case 'respectIgnorePaths':
      case 'compactView':
      case 'showLineNumbers':
        if (typeof raw[key] === 'boolean') safe[key] = raw[key];
        break;
      case 'defaultMode':
      case 'reviewMode':
        if (isValidReviewMode(raw[key])) safe[key] = raw[key];
        break;
      case 'ignoredPaths':
        if (typeof raw[key] === 'string') {
          safe[key] = raw[key].slice(0, 1000).trim();
        }
        break;
      case 'theme':
        if (raw[key] === 'dark' || raw[key] === 'light' || raw[key] === 'system') {
          safe[key] = raw[key];
        }
        break;
      case 'customInstructions':
        if (typeof raw[key] === 'string') {
          safe[key] = raw[key].slice(0, 2000).trim();
        }
        break;
      default:
        // Ignore unknown arbitrary fields to prevent mass assignment / storage abuse
        break;
    }
  }

  return safe;
}

/**
 * Safe pattern check for comma-separated .vantaignore glob-style entries (no ReDoS).
 */
export function shouldIgnoreFilePath(filePath: string, ignoredPathsRaw?: string): boolean {
  if (!ignoredPathsRaw || !filePath) return false;
  const normalizedPath = filePath.toLowerCase();
  const patterns = ignoredPathsRaw
    .split(',')
    .map((p) => p.trim().toLowerCase())
    .filter(Boolean);

  for (const pat of patterns) {
    if (pat.endsWith('/')) {
      const dir = pat.slice(0, -1);
      if (normalizedPath.startsWith(`${dir}/`) || normalizedPath.includes(`/${dir}/`)) return true;
    } else if (pat.startsWith('*.')) {
      const suffix = pat.slice(1);
      if (normalizedPath.endsWith(suffix)) return true;
    } else if (normalizedPath === pat || normalizedPath.endsWith(`/${pat}`)) {
      return true;
    }
  }
  return false;
}

/**
 * Normalize allowed CORS origins (handles comma-separated FRONTEND_URL / CORS_ORIGINS, strips trailing slashes).
 */
export function getAllowedOrigins(
  frontendUrl = process.env.FRONTEND_URL || 'http://localhost:3010',
  extraOrigins = process.env.CORS_ORIGINS || ''
): string[] {
  const combined = [frontendUrl, ...extraOrigins.split(',')]
    .map((origin) => origin.trim().replace(/\/+$/, ''))
    .filter((origin) => origin.length > 0 && origin !== '*');

  return Array.from(new Set(combined));
}

/**
 * Create a CORS origin callback compatible with `cors` package and `Socket.IO`.
 * Denies unknown browser origins cleanly while allowing same-server / curl requests without an Origin header.
 */
export function isOriginAllowed(
  origin: string | undefined,
  allowedOrigins: string[] = getAllowedOrigins()
): boolean {
  if (!origin) return true;
  const normalized = origin.trim().replace(/\/+$/, '');
  return allowedOrigins.includes(normalized);
}

/**
 * Resolve listen port prioritizing Railway's `PORT`, then service-specific env, then default.
 */
export function resolvePort(servicePortEnv: string | undefined, defaultPort: number): number {
  const candidates = [process.env.PORT, servicePortEnv];
  for (const candidate of candidates) {
    if (candidate !== undefined && candidate !== '') {
      const parsed = Number(candidate);
      if (Number.isInteger(parsed) && parsed > 0 && parsed <= 65535) {
        return parsed;
      }
    }
  }
  return defaultPort;
}

/**
 * Build ioredis-compatible options supporting TLS (`rediss://`) for Upstash/Redis Cloud/Railway.
 */
export function buildRedisOptions<T extends Record<string, unknown>>(
  redisUrl = process.env.REDIS_URL || 'redis://localhost:6379',
  extra?: T
): { url: string; options: T & { tls?: { rejectUnauthorized: boolean } } } {
  const isTls = redisUrl.trim().toLowerCase().startsWith('rediss://');
  const tlsConfig = isTls
    ? {
        tls: {
          rejectUnauthorized: process.env.REDIS_TLS_REJECT_UNAUTHORIZED !== 'false',
        },
      }
    : {};

  return {
    url: redisUrl,
    options: {
      ...(extra || ({} as T)),
      ...tlsConfig,
    },
  };
}

/**
 * Build PostgreSQL Knex connection configuration supporting Neon, Supabase, and Railway SSL.
 */
export function buildPgConnection(databaseUrl: string) {
  const isProd = process.env.NODE_ENV === 'production';
  const explicitSsl = process.env.DATABASE_SSL;
  const isLocal =
    databaseUrl.includes('localhost') ||
    databaseUrl.includes('127.0.0.1') ||
    databaseUrl.includes('@postgres:');

  const urlRequestsSsl =
    databaseUrl.includes('sslmode=require') ||
    databaseUrl.includes('sslmode=verify-full') ||
    databaseUrl.includes('ssl=true');

  const enableSsl =
    explicitSsl === 'true' ||
    urlRequestsSsl ||
    (isProd && explicitSsl !== 'false' && !isLocal);

  if (!enableSsl) {
    return databaseUrl;
  }

  return {
    connectionString: databaseUrl,
    ssl: {
      rejectUnauthorized: process.env.DATABASE_SSL_REJECT_UNAUTHORIZED === 'true',
    },
  };
}
