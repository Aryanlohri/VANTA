'use client';

import { useState } from 'react';
import Link from 'next/link';
import {
  Shield,
  Zap,
  GitBranch,
  Code2,
  BarChart3,
  Sparkles,
  Layers,
  Lock,
  Radio,
  CheckCircle2,
  ArrowRight,
  Cpu,
  Terminal,
} from 'lucide-react';
import { MarketingShell } from '@/components/marketing/MarketingShell';
import { GlowCard } from '@/components/dashboard/GlowCard';
import { MetalFx } from '@/components/ui/MetalFx';

type Category = 'All' | 'Analysis' | 'Security' | 'Workflow' | 'Platform';

const CATEGORIES: Category[] = ['All', 'Analysis', 'Security', 'Workflow', 'Platform'];

const FEATURE_MODULES = [
  {
    category: 'Analysis' as const,
    icon: Cpu,
    badge: 'Gemini 2.5 Flash',
    title: 'Language-Aware AI Pipeline',
    summary:
      'Dedicated prompt scaffolds calibrated per runtime — from TypeScript strict typing and React hooks to Rust ownership, Go goroutine safety, and Python idioms.',
    highlights: [
      'Line-anchored JSON findings',
      'Context window up to 5,000 lines/file',
      'Severity levels: Critical, Major, Minor',
    ],
  },
  {
    category: 'Analysis' as const,
    icon: BarChart3,
    badge: '0–100 Scale',
    title: 'Quantified Quality Scoring',
    summary:
      'Every review produces a deterministic quality index across correctness, security posture, performance, style, and maintainability so trends are measurable over time.',
    highlights: [
      'Per-file & repository scorecards',
      'Historical score progression',
      'Severity-weighted deductions',
    ],
  },
  {
    category: 'Security' as const,
    icon: Shield,
    badge: 'OWASP + CWE',
    title: 'Deep Vulnerability Scanning',
    summary:
      'Detects SQL injection, XSS, SSRF, insecure deserialization, hardcoded credentials, and broken access control before changes hit your main branch.',
    highlights: [
      'Injection & taint surface checks',
      'Auth & IDOR logic inspection',
      'Actionable remediation patches',
    ],
  },
  {
    category: 'Security' as const,
    icon: Lock,
    badge: 'Zero-Trust Vault',
    title: 'Defense-in-Depth Isolation',
    summary:
      'GitHub OAuth tokens are encrypted at rest with AES-256-GCM. Internal microservices authenticate via HMAC-verified shared secrets over private Docker DNS.',
    highlights: [
      'AES-256-GCM encrypted token vault',
      'HttpOnly sessions + one-time auth codes',
      'Strict resource ownership enforcement',
    ],
  },
  {
    category: 'Workflow' as const,
    icon: GitBranch,
    badge: 'GitHub Native',
    title: 'Pull Request & Branch Reviews',
    summary:
      'Connect repositories in one click, inspect any branch or up to 20 files per batch, and publish AI findings directly as inline GitHub PR review comments.',
    highlights: [
      'Inline diff comments with general fallback',
      'HMAC-SHA256 verified webhooks',
      'Automatic file tree indexing',
    ],
  },
  {
    category: 'Workflow' as const,
    icon: Radio,
    badge: 'WebSockets + BullMQ',
    title: 'Real-Time File Streaming',
    summary:
      'Queue-backed asynchronous processing streams live file-by-file progress over WebSockets (`review:file-complete`) so large reviews feel effortless with zero polling.',
    highlights: [
      'Distributed Redis + BullMQ workers',
      'Live progress bars & status transitions',
      'Automatic retry resilience',
    ],
  },
  {
    category: 'Platform' as const,
    icon: Code2,
    badge: 'VS Code Core',
    title: 'Monaco Inline Inspector',
    summary:
      'Inspect every flagged line inside an embedded Monaco editor with syntax highlighting, inline severity annotations, and side-by-side suggested rewrites.',
    highlights: [
      'Annotated gutter markers',
      'One-click copy & patch preview',
      'Custom keyboard shortcuts (/) & (N)',
    ],
  },
  {
    category: 'Platform' as const,
    icon: Sparkles,
    badge: 'Auto-Fix',
    title: 'Actionable Patch Synthesis',
    summary:
      'Beyond pointing out flaws, VANTA synthesizes minimal, idiomatic code replacements tailored to your repository conventions and custom system prompt rules.',
    highlights: [
      'Custom system prompt injection',
      'Minimal diff recommendations',
      'Exports clean PDF/Markdown reports',
    ],
  },
];

const LANGUAGES = [
  { name: 'TypeScript', ext: '.ts / .tsx', focus: 'Strict types, generics, async safety' },
  { name: 'JavaScript', ext: '.js / .jsx', focus: 'Closure leaks, prototype & DOM safety' },
  { name: 'Python', ext: '.py', focus: 'Type hints, SQLi, injection & idioms' },
  { name: 'Go', ext: '.go', focus: 'Goroutine leaks, error checks, races' },
  { name: 'Rust', ext: '.rs', focus: 'Ownership, unsafe blocks, lifetimes' },
  { name: 'Java', ext: '.java', focus: 'Concurrency, NPE, deserialization' },
  { name: 'C / C++', ext: '.c / .cpp', focus: 'Memory bounds, RAII, UB detection' },
  { name: 'C#', ext: '.cs', focus: 'Async tasks, LINQ perf, auth guards' },
  { name: 'Ruby', ext: '.rb', focus: 'Mass assignment, eval, N+1 queries' },
  { name: 'PHP', ext: '.php', focus: 'Prepared statements, XSS, SSRF' },
  { name: 'Swift', ext: '.swift', focus: 'Optionals, ARC cycles, actors' },
  { name: 'Kotlin', ext: '.kt / .kts', focus: 'Coroutines, null-safety, DSLs' },
];

export default function FeaturesPage() {
  const [selectedCategory, setSelectedCategory] = useState<Category>('All');

  const visibleFeatures =
    selectedCategory === 'All'
      ? FEATURE_MODULES
      : FEATURE_MODULES.filter((f) => f.category === selectedCategory);

  return (
    <MarketingShell
      eyebrow="Product Capabilities"
      eyebrowIcon={<Layers size={12} />}
      title={
        <>
          Built for{' '}
          <span className="gradient-text-bright">surgical code review</span>
        </>
      }
      subtitle="Every layer of VANTA is engineered to catch real defects fast — combining multi-language Gemini reasoning, Monaco inline inspection, and hardened microservice execution."
      meta="13 Languages · Real-time Pipeline"
      headerAction={
        <MetalFx preset="silver" theme="dark" strength={0.85} glowGain={0.35} innerShadow>
          <Link
            href="/login"
            className="btn-get-started inline-flex items-center gap-2 px-5 py-2.5 rounded-full text-[11px] font-medium"
          >
            Start Reviewing <ArrowRight size={13} />
          </Link>
        </MetalFx>
      }
    >
      {/* Category filter bar */}
      <div className="flex flex-wrap items-center gap-2 mb-10">
        {CATEGORIES.map((cat) => {
          const active = selectedCategory === cat;
          return (
            <button
              key={cat}
              type="button"
              onClick={() => setSelectedCategory(cat)}
              className={`metal-btn px-4 py-1.5 rounded-full text-xs border ${
                active
                  ? 'bg-white/10 !text-[var(--metal-hi)] border-white/25 font-medium'
                  : 'bg-[#0a0a0a] border-[var(--color-border)] hover:border-[#414141]'
              }`}
            >
              {cat}
            </button>
          );
        })}
      </div>

      {/* Capabilities Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5 mb-20">
        {visibleFeatures.map((feat) => {
          const Icon = feat.icon;
          return (
            <GlowCard key={feat.title} className="p-6 h-full">
              <div className="flex items-start justify-between gap-4 mb-4">
                <div className="w-10 h-10 rounded-lg bg-white/[0.04] border border-[var(--color-border)] flex items-center justify-center text-[#c8c8c8]">
                  <Icon size={18} strokeWidth={1.6} />
                </div>
                <span className="metal-label text-[10px] px-2.5 py-1 rounded-full border border-[var(--color-border)] bg-[#111111]">
                  {feat.badge}
                </span>
              </div>

              <h2 className="metal-h2 text-lg mb-2">
                {feat.title}
              </h2>
              <p className="metal-body text-xs mb-5">
                {feat.summary}
              </p>

              <ul className="space-y-2 border-t border-[rgba(46,46,46,0.4)] pt-4">
                {feat.highlights.map((item) => (
                  <li
                    key={item}
                    className="flex items-center gap-2 text-[11px] text-[var(--metal-mid)]"
                  >
                    <CheckCircle2 size={12} className="text-[#898989] shrink-0" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </GlowCard>
          );
        })}
      </div>

      {/* Pipeline Strip */}
      <section className="metal-card p-7 md:p-9 mb-20">
        <div className="metal-label flex items-center gap-2 text-[10px] mb-3">
          <Terminal size={12} />
          <span>Execution Architecture</span>
        </div>
        <h2 className="metal-h2 text-2xl mb-6">
          From commit to line-level findings in <span className="gradient-text-bright">four stages</span>
        </h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            {
              step: '01',
              title: 'Ingest & Sanitize',
              desc: 'Gateway validates JWT & ownership, then fetches file contents from GitHub using AES-decrypted tokens.',
            },
            {
              step: '02',
              title: 'Dispatch via BullMQ',
              desc: 'Files are queued into Redis (`review-processing`) with configurable concurrency and strict per-file caps.',
            },
            {
              step: '03',
              title: 'Gemini Analysis',
              desc: 'AI Service detects language, merges custom prompt rules, and parses structured severity findings.',
            },
            {
              step: '04',
              title: 'Stream & Publish',
              desc: 'Live WebSocket updates populate the Monaco view; optionally publish comments back to your GitHub PR.',
            },
          ].map((stage) => (
            <div
              key={stage.step}
              className="p-4 rounded-xl bg-[#070707] border border-[rgba(46,46,46,0.55)]"
            >
              <div className="metal-label text-[10px] mb-2">
                STAGE {stage.step}
              </div>
              <h3 className="metal-h2 text-sm mb-1.5">
                {stage.title}
              </h3>
              <p className="metal-body text-[11px]">
                {stage.desc}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Supported Languages Matrix */}
      <section>
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-6">
          <div>
            <p className="metal-label text-[10px] mb-2">
              Language Coverage
            </p>
            <h2 className="metal-h2 text-2xl">
              Specialized rules across modern stacks
            </h2>
          </div>
          <Link
            href="/documentation"
            className="nav-link text-[11px] inline-flex items-center gap-1.5"
          >
            Read prompt docs <ArrowRight size={12} />
          </Link>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {LANGUAGES.map((lang) => (
            <div
              key={lang.name}
              className="p-4 rounded-xl bg-[#0a0a0a] border border-[var(--color-border)] hover:border-[#414141] transition-colors"
            >
              <div className="flex items-center justify-between mb-1.5">
                <span className="metal-h2 text-sm">{lang.name}</span>
                <span className="metal-label text-[10px]">
                  {lang.ext}
                </span>
              </div>
              <p className="metal-body text-[11px]">{lang.focus}</p>
            </div>
          ))}
        </div>
      </section>
    </MarketingShell>
  );
}
