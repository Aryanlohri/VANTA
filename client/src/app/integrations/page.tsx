'use client';

import { useState } from 'react';
import Link from 'next/link';
import {
  GitBranch,
  Cpu,
  Database,
  Webhook,
  CreditCard,
  Code2,
  Blocks,
  Bell,
  ArrowRight,
  CheckCircle2,
} from 'lucide-react';
import { MarketingShell, CodeSnippet } from '@/components/marketing/MarketingShell';
import { GlowCard } from '@/components/dashboard/GlowCard';

type IntegrationGroup = 'All' | 'Source Control' | 'AI & Editor' | 'Infrastructure' | 'Workflows';

const GROUPS: IntegrationGroup[] = [
  'All',
  'Source Control',
  'AI & Editor',
  'Infrastructure',
  'Workflows',
];

const INTEGRATIONS = [
  {
    name: 'GitHub OAuth & PR Reviews',
    group: 'Source Control' as const,
    status: 'Built In',
    icon: GitBranch,
    desc: 'Authenticate with GitHub, browse branches & files, verify webhook payloads via HMAC-SHA256, and post inline AI review comments onto Pull Requests.',
    specs: ['AES-256-GCM token encryption', 'Inline diff + general fallback'],
  },
  {
    name: 'Google Gemini 2.5 Flash',
    group: 'AI & Editor' as const,
    status: 'Built In',
    icon: Cpu,
    desc: 'Powers VANTA’s structured code reasoning engine inside `ai-service` with language-specific prompt scaffolds and JSON output parsing.',
    specs: ['Low-latency inference', 'Custom system prompt overrides'],
  },
  {
    name: 'Monaco Editor Engine',
    group: 'AI & Editor' as const,
    status: 'Built In',
    icon: Code2,
    desc: 'VS Code’s editor core embedded inside `/dashboard/reviews/[id]` for syntax-accurate inspection and inline severity highlights.',
    specs: ['Gutter issue markers', 'Suggested fix previews'],
  },
  {
    name: 'BullMQ + Redis Streams',
    group: 'Infrastructure' as const,
    status: 'Built In',
    icon: Database,
    desc: 'Asynchronous job orchestration (`review-processing`, `review-results`) paired with Socket.IO for live review updates.',
    specs: ['Distributed rate limiting', 'One-time auth session cache'],
  },
  {
    name: 'PostgreSQL 15 Multi-Schema',
    group: 'Infrastructure' as const,
    status: 'Built In',
    icon: Database,
    desc: 'Isolated `auth`, `repo`, and `review` schemas with Knex migrations and atomic subscription quota enforcement.',
    specs: ['Schema isolation', 'Knex migrations'],
  },
  {
    name: 'Razorpay Subscriptions',
    group: 'Workflows' as const,
    status: 'Built In',
    icon: CreditCard,
    desc: 'Subscription quota verification and Razorpay order/payment hooks wired inside `auth-service` (`free`, `pro`, `team`).',
    specs: ['Signature verification', 'Atomic usage counters'],
  },
  {
    name: 'REST Gateway Triggering',
    group: 'Workflows' as const,
    status: 'Built In',
    icon: Webhook,
    desc: 'Queue automated code reviews from scripts or CI workflows directly against the Express API Gateway (`:3000/api/reviews`).',
    specs: ['Bearer JWT auth', 'JSON findings response'],
  },
  {
    name: 'Slack & Linear Alerts',
    group: 'Workflows' as const,
    status: 'Planned',
    icon: Bell,
    desc: 'Future notification adapter planned for routing critical severity findings to engineering channels and issue trackers.',
    specs: ['Not yet implemented', 'Open to PR contributions'],
  },
];

const WEBHOOK_CURL = `# Trigger an automated review against your local API Gateway
curl -X POST http://localhost:3000/api/reviews \\
  -H "Authorization: Bearer $VANTA_JWT_TOKEN" \\
  -H "Content-Type: application/json" \\
  -d '{
    "repositoryId": "repo_01J9X...",
    "branch": "main",
    "files": ["services/auth-service/src/controllers/auth.controller.ts"]
  }'`;

export default function IntegrationsPage() {
  const [group, setGroup] = useState<IntegrationGroup>('All');

  const items =
    group === 'All' ? INTEGRATIONS : INTEGRATIONS.filter((i) => i.group === group);

  return (
    <MarketingShell
      eyebrow="Stack & Connectors"
      eyebrowIcon={<Blocks size={12} />}
      title={
        <>
          Built on real{' '}
          <span className="gradient-text-bright">developer infrastructure</span>
        </>
      }
      subtitle="Every integration listed here corresponds directly to packages and services running inside the VANTA repository — clearly marking what is live today versus still on the wish list."
      meta="GitHub · Gemini · BullMQ · Monaco"
      headerAction={
        <Link
          href="/api-reference"
          className="btn-metal inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs uppercase tracking-wider"
        >
          Explore API <ArrowRight size={13} />
        </Link>
      }
    >
      {/* Group Filter */}
      <div className="flex flex-wrap items-center gap-2 mb-10">
        {GROUPS.map((g) => (
          <button
            key={g}
            type="button"
            onClick={() => setGroup(g)}
            className={`metal-btn px-4 py-1.5 rounded-full text-xs border ${
              group === g
                ? 'bg-white/10 !text-[var(--metal-hi)] border-white/25 font-medium'
                : 'bg-[#0a0a0a] border-[var(--color-border)]'
            }`}
          >
            {g}
          </button>
        ))}
      </div>

      {/* Integrations Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5 mb-16">
        {items.map((item) => {
          const Icon = item.icon;
          const isBuilt = item.status === 'Built In';
          return (
            <GlowCard key={item.name} className="p-6 h-full">
              <div className="flex items-start justify-between gap-4 mb-4">
                <div className="w-10 h-10 rounded-lg bg-white/[0.04] border border-[var(--color-border)] flex items-center justify-center text-[#c8c8c8]">
                  <Icon size={18} strokeWidth={1.6} />
                </div>
                <span
                  className={`metal-label text-[10px] px-2.5 py-0.5 rounded-full border ${
                    isBuilt
                      ? 'border-white/20 bg-white/[0.07] !text-[var(--metal-hi)]'
                      : 'border-[var(--color-border)] bg-[#111111]'
                  }`}
                >
                  {item.status}
                </span>
              </div>

              <h2 className="metal-h2 text-base mb-2">
                {item.name}
              </h2>
              <p className="metal-body text-xs mb-4">
                {item.desc}
              </p>

              <div className="flex flex-wrap gap-2 pt-3 border-t border-[rgba(46,46,46,0.4)]">
                {item.specs.map((spec) => (
                  <span
                    key={spec}
                    className="inline-flex items-center gap-1.5 text-[11px] text-[var(--metal-mid)] bg-white/[0.03] border border-[rgba(46,46,46,0.5)] px-2.5 py-1 rounded-md"
                  >
                    <CheckCircle2 size={11} className="text-[#707070]" />
                    {spec}
                  </span>
                ))}
              </div>
            </GlowCard>
          );
        })}
      </div>

      {/* CI Automation Example */}
      <section className="metal-card p-7 md:p-8 grid grid-cols-1 lg:grid-cols-5 gap-8 items-center">
        <div className="lg:col-span-2">
          <p className="metal-label text-[10px] mb-2">
            Local Gateway API
          </p>
          <h2 className="metal-h2 text-2xl mb-3">
            Trigger reviews via HTTP
          </h2>
          <p className="metal-body text-xs mb-5">
            Point any script or CI step at your running Express API Gateway (`:3000/api/reviews`)
            with a valid JWT token to queue multi-file analysis.
          </p>
          <Link
            href="/documentation"
            className="nav-link text-[11px] inline-flex items-center gap-1.5"
          >
            View setup guide <ArrowRight size={12} />
          </Link>
        </div>

        <div className="lg:col-span-3">
          <CodeSnippet code={WEBHOOK_CURL} title="POST /api/reviews" language="bash" />
        </div>
      </section>
    </MarketingShell>
  );
}
