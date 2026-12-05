import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import {
  getJwtSecret,
  getInternalServiceSecret,
  verifyInternalSecretHeader,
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
} from './security';

describe('Security Utilities', () => {
  const savedEnv = { ...process.env };

  beforeEach(() => {
    process.env = { ...savedEnv };
  });

  afterEach(() => {
    process.env = { ...savedEnv };
  });

  describe('Secret Validation (Fail-Closed)', () => {
    it('throws when JWT_SECRET is missing, short, or placeholder', () => {
      delete process.env.JWT_SECRET;
      expect(() => getJwtSecret()).toThrow(/JWT_SECRET/);

      process.env.JWT_SECRET = 'dev-jwt-secret-not-for-production';
      expect(() => getJwtSecret()).toThrow(/placeholder/);

      process.env.JWT_SECRET = 'change_me_to_a_random_64_char_hex_string';
      expect(() => getJwtSecret()).toThrow(/placeholder/);

      process.env.JWT_SECRET = 'short-secret';
      expect(() => getJwtSecret()).toThrow(/at least 32/);
    });

    it('returns valid JWT_SECRET when strong', () => {
      process.env.JWT_SECRET = 'a'.repeat(64);
      expect(getJwtSecret()).toBe('a'.repeat(64));
    });

    it('verifies X-Internal-Secret using constant-time comparison', () => {
      process.env.INTERNAL_SERVICE_SECRET = 'b'.repeat(64);
      expect(getInternalServiceSecret()).toBe('b'.repeat(64));
      expect(verifyInternalSecretHeader('b'.repeat(64))).toBe(true);
      expect(verifyInternalSecretHeader('c'.repeat(64))).toBe(false);
      expect(verifyInternalSecretHeader('short')).toBe(false);
      expect(verifyInternalSecretHeader(undefined)).toBe(false);
      expect(verifyInternalSecretHeader(['b'.repeat(64)])).toBe(false);
    });

    it('restricts admin role strictly to usernames in ADMIN_GITHUB_USERNAMES', () => {
      expect(isConfiguredAdmin('Aryanlohri', '')).toBe(false);
      expect(resolveEffectiveRole('Aryanlohri', '')).toBe('user');
      expect(isConfiguredAdmin('aryanlohri', 'Aryanlohri')).toBe(true);
      expect(resolveEffectiveRole('Aryanlohri', 'Aryanlohri')).toBe('admin');
      expect(resolveEffectiveRole('otheruser', 'Aryanlohri')).toBe('user');
      expect(resolveEffectiveRole('', 'Aryanlohri,')).toBe('user');
    });
  });

  describe('Path, UUID, Repo & Redirect Validation', () => {
    it('validates UUIDs strictly', () => {
      expect(isValidUuid('550e8400-e29b-41d4-a716-446655440000')).toBe(true);
      expect(isValidUuid('not-a-uuid')).toBe(false);
      expect(isValidUuid("'; DROP TABLE users;--")).toBe(false);
      expect(isValidUuid(null)).toBe(false);
    });

    it('blocks path traversal and dangerous repo paths', () => {
      expect(isSafeRepoFilePath('src/app/page.tsx')).toBe(true);
      expect(isSafeRepoFilePath('README.md')).toBe(true);
      expect(isSafeRepoFilePath('../etc/passwd')).toBe(false);
      expect(isSafeRepoFilePath('src/../../secret')).toBe(false);
      expect(isSafeRepoFilePath('src/%2e%2e/secret')).toBe(false);
      expect(isSafeRepoFilePath('/abs/path.ts')).toBe(false);
      expect(isSafeRepoFilePath('src\\win\\path.ts')).toBe(false);
      expect(isSafeRepoFilePath('file.ts\0.png')).toBe(false);
      expect(isSafeRepoFilePath('')).toBe(false);
    });

    it('validates repo full_name and git refs', () => {
      expect(isValidRepoFullName('Aryanlohri/VANTA')).toBe(true);
      expect(isValidRepoFullName('owner/repo..git')).toBe(false);
      expect(isValidRepoFullName('owner/repo/extra')).toBe(false);
      expect(isSafeGitRef('main')).toBe(true);
      expect(isSafeGitRef('feature/oauth-fix')).toBe(true);
      expect(isSafeGitRef('--upload-pack=evil')).toBe(false);
      expect(isSafeGitRef('main..evil')).toBe(false);
    });

    it('sanitizes return URLs against open redirects', () => {
      expect(sanitizeReturnUrl('/dashboard/reviews')).toBe('/dashboard/reviews');
      expect(sanitizeReturnUrl('https://evil.com')).toBe('/dashboard');
      expect(sanitizeReturnUrl('//evil.com')).toBe('/dashboard');
      expect(sanitizeReturnUrl('/\\evil.com')).toBe('/dashboard');
      expect(sanitizeReturnUrl('javascript:alert(1)')).toBe('/dashboard');
      expect(sanitizeReturnUrl('/ok\nHeader: evil')).toBe('/dashboard');
    });

    it('validates review modes', () => {
      expect(isValidReviewMode('standard')).toBe(true);
      expect(isValidReviewMode('security')).toBe(true);
      expect(isValidReviewMode('admin')).toBe(false);
    });
  });

  describe('Settings Sanitization', () => {
    it('strips __proto__, constructor, prototype, and arbitrary keys', () => {
      const malicious = JSON.parse(
        '{"__proto__":{"isAdmin":true},"constructor":{"bad":1},"evilKey":"drop","emailNotifications":true,"autoCommitReview":false,"reviewMode":"security","ignoredPaths":"dist/, *.min.js","customInstructions":"Focus on auth"}'
      );
      const result = sanitizeUserSettings(malicious);
      expect(Object.prototype.hasOwnProperty.call(result, '__proto__')).toBe(false);
      expect(Object.prototype.hasOwnProperty.call(result, 'constructor')).toBe(false);
      expect(result).toEqual({
        emailNotifications: true,
        autoCommitReview: false,
        reviewMode: 'security',
        ignoredPaths: 'dist/, *.min.js',
        customInstructions: 'Focus on auth',
      });
    });

    it('matches ignored paths safely without regex backtracking', () => {
      const rules = 'node_modules/, dist/, *.min.js, package-lock.json';
      expect(shouldIgnoreFilePath('dist/index.js', rules)).toBe(true);
      expect(shouldIgnoreFilePath('client/node_modules/a.js', rules)).toBe(true);
      expect(shouldIgnoreFilePath('assets/app.min.js', rules)).toBe(true);
      expect(shouldIgnoreFilePath('package-lock.json', rules)).toBe(true);
      expect(shouldIgnoreFilePath('src/index.ts', rules)).toBe(false);
    });
  });

  describe('CORS, Port, Redis TLS & Postgres SSL Helpers', () => {
    it('normalizes allowed origins and rejects unknown origins', () => {
      const origins = getAllowedOrigins('https://vanta.vercel.app/', 'https://staging.vanta.app/, *');
      expect(origins).toEqual(['https://vanta.vercel.app', 'https://staging.vanta.app']);
      expect(isOriginAllowed('https://vanta.vercel.app', origins)).toBe(true);
      expect(isOriginAllowed('https://evil.com', origins)).toBe(false);
      expect(isOriginAllowed(undefined, origins)).toBe(true);
    });

    it('prioritizes PORT for Railway then service port then default', () => {
      process.env.PORT = '8080';
      expect(resolvePort('3001', 3000)).toBe(8080);
      delete process.env.PORT;
      expect(resolvePort('3001', 3000)).toBe(3001);
      expect(resolvePort(undefined, 3000)).toBe(3000);
    });

    it('enables TLS for rediss:// URLs', () => {
      const tls = buildRedisOptions('rediss://user:pass@upstash.io:6379');
      expect(tls.options.tls).toEqual({ rejectUnauthorized: true });
      const plain = buildRedisOptions('redis://localhost:6379');
      expect(plain.options.tls).toBeUndefined();
    });

    it('enables SSL automatically for production remote Postgres', () => {
      process.env.NODE_ENV = 'production';
      const conn = buildPgConnection('postgresql://user:pass@ep-cool.us-east-2.aws.neon.tech/vanta');
      expect(typeof conn).toBe('object');
      const local = buildPgConnection('postgresql://postgres:postgres@localhost:5432/vanta');
      expect(typeof local).toBe('string');
    });
  });
});
