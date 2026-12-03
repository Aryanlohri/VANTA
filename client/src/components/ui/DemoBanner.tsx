'use client';

import { useSyncExternalStore } from 'react';
import { isDemoMode, disableDemoMode } from '@/lib/demoData';

const emptySubscribe = () => () => {};

export function DemoBanner() {
  const demo = useSyncExternalStore(emptySubscribe, isDemoMode, () => false);
  if (!demo) return null;
  return (
    <div className="bg-[#0a0a0a] border-b border-[var(--color-border)] py-1.5 px-6 flex items-center justify-between">
      <span className="text-[12px] tracking-wide text-[#898989]">Demo workspace · sample data</span>
      <div className="flex gap-4">
        <button onClick={disableDemoMode} className="text-[11px] font-medium tracking-wide text-[#e8e8e8] uppercase hover:text-white">Exit demo</button>
      </div>
    </div>
  );
}
