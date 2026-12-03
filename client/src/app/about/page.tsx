'use client';

import Link from 'next/link';
import { Compass, Shield, Cpu, Code2, ArrowRight, GitBranch } from 'lucide-react';
import { MarketingShell } from '@/components/marketing/MarketingShell';
import { GlowCard } from '@/components/dashboard/GlowCard';
import { MetalFx } from '@/components/ui/MetalFx';

const PRINCIPLES = [
  {
    icon: Shield,
    title: 'Built Like Production, Even at v1',
    desc: 'Instead of cutting corners with plaintext tokens or a single monolith script, VANTA isolates 5 services, encrypts GitHub tokens with AES-256-GCM, and verifies internal boundaries.',
  },
  {
    icon: Cpu,
    title: 'Signal Over Noise',
    desc: 'Linters catch semicolons; VANTA focuses on logic flaws, injection vectors, race conditions, and maintainability with language-specific Gemini prompts and 0–100 scoring.',
  },
  {
    icon: Code2,
    title: 'Craft Down to the Pixel',
    desc: 'Developer tools do not have to look like spreadsheets. Every surface — from the starfield hero to the Monaco annotation pane — was tuned by hand.',
  },
];

const METRICS = [
  { value: '5', label: 'Backend Microservices' },
  { value: '13', label: 'Supported Languages' },
  { value: '1', label: 'Builder Behind the Keyboard' },
  { value: 'v1.0', label: 'Open-Source Milestone' },
];

export default function AboutPage() {
  return (
    <MarketingShell
      eyebrow="About VANTA"
      eyebrowIcon={<Compass size={12} />}
      title={
        <>
          Built from scratch to learn{' '}
          <span className="gradient-text-bright">the hard way</span>
        </>
      }
      subtitle="VANTA began with a simple goal: skip toy demo shortcuts and build a real, multi-service AI code intelligence platform — complete with proper cryptography, async queues, and a dark UI worth staring at."
      meta="MIT Licensed · v1.0.0"
    >
      {/* Metrics Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-16">
        {METRICS.map((m) => (
          <div key={m.label} className="metal-card p-6 text-center">
            <div className="metal-h2 text-3xl md:text-4xl mb-1.5">
              {m.value}
            </div>
            <div className="metal-label text-[10px]">
              {m.label}
            </div>
          </div>
        ))}
      </div>

      {/* Story Section */}
      <section className="metal-card p-7 md:p-10 mb-16">
        <p className="metal-label text-[10px] mb-3">
          Origin Story
        </p>
        <h2 className="metal-h2 text-2xl md:text-3xl mb-5 max-w-2xl">
          No venture round. Just curiosity, late nights, and TypeScript.
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 text-xs sm:text-sm">
          <p className="metal-body">
            Most AI wrappers stop at a single API call inside a Next.js route. VANTA went the
            opposite direction on purpose — splitting Auth, Repositories, Reviews, AI Workers, and
            the API Gateway into independent services wired together with Redis, BullMQ, PostgreSQL
            schemas, and Socket.IO.
          </p>
          <p className="metal-body">
            Created by Aryan Lohri, the project serves as both a practical GitHub code reviewer and
            a real-world playground for defense-in-depth backend patterns, Monaco editor integration,
            and tactile dark interface engineering.
          </p>
        </div>
      </section>

      {/* Core Principles */}
      <section className="mb-16">
        <h2 className="metal-h2 text-2xl mb-6">
          Engineering choices
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {PRINCIPLES.map((item) => {
            const Icon = item.icon;
            return (
              <GlowCard key={item.title} className="p-6 h-full">
                <div className="w-10 h-10 rounded-lg bg-white/[0.04] border border-[var(--color-border)] flex items-center justify-center text-[#c8c8c8] mb-4">
                  <Icon size={18} strokeWidth={1.6} />
                </div>
                <h3 className="metal-h2 text-base mb-2">{item.title}</h3>
                <p className="metal-body text-xs">{item.desc}</p>
              </GlowCard>
            );
          })}
        </div>
      </section>

      {/* CTA Banner */}
      <section className="metal-card p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
        <div>
          <h3 className="metal-h2 text-xl mb-1">
            Inspect the source or take it for a spin
          </h3>
          <p className="metal-body text-xs">
            Every line of VANTA is open for reading, cloning, and running locally via Docker.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <a
            href="https://github.com/Aryanlohri/VANTA"
            target="_blank"
            rel="noopener noreferrer"
            className="btn-metal px-5 py-2.5 rounded-xl text-xs inline-flex items-center gap-2"
          >
            <GitBranch size={13} /> GitHub <ArrowRight size={13} />
          </a>
          <MetalFx preset="silver" theme="dark" strength={0.85} glowGain={0.35} innerShadow>
            <Link
              href="/login"
              className="btn-get-started px-5 py-2.5 rounded-full text-[11px] font-medium inline-flex items-center gap-2"
            >
              Launch App
            </Link>
          </MetalFx>
        </div>
      </section>
    </MarketingShell>
  );
}
