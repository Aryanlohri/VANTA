'use client';

import { useState } from 'react';
import { Newspaper, Clock, ArrowUpRight, X } from 'lucide-react';
import { MarketingShell } from '@/components/marketing/MarketingShell';
import { GlowCard } from '@/components/dashboard/GlowCard';

type Topic = 'All' | 'Architecture' | 'Security' | 'AI Engineering' | 'Design';

interface BlogPost {
  slug: string;
  topic: Exclude<Topic, 'All'>;
  title: string;
  excerpt: string;
  date: string;
  readTime: string;
  author: string;
  body: string[];
}

const POSTS: BlogPost[] = [
  {
    slug: 'aes-256-gcm-token-isolation',
    topic: 'Security',
    title: 'Build Log #04: Encrypting GitHub Tokens with AES-256-GCM Instead of Cutting Corners',
    excerpt:
      'It was tempting to just dump OAuth tokens into Postgres and call it a day. Here is why VANTA seals every token and locks down inter-service calls instead.',
    date: 'Nov 2026',
    readTime: '5 min read',
    author: 'Aryan · Build Notes',
    body: [
      'Early in the build, storing the GitHub OAuth token as a plain string column would have saved an afternoon. But the whole point of building VANTA was doing backend security properly.',
      'Now `auth-service` encrypts every GitHub access token using AES-256-GCM before saving it to `auth.users`, and `repository-service` requests it only over internal service routes verified by `INTERNAL_SERVICE_SECRET`.',
      'Combined with Redis one-time auth exchange codes and ownership checks on every resource query, the project stays honest about real-world threat models even at v1.',
    ],
  },
  {
    slug: 'zero-polling-websocket-bullmq',
    topic: 'Architecture',
    title: 'Build Log #03: Ditching setInterval Polling for BullMQ + Socket.IO Streams',
    excerpt:
      'Watching a loading spinner for 12 seconds feels broken. Streaming each finished file from Redis workers straight into the React state fixed that.',
    date: 'Oct 2026',
    readTime: '4 min read',
    author: 'Aryan · Build Notes',
    body: [
      'My first pass at review progress simply polled `GET /api/reviews/:id` every two seconds. It worked, but felt clunky and hammered the Gateway needlessly.',
      'Moving file analysis into BullMQ (`review-processing`) and emitting `review:file-complete` events via Socket.IO as `ai-service` finishes each file made the dashboard react immediately — and taught me more about async queue backpressure than any textbook.',
    ],
  },
  {
    slug: 'language-calibrated-gemini-prompts',
    topic: 'AI Engineering',
    title: 'Build Log #02: Splitting Gemini Prompts Across 13 Language Modules',
    excerpt:
      'One giant prompt gave vague feedback. Separating `base.ts` from dedicated TypeScript, Rust, Go, and Python rule files cleaned up both signal and JSON parsing.',
    date: 'Sep 2026',
    readTime: '6 min read',
    author: 'Aryan · Build Notes',
    body: [
      'Throwing raw source files at an LLM with "find bugs" produces generic advice. Rust code needs ownership and `unsafe` scrutiny; TypeScript needs strict narrowing checks; Go needs goroutine leak awareness.',
      'Inside `services/ai-service/src/prompts/`, VANTA composes a strict JSON base scaffold with per-language heuristics — plus optional user-supplied System Prompt Injection from Settings.',
    ],
  },
  {
    slug: 'obsidian-metallic-design-system',
    topic: 'Design',
    title: 'Build Log #01: Why VANTA Lives on #030303 Obsidian Surfaces',
    excerpt:
      'Most dark themes stop at slate-900. Building an ultra-dark brushed metallic palette that still keeps Monaco readable after midnight.',
    date: 'Aug 2026',
    readTime: '3 min read',
    author: 'Aryan · Build Notes',
    body: [
      'If you stare at diffs and security warnings late at night, bright cards and loud gradients get exhausting fast.',
      'Anchoring the UI on `#030303` and `#0a0a0a` with subtle `#2E2E2E` borders, animated `ThinkingOrb` indicators, and restrained chromatic `MetalFx` accents lets the actual code inside Monaco remain the focal point.',
    ],
  },
];

export default function BlogPage() {
  const [topic, setTopic] = useState<Topic>('All');
  const [activePost, setActivePost] = useState<BlogPost | null>(null);

  const filtered =
    topic === 'All' ? POSTS : POSTS.filter((p) => p.topic === topic);

  return (
    <MarketingShell
      eyebrow="Build Logs"
      eyebrowIcon={<Newspaper size={12} />}
      title={
        <>
          Engineering <span className="gradient-text-bright">Build Notes</span>
        </>
      }
      subtitle="Honest field notes written while building VANTA — covering security tradeoffs, BullMQ queues, Gemini prompt tuning, and dark-mode UI rabbit holes."
      meta={`${POSTS.length} Notes`}
    >
      {/* Topic filter */}
      <div className="flex flex-wrap gap-2 mb-10">
        {(['All', 'Architecture', 'Security', 'AI Engineering', 'Design'] as Topic[]).map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => setTopic(t)}
            className={`metal-btn px-4 py-1.5 rounded-full text-xs border ${
              topic === t
                ? 'bg-white/10 !text-[var(--metal-hi)] border-white/25 font-medium'
                : 'bg-[#0a0a0a] border-[var(--color-border)]'
            }`}
          >
            {t}
          </button>
        ))}
      </div>

      {/* Articles Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {filtered.map((post) => (
          <button
            key={post.slug}
            type="button"
            onClick={() => setActivePost(post)}
            className="text-left group focus:outline-none"
          >
            <GlowCard className="p-6 md:p-7 h-full transition-transform duration-300 group-hover:-translate-y-0.5">
              <div className="flex items-center justify-between gap-2 mb-4">
                <span className="metal-label text-[10px] px-2.5 py-0.5 rounded-full bg-white/[0.05] border border-[var(--color-border)]">
                  {post.topic}
                </span>
                <span className="metal-label flex items-center gap-1.5 text-[10px]">
                  <Clock size={11} /> {post.readTime}
                </span>
              </div>

              <h2 className="metal-h2 text-lg md:text-xl mb-2.5">
                {post.title}
              </h2>
              <p className="metal-body text-xs mb-6">
                {post.excerpt}
              </p>

              <div className="flex items-center justify-between pt-4 border-t border-[rgba(46,46,46,0.4)] text-[11px] text-[var(--metal-lo)]">
                <span>
                  {post.author} · {post.date}
                </span>
                <span className="nav-link text-[10px] inline-flex items-center gap-1">
                  Read <ArrowUpRight size={13} />
                </span>
              </div>
            </GlowCard>
          </button>
        ))}
      </div>

      {/* Article Reader Modal */}
      {activePost && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-md p-4"
          onClick={() => setActivePost(null)}
        >
          <div
            className="metal-card max-w-2xl w-full p-6 md:p-8 max-h-[85vh] overflow-y-auto relative"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setActivePost(null)}
              aria-label="Close article"
              className="absolute top-5 right-5 p-2 rounded-lg text-[var(--metal-lo)] hover:text-[var(--metal-hi)] hover:bg-white/5 transition-colors duration-200"
            >
              <X size={16} />
            </button>

            <div className="flex items-center gap-3 mb-4">
              <span className="metal-label text-[10px] px-2.5 py-0.5 rounded-full bg-white/[0.06] border border-[var(--color-border)]">
                {activePost.topic}
              </span>
              <span className="metal-label text-[10px]">
                {activePost.date} · {activePost.readTime}
              </span>
            </div>

            <h2 className="metal-h2 text-2xl md:text-3xl mb-3 pr-8">
              {activePost.title}
            </h2>
            <p className="metal-label text-[10px] mb-6 pb-5 border-b border-[var(--color-border)]">
              {activePost.author}
            </p>

            <div className="space-y-4">
              {activePost.body.map((paragraph, i) => (
                <p key={i} className="metal-body text-sm">
                  {paragraph}
                </p>
              ))}
            </div>
          </div>
        </div>
      )}
    </MarketingShell>
  );
}
