'use client';

import { useEffect } from 'react';
import Link from 'next/link';
import { ThinkingOrb } from 'thinking-orbs';
import { RotateCcw, Copy, Home } from 'lucide-react';
import { GlowCard } from '@/components/dashboard/GlowCard';
import { NewReviewButton } from '@/components/ui/NewReviewButton';
import { toast } from '@/lib/toast';

export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error('Route error:', error);
  }, [error]);

  const handleCopy = () => {
    navigator.clipboard.writeText(error.stack || error.message).then(() => {
      toast.notify('Error details copied to clipboard');
    });
  };

  return (
    <div className="min-h-screen bg-[#030303] flex flex-col items-center justify-center text-center px-6 py-16">
      <ThinkingOrb state="solving" size={64} theme="dark" />
      <span className="mt-4 mb-3 inline-flex items-center px-3 py-1 rounded-full text-[10px] uppercase tracking-[0.2em] border border-red-500/25 bg-red-500/10 text-red-300">
        Runtime Exception
      </span>
      <h2 className="metal-h1 text-2xl sm:text-3xl mb-2">Well, that branch didn&apos;t compile cleanly</h2>
      <p className="metal-body text-sm max-w-md mx-auto mb-8">
        An unexpected runtime error hit this route. Try retrying the render or jump back to safety.
      </p>

      <GlowCard className="w-full max-w-lg text-left p-4 mb-8 border border-[var(--color-border)] bg-[#08080b]">
        <p className="text-xs font-mono text-[#a1a1aa] truncate">
          {error.message || 'Unhandled client exception'}
        </p>
      </GlowCard>

      <div className="flex flex-wrap items-center justify-center gap-3">
        <NewReviewButton
          onClick={() => reset()}
          label="Try Again"
          icon={<RotateCcw size={14} />}
          size="large"
          animated
        />
        <button
          type="button"
          onClick={handleCopy}
          className="btn-metal inline-flex items-center gap-2 px-4 h-10 rounded-full text-xs uppercase tracking-[0.14em]"
        >
          <Copy size={13} />
          Copy Details
        </button>
        <Link
          href="/"
          className="inline-flex items-center gap-2 px-4 h-10 rounded-full text-xs uppercase tracking-[0.14em] text-[#898989] hover:text-[#e4e4e7] transition-colors"
        >
          <Home size={13} />
          Home
        </Link>
      </div>
    </div>
  );
}
