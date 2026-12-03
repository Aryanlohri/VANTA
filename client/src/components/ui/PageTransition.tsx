'use client';

import { useEffect, useRef, useState } from 'react';
import { m } from 'framer-motion';
import { usePathname } from 'next/navigation';

const visitedRoutes = new Set<string>();

export function PageTransition({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  const pathname = usePathname();
  const [animateEntry] = useState(() => !visitedRoutes.has(pathname));
  const lastPathRef = useRef(pathname);

  useEffect(() => {
    visitedRoutes.add(pathname);
    lastPathRef.current = pathname;
  }, [pathname]);

  if (!animateEntry) {
    return <div className={className}>{children}</div>;
  }

  return (
    <m.div
      key={pathname}
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
      className={className}
    >
      {children}
    </m.div>
  );
}
