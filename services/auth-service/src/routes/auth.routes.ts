// ============================================
// Auth Service — Routes
// ============================================

import { Router } from 'express';
import { AuthController } from '../controllers/auth.controller';
import { authMiddleware } from '../middleware/auth.middleware';
import { requireInternalSecret } from '../middleware/internalAuth.middleware';
import { isAdmin } from '../middleware/isAdmin.middleware';

const router = Router();

// ── Public routes (no JWT required) ────────────────────────────────────────

// Initiate GitHub OAuth — returns the authorization URL
router.get('/github', AuthController.initiateOAuth);

// GitHub OAuth callback — validates state, exchanges code, issues one-time code
router.get('/github/callback', AuthController.handleCallback);

// Exchange one-time code for JWT — the ONLY way clients get their token
router.post('/exchange', AuthController.exchangeCode);

// ── Internal-only routes — protected by inter-service secret ───────────────

// Verify JWT — used by API gateway on every authenticated request
router.post('/verify', requireInternalSecret, AuthController.verifyToken);

// Get decrypted GitHub token — used by repository-service to call GitHub API
router.get('/token/:userId', requireInternalSecret, AuthController.getGitHubToken);

// Get user automation/review settings — used by repository-service webhooks
router.get('/settings/:userId', requireInternalSecret, AuthController.getUserSettings);

// ── Protected routes (Gateway internal secret + JWT required) ──────────────

// Get current user profile
router.get('/me', requireInternalSecret, authMiddleware, AuthController.getProfile);
router.patch('/me/settings', requireInternalSecret, authMiddleware, AuthController.updateSettings);

// Get platform metrics (Admin only — checks DB user role)
router.get('/admin/metrics', requireInternalSecret, authMiddleware, isAdmin, AuthController.getMetrics);

export default router;
