import Redis from 'ioredis';
import { createLogger, buildRedisOptions } from '@aicr/shared';

const logger = createLogger('repository-service:redis');

const cfg = buildRedisOptions(process.env.REDIS_URL || 'redis://localhost:6379', {
  maxRetriesPerRequest: null,
  retryStrategy(times: number) {
    const delay = Math.min(times * 50, 2000);
    return delay;
  },
});

export const redis = new Redis(cfg.url, cfg.options);

redis.on('error', (err) => {
  logger.error({ err }, 'Redis connection error in repository-service');
});

redis.on('connect', () => {
  logger.info('Connected to Redis for caching in repository-service');
});
