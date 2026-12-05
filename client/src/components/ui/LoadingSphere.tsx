'use client';

import { ThinkingOrb, type OrbState, type OrbSize } from 'thinking-orbs';
import { cn } from '@/lib/utils';

interface LoadingSphereProps {
  label?: string;
  state?: OrbState;
  size?: OrbSize;
  fullScreen?: boolean;
  className?: string;
}

/**
 * Unified ThinkingOrb loading sphere shown while screens, auth state, or data load.
 */
export function LoadingSphere({
  label,
  state = 'searching',
  size = 64,
  fullScreen = false,
  className,
}: LoadingSphereProps) {
  return (
    <div
      className={cn(
        'flex flex-col items-center justify-center gap-3',
        fullScreen ? 'min-h-screen bg-[#050505]' : 'py-20',
        className
      )}
    >
      <ThinkingOrb state={state} size={size} theme="dark" />
      {label && (
        <span
          className="text-xs tracking-[0.16em] uppercase"
          style={{ color: 'var(--color-text-secondary)' }}
        >
          {label}
        </span>
      )}
    </div>
  );
}
