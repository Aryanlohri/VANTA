'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Check, CreditCard, Shield, Sparkles, HelpCircle, ArrowRight } from 'lucide-react';
import { MarketingShell } from '@/components/marketing/MarketingShell';
import { MetalFx } from '@/components/ui/MetalFx';
import { GlowCard } from '@/components/dashboard/GlowCard';

interface PlanTier {
  id: 'free' | 'pro' | 'team' | 'self-hosted';
  name: string;
  tagline: string;
  monthlyPrice: number | null;
  annualPrice: number | null;
  reviewsLimit: string;
  highlighted?: boolean;
  badge?: string;
  features: string[];
  ctaLabel: string;
  ctaHref: string;
}

const PLANS: PlanTier[] = [
  {
    id: 'free',
    name: 'Free',
    tagline: 'Default quota provisioned for every new account.',
    monthlyPrice: 0,
    annualPrice: 0,
    reviewsLimit: '4 reviews / month',
    features: [
      '4 AI code reviews per month (current beta hard cap)',
      'Up to 20 files per review (5,000 lines/file)',
      '13 supported languages',
      'Monaco inline annotation viewer',
      'Built-in Demo Mode with sample reviews',
    ],
    ctaLabel: 'Get Started Free',
    ctaHref: '/login',
  },
  {
    id: 'pro',
    name: 'Pro',
    tagline: 'Built into `subscription.model.ts` for frequent PR workflows.',
    monthlyPrice: 12,
    annualPrice: 9,
    reviewsLimit: '100 reviews / month',
    highlighted: true,
    badge: 'Sweet Spot',
    features: [
      '100 AI code reviews per month',
      'Direct inline GitHub PR commenting',
      'Custom system prompt tuning',
      'BullMQ queue orchestration',
      'Real-time WebSocket progress streaming',
      'Print-ready PDF review export',
    ],
    ctaLabel: 'Try Pro Quota',
    ctaHref: '/login',
  },
  {
    id: 'team',
    name: 'Team',
    tagline: 'Higher monthly ceiling for shared repositories and groups.',
    monthlyPrice: 29,
    annualPrice: 24,
    reviewsLimit: '500 reviews / month',
    features: [
      '500 AI code reviews per month',
      'Repository analytics & score trends',
      'HMAC-verified webhook triggers',
      'Atomic PostgreSQL quota enforcement',
      'Role-based access & admin telemetry',
    ],
    ctaLabel: 'Start With Team',
    ctaHref: '/login',
  },
  {
    id: 'self-hosted',
    name: 'Self-Hosted (MIT)',
    tagline: 'Clone the repo, bring your own Gemini key, pay nothing.',
    monthlyPrice: 0,
    annualPrice: 0,
    reviewsLimit: 'Your own Gemini quota',
    features: [
      'Full Docker Compose source stack',
      'Bring your own `GEMINI_API_KEY`',
      'Configure `PLAN_LIMITS` in code',
      'Local PostgreSQL 15 & Redis 7',
      'MIT open-source license',
    ],
    ctaLabel: 'Self-Host Guide',
    ctaHref: '/documentation',
  },
];

const COMPARISON_ROWS = [
  { label: 'Monthly Review Quota', free: '4', pro: '4 (Beta Cap)', team: '4 (Beta Cap)', selfHosted: 'Your Key' },
  { label: 'Max Files per Review', free: '20', pro: '20', team: '20', selfHosted: 'Configurable' },
  { label: 'Max File Size', free: '500 KB', pro: '500 KB', team: '500 KB', selfHosted: 'Configurable' },
  { label: 'Inline GitHub PR Comments', free: 'Included', pro: 'Included', team: 'Included', selfHosted: 'Included' },
  { label: 'Custom System Prompts', free: 'Included', pro: 'Included', team: 'Included', selfHosted: 'Included' },
  { label: 'WebSocket Live Progress', free: 'Included', pro: 'Included', team: 'Included', selfHosted: 'Included' },
  { label: 'Runtime', free: 'App Tier', pro: 'App Tier', team: 'App Tier', selfHosted: 'Docker / Local' },
];

const FAQS = [
  {
    q: 'Can I run VANTA completely free locally?',
    a: 'Yes. VANTA is MIT licensed — clone the repository, run `docker-compose.dev.yml`, drop in your own GitHub OAuth credentials and `GEMINI_API_KEY`, and use it locally for free.',
  },
  {
    q: 'Why are Free, Pro, and Team tiers shown in the codebase?',
    a: 'VANTA implements a real Razorpay subscription & quota pipeline (`auth.subscriptions` currently hard-capped at `4 reviews / month` per user in `services/auth-service`) using atomic SQL quota checks (`reviews_used < LEAST(reviews_limit, 4)`).',
  },
  {
    q: 'What counts as one review against the quota?',
    a: 'Each review job created (`POST /api/reviews`) atomically increments `reviews_used` by 1, regardless of how many files (up to 20) are selected in that batch.',
  },
  {
    q: 'Is there a demo mode without setting up billing or GitHub OAuth?',
    a: 'Yes — click "Try with sample data" on the Login page to explore the dashboard, Monaco viewer, and AI comments offline.',
  },
];

export default function PricingPage() {
  const [annual, setAnnual] = useState(true);
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  return (
    <MarketingShell
      eyebrow="Plans & Quotas"
      eyebrowIcon={<CreditCard size={12} />}
      title={
        <>
          Honest tiers — or{' '}
          <span className="gradient-text-bright">self-host for free</span>
        </>
      }
      subtitle="VANTA models real Razorpay quota enforcement (`free`, `pro`, and `team` in `auth-service`), and also runs completely free on your own machine with your own Gemini API key."
      meta="MIT · Free · Pro · Team"
    >
      {/* Billing Toggle */}
      <div className="flex items-center justify-center gap-3 mb-12">
        <div className="inline-flex items-center p-1 rounded-full bg-[#0a0a0a] border border-[var(--color-border)]">
          <button
            type="button"
            onClick={() => setAnnual(false)}
            className={`metal-btn px-4 py-1.5 rounded-full text-xs ${
              !annual
                ? 'bg-white/10 !text-[var(--metal-hi)] font-medium'
                : ''
            }`}
          >
            Monthly
          </button>
          <button
            type="button"
            onClick={() => setAnnual(true)}
            className={`metal-btn px-4 py-1.5 rounded-full text-xs inline-flex items-center gap-2 ${
              annual
                ? 'bg-white/10 !text-[var(--metal-hi)] font-medium'
                : ''
            }`}
          >
            <span>Annual</span>
            <span className="metal-label text-[10px] px-1.5 py-0.5 rounded bg-white/10">
              -20%
            </span>
          </button>
        </div>
      </div>

      {/* Pricing Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-5 mb-20">
        {PLANS.map((plan) => {
          const price = annual ? plan.annualPrice : plan.monthlyPrice;
          return (
            <div
              key={plan.id}
              className={`relative rounded-2xl p-6 flex flex-col justify-between transition-colors ${
                plan.highlighted
                  ? 'metal-card border-[#525252]'
                  : 'bg-[#0a0a0a] border border-[var(--color-border)] hover:border-[#414141]'
              }`}
            >
              <div>
                <div className="flex items-center justify-between gap-2 mb-3">
                  <h2 className="metal-h2 text-lg">
                    {plan.name}
                  </h2>
                  {plan.badge && (
                    <span className="metal-label inline-flex items-center gap-1 text-[10px] px-2.5 py-0.5 rounded-full bg-white/10 border border-white/20 !text-[var(--metal-hi)]">
                      <Sparkles size={10} /> {plan.badge}
                    </span>
                  )}
                </div>

                <p className="metal-body text-xs min-h-[36px] mb-5">
                  {plan.tagline}
                </p>

                <div className="mb-2 flex items-baseline gap-1.5">
                  <span className="metal-h2 text-4xl font-light">
                    ${price}
                  </span>
                  <span className="metal-body text-xs">
                    {price === 0 ? '/ forever' : `/ month${annual ? ' billed yearly' : ''}`}
                  </span>
                </div>

                <div className="metal-label text-[10px] pb-5 mb-5 border-b border-[rgba(46,46,46,0.5)]">
                  {plan.reviewsLimit}
                </div>

                <ul className="space-y-2.5 mb-8">
                  {plan.features.map((feat) => (
                    <li key={feat} className="flex items-start gap-2.5 text-xs text-[var(--metal-body)]">
                      <Check size={14} className="text-[#898989] shrink-0 mt-0.5" />
                      <span className="font-light leading-snug">{feat}</span>
                    </li>
                  ))}
                </ul>
              </div>

              {plan.highlighted ? (
                <MetalFx preset="silver" theme="dark" strength={0.85} glowGain={0.35} innerShadow className="w-full">
                  <Link
                    href={plan.ctaHref}
                    className="btn-get-started w-full py-2.5 px-4 rounded-full text-[11px] font-medium flex items-center justify-center gap-2"
                  >
                    {plan.ctaLabel} <ArrowRight size={13} />
                  </Link>
                </MetalFx>
              ) : (
                <Link
                  href={plan.ctaHref}
                  className="btn-metal w-full py-2.5 px-4 rounded-xl text-xs font-medium flex items-center justify-center gap-2"
                >
                  {plan.ctaLabel} <ArrowRight size={13} />
                </Link>
              )}
            </div>
          );
        })}
      </div>

      {/* Comparison Matrix */}
      <section className="mb-20">
        <h2 className="metal-h2 text-2xl mb-6">
          Quota &amp; tier breakdown
        </h2>

        <div className="overflow-x-auto rounded-2xl border border-[var(--color-border)] bg-[#080808]">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-[var(--color-border)] bg-[#0c0c0c]">
                <th className="py-3.5 px-5 metal-label text-[10px]">
                  Capability
                </th>
                <th className="py-3.5 px-5 font-medium text-[var(--metal-mid)]">Free</th>
                <th className="py-3.5 px-5 font-medium text-[var(--metal-mid)]">Pro</th>
                <th className="py-3.5 px-5 font-medium text-[var(--metal-mid)]">Team</th>
                <th className="py-3.5 px-5 font-medium text-[var(--metal-mid)]">Self-Hosted</th>
              </tr>
            </thead>
            <tbody>
              {COMPARISON_ROWS.map((row) => (
                <tr
                  key={row.label}
                  className="border-b border-[rgba(46,46,46,0.35)] last:border-b-0 hover:bg-white/[0.02]"
                >
                  <td className="py-3.5 px-5 text-[var(--metal-body)]">{row.label}</td>
                  <td className="py-3.5 px-5 text-[var(--metal-lo)] font-mono text-[11px]">{row.free}</td>
                  <td className="py-3.5 px-5 text-[var(--metal-mid)] font-mono text-[11px]">{row.pro}</td>
                  <td className="py-3.5 px-5 text-[var(--metal-mid)] font-mono text-[11px]">{row.team}</td>
                  <td className="py-3.5 px-5 text-[var(--metal-hi)] font-mono text-[11px]">
                    {row.selfHosted}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Billing FAQ */}
      <section className="grid grid-cols-1 lg:grid-cols-3 gap-8 items-start">
        <GlowCard className="p-6">
          <div className="w-9 h-9 rounded-lg bg-white/[0.04] border border-[var(--color-border)] flex items-center justify-center text-[#c8c8c8] mb-4">
            <Shield size={16} />
          </div>
          <h3 className="metal-h2 text-base mb-2">
            Race-condition-free quotas
          </h3>
          <p className="metal-body text-xs">
            `SubscriptionModel.atomicIncrementUsage` increments usage via a single conditional SQL
            UPDATE (`reviews_used &lt; reviews_limit`) so concurrent requests stay consistent.
          </p>
        </GlowCard>

        <div className="lg:col-span-2 space-y-3">
          {FAQS.map((item, idx) => {
            const isOpen = openFaq === idx;
            return (
              <div
                key={item.q}
                className="rounded-xl border border-[var(--color-border)] bg-[#0a0a0a] overflow-hidden"
              >
                <button
                  type="button"
                  onClick={() => setOpenFaq(isOpen ? null : idx)}
                  className="w-full px-5 py-4 flex items-center justify-between gap-4 text-left hover:bg-white/[0.02] transition-colors"
                >
                  <span className="metal-h2 text-sm flex items-center gap-2.5">
                    <HelpCircle size={14} className="text-[#616161] shrink-0" />
                    {item.q}
                  </span>
                  <span className="text-xs text-[var(--metal-lo)] font-mono">
                    {isOpen ? '−' : '+'}
                  </span>
                </button>
                {isOpen && (
                  <div className="metal-body px-5 pb-4 pt-0 text-xs pl-11">
                    {item.a}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>
    </MarketingShell>
  );
}
