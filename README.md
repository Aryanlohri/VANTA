<p align="center">
  <img src="https://capsule-render.vercel.app/api?type=waving&color=0:0a0a0a,50:1a1a1a,100:0a0a0a&height=220&section=header&text=VANTA&fontSize=90&fontColor=e8e8e8&animation=fadeIn&fontAlignY=38&desc=AI-Powered%20Code%20Intelligence%20Platform&descAlignY=58&descSize=18&descColor=898989" alt="VANTA Banner" width="100%" />
</p>

<p align="center">
  <a href="https://nodejs.org/"><img src="https://img.shields.io/badge/Node.js-≥20-339933?style=for-the-badge&logo=node.js&logoColor=white" alt="Node.js" /></a>
  <a href="https://www.typescriptlang.org/"><img src="https://img.shields.io/badge/TypeScript-5.7-3178C6?style=for-the-badge&logo=typescript&logoColor=white" alt="TypeScript" /></a>
  <a href="https://nextjs.org/"><img src="https://img.shields.io/badge/Next.js-16-000000?style=for-the-badge&logo=next.js&logoColor=white" alt="Next.js" /></a>
  <a href="https://www.docker.com/"><img src="https://img.shields.io/badge/Docker-Compose-2496ED?style=for-the-badge&logo=docker&logoColor=white" alt="Docker" /></a>
  <a href="https://ai.google.dev/"><img src="https://img.shields.io/badge/Gemini-2.5_Flash-8E75B2?style=for-the-badge&logo=google&logoColor=white" alt="Gemini" /></a>
  <a href="https://www.postgresql.org/"><img src="https://img.shields.io/badge/PostgreSQL-15-4169E1?style=for-the-badge&logo=postgresql&logoColor=white" alt="PostgreSQL" /></a>
  <a href="https://redis.io/"><img src="https://img.shields.io/badge/Redis-7-DC382D?style=for-the-badge&logo=redis&logoColor=white" alt="Redis" /></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/License-MIT-yellow?style=for-the-badge" alt="License" /></a>
</p>

<p align="center">
  <strong>Push code. Get expert-level feedback in seconds.</strong><br/>
  <sub>Detect bugs, security vulnerabilities, and performance issues — before they reach production. One platform, zero friction.</sub>
</p>

<p align="center">
  <a href="https://www.vantareview.dev"><strong>Live App (www.vantareview.dev)</strong></a>
</p>

---

## 📖 Table of Contents

- [Overview](#-overview)
- [Features](#-features)
- [Architecture](#-architecture)
- [Project Structure](#-project-structure)
- [Getting Started](#-getting-started)
- [Security Model](#-security-model)
- [API Reference](#-api-reference)
- [AI & RAG Review Pipeline](#-ai--rag-review-pipeline)
- [Docker & Railway Deployment](#-docker--railway-deployment)
- [Database](#-database)
- [Tech Stack](#-tech-stack)
- [Scripts & Testing](#-scripts--testing)
- [Phase 2 Roadmap](#-phase-2-roadmap)
- [Contributing](#-contributing)
- [License](#-license)

---

## ✦ Overview

**VANTA** is a production-deployed, microservice-based AI code review platform powered by Google **Gemini 2.5 Flash** with domain-grounded RAG retrieval. Connect GitHub repositories, review individual branches/files or automated Pull Requests, and inspect line-grounded findings covering bugs, security defects, performance bottlenecks, and maintainability — scored on a **0–100 quality scale**.

The platform is built around a **monochrome obsidian-titanium UI** and a **fail-closed security model**: AES-256-GCM encrypted GitHub tokens, Redis-backed one-time OAuth exchange codes, `timingSafeEqual` inter-service and webhook verification, strict IDOR ownership checks, and fail-closed startup secret validation.

---

## ⚡ Features Implemented (Phase 1)

### 🔍 Grounded AI + RAG Code Analysis
- **4 Review Modes**: `standard`, `security`, `performance`, and `style` with mode-calibrated Gemini temperatures (`0.1`–`0.2`).
- **Semantic RAG & Chunking**: Overlapping line-bounded code chunking (`180` lines / `24` overlap), cross-file signature context (`RelatedFileContext`), and retrieval over a built-in engineering/security knowledge base (`rag.service.ts` + `knowledgeBase.ts`).
- **Structured & Grounded Output**: Enforced JSON schema (`responseSchema`) validated by `sanitizeAndGroundReview` so line numbers stay strictly within file bounds.
- **13 Supported Languages**: JavaScript, TypeScript, Python, Java, Go, Rust, C, C++, C#, Ruby, PHP, Swift, and Kotlin (plus `AI_MOCK_MODE` for local development without API credits).

### 🔗 GitHub OAuth, PR Reviews & Opt-In Webhooks
- **OAuth & Repo Browser**: Connect/disconnect GitHub repositories, browse branch file trees, and view files safely with traversal/ref validation.
- **PR Comment Publishing**: Post completed AI reviews directly back to GitHub Pull Requests (`POST /reviews/:id/github`) with inline comments and automatic fallback.
- **Automated Webhooks**: HMAC-SHA256 verified GitHub webhooks (`opened` / `synchronize` PRs automatically reviewed; commit push reviews cleanly gated behind opt-in user setting `autoCommitReview`).
- **Persisted User Settings**: Configure default review mode, ignored file globs (`ignoredPaths`), custom AI instructions, and automation toggles via `/dashboard/settings`.

### ⚙️ Real-Time Processing & Focused Audit UI
- **BullMQ + Redis Queues**: Asynchronous worker pipeline (`review-processing`, `review-results`) with Redis TLS (`rediss://`) support.
- **Focus-Mode Audit Stage**: Active reviews (`pending` / `processing`) render a minimal obsidian `ReviewAuditStage` (`ThinkingOrb`, live elapsed timer, 4-stage stepper, per-file live status via WebSockets, collapsible telemetry stream via authenticated SSE) before fading smoothly into the full **Score + Summary + Monaco Editor + Findings** workspace.
- **Failure Recovery**: Interrupted reviews surface an `Audit Interrupted` state with one-click retry (`POST /reviews/:id/retry`).

### 🎨 Obsidian-Titanium Dashboard & Polish
- **Next.js 16 App Router**: Metallic glass/chrome components (`MetalFx`, `GlowCard`, `ShimmerText`, `NewReviewButton`), animated `VantaLoader` starfield intro, unified `ThinkingOrb` loading spheres, command palette, keyboard shortcut sheet, responsive mobile sidebar, and frosted toasts.
- **Exports & Demo Mode**: One-click Markdown download, print-ready PDF export, shareable links, and an interactive client-side **Demo Mode** for unauthenticated previews.
- **Humorous Monochrome 404 & Error Pages**: Theme-matched VANTA code-audit 404 screens across public routes (`not-found.tsx`), dashboard routes (`dashboard/not-found.tsx`), missing review IDs, runtime error boundary (`error.tsx`), and JSON `404` catch-all on the API Gateway.
- **Public Site & Docs**: Landing showcase plus `/features`, `/pricing`, `/documentation`, `/api-reference`, `/integrations`, `/about`, `/blog`, `/changelog`, `/careers`, `/privacy`, `/terms`, and `/support`.

### 📊 Monthly Quota & Admin Access Control
- **Rolling Monthly Hard Limit**: Every account is currently enforced at a global cap of **4 reviews per rolling month** (`HARD_MONTHLY_REVIEW_LIMIT = 4`) via atomic database increment checks in `auth-service` (`SubscriptionModel.atomicIncrementUsage`), failing closed if the quota service is unreachable.
- **Strict Admin Gate**: Admin privileges resolve strictly against `ADMIN_GITHUB_USERNAMES` (`resolveEffectiveRole`), protecting platform metrics routes and `/dashboard/admin`.

---

## 🏗 Architecture

In local/containerized multi-service deployments, only the **API Gateway** and **Client** are exposed publicly. On single-container free-tier deployments (Railway via `Dockerfile.railway` + `scripts/start-all-services.mjs`), a unified supervisor isolates internal service ports (`3001`–`3004`) while binding the API Gateway to Railway's dynamic `PORT`.

```
                          +------------------+
                          |   API Gateway    |
                          |    (Express)     |
    +-------------+       |     :3000        |       PUBLIC
    |   Client    | <---> +--------+---------+
    |  (Next.js)  |                |
    |  Vercel /   |                |
    |   :3010     |                |
    +-------------+   ============ | ============   INTERNAL
                                   |
              +--------------------+-------------------+
              |                    |                    |
     +--------+-------+  +--------+-------+  +---------+------+
     |  Auth Service   |  |  Repo Service   |  | Review Service  |
     |     :3001       |  |     :3002       |  |     :3003       |
     +--------+-------+  +--------+-------+  +---------+------+
              |                    |                    |
              +---------+----------+---------+---------+
                        |                    |
              +---------+------+   +---------+------+
              |   PostgreSQL   |   |     Redis      |
              |     :5432      |   |     :6379      |
              |  (3 schemas)   |   | (Queue/Cache)  |
              +----------------+   +--------+-------+
                                            |
                                   +--------+-------+
                                   |   AI Service   |
                                   |     :3004      |
                                   |  (Gemini AI)   |
                                   +----------------+
```

### Service Breakdown

| Service | Default Port | Responsibility |
|:--------|:------------:|:---------------|
| **API Gateway** | `3000` | JWT verification, header stripping, Redis rate limiting, SSE stream, WS & HTTP proxying, JSON 404 |
| **Auth Service** | `3001` | GitHub OAuth, 60s one-time code exchange, JWT issuance, AES-256-GCM token storage, user settings, usage quota |
| **Repository Service** | `3002` | GitHub API integration, repo connection CRUD, tree/file content fetching, HMAC webhook handling, PR comments |
| **Review Service** | `3003` | Review orchestration, BullMQ producer/consumer, analytics, Socket.IO real-time progress |
| **AI Service** | `3004` | BullMQ worker, RAG retrieval, chunking, Gemini 2.5 Flash streaming & structured grounding |
| **Client** | `3010` | Next.js 16 frontend (`www.vantareview.dev` on Vercel), Monaco editor, Focus Audit UI, Demo Mode |

---

## 📂 Project Structure

```
VANTA/
├── client/                              # Next.js 16 frontend (Vercel)
│   └── src/
│       ├── app/
│       │   ├── page.tsx                 # Animated starfield hero & landing page
│       │   ├── login/ & auth/callback/  # GitHub OAuth & one-time code exchange
│       │   ├── not-found.tsx & error.tsx# Monochrome humorous 404 & error boundary
│       │   └── dashboard/
│       │       ├── page.tsx             # Overview metrics & recent reviews
│       │       ├── analytics/           # Quality trends & breakdown charts
│       │       ├── repositories/        # Connect/disconnect GitHub repos
│       │       ├── settings/            # Review mode, ignores, automation toggles
│       │       ├── admin/               # Admin metrics (ADMIN_GITHUB_USERNAMES only)
│       │       ├── not-found.tsx        # Dashboard-scoped 404 screen
│       │       └── reviews/             # List, New Review wizard, Detail + Audit Stage
│       ├── components/
│       │   ├── dashboard/               # Sidebar, GlowCard, ScoreRing, Sparkline, CommandPalette
│       │   ├── marketing/               # MarketingShell, SiteFooter
│       │   ├── reviews/                 # ReviewAuditStage (focus-mode active review UI)
│       │   └── ui/                      # MetalFx, LoadingSphere, VantaLoader, VantaNotFound, Toast
│       └── lib/                         # Axios API client, Auth Zustand store, Socket.IO hook, Demo data
│
├── packages/shared/                     # Shared types, constants & hardened utilities
│   └── src/
│       ├── constants.ts                 # Ports, BullMQ queues, WS events, error codes, size caps
│       ├── types/index.ts               # Domain interfaces (User, Repo, Review, AIResponse)
│       └── utils/                       # security.ts, logger.ts, errors.ts, env.ts + Vitest tests
│
├── services/
│   ├── api-gateway/                     # Express reverse proxy, auth, rate limiter, SSE & WS proxy
│   ├── auth-service/                    # OAuth, JWT, encrypted GitHub tokens, settings, quota/migrations
│   ├── repository-service/              # GitHub REST client, HMAC webhooks, PR comment posting
│   ├── review-service/                  # Review & analytics controllers, BullMQ consumer, Socket.IO
│   └── ai-service/                      # Gemini worker, RAG retriever, knowledgeBase, prompt templates
│
├── scripts/
│   ├── init-db.sql                      # PostgreSQL schema bootstrap (auth, repositories, reviews)
│   ├── start-all-services.mjs           # Unified supervisor for Railway single-container deployment
│   └── check-deploy.mjs                 # Pre-deploy readiness & secret validator
│
├── .github/workflows/ci.yml             # CI pipeline (workspace builds, tsc, eslint, vitest, deploy check)
├── Dockerfile.railway                   # Unified multi-stage backend image (non-root USER node)
├── docker-compose.yml & .dev.yml        # Full multi-container composition
└── vitest.config.ts                     # Monorepo unit test configuration
```

---

## 🚀 Getting Started

### Prerequisites

| Tool | Version | Purpose |
|:-----|:--------|:--------|
| **Node.js** | `>= 20.0.0` | Runtime |
| **npm** | `>= 10.0.0` | Workspaces package manager |
| **Docker** | Latest | PostgreSQL & Redis containers |
| **GitHub OAuth App** | — | [Create one here](https://github.com/settings/developers) |
| **Gemini API Key** | — | [Get one here](https://aistudio.google.com/app/apikey) (or set `AI_MOCK_MODE=true`) |

### 1. Clone & Install

```bash
git clone https://github.com/Aryanlohri/VANTA.git
cd VANTA
npm install
```

### 2. Configure Environment

```bash
cp .env.example .env
```

Fill in the mandatory secrets in `.env`:

```env
# GitHub OAuth (github.com/settings/developers)
# Homepage URL:    http://localhost:3010
# Callback URL:    http://localhost:3000/api/auth/github/callback
GITHUB_CLIENT_ID=your_github_client_id
GITHUB_CLIENT_SECRET=your_github_client_secret

# Google Gemini API Key (or AI_MOCK_MODE=true for offline dev)
GEMINI_API_KEY=your_gemini_api_key
GEMINI_MODEL=gemini-2.5-flash

# Cryptographic secrets (no default fallbacks exist)
# node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
JWT_SECRET=your_64_char_hex_secret
ENCRYPTION_KEY=your_64_char_hex_secret
INTERNAL_SERVICE_SECRET=your_32_byte_hex_secret
GITHUB_WEBHOOK_SECRET=your_32_byte_hex_secret

# Optional comma-separated GitHub usernames allowed to access admin endpoints
ADMIN_GITHUB_USERNAMES=your_github_username
```

### 3. Start Infrastructure, Migrate & Run

```bash
# Start Postgres + Redis and all 5 microservices + Next.js client
npm run dev
```

In a second terminal on first run (if not using container entrypoint migrations):

```bash
npm run db:migrate
```

### 4. Open Locally

```text
Frontend:    http://localhost:3010
API Gateway: http://localhost:3000/api
```

---

## 🔐 Security Model

VANTA enforces **fail-closed defense-in-depth** across services and the frontend:

| Layer | Implemented Control |
|:------|:--------------------|
| **Secrets Boot Gate** | Services refuse to start if `JWT_SECRET`, `INTERNAL_SERVICE_SECRET`, or 64-hex `ENCRYPTION_KEY` are missing, short, or match leaked placeholders |
| **Token Encryption** | GitHub OAuth tokens encrypted at rest with **AES-256-GCM** (`<iv>:<tag>:<ciphertext>`) before PostgreSQL persistence |
| **OAuth & Sessions** | Random 32-byte OAuth `state` verified via atomic Redis `GETDEL`; JWT delivered via 60s single-use `POST /auth/exchange` code (never exposed in URLs) and verified via `Authorization: Bearer` headers (including SSE streams) |
| **Gateway Header Stripping** | API Gateway strips `x-user-id`, `x-username`, `x-user-role`, and `x-internal-secret` from every inbound request before routing |
| **Inter-Service Auth** | Constant-time `crypto.timingSafeEqual` verification of `X-Internal-Secret` (`requireInternalSecret`) across auth, repository, and review endpoints |
| **Webhooks** | Raw request buffer preserved for `x-hub-signature-256` HMAC-SHA256 verification with length check + `timingSafeEqual` |
| **IDOR & Input Hygiene** | Strict ownership checks returning `404` on mismatch, UUID validation, safe git ref / repo path traversal checks, prototype-pollution-safe settings sanitizer, and open-redirect sanitization (`sanitizeReturnUrl`) |
| **WebSockets & CORS** | Origin allowlists (`FRONTEND_URL` / `CORS_ORIGIN`), WebSocket JWT handshake (`handshake.auth.token`), and per-review room ownership enforcement |
| **AI Prompt Defense** | Untrusted source code wrapped in `<UNTRUSTED_CODE>` tags with explicit system-instruction override defenses |
| **HTTP Headers & Containers** | HSTS (`preload`), `X-Frame-Options: DENY`, `nosniff`, `Referrer-Policy`, `Permissions-Policy` in `next.config.ts`; `helmet` on services; non-root `USER node` Docker builds |

---

## 📡 API Reference

All client requests enter through the API Gateway (`/api` prefix, e.g. `http://localhost:3000/api`).

### Authentication (`/api/auth`)

| Method | Endpoint | Auth | Description |
|:-------|:---------|:----:|:------------|
| `GET` | `/auth/github` | Public | Generate GitHub OAuth authorization URL + Redis `state` |
| `GET` | `/auth/github/callback` | Public | Verify `state`, issue 60s one-time code, redirect to `/auth/callback` |
| `POST` | `/auth/exchange` | Public | Swap one-time code for JWT |
| `GET` | `/auth/me` | JWT | Get authenticated user profile & settings |
| `PATCH` | `/auth/me/settings` | JWT | Persist sanitized review mode, ignores, instructions & automation settings |
| `GET` | `/auth/admin/metrics` | Admin | Platform user/subscription metrics (`ADMIN_GITHUB_USERNAMES` only) |

### Repositories & Webhooks (`/api/repos`, `/api/v1/webhooks`)

| Method | Endpoint | Auth | Description |
|:-------|:---------|:----:|:------------|
| `GET` | `/repos` | JWT | List user's connected repositories |
| `GET` | `/repos/github` | JWT | Paginated list of user's GitHub repositories |
| `POST` | `/repos/connect` | JWT | Connect repo & register GitHub webhook (if configured) |
| `GET` | `/repos/:id` | JWT | Get connected repo (owner only) |
| `DELETE` | `/repos/:id` | JWT | Disconnect repo (owner only) |
| `GET` | `/repos/:id/files` | JWT | Browse branch file tree (validated git ref) |
| `GET` | `/repos/:id/content/*` | JWT | Fetch raw file content (traversal-protected) |
| `POST` | `/v1/webhooks/github` | HMAC | Receive GitHub `push` (opt-in) & `pull_request` webhook events |

### Reviews & Analytics (`/api/reviews`)

| Method | Endpoint | Auth | Description |
|:-------|:---------|:----:|:------------|
| `POST` | `/reviews` | JWT | Create AI review (verifies repo ownership + atomic 4/month quota gate) |
| `GET` | `/reviews` | JWT | Paginated list of user's reviews |
| `GET` | `/reviews/:id` | JWT | Get full review, files, and line comments (owner only) |
| `GET` | `/reviews/:id/stream` | JWT | Server-Sent Events (SSE) live AI output stream |
| `POST` | `/reviews/:id/retry` | JWT | Re-queue an interrupted/failed review |
| `POST` | `/reviews/:id/github` | JWT | Post completed PR review comments to GitHub |
| `DELETE` | `/reviews/:id` | JWT | Delete review (owner only) |
| `GET` | `/reviews/analytics/dashboard` | JWT | Aggregated issue counts, average score & 30-day activity |
| `GET` | `/reviews/analytics/repos` | JWT | Per-repository review stats |
| `GET` | `/reviews/admin/metrics` | Admin | Platform review metrics (`ADMIN_GITHUB_USERNAMES` only) |

---

## 🧠 AI & RAG Review Pipeline

```
Files submitted ──► Ownership + Quota check (4/mo) ──► BullMQ (review-processing)
                                                               │
                                                               ▼
                                                      ┌─────────────────┐
                                                      │   AI Service    │
                                                      │ 1. Chunk code   │
                                                      │ 2. Retrieve RAG │
                                                      │ 3. Stream Gemini│
                                                      │ 4. Ground lines │
                                                      └────────┬────────┘
                                                               │
                            ┌──────────────────────────────────┴──┐
                            ▼ (SSE chunks)                        ▼ (BullMQ result)
                   ┌─────────────────┐                  ┌──────────────────┐
                   │   API Gateway   │                  │  Review Service  │
                   │  SSE Telemetry  │                  │ • Save comments  │
                   └────────┬────────┘                  │ • Compute score  │
                            │                           │ • Emit Socket.IO │
                            └──────────────┬────────────┴──────────────────┘
                                           ▼
                                ┌────────────────────┐
                                │  ReviewAuditStage  │
                                │  ► Monaco + Issues │
                                └────────────────────┘
```

- **Comment Types**: `bug`, `security`, `performance`, `style`, `best_practice`
- **Severity Levels**: `critical`, `major`, `minor`, `info`
- **Caps (`packages/shared/src/constants.ts`)**: `20` files per review, `500 KB` per file, `5,000` lines per file.

---

## 🐳 Docker & Railway Deployment

- **Full Docker Stack**:
  - Production: `docker compose up -d --build`
  - Development Infra Only: `docker compose -f docker-compose.yml -f docker-compose.dev.yml up -d postgres redis`
- **Production Cloud Split**:
  - **Client** (`client/`): Deployed on **Vercel** with custom domain `www.vantareview.dev`.
  - **Backend** (`Dockerfile.railway` + `scripts/start-all-services.mjs`): Deployed as a unified non-root container on **Railway** alongside managed PostgreSQL and Redis.

---

## 🗄️ Database

PostgreSQL uses **schema-level isolation** with Knex migrations per service:

| Schema | Service | Tables |
|:-------|:--------|:-------|
| `auth` | Auth Service | `users` (`role`, `settings`, encrypted GitHub token), `subscriptions` (`plan`, `reviews_used`, `reviews_limit`, period window) |
| `repositories` | Repository Service | `repositories` |
| `reviews` | Review Service | `reviews`, `review_files`, `review_comments` |

---

## 🛠 Tech Stack

| Layer | Technology |
|:------|:-----------|
| **Frontend** | Next.js 16 (Turbopack), React 19, Tailwind CSS, Monaco Editor, Zustand, TanStack Query, Socket.IO Client, `thinking-orbs` |
| **API Gateway** | Express, `http-proxy-middleware`, `rate-limiter-flexible`, `helmet`, `cors` |
| **Backend Services** | Express, Knex.js, BullMQ, Socket.IO, Axios, Pino |
| **AI Engine** | Google Gemini 2.5 Flash (`@google/generative-ai`) + custom RAG knowledge retriever |
| **Database & Cache** | PostgreSQL 15 (3 schemas) + Redis 7 (`ioredis` with TLS support) |
| **Testing & CI** | Vitest, ESLint, TypeScript 5.7, GitHub Actions |

---

## 📜 Scripts & Testing

| Command | Description |
|:--------|:------------|
| `npm run dev` | Start Postgres + Redis via Docker and all 5 services + Next.js client concurrently |
| `npm run build` | Build `packages/shared`, all microservices, and Next.js client |
| `npm run test` | Run Vitest suite (`packages/shared`, `client`, `ai-service`, `auth-service`) |
| `npm run check:deploy` | Validate workspace artifacts, Dockerfiles, migrations, and `.env.example` keys |
| `npm run check:deploy:prod` | Strict production `.env` check (validates key lengths and rejects placeholder secrets) |
| `npm run db:migrate` | Run database migrations across auth, repository, and review services |
| `npm run lint` | Run workspace ESLint checks |
| `npm run clean` | Remove all workspace `node_modules` |

---

## 🗺️ Phase 2 Roadmap

What remains to take VANTA from its hardened Phase 1 release to full Phase 2 scale:

1. **Billing & Self-Serve Plan Upgrades**
   - Expose `/api/payment/*` routes in `api-gateway` and implement full Razorpay/Stripe checkout (`GET /payment/plans`, `POST /payment/create-order`, `POST /payment/verify`, webhook handler) + unlock higher Pro/Team monthly quotas (`HARD_MONTHLY_REVIEW_LIMIT` currently caps all plans at `4/month`).
2. **Next-Level Security Hardening**
   - Migrate client auth tokens from `localStorage` (`aicr_token`) to `HttpOnly; Secure; SameSite=Lax` cookies with short-lived (`15m`) JWTs, rotating refresh tokens, and Redis `jti` revocation on logout.
   - Add strict `Content-Security-Policy` (CSP), `Cross-Origin-Opener-Policy`, and `Cross-Origin-Resource-Policy` headers in `client/next.config.ts`.
   - Fix `wsProxy` rate-limiting order + Redis-outage in-memory fallback in `services/api-gateway`, add `X-GitHub-Delivery` Redis replay deduplication in `webhook.controller.ts`, redact auth/secret headers in `logger.ts`, harden XML boundary escaping & PR comment output sanitization in `ai-service`, and add key versioning (`v1:`) for `ENCRYPTION_KEY`/`JWT_SECRET` rotation.
   - Add automated CI security gates (`npm audit`, Gitleaks secret scanning, CodeQL SAST, Trivy image scan).
3. **GitHub App Migration (Least Privilege)**
   - Replace broad OAuth `repo` scope with a fine-grained **GitHub App** (per-repo installation scoping, short-lived 1-hour installation tokens, GitHub Check Runs status integration).
4. **Vector / AST Codebase RAG & Multi-File Diff Intelligence**
   - Upgrade in-memory keyword/snippet RAG (`rag.service.ts`) with persistent vector embeddings (`pgvector`) and AST/dependency-graph symbol indexing across repositories, plus unified side-by-side diff rendering (`@monaco-editor/react` `DiffEditor`) for PRs.
5. **Notifications, Live Events & Team Collaboration**
   - Replace client-side `localStorage` notifications (`client/src/lib/events.ts`) with a persistent backend notification service (email alerts / Slack & Discord webhooks / in-app feed), fix `useLiveReviews.ts` socket token handshake, and add organization/team workspaces with shared repo pools and audit logs.
6. **Observability & Expanded E2E Verification**
   - Add Prometheus/OpenTelemetry metrics, centralized log aggregation, and Playwright/Supertest integration tests across the gateway → queue → Gemini pipeline.

---

## 🤝 Contributing

1. **Fork** the repository
2. **Create** your feature branch — `git checkout -b feat/amazing-feature`
3. **Commit** using [Conventional Commits](https://www.conventionalcommits.org/) — `git commit -m 'feat(scope): add amazing feature'`
4. **Push** to the branch — `git push origin feat/amazing-feature`
5. **Open** a Pull Request

---

## 📄 License

This project is licensed under the **MIT License** — see the [LICENSE](LICENSE) file for details.

---

<p align="center">
  <img src="https://capsule-render.vercel.app/api?type=waving&color=0:0a0a0a,50:1a1a1a,100:0a0a0a&height=120&section=footer" alt="Footer" width="100%" />
</p>

<p align="center">
  <strong>Shipped by <a href="https://github.com/Aryanlohri">Aryan Lohri</a>. Tested in production. Survived.</strong>
</p>
