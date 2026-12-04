if (process.env.NODE_ENV !== 'production') {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  require('dotenv').config({ path: '../../.env' });
}

import express from 'express';
import { createServer } from 'http';
import cors from 'cors';
import helmet from 'helmet';
import {
  createLogger,
  AppError,
  SERVICE_PORTS,
  resolvePort,
  getAllowedOrigins,
  isOriginAllowed,
  getJwtSecret,
  getInternalServiceSecret,
} from '@aicr/shared';
import { initDatabase, closeDatabase } from './config/database';
import { initWebSocket } from './websocket';
import { initResultConsumer, stopResultConsumer } from './queue/review.consumer';
import reviewRoutes from './routes/review.routes';

const logger = createLogger('review-service');
const app = express();
const httpServer = createServer(app);
const PORT = resolvePort(process.env.REVIEW_SERVICE_PORT, SERVICE_PORTS.REVIEW_SERVICE);
const allowedOrigins = getAllowedOrigins();

try {
  getJwtSecret();
  getInternalServiceSecret();
} catch (err: any) {
  logger.fatal(err.message);
  process.exit(1);
}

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
}));
app.use(express.json({ limit: '5mb' }));

app.get('/health', (_req, res) => {
  res.json({ status: 'ok', service: 'review-service', timestamp: new Date().toISOString() });
});

app.use('/reviews', reviewRoutes);

app.use((err: Error, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  if (err instanceof AppError) return res.status(err.statusCode).json(err.toJSON());
  logger.error({ err }, 'Unhandled error');
  res.status(500).json({ success: false, error: { code: 'INTERNAL_ERROR', message: 'An unexpected error occurred' } });
});

async function start() {
  await initDatabase();
  const io = initWebSocket(httpServer);
  initResultConsumer(io);
  httpServer.listen(PORT, () => logger.info(`Review service running on port ${PORT}`));
}

async function shutdown(signal: string) {
  logger.info(`${signal} received. Shutting down gracefully...`);
  await stopResultConsumer();
  await closeDatabase();
  process.exit(0);
}

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));
start();
