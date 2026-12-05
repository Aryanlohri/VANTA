#!/usr/bin/env node
import { spawn } from 'node:child_process';
import path from 'node:path';

const root = process.cwd();

const gatewayPort = process.env.PORT || process.env.API_GATEWAY_PORT || '3000';
const authPort = process.env.AUTH_SERVICE_PORT || '3001';
const repoPort = process.env.REPO_SERVICE_PORT || '3002';
const reviewPort = process.env.REVIEW_SERVICE_PORT || '3003';
const aiPort = process.env.AI_SERVICE_PORT || '3004';

const internalUrls = {
  AUTH_SERVICE_URL: process.env.AUTH_SERVICE_URL || `http://127.0.0.1:${authPort}`,
  REPO_SERVICE_URL: process.env.REPO_SERVICE_URL || `http://127.0.0.1:${repoPort}`,
  REPOSITORY_SERVICE_URL: process.env.REPOSITORY_SERVICE_URL || `http://127.0.0.1:${repoPort}`,
  REVIEW_SERVICE_URL: process.env.REVIEW_SERVICE_URL || `http://127.0.0.1:${reviewPort}`,
  AI_SERVICE_URL: process.env.AI_SERVICE_URL || `http://127.0.0.1:${aiPort}`,
};

const services = [
  {
    name: 'auth-service',
    entry: path.join(root, 'services/auth-service/dist/index.js'),
    port: authPort,
  },
  {
    name: 'repository-service',
    entry: path.join(root, 'services/repository-service/dist/index.js'),
    port: repoPort,
  },
  {
    name: 'review-service',
    entry: path.join(root, 'services/review-service/dist/index.js'),
    port: reviewPort,
  },
  {
    name: 'ai-service',
    entry: path.join(root, 'services/ai-service/dist/index.js'),
    port: aiPort,
  },
  {
    name: 'api-gateway',
    entry: path.join(root, 'services/api-gateway/dist/index.js'),
    port: gatewayPort,
  },
];

const children = [];
let shuttingDown = false;

function shutdown(signal, exitCode = 0) {
  if (shuttingDown) return;
  shuttingDown = true;
  console.log(`[supervisor] ${signal} received, stopping all services...`);
  for (const child of children) {
    if (!child.killed) {
      child.kill('SIGTERM');
    }
  }
  setTimeout(() => process.exit(exitCode), 3000).unref();
}

for (const svc of services) {
  // Isolate each microservice's PORT so Railway's injected PORT only binds api-gateway
  const childEnv = {
    ...process.env,
    ...internalUrls,
    PORT: String(svc.port),
  };

  const child = spawn(process.execPath, [svc.entry], {
    stdio: 'inherit',
    env: childEnv,
  });

  child.on('exit', (code, signal) => {
    if (shuttingDown) return;
    console.error(`[supervisor] ${svc.name} exited unexpectedly (code=${code}, signal=${signal})`);
    shutdown('CHILD_EXIT', code && code !== 0 ? code : 1);
  });

  children.push(child);
}

process.on('SIGTERM', () => shutdown('SIGTERM', 0));
process.on('SIGINT', () => shutdown('SIGINT', 0));
