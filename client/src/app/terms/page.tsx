'use client';

import Link from 'next/link';
import { FileText } from 'lucide-react';
import { MarketingShell } from '@/components/marketing/MarketingShell';

const CLAUSES = [
  {
    id: 'open-source',
    title: '1. MIT Licensed Project',
    paragraphs: [
      'VANTA is an open-source developer tool released under the MIT License. You are free to inspect, run, fork, and modify the codebase for local or self-hosted code review workflows.',
    ],
  },
  {
    id: 'ownership',
    title: '2. Your Code Stays Yours',
    paragraphs: [
      'Connecting a repository or submitting files for review grants zero ownership or license over your code. You retain 100% of your intellectual property and repository rights.',
    ],
  },
  {
    id: 'ai-disclaimer',
    title: '3. AI Findings Are Advisory',
    paragraphs: [
      'Automated quality scores, security alerts, and fix suggestions generated via Gemini 2.5 Flash are probabilistic developer aids. Always verify generated patches, run your test suite, and review changes before merging to production.',
    ],
  },
  {
    id: 'guardrails',
    title: '4. Usage Quotas & Limits',
    paragraphs: [
      'Default review safeguards cap jobs at 20 files per review, 500 KB per file, and 5,000 lines per file (`@aicr/shared`) alongside Gateway rate limits to prevent accidental runaway API usage.',
    ],
  },
  {
    id: 'warranty',
    title: '5. As-Is Basis',
    paragraphs: [
      'As stated in the MIT License, the software is provided "as is", without warranty of any kind. Please test responsibly before deploying into critical production environments.',
    ],
  },
];

export default function TermsPage() {
  return (
    <MarketingShell
      eyebrow="Usage Terms"
      eyebrowIcon={<FileText size={12} />}
      title={
        <>
          Terms of <span className="gradient-text-bright">Use</span>
        </>
      }
      subtitle="Straightforward terms for an early, MIT-licensed developer tool — no legal traps, clear AI disclaimers, and full respect for your code."
      meta="MIT License · v1.0.0"
    >
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <aside className="lg:col-span-4 lg:sticky lg:top-24 metal-card p-5 space-y-2">
          <p className="metal-label text-[10px] mb-3">
            Clauses
          </p>
          {CLAUSES.map((c) => (
            <a
              key={c.id}
              href={`#${c.id}`}
              className="block text-xs text-[var(--metal-lo)] hover:text-[var(--metal-hi)] py-1 transition-colors duration-200"
            >
              {c.title}
            </a>
          ))}
          <div className="pt-4 mt-4 border-t border-[var(--color-border)] flex items-center justify-between text-[11px]">
            <span className="metal-label text-[10px]">Related</span>
            <Link href="/privacy" className="nav-link text-[10px]">
              Privacy Policy ›
            </Link>
          </div>
        </aside>

        <div className="lg:col-span-8 space-y-6">
          {CLAUSES.map((clause) => (
            <section
              key={clause.id}
              id={clause.id}
              className="metal-card p-6 md:p-8 scroll-mt-24 space-y-3"
            >
              <h2 className="metal-h2 text-lg md:text-xl">
                {clause.title}
              </h2>
              {clause.paragraphs.map((p, i) => (
                <p key={i} className="metal-body text-xs sm:text-sm">
                  {p}
                </p>
              ))}
            </section>
          ))}
        </div>
      </div>
    </MarketingShell>
  );
}
