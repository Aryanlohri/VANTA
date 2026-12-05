#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const root = process.cwd();
const strictEnv = process.argv.includes('--strict-env');
const errors = [];
const warnings = [];

function assertExists(relPath) {
  const full = path.join(root, relPath);
  if (!fs.existsSync(full)) {
    errors.push(`Missing required file: ${relPath}`);
    return false;
  }
  return true;
}

// 1. Verify required workspace files & Dockerfiles
const requiredFiles = [
  'package.json',
  'package-lock.json',
  'docker-compose.yml',
  'Dockerfile.railway',
  'scripts/start-all-services.mjs',
  '.env.example',
  'packages/shared/package.json',
  'client/package.json',
  'client/Dockerfile',
  'client/next.config.ts',
  'services/api-gateway/package.json',
  'services/api-gateway/Dockerfile',
  'services/auth-service/package.json',
  'services/auth-service/tsconfig.migrations.json',
  'services/auth-service/Dockerfile',
  'services/repository-service/package.json',
  'services/repository-service/tsconfig.migrations.json',
  'services/repository-service/Dockerfile',
  'services/review-service/package.json',
  'services/review-service/tsconfig.migrations.json',
  'services/review-service/Dockerfile',
  'services/ai-service/package.json',
  'services/ai-service/Dockerfile',
];
for (const file of requiredFiles) {
  assertExists(file);
}

// 2. Verify .env.example (and optional .env in strict mode) contains mandatory production keys
const mandatoryEnvKeys = [
  'JWT_SECRET',
  'ENCRYPTION_KEY',
  'INTERNAL_SERVICE_SECRET',
  'GITHUB_WEBHOOK_SECRET',
  'POSTGRES_USER',
  'POSTGRES_PASSWORD',
  'POSTGRES_DB',
  'REDIS_URL',
  'GEMINI_API_KEY',
  'FRONTEND_URL',
  'NEXT_PUBLIC_API_URL',
  'NEXT_PUBLIC_WS_URL',
];

function parseEnvFile(filePath) {
  const out = {};
  const raw = fs.readFileSync(filePath, 'utf8');
  for (const line of raw.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eq = trimmed.indexOf('=');
    if (eq === -1) continue;
    const key = trimmed.slice(0, eq).trim();
    const val = trimmed.slice(eq + 1).trim();
    out[key] = val;
  }
  return out;
}

if (assertExists('.env.example')) {
  const exampleEnv = parseEnvFile(path.join(root, '.env.example'));
  for (const key of mandatoryEnvKeys) {
    if (!(key in exampleEnv)) {
      errors.push(`.env.example is missing key: ${key}`);
    }
  }
}

if (strictEnv) {
  const envPath = path.join(root, '.env');
  if (!fs.existsSync(envPath)) {
    errors.push('Missing .env file in --strict-env mode');
  } else {
    const liveEnv = parseEnvFile(envPath);
    const placeholderPattern = /^(change_me|your_|REPLACE_WITH_|todo)/i;
    for (const key of mandatoryEnvKeys) {
      const val = process.env[key] || liveEnv[key];
      if (!val || placeholderPattern.test(val)) {
        errors.push(`Production env key ${key} is unset or still uses a placeholder value`);
      }
    }
    const encKey = process.env.ENCRYPTION_KEY || liveEnv.ENCRYPTION_KEY;
    if (encKey && !/^[0-9a-fA-F]{64}$/.test(encKey)) {
      errors.push('ENCRYPTION_KEY must be exactly 64 hex characters (32 bytes)');
    }
    const jwtSecret = process.env.JWT_SECRET || liveEnv.JWT_SECRET;
    if (jwtSecret && jwtSecret.length < 32) {
      errors.push('JWT_SECRET must be at least 32 characters');
    }
    const internalSecret = process.env.INTERNAL_SERVICE_SECRET || liveEnv.INTERNAL_SERVICE_SECRET;
    if (internalSecret && internalSecret.length < 32) {
      errors.push('INTERNAL_SERVICE_SECRET must be at least 32 characters');
    }
  }
}

// 2b. Verify no hardcoded dev JWT fallback remains in services source code
for (const svcFile of [
  'services/auth-service/src/services/token.service.ts',
  'services/review-service/src/websocket/index.ts',
]) {
  const full = path.join(root, svcFile);
  if (fs.existsSync(full) && fs.readFileSync(full, 'utf8').includes('dev-jwt-secret-not-for-production')) {
    errors.push(`Insecure hardcoded JWT fallback found in ${svcFile}`);
  }
}

// 3. Verify Next.js standalone output for Docker deployment
if (fs.existsSync(path.join(root, 'client/next.config.ts'))) {
  const nextCfg = fs.readFileSync(path.join(root, 'client/next.config.ts'), 'utf8');
  if (!/output\s*:\s*["']standalone["']/.test(nextCfg)) {
    errors.push('client/next.config.ts must set output: "standalone" for client/Dockerfile');
  }
}

// 4. Verify review-service declares axios (used by review.controller.ts)
if (fs.existsSync(path.join(root, 'services/review-service/package.json'))) {
  const pkg = JSON.parse(fs.readFileSync(path.join(root, 'services/review-service/package.json'), 'utf8'));
  if (!pkg.dependencies?.axios) {
    errors.push('services/review-service/package.json is missing runtime dependency: axios');
  }
}

// 5. Validate docker-compose.yml syntax if Docker CLI is available
try {
  execFileSync('docker', ['compose', 'config', '-q'], { stdio: 'pipe' });
} catch (err) {
  const msg = err?.stderr?.toString() || err?.message || '';
  if (/ENOENT|not found|not recognized/i.test(msg)) {
    warnings.push('Docker CLI not installed in current runner — skipped docker compose config check');
  } else {
    errors.push(`docker compose config validation failed: ${msg.trim()}`);
  }
}

for (const w of warnings) {
  console.warn(`[WARN] ${w}`);
}

if (errors.length > 0) {
  for (const e of errors) {
    console.error(`[FAIL] ${e}`);
  }
  process.exit(1);
}

console.log('[OK] Deployment readiness checks passed.');
