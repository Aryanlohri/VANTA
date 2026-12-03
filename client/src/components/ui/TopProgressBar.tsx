'use client';

import { useEffect, useState } from 'react';
import { usePathname, useSearchParams } from 'next/navigation';

export function TopProgressBar() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [isNavigating, setIsNavigating] = useState(false);

  useEffect(() => {
    const startTimer = setTimeout(() => setIsNavigating(true), 0);
    const stopTimer = setTimeout(() => setIsNavigating(false), 300);
    return () => {
      clearTimeout(startTimer);
      clearTimeout(stopTimer);
    };
  }, [pathname, searchParams]);

  if (!isNavigating) return null;

  return (
    <div className="fixed top-0 left-0 w-full h-[1px] z-[100] bg-transparent pointer-events-none">
      <div className="h-full bg-[#e8e8e8] w-full origin-left animate-progress" />
      <style jsx>{`
        @keyframes progress {
          0% { transform: scaleX(0); opacity: 1; }
          50% { transform: scaleX(0.7); opacity: 1; }
          100% { transform: scaleX(1); opacity: 0; }
        }
        .animate-progress {
          animation: progress 0.3s cubic-bezier(0.16, 1, 0.3, 1) forwards;
        }
      `}</style>
    </div>
  );
}
