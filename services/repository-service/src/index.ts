if (process.env.NODE_ENV !== 'production') {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  require('dotenv').config({ path: '../../.env' });
}

import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import {
  createLogger,
  AppError,
  SERVICE_PORTS,
  resolvePort,
  getAllowedOrigins,
  isOriginAllowed,
  getInternalServiceSecret,
} from '@aicr/shared';
import { initDatabase, closeDatabase } from './config/database';
import { requireInternalSecret } from './middleware/internalAuth.middleware';
import repoRoutes from './routes/repo.routes';
import webhookRoutes from './routes/webhook.routes';

const logger = createLogger('repository-service');
const app = express();
const PORT = resolvePort(process.env.REPO_SERVICE_PORT, SERVICE_PORTS.REPO_SERVICE);
const allowedOrigins = getAllowedOrigins();

try {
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

// Mount webhooks before express.json() so express.raw() works for HMAC validation
app.use('/webhooks', requireInternalSecret, webhookRoutes);

app.use(express.json({ limit: '1mb' }));

app.get('/health', (_req, res) => {
  res.json({ status: 'ok', service: 'repository-service', timestamp: new Date().toISOString() });
});

app.use('/repos', requireInternalSecret, repoRoutes);

app.use((err: Error, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  if (err instanceof AppError) {
    return res.status(err.statusCode).json(err.toJSON());
  }
  logger.error({ err }, 'Unhandled error');
  res.status(500).json({ success: false, error: { code: 'INTERNAL_ERROR', message: 'An unexpected error occurred' } });
});

async function start() {
  await initDatabase();
  app.listen(PORT, () => logger.info(`Repository service running on port ${PORT}`));
}

process.on('SIGTERM', async () => { await closeDatabase(); process.exit(0); });
process.on('SIGINT', async () => { await closeDatabase(); process.exit(0); });
start();
