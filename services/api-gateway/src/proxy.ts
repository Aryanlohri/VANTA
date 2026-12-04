// ============================================
// API Gateway — Proxy Configuration
// ============================================

import { createProxyMiddleware, fixRequestBody, Options } from 'http-proxy-middleware';
import { SERVICE_PORTS, createLogger, getInternalServiceSecret } from '@aicr/shared';

const logger = createLogger('api-gateway:proxy');

/** Service URL mappings */
const SERVICE_URLS = {
  auth: process.env.AUTH_SERVICE_URL || `http://localhost:${SERVICE_PORTS.AUTH_SERVICE}`,
  repos: process.env.REPO_SERVICE_URL || `http://localhost:${SERVICE_PORTS.REPO_SERVICE}`,
  reviews: process.env.REVIEW_SERVICE_URL || `http://localhost:${SERVICE_PORTS.REVIEW_SERVICE}`,
  ai: process.env.AI_SERVICE_URL || `http://localhost:${SERVICE_PORTS.AI_SERVICE}`,
};

/**
 * Create a proxy middleware for a specific service.
 * 
 * IMPORTANT: Express's json() body parser consumes the request stream before
 * the proxy can forward it. fixRequestBody re-serializes req.body so the
 * downstream service receives the correct payload.
 */
function createServiceProxy(serviceName: string, target: string, pathRewrite?: Record<string, string>) {
  const options: Options = {
    target,
    changeOrigin: true,
    pathRewrite,
    timeout: 30000,
    proxyTimeout: 30000,
    on: {
      proxyReq: (proxyReq, req: any, _res: any) => {
        // Attach trusted internal secret on all proxied calls so downstream services
        // can verify traffic originated from the gateway (not direct external callers).
        proxyReq.setHeader('x-internal-secret', getInternalServiceSecret());

        logger.info(
          { service: serviceName, method: req.method, path: req.originalUrl?.split('?')[0], target: `${target}${proxyReq.path}` },
          'Proxying request'
        );
        // Re-serialize body that was consumed by express.json()
        if (req.originalUrl && !req.originalUrl.startsWith('/api/v1/webhooks')) {
          fixRequestBody(proxyReq, req);
        }
      },
      error: (err, req: any, res: any) => {
        logger.error({ err, service: serviceName, path: req.path }, 'Proxy error');
        if (!res.headersSent) {
          res.status(502).json({
            success: false,
            error: {
              code: 'SERVICE_UNAVAILABLE',
              message: `${serviceName} service is unavailable`,
            },
          });
        }
      },
    },
  };

  return createProxyMiddleware(options);
}

/** Proxy for Auth Service */
export const authProxy = createServiceProxy('auth', SERVICE_URLS.auth, {
  '^/': '/auth/',
});

/** Proxy for Repository Service */
export const repoProxy = createServiceProxy('repos', SERVICE_URLS.repos, {
  '^/': '/repos/',
});

/** Proxy for Review Service */
export const reviewProxy = createServiceProxy('reviews', SERVICE_URLS.reviews, {
  '^/': '/reviews/',
});

/** Proxy for Webhooks (handled by Repository Service) */
export const webhookProxy = createServiceProxy('webhooks', SERVICE_URLS.repos, {
  '^/': '/webhooks/',
});

/** Proxy for Socket.IO WebSocket & polling connections to Review Service */
export const wsProxy = createProxyMiddleware({
  target: SERVICE_URLS.reviews,
  changeOrigin: true,
  ws: true,
  pathFilter: '/socket.io',
  on: {
    proxyReq: (proxyReq) => {
      proxyReq.removeHeader('x-user-id');
      proxyReq.removeHeader('x-user-role');
      proxyReq.setHeader('x-internal-secret', getInternalServiceSecret());
    },
    proxyReqWs: (proxyReq) => {
      proxyReq.removeHeader('x-user-id');
      proxyReq.removeHeader('x-user-role');
      proxyReq.setHeader('x-internal-secret', getInternalServiceSecret());
    },
    error: (err, _req: any, res: any) => {
      logger.error({ err }, 'WebSocket proxy error');
      if (res && typeof res.headersSent === 'boolean' && !res.headersSent && typeof res.status === 'function') {
        res.status(502).json({
          success: false,
          error: { code: 'SERVICE_UNAVAILABLE', message: 'WebSocket service unavailable' },
        });
      }
    },
  },
});
