'use client';

import { useMemo } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import Link from 'next/link';
import { ThinkingOrb } from 'thinking-orbs';
import { ArrowLeft, Home, Terminal, AlertOctagon, GitBranch } from 'lucide-react';
import { GlowCard } from '@/components/dashboard/GlowCard';
import { NewReviewButton } from '@/components/ui/NewReviewButton';
import { cn } from '@/lib/utils';

const VANTA_ROASTS = [
  {
    headline: 'We ran static analysis on this URL. Zero bytes found.',
    finding:
      'Someone force-pushed to production on a Friday at 4:59 PM without opening a PR, or you invented an endpoint that lives purely in your imagination.',
    suggestion: 'Check git reflog, stop guessing secret URLs, or return to solid ground.',
  },
  {
    headline: 'Error 404: Page went out for coffee and never awaited its Promise.',
    finding:
      'Even our semantic RAG retriever searched all 27 compiled routes and came back empty-handed. Not a single semicolon left behind.',
    suggestion: 'Verify your route spelling or let VANTA take you back to the dashboard.',
  },
  {
    headline: 'Critical Finding: Undefined route dereferenced at runtime.',
    finding:
      'git blame insists nobody authored this path. Either this feature exists only in a Jira backlog from 2023 or your cat walked across the address bar.',
    suggestion: 'Roll back one step or navigate home before CI notices.',
  },
  {
    headline: 'Code Review Score: 0 / 100 — Route does not exist.',
    finding:
      'Good news: zero bugs in this file! Bad news: there is literally no file here. Ship nothing, break nothing.',
    suggestion: 'Head back to base and review code that actually exists.',
  },
];

function hashPath(input: string): number {
  let hash = 0;
  for (let i = 0; i < input.length; i += 1) {
    hash = (hash * 31 + input.charCodeAt(i)) >>> 0;
  }
  return hash;
}

export function VantaNotFound({ inDashboard = false }: { inDashboard?: boolean }) {
  const pathname = usePathname() || '/unknown';
  const router = useRouter();

  const roast = useMemo(() => {
    const idx = hashPath(pathname) % VANTA_ROASTS.length;
    return VANTA_ROASTS[idx];
  }, [pathname]);

  const primaryHref = inDashboard ? '/dashboard' : '/';
  const primaryLabel = inDashboard ? 'Back to Overview' : 'Return Home';

  return (
    <div
      className={cn(
        'relative flex flex-col items-center justify-center px-6 py-16 overflow-hidden',
        inDashboard ? 'min-h-[75vh]' : 'min-h-screen bg-[#030303]'
      )}
    >
      {/* Subtle monochrome ambient halo */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-1/3 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[540px] h-[540px] rounded-full blur-3xl opacity-25"
        style={{
          background: 'radial-gradient(circle, rgba(255,255,255,0.08) 0%, transparent 68%)',
        }}
      />

      <div className="relative z-10 w-full max-w-2xl text-center animate-fade-in-up">
        <div className="flex flex-col items-center gap-4 mb-6">
          <ThinkingOrb state="searching" size={64} theme="dark" />
          <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-[10px] uppercase tracking-[0.22em] font-medium border border-white/15 bg-white/[0.03] text-[#a1a1aa]">
            <AlertOctagon size={12} className="text-[#e4e4e7]" />
            {'HTTP 404 // Route Not Found'}
          </span>
        </div>

        <h1
          className="metal-h1 text-6xl sm:text-7xl font-semibold tracking-tight mb-3"
          style={{ fontFamily: 'var(--font-space-grotesk)' }}
        >
          404
        </h1>

        <p className="text-base sm:text-lg font-medium text-[#e4e4e7] mb-2">
          {roast.headline}
        </p>
        <p className="metal-body text-xs sm:text-sm max-w-lg mx-auto mb-8">
          VANTA audited <code className="px-1.5 py-0.5 rounded bg-white/5 border border-white/10 text-[#e4e4e7] font-mono">{pathname}</code> and flagged a missing route.
        </p>

        {/* AI Code Audit Report Card */}
        <GlowCard className="text-left p-5 sm:p-6 mb-8 border border-[var(--color-border)] bg-[#08080b]/95">
          <div className="flex items-center justify-between gap-2 pb-3 mb-4 border-b border-[var(--color-border)]">
            <div className="flex items-center gap-2 text-[11px] uppercase tracking-[0.16em] text-[#898989] font-mono">
              <Terminal size={13} className="text-[#d4d4d8]" />
              vanta-audit-report.json
            </div>
            <span className="text-[10px] uppercase tracking-widest px-2 py-0.5 rounded border border-red-500/25 bg-red-500/10 text-red-300 font-medium">
              Critical · 404
            </span>
          </div>

          <pre
            className="text-xs leading-relaxed overflow-x-auto text-[#a1a1aa] mb-4 p-3 rounded-lg bg-[#040406] border border-white/[0.06]"
            style={{ fontFamily: 'var(--font-jetbrains-mono)' }}
          >
            <span className="text-[#52525b]">L0404: </span>
            <span className="text-[#e4e4e7]">const</span> target = router.resolve(
            <span className="text-[#d4d4d8]">&quot;{pathname}&quot;</span>);{'\n'}
            <span className="text-[#52525b]">L0405: </span>
            <span className="text-[#ef4444]">
              {"// TypeError: Cannot read properties of undefined (reading 'page')"}
            </span>
          </pre>

          <p className="text-xs sm:text-[13px] text-[#d4d4d8] leading-relaxed mb-3">
            {roast.finding}
          </p>
          <p className="text-xs text-[#898989]">
            <span className="text-[#e4e4e7] font-medium">Suggestion:</span> {roast.suggestion}
          </p>
        </GlowCard>

        {/* Actions */}
        <div className="flex flex-wrap items-center justify-center gap-3">
          <NewReviewButton
            href={primaryHref}
            label={primaryLabel}
            icon={<Home size={14} />}
            size="large"
            animated
          />
          <button
            type="button"
            onClick={() => router.back()}
            className="btn-metal inline-flex items-center gap-2 px-5 h-10 rounded-full text-xs uppercase tracking-[0.14em] font-medium"
          >
            <ArrowLeft size={14} />
            Step Back
          </button>
          {!inDashboard && (
            <Link
              href="/dashboard"
              className="inline-flex items-center gap-2 px-4 h-10 rounded-full text-xs uppercase tracking-[0.14em] text-[#898989] hover:text-[#e4e4e7] border border-transparent hover:border-white/10 transition-colors"
            >
              <GitBranch size={13} />
              Dashboard
            </Link>
          )}
        </div>
      </div>
    </div>
  );
}
