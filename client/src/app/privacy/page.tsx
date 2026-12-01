'use client';

import Link from 'next/link';
import { ShieldCheck } from 'lucide-react';
import { MarketingShell } from '@/components/marketing/MarketingShell';

const SECTIONS = [
  {
    id: 'scope',
    title: '1. What VANTA Stores',
    paragraphs: [
      'When you sign in via GitHub OAuth, VANTA stores your GitHub user ID, username, avatar URL, profile email (if public), and the repositories you explicitly connect.',
      'If you run VANTA locally or on your own server via Docker Compose, all of this data stays inside your own PostgreSQL and Redis instances.',
    ],
  },
  {
    id: 'source-code',
    title: '2. Source Code & Gemini Analysis',
    paragraphs: [
      'Selected source files are fetched on demand from GitHub through `repository-service`, queued via BullMQ, and sent to the configured Google Gemini API (`GEMINI_API_KEY`) strictly to generate line-by-line review findings and quality scores.',
      'VANTA itself never sells source code or forwards repository contents to third-party analytics trackers.',
    ],
  },
  {
    id: 'encryption',
    title: '3. Token Encryption & Boundaries',
    paragraphs: [
      'GitHub OAuth access tokens are sealed with AES-256-GCM before being written to PostgreSQL. Authentication uses signed JWTs and Redis-backed one-time OAuth exchange codes.',
      'Internal service calls require a shared `INTERNAL_SERVICE_SECRET` header and validate user ownership on every resource query.',
    ],
  },
  {
    id: 'deletion',
    title: '4. Disconnecting & Deleting Data',
    paragraphs: [
      'You can disconnect any repository or delete any saved review directly inside the dashboard, which immediately removes the stored review records and findings from PostgreSQL.',
      'You can also revoke VANTA’s OAuth grant at any time from your GitHub Account Settings → Applications.',
    ],
  },
  {
    id: 'cookies',
    title: '5. Local Storage & Session State',
    paragraphs: [
      'The client uses session storage and authentication tokens strictly to keep you signed in, remember demo-mode state when selected, and store UI preferences such as sidebar expansion.',
    ],
  },
];

export default function PrivacyPage() {
  return (
    <MarketingShell
      eyebrow="Data Practices"
      eyebrowIcon={<ShieldCheck size={12} />}
      title={
        <>
          Privacy <span className="gradient-text-bright">Policy</span>
        </>
      }
      subtitle="Plain-English explanation of what data VANTA touches, how tokens are encrypted in PostgreSQL, and how code flows during a review."
      meta="MIT Project · v1.0.0"
    >
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <aside className="lg:col-span-4 lg:sticky lg:top-24 metal-card p-5 space-y-2">
          <p className="metal-label text-[10px] mb-3">
            Sections
          </p>
          {SECTIONS.map((sec) => (
            <a
              key={sec.id}
              href={`#${sec.id}`}
              className="block text-xs text-[var(--metal-lo)] hover:text-[var(--metal-hi)] py-1 transition-colors duration-200"
            >
              {sec.title}
            </a>
          ))}
          <div className="pt-4 mt-4 border-t border-[var(--color-border)] flex items-center justify-between text-[11px]">
            <span className="metal-label text-[10px]">Related</span>
            <Link href="/terms" className="nav-link text-[10px]">
              Terms of Use ›
            </Link>
          </div>
        </aside>

        <div className="lg:col-span-8 space-y-6">
          {SECTIONS.map((sec) => (
            <section
              key={sec.id}
              id={sec.id}
              className="metal-card p-6 md:p-8 scroll-mt-24 space-y-3"
            >
              <h2 className="metal-h2 text-lg md:text-xl">
                {sec.title}
              </h2>
              {sec.paragraphs.map((p, i) => (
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
