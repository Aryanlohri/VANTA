// ============================================
// API Gateway — Route Definitions
// ============================================

import { Router } from 'express';
import axios from 'axios';
import IORedis from 'ioredis';
import {
  createLogger,
  SERVICE_PORTS,
  isValidUuid,
  buildRedisOptions,
  getInternalServiceSecret,
} from '@aicr/shared';
import { authProxy, repoProxy, reviewProxy, webhookProxy } from './proxy';

const logger = createLogger('api-gateway:stream');
const REVIEW_SERVICE_URL =
  process.env.REVIEW_SERVICE_URL || `http://localhost:${SERVICE_PORTS.REVIEW_SERVICE}`;

const router = Router();

// ---- SSE Streaming Route ----
// We handle this natively in the gateway to avoid proxy buffering issues with SSE.
router.get('/reviews/:id/stream', async (req, res) => {
  const reviewId = req.params.id;
  const userId = req.headers['x-user-id'] as string | undefined;
  const userRole = (req.headers['x-user-role'] as string | undefined) || 'user';

  if (!userId) {
    return res.status(401).json({
      success: false,
      error: { code: 'AUTH_UNAUTHORIZED', message: 'Authentication required' },
    });
  }

  if (!isValidUuid(reviewId)) {
    return res.status(422).json({
      success: false,
      error: { code: 'VALIDATION_ERROR', message: 'Invalid review ID format' },
    });
  }

  // Enforce review ownership before subscribing to Redis pub/sub channel
  try {
    await axios.get(`${REVIEW_SERVICE_URL}/reviews/${reviewId}`, {
      timeout: 5000,
      headers: {
        'x-user-id': userId,
        'x-user-role': userRole,
        'x-internal-secret': getInternalServiceSecret(),
      },
    });
  } catch (error: any) {
    const status = axios.isAxiosError(error) ? error.response?.status || 502 : 500;
    return res.status(status).json({
      success: false,
      error: {
        code: status === 404 ? 'NOT_FOUND' : 'SERVICE_UNAVAILABLE',
        message: status === 404 ? 'Review not found' : 'Unable to authorize stream',
      },
    });
  }

  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no');
  res.flushHeaders();

  const channel = `review:${reviewId}:stream`;
  const redisCfg = buildRedisOptions(process.env.REDIS_URL || 'redis://localhost:6379');
  const subscriber = new IORedis(redisCfg.url, redisCfg.options);

  let closed = false;
  const cleanup = () => {
    if (closed) return;
    closed = true;
    subscriber.unsubscribe(channel).catch(() => {});
    subscriber.quit().catch(() => {});
  };

  subscriber.on('error', (err) => {
    logger.error({ err: err.message, reviewId }, 'Redis SSE subscriber error');
    cleanup();
    if (!res.writableEnded) {
      res.end();
    }
  });

  subscriber.subscribe(channel, (err) => {
    if (err) {
      logger.error({ err, channel }, 'Failed to subscribe to Redis channel');
      res.write(`data: ${JSON.stringify({ error: 'Stream initialization failed' })}\n\n`);
      cleanup();
      res.end();
    }
  });

  subscriber.on('message', (chan, message) => {
    if (chan === channel && !res.writableEnded) {
      res.write(`data: ${message}\n\n`);
    }
  });

  req.on('close', cleanup);
});

// ---- Service routing ----
// All requests are proxied to the appropriate microservice

// Auth routes → Auth Service
router.use('/auth', authProxy);

// Repository routes → Repository Service
router.use('/repos', repoProxy);

// Review routes → Review Service
router.use('/reviews', reviewProxy);

// Webhook routes → Repository Service (webhook module)
router.use('/v1/webhooks', webhookProxy);

export default router;
