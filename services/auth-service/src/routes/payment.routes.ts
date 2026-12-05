// ============================================
// Auth Service — Payment Routes (Razorpay)
// ============================================

import { Router, Request, Response } from 'express';
import { createLogger, isValidUuid } from '@aicr/shared';
import {
  SubscriptionModel,
  getEffectiveMonthlyLimit,
} from '../models/subscription.model';
import { requireInternalSecret } from '../middleware/internalAuth.middleware';

const router = Router();
const logger = createLogger('auth-service:payment');

/**
 * GET /payment/usage
 * Returns current usage for the authenticated user (internal/gateway-verified only).
 */
router.get('/usage', requireInternalSecret, async (req: Request, res: Response) => {
  try {
    const userId = req.headers['x-user-id'] as string;
    if (!userId || !isValidUuid(userId)) {
      return res.status(401).json({ success: false, error: { message: 'Unauthorized' } });
    }

    const sub = await SubscriptionModel.getOrCreate(userId);
    const limit = getEffectiveMonthlyLimit(sub.reviews_limit);

    res.json({
      success: true,
      data: {
        plan: sub.plan,
        reviews_used: sub.reviews_used,
        reviews_limit: limit,
        percentage: Math.min(100, Math.round((sub.reviews_used / limit) * 100)),
      },
    });
  } catch (error) {
    logger.error({ err: error }, 'Failed to get usage');
    res.status(500).json({ success: false, error: { message: 'Failed to get usage' } });
  }
});

/**
 * POST /payment/usage/increment
 * Atomically check and increment the review usage counter for a user.
 *
 * INTERNAL ONLY — protected by requireInternalSecret middleware.
 * This endpoint is called by the review-service before creating each review.
 */
router.post('/usage/increment', requireInternalSecret, async (req: Request, res: Response) => {
  try {
    const { userId } = req.body;

    if (!userId || !isValidUuid(userId)) {
      return res.status(400).json({ success: false, error: { message: 'Valid userId is required' } });
    }

    const result = await SubscriptionModel.atomicIncrementUsage(userId);

    logger.info(
      { userId, allowed: result.allowed, used: result.used, limit: result.limit },
      'Usage increment checked'
    );

    res.json({ success: true, data: result });
  } catch (error) {
    logger.error({ err: error }, 'Failed to increment usage');
    res.status(500).json({ success: false, error: { message: 'Failed to process usage' } });
  }
});

export default router;
