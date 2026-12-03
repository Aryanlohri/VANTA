'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ArrowLeft, Check, Copy } from 'lucide-react';
import { MetalFx } from '@/components/ui/MetalFx';
import { SiteFooter } from './SiteFooter';

interface MarketingShellProps {
  eyebrow: string;
  eyebrowIcon?: React.ReactNode;
  title: React.ReactNode;
  subtitle: string;
  meta?: string;
  headerAction?: React.ReactNode;
  children: React.ReactNode;
}

const TOP_NAV_LINKS = [
  { label: 'Features', href: '/features' },
  { label: 'Pricing', href: '/pricing' },
  { label: 'Docs', href: '/documentation' },
  { label: 'Changelog', href: '/changelog' },
];

export function MarketingShell({
  eyebrow,
  eyebrowIcon,
  title,
  subtitle,
  meta,
  headerAction,
  children,
}: MarketingShellProps) {
  const [scrollY, setScrollY] = useState(0);
  const pathname = usePathname();

  useEffect(() => {
    const onScroll = () => setScrollY(window.scrollY);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  return (
    <div
      className="min-h-screen relative overflow-x-clip flex flex-col"
      style={{ background: '#030303' }}
    >
      {/* Film grain overlay */}
      <svg className="grain-overlay" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <filter id="vanta-subpage-grain">
          <feTurbulence
            type="fractalNoise"
            baseFrequency="0.65"
            numOctaves={3}
            stitchTiles="stitch"
          />
          <feColorMatrix type="saturate" values="0" />
        </filter>
        <rect width="100%" height="100%" filter="url(#vanta-subpage-grain)" />
      </svg>

      {/* Subtle cold metallic spotlight behind hero */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-0 left-1/2 -translate-x-1/2 w-[900px] h-[420px] opacity-40"
        style={{
          background:
            'radial-gradient(ellipse at 50% 0%, rgba(200, 212, 232, 0.08) 0%, rgba(137, 137, 137, 0.03) 45%, transparent 75%)',
        }}
      />

      {/* Top Navigation */}
      <nav
        className="fixed top-0 w-full z-50 transition-all duration-500"
        style={{
          background: scrollY > 20 ? 'rgba(3,3,3,0.88)' : 'rgba(3,3,3,0.55)',
          backdropFilter: 'blur(20px) saturate(1.4)',
          borderBottom:
            scrollY > 20
              ? '1px solid rgba(46,46,46,0.55)'
              : '1px solid rgba(46,46,46,0.2)',
        }}
      >
        <div className="max-w-6xl mx-auto px-6 h-16 flex items-center justify-between gap-4">
          <Link href="/" className="flex items-center gap-3 group shrink-0">
            <span
              className="text-xl font-light transition-colors duration-300 group-hover:text-[#c8c8c8]"
              style={{
                color: '#898989',
                fontFamily: 'var(--font-vanta-wordmark)',
                letterSpacing: '0.35em',
              }}
            >
              VANTA
            </span>
          </Link>

          <div className="hidden md:flex items-center gap-6">
            {TOP_NAV_LINKS.map((item) => {
              const active = pathname === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  data-active={active ? 'true' : undefined}
                  className="nav-link text-xs font-medium"
                >
                  {item.label}
                </Link>
              );
            })}
          </div>

          <div className="flex items-center gap-4 shrink-0">
            <MetalFx preset="silver" theme="dark" strength={0.85} glowGain={0.35} innerShadow>
              <Link
                href="/login"
                className="btn-get-started px-5 py-2 rounded-full text-[11px] font-medium inline-flex items-center gap-1.5"
              >
                Get Started
              </Link>
            </MetalFx>
          </div>
        </div>
      </nav>

      {/* Main Content */}
      <main className="relative z-10 flex-1 pt-28 pb-24 px-6">
        <div className="max-w-6xl mx-auto">
          {/* Breadcrumb */}
          <div className="mb-8 flex items-center justify-between flex-wrap gap-3">
            <Link
              href="/"
              className="nav-link inline-flex items-center gap-2 text-[11px]"
            >
              <ArrowLeft size={12} /> Back to VANTA
            </Link>
            {meta && (
              <span className="metal-label text-[11px]">
                {meta}
              </span>
            )}
          </div>

          {/* Page Header */}
          <header className="mb-14 pb-10 border-b border-[rgba(46,46,46,0.45)] flex flex-col md:flex-row md:items-end justify-between gap-6">
            <div className="max-w-3xl">
              <div
                className="metal-label inline-flex items-center gap-2 px-3.5 py-1 rounded-full text-[10px] mb-5"
                style={{
                  background: 'rgba(137,137,137,0.06)',
                  border: '1px solid rgba(137,137,137,0.14)',
                }}
              >
                {eyebrowIcon}
                <span>{eyebrow}</span>
              </div>

              <h1 className="metal-h1 text-3xl sm:text-4xl md:text-5xl mb-4 leading-[1.12]">
                {title}
              </h1>

              <p className="metal-body text-sm sm:text-base max-w-2xl">
                {subtitle}
              </p>
            </div>

            {headerAction && <div className="shrink-0">{headerAction}</div>}
          </header>

          {children}
        </div>
      </main>

      <SiteFooter />
    </div>
  );
}

export function CodeSnippet({
  code,
  language = 'bash',
  title,
}: {
  code: string;
  language?: string;
  title?: string;
}) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore clipboard failures in restricted contexts
    }
  };

  return (
    <div className="rounded-xl overflow-hidden border border-[var(--color-border)] bg-[#070707]">
      <div className="flex items-center justify-between px-4 py-2.5 border-b border-[var(--color-border)] bg-[#0c0c0c]">
        <div className="flex items-center gap-2">
          <span className="text-[10px] uppercase tracking-[0.14em] text-[#616161] font-mono">
            {title || language}
          </span>
        </div>
        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex items-center gap-1.5 text-[11px] text-[#7a7a7a] hover:text-[#e8e8e8] transition-colors px-2 py-0.5 rounded bg-white/[0.03] hover:bg-white/[0.07]"
        >
          {copied ? <Check size={12} className="text-[#4ade80]" /> : <Copy size={12} />}
          <span>{copied ? 'Copied' : 'Copy'}</span>
        </button>
      </div>
      <pre
        className="p-4 text-xs leading-relaxed overflow-x-auto text-[#c8c8c8]"
        style={{ fontFamily: 'var(--font-mono)' }}
      >
        <code>{code}</code>
      </pre>
    </div>
  );
}
