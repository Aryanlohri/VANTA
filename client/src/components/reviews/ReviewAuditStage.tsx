'use client';

import { useEffect, useMemo, useState } from 'react';
import { Check, ChevronDown, FileCode, Terminal } from 'lucide-react';
import { ThinkingOrb } from 'thinking-orbs';
import { GlowCard } from '@/components/dashboard/GlowCard';
import { ShimmerText } from '@/components/ui/ShimmerText';
import { cn } from '@/lib/utils';

export interface AuditFileItem {
  id: string;
  file_path: string;
  language?: string | null;
  comments?: Array<unknown>;
}

export interface CompletedFileProgress {
  issueCount: number;
  score?: number;
}

interface ReviewAuditStageProps {
  reviewTitle: string;
  mode?: string | null;
  status: string;
  createdAt?: string;
  files: AuditFileItem[];
  completedFileMap: Record<string, CompletedFileProgress>;
  streamedText: string;
}

const STAGES = [
  { id: 'queue', label: 'Queued' },
  { id: 'context', label: 'Context' },
  { id: 'audit', label: 'Auditing' },
  { id: 'ground', label: 'Grounding' },
] as const;

const PHASE_COPY = [
  'Initializing isolated workspace & retrieving context...',
  'Scanning control flow, edge cases, and security boundaries...',
  'Cross-referencing patterns and grounding line findings...',
  'Synthesizing final score and actionable patches...',
];

function formatElapsed(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function ReviewAuditStage({
  mode,
  status,
  createdAt,
  files,
  completedFileMap,
  streamedText,
}: ReviewAuditStageProps) {
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [showRawStream, setShowRawStream] = useState(false);

  useEffect(() => {
    const startMs = createdAt ? new Date(createdAt).getTime() : Date.now();
    const updateElapsed = () => {
      const diff = Math.max(0, Math.floor((Date.now() - startMs) / 1000));
      setElapsedSeconds(diff);
    };
    updateElapsed();
    const timer = setInterval(updateElapsed, 1000);
    return () => clearInterval(timer);
  }, [createdAt]);

  const totalFiles = files.length;
  const completedCount = useMemo(() => {
    return files.filter(
      (f) => Boolean(completedFileMap[f.id]) || (f.comments && f.comments.length > 0)
    ).length;
  }, [files, completedFileMap]);

  // Compute an honest, smooth monochrome progress percentage (never stuck at 0 once active)
  const progressPercent = useMemo(() => {
    if (status === 'pending') return 12;
    if (totalFiles === 0) return 35;
    const fileRatio = completedCount / totalFiles;
    const streamBoost = streamedText.length > 0 ? Math.min(0.18, streamedText.length / 6000) : 0.08;
    const raw = (fileRatio * 0.8 + streamBoost) * 100;
    return Math.min(94, Math.max(18, Math.round(raw)));
  }, [status, totalFiles, completedCount, streamedText.length]);

  const activeStageIndex = useMemo(() => {
    if (status === 'pending') return 0;
    if (completedCount >= totalFiles && totalFiles > 0) return 3;
    if (streamedText.length > 80 || completedCount > 0) return 2;
    if (elapsedSeconds >= 2) return 1;
    return 1;
  }, [status, completedCount, totalFiles, streamedText.length, elapsedSeconds]);

  const phaseMessage = PHASE_COPY[Math.min(activeStageIndex, PHASE_COPY.length - 1)];
  const streamKb = (new TextEncoder().encode(streamedText).length / 1024).toFixed(1);

  return (
    <div className="relative flex flex-col items-center justify-center py-8 sm:py-12 px-2 animate-fade-in-up">
      {/* Ambient obsidian-titanium glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-14 left-1/2 -translate-x-1/2 w-[420px] h-[260px] rounded-full blur-3xl opacity-25"
        style={{
          background: 'radial-gradient(circle, rgba(255,255,255,0.09) 0%, transparent 70%)',
        }}
      />

      {/* Centered Orb + Minimal Status Header */}
      <div className="relative z-10 flex flex-col items-center text-center mb-8 max-w-lg">
        <div className="mb-5">
          <ThinkingOrb
            state={activeStageIndex >= 2 ? 'weaving' : 'solving'}
            size={64}
            theme="dark"
          />
        </div>

        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full border border-white/10 bg-white/[0.03] text-[10px] uppercase tracking-[0.22em] text-[#a1a1aa] mb-3">
          <span className="w-1.5 h-1.5 rounded-full bg-white/80 animate-pulse" />
          <span>{mode ? `${mode.replace('_', ' ')} Audit` : 'Live Audit'}</span>
          <span className="text-white/20">·</span>
          <span className="font-mono text-[#d4d4d8]">{formatElapsed(elapsedSeconds)}</span>
        </div>

        <ShimmerText as="h2" className="text-base sm:text-lg font-medium tracking-tight">
          {phaseMessage}
        </ShimmerText>

        <p className="text-xs text-[#616161] mt-1.5 font-mono">
          {totalFiles > 0
            ? `${completedCount} of ${totalFiles} ${totalFiles === 1 ? 'file' : 'files'} analyzed`
            : 'Preparing files'}
          {streamedText.length > 0 ? ` · ${streamKb} KB streamed` : ''}
        </p>
      </div>

      {/* Single Obsidian Audit Card */}
      <GlowCard className="relative z-10 w-full max-w-2xl p-5 sm:p-6 bg-[#08080b]/95 border border-[var(--color-border)]">
        {/* Hairline titanium progress bar */}
        <div className="w-full h-[2px] rounded-full bg-white/[0.06] overflow-hidden mb-5">
          <div
            className="h-full rounded-full transition-all duration-700 ease-out"
            style={{
              width: `${progressPercent}%`,
              background: 'linear-gradient(90deg, #52525b 0%, #a1a1aa 60%, #f4f4f5 100%)',
            }}
          />
        </div>

        {/* Minimal 4-stage stepper */}
        <div className="grid grid-cols-4 gap-2 pb-5 mb-5 border-b border-[var(--color-border)]">
          {STAGES.map((stage, idx) => {
            const isDone = idx < activeStageIndex;
            const isCurrent = idx === activeStageIndex;

            return (
              <div
                key={stage.id}
                className={cn(
                  'flex items-center gap-2 px-2.5 py-2 rounded-lg border text-[11px] font-medium transition-colors',
                  isDone && 'border-white/10 bg-white/[0.03] text-[#e4e4e7]',
                  isCurrent && 'border-white/25 bg-white/[0.06] text-white',
                  !isDone && !isCurrent && 'border-transparent bg-transparent text-[#52525b]'
                )}
              >
                <span
                  className={cn(
                    'w-4 h-4 rounded-full flex items-center justify-center shrink-0 border text-[9px]',
                    isDone && 'bg-white text-black border-white',
                    isCurrent && 'border-white/60 text-white',
                    !isDone && !isCurrent && 'border-white/10 text-[#52525b]'
                  )}
                >
                  {isDone ? (
                    <Check size={10} strokeWidth={2.5} />
                  ) : isCurrent ? (
                    <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse" />
                  ) : (
                    idx + 1
                  )}
                </span>
                <span className="truncate tracking-wide">{stage.label}</span>
              </div>
            );
          })}
        </div>

        {/* Clean File Queue */}
        <div className="space-y-1.5">
          {files.map((file, idx) => {
            const progress = completedFileMap[file.id];
            const isDone = Boolean(progress) || (file.comments && file.comments.length > 0);
            const issueCount = progress?.issueCount ?? file.comments?.length ?? 0;
            const isActive = !isDone && idx === completedCount;

            return (
              <div
                key={file.id}
                className={cn(
                  'flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-lg border text-xs transition-all',
                  isDone && 'border-white/10 bg-white/[0.02]',
                  isActive && 'border-white/20 bg-white/[0.045]',
                  !isDone && !isActive && 'border-transparent bg-white/[0.01] opacity-60'
                )}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <FileCode
                    size={14}
                    className={cn(
                      'shrink-0',
                      isDone ? 'text-[#d4d4d8]' : isActive ? 'text-white' : 'text-[#52525b]'
                    )}
                  />
                  <span
                    className={cn(
                      'truncate font-mono text-[12px]',
                      isDone || isActive ? 'text-[#e4e4e7]' : 'text-[#71717a]'
                    )}
                  >
                    {file.file_path}
                  </span>
                </div>

                <div className="shrink-0 flex items-center gap-2">
                  {isDone ? (
                    <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[#d4d4d8]">
                      <Check size={12} className="text-white" />
                      {issueCount === 0
                        ? 'Clean'
                        : `${issueCount} ${issueCount === 1 ? 'finding' : 'findings'}`}
                    </span>
                  ) : isActive ? (
                    <span className="inline-flex items-center gap-1.5 text-[11px] text-[#a1a1aa]">
                      <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse" />
                      Scanning
                    </span>
                  ) : (
                    <span className="text-[11px] text-[#52525b]">Queued</span>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* Optional collapsible raw telemetry drawer (hidden by default for calm minimal UI) */}
        <div className="mt-5 pt-3 border-t border-white/[0.06] flex flex-col">
          <button
            type="button"
            onClick={() => setShowRawStream((prev) => !prev)}
            className="self-start inline-flex items-center gap-1.5 text-[11px] text-[#616161] hover:text-[#a1a1aa] transition-colors"
          >
            <Terminal size={12} />
            <span>{showRawStream ? 'Hide telemetry stream' : 'Inspect telemetry stream'}</span>
            <ChevronDown
              size={12}
              className={cn('transition-transform duration-200', showRawStream && 'rotate-180')}
            />
          </button>

          {showRawStream && (
            <pre
              className="mt-3 p-3.5 rounded-lg text-[11px] leading-relaxed max-h-44 overflow-y-auto whitespace-pre-wrap break-words bg-[#040406] border border-white/[0.06] text-[#898989]"
              style={{ fontFamily: 'var(--font-mono)' }}
            >
              {streamedText || 'Awaiting token stream...'}
              <span className="inline-block w-1.5 h-3 ml-1 align-middle bg-white/60 animate-pulse" />
            </pre>
          )}
        </div>
      </GlowCard>
    </div>
  );
}
