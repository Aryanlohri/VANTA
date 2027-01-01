// ============================================
// API Gateway — Entry Point
// ============================================
//
// IMPORTANT: dotenv MUST be loaded before any other import that reads
// process.env at module-evaluation time (e.g. loadInternalSecret() in auth.ts).
// We use a dynamic require() here because ES module imports are hoisted and
// would execute before a top-level `import dotenv` + dotenv.config() can run.

if (process.env.NODE_ENV !== 'production') {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  require('dotenv').config({ path: '../../.env' });
}

import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import {
  createLogger,
  PLATFORM_IDENTITY,
  SERVICE_PORTS,
  resolvePort,
  getAllowedOrigins,
  isOriginAllowed,
  getInternalServiceSecret,
} from '@aicr/shared';
import { gatewayAuthMiddleware } from './middleware/auth';
import { rateLimitMiddleware } from './middleware/rateLimit';
import { errorHandler } from './middleware/errorHandler';
import { wsProxy } from './proxy';
import routes from './routes';

const logger = createLogger('api-gateway');
const app = express();
const PORT = resolvePort(process.env.API_GATEWAY_PORT, SERVICE_PORTS.API_GATEWAY);
const allowedOrigins = getAllowedOrigins();

// Fail closed at boot if internal secret is missing or insecure
try {
  getInternalServiceSecret();
} catch (err: any) {
  logger.fatal(err.message);
  process.exit(1);
}

// Trust reverse proxy headers (Railway / Cloudflare / load balancers) so req.ip is accurate
app.set('trust proxy', 1);

// ---- Global Middleware ----
app.use(helmet());
app.use(cors({
  origin: (origin, callback) => {
    if (isOriginAllowed(origin, allowedOrigins)) {
      callback(null, true);
    } else {
      callback(new Error('Origin not allowed by CORS policy'));
    }
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
}));
const jsonParser = express.json({ limit: '5mb' });

// Bypass express.json() for webhooks to preserve the raw body for HMAC verification
app.use((req, res, next) => {
  if (req.originalUrl && req.originalUrl.startsWith('/api/v1/webhooks')) {
    next();
  } else {
    jsonParser(req, res, next);
  }
});

// Request correlation ID & platform attribution header
app.use((req, res, next) => {
  const correlationId = req.headers['x-correlation-id'] || 
    `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
  req.headers['x-correlation-id'] = correlationId as string;
  res.setHeader('X-Vanta-Author', PLATFORM_IDENTITY.author);
  next();
});

// Request logging
app.use((req, _res, next) => {
  logger.info({
    method: req.method,
    path: req.path,
    correlationId: req.headers['x-correlation-id'],
  }, 'Incoming request');
  next();
});

// ---- Health Check (public, before auth) ----
app.get('/health', (_req, res) => {
  res.json({
    status: 'ok',
    service: 'api-gateway',
    platform: PLATFORM_IDENTITY.name,
    author: PLATFORM_IDENTITY.author,
    repository: PLATFORM_IDENTITY.repositoryUrl,
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
  });
});

// ---- WebSocket & Socket.IO HTTP Polling Proxy ----
app.use(wsProxy);

// ---- Auth Middleware ----
app.use('/api', gatewayAuthMiddleware);

// ---- Rate Limiting (after auth so x-user-role is available) ----
app.use(rateLimitMiddleware);

// ---- Service Routes ----
app.use('/api', routes);

// ---- 404 Catch-All ----
app.use((_req, res) => {
  res.status(404).json({
    success: false,
    error: {
      code: 'NOT_FOUND',
      message: `Endpoint not found in ${PLATFORM_IDENTITY.name} API Gateway`,
      author: PLATFORM_IDENTITY.author,
    },
  });
});

// ---- Error Handler ----
app.use(errorHandler);

// ---- Start Server ----
const server = app.listen(PORT, () => {
  logger.info(`API Gateway running on port ${PORT}`);
  logger.info('Service routes:');
  logger.info('  /api/auth    → Auth Service');
  logger.info('  /api/repos   → Repository Service');
  logger.info('  /api/reviews → Review Service');
  logger.info('  /socket.io   → Review Service (WebSockets)');
});

server.on('upgrade', wsProxy.upgrade);

// ---- Graceful Shutdown ----
process.on('SIGTERM', () => {
  logger.info('SIGTERM received. Shutting down...');
  server.close(() => process.exit(0));
});
process.on('SIGINT', () => {
  logger.info('SIGINT received. Shutting down...');
  server.close(() => process.exit(0));
});
