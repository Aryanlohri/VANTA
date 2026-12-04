import { Server as SocketServer } from 'socket.io';
import { Server as HttpServer } from 'http';
import jwt from 'jsonwebtoken';
import {
  createLogger,
  WS_EVENTS,
  getJwtSecret,
  getAllowedOrigins,
  isOriginAllowed,
  isValidUuid,
} from '@aicr/shared';
import { ReviewModel } from '../models/review.model';

const logger = createLogger('review-service:websocket');

export function initWebSocket(httpServer: HttpServer): SocketServer {
  const allowedOrigins = getAllowedOrigins();
  const io = new SocketServer(httpServer, {
    cors: {
      origin: (origin, callback) => {
        if (isOriginAllowed(origin, allowedOrigins)) {
          callback(null, true);
        } else {
          callback(new Error('Origin not allowed by CORS policy'));
        }
      },
      methods: ['GET', 'POST'],
      credentials: true,
    },
    transports: ['websocket', 'polling'],
  });

  // JWT auth middleware for WebSocket (bearer/auth payload only — never query string)
  io.use((socket, next) => {
    const rawToken = socket.handshake.auth?.token;
    if (!rawToken || typeof rawToken !== 'string') {
      return next(new Error('Authentication required'));
    }

    try {
      const secret = getJwtSecret();
      const payload = jwt.verify(rawToken, secret, {
        issuer: 'aicr-auth-service',
        audience: 'aicr-platform',
      }) as any;
      if (!payload?.userId || !isValidUuid(payload.userId)) {
        return next(new Error('Invalid token payload'));
      }
      (socket as any).userId = payload.userId;
      next();
    } catch {
      next(new Error('Invalid token'));
    }
  });

  io.on('connection', (socket) => {
    const userId = (socket as any).userId as string;
    logger.info({ userId }, 'Client connected');

    socket.on(WS_EVENTS.JOIN_REVIEW, async (reviewId: unknown) => {
      if (!isValidUuid(reviewId)) {
        return;
      }
      try {
        // Enforce ownership before joining private review channel
        const review = await ReviewModel.findById(reviewId);
        if (!review || review.user_id !== userId) {
          logger.warn({ userId, reviewId }, 'Unauthorized attempt to join review WebSocket room');
          return;
        }
        socket.join(`review:${reviewId}`);
        logger.debug({ reviewId, userId }, 'Client joined review room');
      } catch (err) {
        logger.error({ err, reviewId, userId }, 'Failed WebSocket room authorization check');
      }
    });

    socket.on(WS_EVENTS.LEAVE_REVIEW, (reviewId: unknown) => {
      if (isValidUuid(reviewId)) {
        socket.leave(`review:${reviewId}`);
      }
    });

    socket.on('disconnect', () => {
      logger.debug({ userId }, 'Client disconnected');
    });
  });

  logger.info('WebSocket server initialized');
  return io;
}
