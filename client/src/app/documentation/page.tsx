'use client';

import { useState } from 'react';
import Link from 'next/link';
import {
  BookOpen,
  Terminal,
  Shield,
  Layers,
  GitBranch,
  Cpu,
  Server,
  ArrowRight,
} from 'lucide-react';
import { MarketingShell, CodeSnippet } from '@/components/marketing/MarketingShell';

type DocId =
  | 'quickstart'
  | 'architecture'
  | 'github-oauth'
  | 'ai-pipeline'
  | 'security-model'
  | 'docker';

const DOC_SECTIONS: Array<{
  id: DocId;
  label: string;
  icon: typeof BookOpen;
  kicker: string;
}> = [
  { id: 'quickstart', label: 'Quickstart', icon: Terminal, kicker: '01 · Setup' },
  { id: 'architecture', label: 'Architecture', icon: Layers, kicker: '02 · Topology' },
  { id: 'github-oauth', label: 'GitHub OAuth & PRs', icon: GitBranch, kicker: '03 · VCS Sync' },
  { id: 'ai-pipeline', label: 'AI Review Pipeline', icon: Cpu, kicker: '04 · Analysis' },
  { id: 'security-model', label: 'Security Model', icon: Shield, kicker: '05 · Defense' },
  { id: 'docker', label: 'Docker & Services', icon: Server, kicker: '06 · Runtime' },
];

export default function DocumentationPage() {
  const [activeDoc, setActiveDoc] = useState<DocId>('quickstart');

  return (
    <MarketingShell
      eyebrow="Developer Guide"
      eyebrowIcon={<BookOpen size={12} />}
      title={
        <>
          VANTA <span className="gradient-text-bright">Documentation</span>
        </>
      }
      subtitle="Everything needed to configure GitHub OAuth, run the microservice topology locally, tune Gemini prompt rules, and ship automated code intelligence."
      meta="Node >= 20 · PostgreSQL 15 · Redis 7"
      headerAction={
        <Link
          href="/api-reference"
          className="btn-metal inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs uppercase tracking-wider"
        >
          API Reference <ArrowRight size={13} />
        </Link>
      }
    >
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left Navigation */}
        <aside className="lg:col-span-3 lg:sticky lg:top-24 space-y-1.5">
          {DOC_SECTIONS.map((sec) => {
            const Icon = sec.icon;
            const active = activeDoc === sec.id;
            return (
              <button
                key={sec.id}
                type="button"
                onClick={() => setActiveDoc(sec.id)}
                className={`w-full flex items-center justify-between px-4 py-3 rounded-xl text-left transition-all border ${
                  active
                    ? 'bg-[#111111] border-[#414141] text-[#e8e8e8]'
                    : 'bg-transparent border-transparent text-[#616161] hover:text-[#b4b4b4] hover:bg-white/[0.02]'
                }`}
              >
                <span className="flex items-center gap-2.5 text-xs font-medium">
                  <Icon size={14} className={active ? 'text-[#e8e8e8]' : 'text-[#525252]'} />
                  {sec.label}
                </span>
                <span className="text-[10px] font-mono text-[#494949]">
                  {sec.kicker.split(' ')[0]}
                </span>
              </button>
            );
          })}
        </aside>

        {/* Main Documentation Body */}
        <div className="lg:col-span-9 space-y-8">
          {activeDoc === 'quickstart' && (
            <div className="metal-card p-6 md:p-8 space-y-6">
              <div>
                <p className="metal-label text-[10px] mb-2">
                  01 · Quickstart
                </p>
                <h2 className="metal-h2 text-2xl mb-2">
                  Boot the full workspace in minutes
                </h2>
                <p className="metal-body text-xs">
                  VANTA runs as an npm workspaces monorepo orchestrating the Next.js 16 client,
                  API Gateway, 4 domain microservices, PostgreSQL, and Redis.
                </p>
              </div>

              <CodeSnippet
                title="1. Install & configure environment"
                language="bash"
                code={`git clone https://github.com/Aryanlohri/VANTA.git
cd VANTA
npm install
cp .env.example .env`}
              />

              <CodeSnippet
                title="2. Required .env variables"
                language="dotenv"
                code={`GITHUB_CLIENT_ID=your_github_client_id
GITHUB_CLIENT_SECRET=your_github_client_secret
GEMINI_API_KEY=your_gemini_api_key

# Generate cryptographically random secrets:
# node -e "console.log(require('crypto').randomBytes(64).toString('hex'))"
JWT_SECRET=your_64_char_hex_secret
INTERNAL_SERVICE_SECRET=your_32_byte_hex_secret`}
              />

              <CodeSnippet
                title="3. Launch Postgres, Redis, all 5 services & Next.js client"
                language="bash"
                code={`npm run dev
# Frontend:    http://localhost:3010
# API Gateway: http://localhost:3000/api`}
              />
            </div>
          )}

          {activeDoc === 'architecture' && (
            <div className="metal-card p-6 md:p-8 space-y-6">
              <div>
                <p className="metal-label text-[10px] mb-2">
                  02 · Topology
                </p>
                <h2 className="metal-h2 text-2xl mb-2">
                  Isolated microservice boundaries
                </h2>
                <p className="metal-body text-xs">
                  Only the API Gateway (`:3000`) and Client (`:3010`) are publicly exposed. All
                  downstream services communicate over private network DNS authenticated by a
                  shared internal secret.
                </p>
              </div>

              <div className="overflow-x-auto rounded-xl border border-[var(--color-border)] bg-[#070707]">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="border-b border-[var(--color-border)] bg-[#0c0c0c] metal-label text-[10px]">
                      <th className="py-3 px-4">Service</th>
                      <th className="py-3 px-4">Port</th>
                      <th className="py-3 px-4">Core Responsibilities</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[rgba(46,46,46,0.4)]">
                    {[
                      ['API Gateway', '3000', 'JWT verification, Redis rate limiting, CORS, reverse proxy'],
                      ['Auth Service', '3001', 'GitHub OAuth, session codes, Razorpay plans & usage'],
                      ['Repository Service', '3002', 'GitHub REST API proxy, repo CRUD, inline PR comments'],
                      ['Review Service', '3003', 'Review orchestration, BullMQ producer, Socket.IO stream'],
                      ['AI Service', '3004', 'Language detection, prompt assembly, Gemini 2.5 Flash worker'],
                      ['Client', '3010', 'Next.js 16 dashboard, Monaco editor, WebSocket UI'],
                    ].map(([svc, port, desc]) => (
                      <tr key={svc} className="hover:bg-white/[0.02]">
                        <td className="py-3 px-4 font-medium text-[var(--metal-mid)]">{svc}</td>
                        <td className="py-3 px-4 font-mono text-[var(--metal-lo)]">:{port}</td>
                        <td className="py-3 px-4 text-[var(--metal-body)] font-light">{desc}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {activeDoc === 'github-oauth' && (
            <div className="metal-card p-6 md:p-8 space-y-6">
              <div>
                <p className="metal-label text-[10px] mb-2">
                  03 · VCS Sync
                </p>
                <h2 className="metal-h2 text-2xl mb-2">
                  GitHub OAuth &amp; PR integration
                </h2>
                <p className="metal-body text-xs">
                  Create an OAuth App in GitHub Developer Settings using the exact callback URL below.
                  Tokens received from GitHub are encrypted using AES-256-GCM prior to PostgreSQL
                  storage.
                </p>
              </div>

              <CodeSnippet
                title="GitHub OAuth App Configuration"
                language="text"
                code={`Application name:         VANTA Code Intelligence
Homepage URL:             http://localhost:3010
Authorization callback:   http://localhost:3000/api/auth/github/callback`}
              />

              <div className="metal-body p-4 rounded-xl bg-[#070707] border border-[rgba(46,46,46,0.5)] text-xs">
                When publishing findings to a Pull Request (`POST /api/reviews/:id/github`), VANTA
                attempts line-anchored inline review comments first and automatically falls back to
                a general PR summary comment if a target diff hunk cannot be positioned.
              </div>
            </div>
          )}

          {activeDoc === 'ai-pipeline' && (
            <div className="metal-card p-6 md:p-8 space-y-6">
              <div>
                <p className="metal-label text-[10px] mb-2">
                  04 · Analysis
                </p>
                <h2 className="metal-h2 text-2xl mb-2">
                  BullMQ &amp; Gemini execution constraints
                </h2>
                <p className="metal-body text-xs">
                  Each review enforces strict resource guardrails defined in `@aicr/shared` so
                  large repositories stay fast and predictable.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                {[
                  { label: 'Max File Size', value: '500 KB' },
                  { label: 'Files / Review', value: '20 files' },
                  { label: 'Max Lines / File', value: '5,000 lines' },
                ].map((limit) => (
                  <div
                    key={limit.label}
                    className="p-4 rounded-xl bg-[#070707] border border-[var(--color-border)]"
                  >
                    <div className="metal-label text-[10px] mb-1">
                      {limit.label}
                    </div>
                    <div className="metal-h2 text-xl font-mono">
                      {limit.value}
                    </div>
                  </div>
                ))}
              </div>

              <CodeSnippet
                title="WebSocket Progress Events (@aicr/shared)"
                language="typescript"
                code={`export const WS_EVENTS = {
  JOIN_REVIEW: 'review:join',
  LEAVE_REVIEW: 'review:leave',
  REVIEW_STATUS: 'review:status',
  REVIEW_PROGRESS: 'review:progress',
  REVIEW_COMPLETED: 'review:completed',
  REVIEW_FAILED: 'review:failed',
  FILE_REVIEWED: 'review:file-complete',
} as const;`}
              />
            </div>
          )}

          {activeDoc === 'security-model' && (
            <div className="metal-card p-6 md:p-8 space-y-5">
              <div>
                <p className="metal-label text-[10px] mb-2">
                  05 · Defense
                </p>
                <h2 className="metal-h2 text-2xl mb-2">
                  Security controls across every hop
                </h2>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {[
                  ['Token Vault', 'GitHub access tokens encrypted at rest via AES-256-GCM before persisting to PostgreSQL.'],
                  ['Session Integrity', 'HttpOnly JWT cookies paired with Redis-backed one-time OAuth exchange codes.'],
                  ['Inter-Service Auth', 'Every internal call checks `INTERNAL_SERVICE_SECRET` middleware before processing.'],
                  ['IDOR Prevention', 'Strict user ownership checks enforced at controller and SQL query boundaries.'],
                  ['Webhook Signing', 'HMAC-SHA256 signature verification validates incoming GitHub & Razorpay webhooks.'],
                  ['Rate Limiting', 'Redis-backed distributed rate limiting shields Gateway routes from burst abuse.'],
                ].map(([title, body]) => (
                  <div
                    key={title}
                    className="p-4 rounded-xl bg-[#070707] border border-[rgba(46,46,46,0.55)]"
                  >
                    <h3 className="metal-h2 text-sm mb-1.5">{title}</h3>
                    <p className="metal-body text-xs">{body}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {activeDoc === 'docker' && (
            <div className="metal-card p-6 md:p-8 space-y-6">
              <div>
                <p className="metal-label text-[10px] mb-2">
                  06 · Runtime
                </p>
                <h2 className="metal-h2 text-2xl mb-2">
                  Production &amp; development Docker stacks
                </h2>
                <p className="metal-body text-xs">
                  Use `docker-compose.dev.yml` during local development to expose Postgres (`:5432`)
                  and Redis (`:6379`), or `docker-compose.yml` for hardened full-stack containers.
                </p>
              </div>

              <CodeSnippet
                title="Docker Compose Commands"
                language="bash"
                code={`# Local backing infrastructure (Postgres + Redis)
docker compose -f docker-compose.dev.yml up -d

# Production build & boot
docker compose up -d --build`}
              />
            </div>
          )}
        </div>
      </div>
    </MarketingShell>
  );
}
