'use client';

import Link from 'next/link';
import { Briefcase, Terminal, Coffee, GitPullRequest, Sparkles, ArrowUpRight } from 'lucide-react';
import { MarketingShell } from '@/components/marketing/MarketingShell';
import { GlowCard } from '@/components/dashboard/GlowCard';

const CURRENT_ROSTER = [
  {
    role: 'Architect, Backend, Frontend, DevOps & QA',
    holder: '1 Human',
    status: 'Occupied (Running on caffeine)',
    note: 'Writes 5 microservices, argues with TypeScript at 2 AM, and refuses to push broken builds.',
  },
  {
    role: 'Principal Code Reviewer',
    holder: 'Gemini 2.5 Flash',
    status: 'On Call 24/7',
    note: 'Never asks for equity, never complains about tabs vs. spaces, occasionally hallucinates.',
  },
  {
    role: 'Office / Headquarters',
    holder: 'A desk + localhost:3010',
    status: 'Zero Ping',
    note: 'No ping-pong tables, no free kombucha, just Docker containers humming on a laptop fan.',
  },
];

const NOT_HIRING_PERKS = [
  {
    icon: Coffee,
    title: 'Unlimited Burned Midnight Oil',
    desc: 'Our sprint schedule is loosely governed by assignment deadlines, sudden bursts of inspiration, and whatever else breaks on Friday night.',
  },
  {
    icon: Terminal,
    title: 'Zero Meetings Policy',
    desc: 'Standups are hard to hold when the whole engineering department is one person talking to a rubber duck.',
  },
  {
    icon: Sparkles,
    title: '100% Ownership of Bugs',
    desc: 'No blaming the legacy team — if a migration fails or CSS shifts 2 pixels right, we know exactly who committed it.',
  },
];

export default function CareersPage() {
  return (
    <MarketingShell
      eyebrow="Team & Hiring"
      eyebrowIcon={<Briefcase size={12} />}
      title={
        <>
          Zero open roles —{' '}
          <span className="gradient-text-bright">we just started</span>
        </>
      }
      subtitle="Full transparency: VANTA isn't a 200-person Series B company with a recruiting pipeline yet. Right now it's an early, built-from-scratch project powered by one developer, five microservices, and slightly concerning sleep habits."
      meta="Headcount · 1 (+ 1 LLM)"
    >
      {/* Honest Status Banner */}
      <div className="metal-card p-6 md:p-8 mb-12 flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="max-w-2xl space-y-2">
          <div className="metal-label inline-flex items-center gap-2 text-[10px]">
            <span className="w-2 h-2 rounded-full bg-[#fbbf24]" />
            <span>Open Positions: 0 (Bootstrapped on Wi-Fi &amp; stubbornness)</span>
          </div>
          <h2 className="metal-h2 text-xl md:text-2xl">
            Currently accepting Pull Requests instead of resumes
          </h2>
          <p className="metal-body text-xs sm:text-sm">
            Our current payroll budget is strictly earmarked for PostgreSQL storage, Gemini API
            tokens, and survival-grade coffee. If VANTA grows beyond `localhost`, you&apos;ll be the
            first to know — until then, our source code is open on GitHub.
          </p>
        </div>

        <a
          href="https://github.com/Aryanlohri/VANTA"
          target="_blank"
          rel="noopener noreferrer"
          className="btn-metal px-5 py-3 rounded-xl text-xs inline-flex items-center justify-center gap-2 shrink-0"
        >
          <GitPullRequest size={14} /> Open GitHub Repo <ArrowUpRight size={13} />
        </a>
      </div>

      {/* Current "Org Chart" */}
      <section className="mb-14">
        <p className="metal-label text-[10px] mb-4">
          The Entire Org Chart
        </p>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {CURRENT_ROSTER.map((slot) => (
            <GlowCard key={slot.role} className="p-5 h-full">
              <div className="flex items-center justify-between gap-2 mb-3">
                <span className="metal-label text-[10px] px-2.5 py-0.5 rounded-full bg-white/[0.05] border border-[var(--color-border)]">
                  {slot.holder}
                </span>
                <span className="metal-label text-[9px]">{slot.status}</span>
              </div>
              <h3 className="metal-h2 text-sm mb-2">{slot.role}</h3>
              <p className="metal-body text-xs">{slot.note}</p>
            </GlowCard>
          ))}
        </div>
      </section>

      {/* Why we're not hiring (yet) */}
      <section className="mb-14">
        <p className="metal-label text-[10px] mb-4">
          What &ldquo;Benefits&rdquo; Look Like Right Now
        </p>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {NOT_HIRING_PERKS.map((perk) => {
            const Icon = perk.icon;
            return (
              <div
                key={perk.title}
                className="p-5 rounded-xl bg-[#0a0a0a] border border-[var(--color-border)]"
              >
                <div className="w-9 h-9 rounded-lg bg-white/[0.04] border border-[var(--color-border)] flex items-center justify-center text-[#c8c8c8] mb-3.5">
                  <Icon size={16} strokeWidth={1.6} />
                </div>
                <h3 className="metal-h2 text-sm mb-1.5">{perk.title}</h3>
                <p className="metal-body text-xs">{perk.desc}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Friendly exit CTA */}
      <div className="p-6 rounded-2xl border border-[var(--color-border)] bg-[#080808] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <p className="metal-body text-xs">
          Spotted a bug, have an architectural suggestion, or just want to say hello?
        </p>
        <Link
          href="/support"
          className="nav-link text-[11px] inline-flex items-center gap-1.5 shrink-0"
        >
          Drop a note in Support <ArrowUpRight size={13} />
        </Link>
      </div>
    </MarketingShell>
  );
}
