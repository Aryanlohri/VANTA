'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { VANTA_BRAND } from '@/lib/brand';

export const FOOTER_COLUMNS = [
  {
    title: 'Product',
    links: [
      { label: 'Features', href: '/features' },
      { label: 'Pricing', href: '/pricing' },
      { label: 'Integrations', href: '/integrations' },
      { label: 'Changelog', href: '/changelog' },
    ],
  },
  {
    title: 'Resources',
    links: [
      { label: 'Documentation', href: '/documentation' },
      { label: 'API Reference', href: '/api-reference' },
      { label: 'Blog', href: '/blog' },
      { label: 'Support', href: '/support' },
    ],
  },
  {
    title: 'Company',
    links: [
      { label: 'About', href: '/about' },
      { label: 'Careers', href: '/careers' },
      { label: 'Privacy', href: '/privacy' },
      { label: 'Terms', href: '/terms' },
    ],
  },
] as const;

export function SiteFooter() {
  const pathname = usePathname();

  return (
    <footer
      className="relative py-16 px-6"
      style={{ zIndex: 1, borderTop: '1px solid rgba(46,46,46,0.3)' }}
    >
      <div className="max-w-6xl mx-auto">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-10 mb-14">
          {/* Brand column */}
          <div className="col-span-2 md:col-span-1">
            <Link
              href="/"
              className="text-sm font-light transition-colors duration-300 hover:text-[#898989]"
              style={{
                color: '#616161',
                fontFamily: 'var(--font-vanta-wordmark)',
                letterSpacing: '0.3em',
              }}
            >
              VANTA
            </Link>
            <p className="metal-body mt-3 text-[11px]" style={{ color: '#494949' }}>
              AI-powered code intelligence.
              <br />
              Ship safer, ship faster.
            </p>
          </div>

          {FOOTER_COLUMNS.map((col) => (
            <div key={col.title}>
              <h4 className="metal-label text-[10px] mb-3">{col.title}</h4>
              {col.links.map((item) => {
                const isActive = pathname === item.href;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className="block text-[11px] mb-2 transition-colors duration-200 text-[var(--metal-lo)] hover:text-[var(--metal-hi)]"
                    style={{
                      color: isActive ? 'var(--metal-mid)' : undefined,
                      fontFamily: 'var(--font-sans)',
                      fontWeight: isActive ? 400 : 300,
                    }}
                  >
                    {item.label}
                  </Link>
                );
              })}
            </div>
          ))}
        </div>

        {/* Footer bottom bar */}
        <div
          className="h-px w-full mb-8"
          style={{
            background:
              'linear-gradient(90deg, transparent, rgba(137,137,137,0.1), transparent)',
          }}
        />
        <div className="flex items-center justify-between gap-4 flex-wrap">
          <span
            className="text-[10px]"
            style={{
              color: '#525252',
              fontFamily: 'var(--font-sans)',
              fontWeight: 300,
              letterSpacing: '0.06em',
            }}
          >
            © {new Date().getFullYear()} {VANTA_BRAND.name}. All rights reserved.
          </span>
          <span
            className="text-[10px]"
            style={{
              color: '#525252',
              fontFamily: 'var(--font-sans)',
              fontWeight: 300,
              letterSpacing: '0.06em',
            }}
          >
            Crafted by{' '}
            <a
              href={VANTA_BRAND.profileUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="text-[#787878] hover:text-[#e4e4e7] transition-colors duration-200 underline decoration-white/15 underline-offset-4"
            >
              {VANTA_BRAND.author}
            </a>
          </span>
        </div>
      </div>
    </footer>
  );
}
