'use client';

import { useState, FormEvent } from 'react';
import Link from 'next/link';
import {
  LifeBuoy,
  Search,
  Send,
  CheckCircle2,
  Terminal,
  ChevronDown,
  BookOpen,
  GitBranch,
} from 'lucide-react';
import { MarketingShell } from '@/components/marketing/MarketingShell';
import { GlowCard } from '@/components/dashboard/GlowCard';

const SERVICES = [
  { name: 'API Gateway', port: ':3000', note: 'JWT auth & rate limiter' },
  { name: 'Auth Service', port: ':3001', note: 'GitHub OAuth & quotas' },
  { name: 'Repository Service', port: ':3002', note: 'GitHub tree & PR sync' },
  { name: 'Review & AI Workers', port: ':3003 / :3004', note: 'BullMQ + Gemini 2.5 Flash' },
];

const KNOWLEDGE_ITEMS = [
  {
    q: 'GitHub OAuth callback redirects to an error or 401',
    a: 'Verify that your GitHub OAuth App callback URL matches `http://localhost:3000/api/auth/github/callback` and that `GITHUB_CLIENT_ID` and `GITHUB_CLIENT_SECRET` are loaded in `.env`.',
  },
  {
    q: 'A review stays in "queued" state without completing',
    a: 'Ensure Redis is reachable (`npm run docker:dev`), `ai-service` is running, and `GEMINI_API_KEY` is valid. Check the `ai-service` terminal output for rate-limit or API key errors.',
  },
  {
    q: 'Why can I only select up to 20 files per review?',
    a: 'VANTA caps batches at 20 files, 500 KB per file, and 5,000 lines per file (`@aicr/shared`) to keep Gemini context quality high and WebSocket latency responsive.',
  },
  {
    q: 'Inline GitHub PR comments fell back to a general comment',
    a: 'GitHub rejects inline review coordinates when a finding targets lines outside the active PR diff hunk. VANTA automatically posts a formatted summary comment instead so nothing is dropped.',
  },
];

export default function SupportPage() {
  const [query, setQuery] = useState('');
  const [openIdx, setOpenIdx] = useState<number | null>(0);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [topic, setTopic] = useState('Bug Report');
  const [message, setMessage] = useState('');
  const [submitted, setSubmitted] = useState(false);

  const filteredKb = KNOWLEDGE_ITEMS.filter(
    (item) =>
      item.q.toLowerCase().includes(query.toLowerCase()) ||
      item.a.toLowerCase().includes(query.toLowerCase())
  );

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !message.trim()) return;
    setSubmitted(true);
  };

  return (
    <MarketingShell
      eyebrow="Help & Diagnostics"
      eyebrowIcon={<LifeBuoy size={12} />}
      title={
        <>
          Troubleshooting &{' '}
          <span className="gradient-text-bright">Support</span>
        </>
      }
      subtitle="No automated ticket bots here — search local setup playbooks, inspect port mappings, or open an issue on GitHub (replies happen between classes, builds, and late-night coffee)."
      meta="Local Ports · :3000–:3010"
      headerAction={
        <div className="flex items-center gap-3">
          <a
            href="https://github.com/Aryanlohri/VANTA/issues"
            target="_blank"
            rel="noopener noreferrer"
            className="btn-metal inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs uppercase tracking-wider"
          >
            <GitBranch size={13} /> GitHub Issues
          </a>
          <Link
            href="/documentation"
            className="btn-metal inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs uppercase tracking-wider"
          >
            <BookOpen size={13} /> Docs
          </Link>
        </div>
      }
    >
      {/* Port Reference Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 mb-14">
        {SERVICES.map((svc) => (
          <GlowCard key={svc.name} className="p-4">
            <div className="flex items-center justify-between mb-1.5">
              <span className="metal-h2 text-xs">{svc.name}</span>
              <span className="metal-label inline-flex items-center gap-1.5 text-[10px]">
                <Terminal size={11} /> LOCAL
              </span>
            </div>
            <div className="flex items-center justify-between text-[11px]">
              <span className="metal-body text-[11px]">{svc.note}</span>
              <span className="metal-label text-[10px]">{svc.port}</span>
            </div>
          </GlowCard>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Troubleshooting KB */}
        <div className="lg:col-span-7 space-y-4">
          <h2 className="metal-h2 text-xl">
            Common setup gotchas
          </h2>

          <div className="relative">
            <Search
              size={14}
              className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#616161]"
            />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search issues (e.g. OAuth, BullMQ, PR comments)..."
              className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[#0a0a0a] border border-[var(--color-border)] focus:border-[#525252] outline-none text-xs text-[#e8e8e8] placeholder:text-[#525252]"
            />
          </div>

          <div className="space-y-3">
            {filteredKb.length === 0 ? (
              <div className="metal-body p-6 rounded-xl border border-[var(--color-border)] bg-[#0a0a0a] text-xs">
                No matching troubleshooting entries. Try the note form on the right or file an issue
                on GitHub.
              </div>
            ) : (
              filteredKb.map((item, idx) => {
                const open = openIdx === idx;
                return (
                  <div
                    key={item.q}
                    className="rounded-xl border border-[var(--color-border)] bg-[#0a0a0a] overflow-hidden"
                  >
                    <button
                      type="button"
                      onClick={() => setOpenIdx(open ? null : idx)}
                      className="w-full px-5 py-4 flex items-center justify-between gap-3 text-left hover:bg-white/[0.02]"
                    >
                      <span className="metal-h2 text-xs sm:text-sm">
                        {item.q}
                      </span>
                      <ChevronDown
                        size={14}
                        className={`text-[#616161] shrink-0 transition-transform ${
                          open ? 'rotate-180 text-[#e8e8e8]' : ''
                        }`}
                      />
                    </button>
                    {open && (
                      <div className="metal-body px-5 pb-4 text-xs border-t border-[rgba(46,46,46,0.35)] pt-3">
                        {item.a}
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Contact Form */}
        <div className="lg:col-span-5 metal-card p-6 md:p-7">
          {submitted ? (
            <div className="py-10 text-center space-y-3">
              <div className="w-11 h-11 rounded-full bg-[#4ade80]/10 border border-[#4ade80]/30 flex items-center justify-center mx-auto text-[#4ade80]">
                <CheckCircle2 size={20} />
              </div>
              <h3 className="metal-h2 text-lg">Note captured</h3>
              <p className="metal-body text-xs max-w-xs mx-auto">
                Thanks{name ? `, ${name}` : ''}. Since this is an early local-first project, for
                trackable bug fixes please also mirror this to{' '}
                <a
                  href="https://github.com/Aryanlohri/VANTA/issues"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[#c8c8c8] underline"
                >
                  GitHub Issues
                </a>
                .
              </p>
              <button
                type="button"
                onClick={() => {
                  setSubmitted(false);
                  setMessage('');
                }}
                className="btn-metal px-4 py-2 rounded-lg text-xs mt-3"
              >
                Draft another note
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <h2 className="metal-h2 text-lg mb-1">
                  Leave a note
                </h2>
                <p className="metal-body text-xs">
                  Questions, feedback, or reproducible setup bugs.
                </p>
              </div>

              <div>
                <label className="metal-label block text-[10px] mb-1.5">
                  Name
                </label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Your name"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#070707] border border-[var(--color-border)] focus:border-[#525252] outline-none text-xs text-[#e8e8e8] placeholder:text-[#414141]"
                />
              </div>

              <div>
                <label className="metal-label block text-[10px] mb-1.5">
                  Email *
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@domain.dev"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#070707] border border-[var(--color-border)] focus:border-[#525252] outline-none text-xs text-[#e8e8e8] placeholder:text-[#414141]"
                />
              </div>

              <div>
                <label className="metal-label block text-[10px] mb-1.5">
                  Topic
                </label>
                <select
                  value={topic}
                  onChange={(e) => setTopic(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#070707] border border-[var(--color-border)] focus:border-[#525252] outline-none text-xs text-[#e8e8e8]"
                >
                  <option value="Bug Report">Bug Report</option>
                  <option value="Local Setup Help">Local Setup Help</option>
                  <option value="Feature Idea">Feature Idea</option>
                  <option value="Security Note">Security Note</option>
                </select>
              </div>

              <div>
                <label className="metal-label block text-[10px] mb-1.5">
                  Details *
                </label>
                <textarea
                  required
                  rows={4}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="Share error output, service logs, or questions..."
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#070707] border border-[var(--color-border)] focus:border-[#525252] outline-none text-xs text-[#e8e8e8] placeholder:text-[#414141] resize-none"
                />
              </div>

              <button
                type="submit"
                className="btn-metal w-full py-2.5 px-4 rounded-xl text-xs font-medium flex items-center justify-center gap-2"
              >
                <Send size={13} /> Send Note
              </button>
            </form>
          )}
        </div>
      </div>
    </MarketingShell>
  );
}
