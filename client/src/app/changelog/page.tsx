'use client';

import { useState } from 'react';
import { History, Sparkles, Shield, Zap, Palette } from 'lucide-react';
import { MarketingShell } from '@/components/marketing/MarketingShell';

type ReleaseTag = 'All' | 'Core' | 'Security' | 'Performance' | 'UI';

const TAGS: ReleaseTag[] = ['All', 'Core', 'Security', 'Performance', 'UI'];

const RELEASES = [
  {
    version: 'v1.0.0-ui.3',
    date: 'Nov – Dec 2026',
    tag: 'UI' as const,
    icon: Palette,
    title: 'Public Marketing Portal, MetalFx Controls & ThinkingOrb States',
    summary:
      'Expanded the client with dedicated Product, Resources, and Company routes alongside liquid-metal UI accents and custom loading animations.',
    changes: [
      'Built 12 dedicated routes wired into a shared footer and obsidian `MarketingShell`',
      'Integrated `MetalFx` chromatic accents on key CTAs and action buttons',
      'Replaced legacy spinners across dashboard views with animated `ThinkingOrb` indicators',
      'Polished the Connect Repository modal with `GlowCard` hover lighting and skeletons',
    ],
  },
  {
    version: 'v1.0.0-perf.2',
    date: 'Oct 2026',
    tag: 'Performance' as const,
    icon: Zap,
    title: 'WebSocket Review Streaming, BullMQ Workers & Perf Baseline',
    summary:
      'Moved code analysis off synchronous request cycles onto Redis-backed BullMQ queues with live Socket.IO event delivery.',
    changes: [
      'Streamed live file-by-file analysis via `review:progress` and `review:file-complete`',
      'Added atomic PostgreSQL `reviews_used < reviews_limit` quota checks in `auth-service`',
      'Documented runtime baseline measurements in `docs/perf-baseline.md`',
      'Added Vitest unit test harness (`vitest.config.ts`) for `@aicr/shared`',
    ],
  },
  {
    version: 'v1.0.0-sec.1',
    date: 'Sep 2026',
    tag: 'Security' as const,
    icon: Shield,
    title: 'AES-256-GCM Token Vault & Microservice Isolation',
    summary:
      'Locked down OAuth credential storage, internal service-to-service boundaries, and Gateway rate limiting.',
    changes: [
      'Encrypted GitHub OAuth access tokens with AES-256-GCM prior to PostgreSQL storage',
      'Enforced `INTERNAL_SERVICE_SECRET` middleware on internal endpoints',
      'Added HMAC-SHA256 verification for GitHub webhooks and Redis-backed rate limiting',
      'Implemented strict IDOR ownership validation across repository and review routes',
    ],
  },
  {
    version: 'v1.0.0',
    date: 'Initial Foundation · 2026',
    tag: 'Core' as const,
    icon: Sparkles,
    title: 'Monorepo Launch: 5 Microservices + Next.js 16 + Monaco',
    summary:
      'Initial architectural foundation establishing the Express API Gateway, domain services, PostgreSQL schemas, and 13-language Gemini prompt templates.',
    changes: [
      'Scaffolded `api-gateway`, `auth-service`, `repository-service`, `review-service`, and `ai-service`',
      'Built 13 language prompt modules (`typescript.ts`, `rust.ts`, `go.ts`, `python.ts`, etc.)',
      'Embedded Monaco Editor in `/dashboard/reviews/[id]` with line-level severity annotations',
      'Added offline Demo Mode ("Try with sample data") for instant previewing',
    ],
  },
];

export default function ChangelogPage() {
  const [filter, setFilter] = useState<ReleaseTag>('All');

  const filtered =
    filter === 'All' ? RELEASES : RELEASES.filter((r) => r.tag === filter);

  return (
    <MarketingShell
      eyebrow="Commit Milestones"
      eyebrowIcon={<History size={12} />}
      title={
        <>
          Project <span className="gradient-text-bright">Changelog</span>
        </>
      }
      subtitle="Real milestones from the VANTA repository — tracking how a 5-service side project evolved from initial scaffolding into a full AI code intelligence workspace."
      meta="Version · 1.0.0"
    >
      {/* Tag Filter */}
      <div className="flex flex-wrap items-center gap-2 mb-12">
        {TAGS.map((tag) => (
          <button
            key={tag}
            type="button"
            onClick={() => setFilter(tag)}
            className={`metal-btn px-4 py-1.5 rounded-full text-xs border ${
              filter === tag
                ? 'bg-white/10 !text-[var(--metal-hi)] border-white/25 font-medium'
                : 'bg-[#0a0a0a] border-[var(--color-border)]'
            }`}
          >
            {tag}
          </button>
        ))}
      </div>

      {/* Timeline */}
      <div className="relative space-y-8 pl-0 md:pl-8 before:hidden md:before:block before:content-[''] before:absolute before:left-[11px] before:top-3 before:bottom-3 before:w-px before:bg-[rgba(46,46,46,0.7)]">
        {filtered.map((release) => {
          const Icon = release.icon;
          return (
            <article key={release.version} className="relative">
              <div
                aria-hidden="true"
                className="hidden md:flex absolute -left-8 top-6 w-6 h-6 rounded-full bg-[#111111] border border-[#494949] items-center justify-center text-[#c8c8c8]"
              >
                <Icon size={12} />
              </div>

              <div className="metal-card p-6 md:p-8">
                <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
                  <div className="flex items-center gap-3">
                    <span className="metal-label px-2.5 py-1 rounded-md bg-white/10 border border-white/15 text-xs !text-[var(--metal-hi)]">
                      {release.version}
                    </span>
                    <span className="metal-label text-[10px] px-2.5 py-0.5 rounded-full bg-[#070707] border border-[var(--color-border)]">
                      {release.tag}
                    </span>
                  </div>
                  <span className="metal-label text-[10px]">
                    {release.date}
                  </span>
                </div>

                <h2 className="metal-h2 text-xl mb-2">
                  {release.title}
                </h2>
                <p className="metal-body text-xs mb-5">
                  {release.summary}
                </p>

                <ul className="space-y-2 border-t border-[rgba(46,46,46,0.45)] pt-4">
                  {release.changes.map((line) => (
                    <li
                      key={line}
                      className="flex items-start gap-2.5 text-xs text-[var(--metal-body)] font-light"
                    >
                      <span className="text-[#616161] mt-1 font-mono text-[10px]">›</span>
                      <span>{line}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </article>
          );
        })}
      </div>
    </MarketingShell>
  );
}
