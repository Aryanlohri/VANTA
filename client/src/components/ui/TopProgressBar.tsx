'use client';

import { usePathname, useSearchParams } from 'next/navigation';

export function TopProgressBar() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const navKey = `${pathname}?${searchParams?.toString() || ''}`;

  return (
    <div
      key={navKey}
      className="fixed top-0 left-0 w-full h-[2px] z-[100] bg-transparent pointer-events-none"
      aria-hidden="true"
    >
      <div className="h-full w-full origin-left bg-gradient-to-r from-transparent via-[#e4e4e7] to-white vanta-nav-progress" />
    </div>
  );
}
