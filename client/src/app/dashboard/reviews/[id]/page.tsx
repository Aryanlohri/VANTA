'use client';

import { toast } from '@/lib/toast';
import { useEffect, useState, useCallback, useRef } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import dynamic from 'next/dynamic';
import type { OnMount } from '@monaco-editor/react';
import {
  ArrowLeft, FileCode, Shield, Bug, Zap, Palette, CheckCircle,
  AlertTriangle, Info, ChevronDown, ChevronRight, Lightbulb, GitPullRequest,
  Copy, Check, Download, RotateCcw, type LucideIcon
} from 'lucide-react';
import { ThinkingOrb } from 'thinking-orbs';
import { MetalFx, useMetalBend } from '@/components/ui/MetalFx';
import { AuraBadge, DarkPill, MetalCircleButton } from '@/components/ui/VibeButtons';
import { GlowCard } from '@/components/dashboard/GlowCard';
import { ReviewAuditStage, type CompletedFileProgress } from '@/components/reviews/ReviewAuditStage';
import { NewReviewButton } from '@/components/ui/NewReviewButton';
import { VantaNotFound } from '@/components/ui/VantaNotFound';
import { reviewApi } from '@/lib/api';
import { useSocket } from '@/lib/socket';
import { timeAgo } from '@/lib/timeAgo';
import { VANTA_BRAND } from '@/lib/brand';

// Dynamic import Monaco to avoid SSR issues
const Editor = dynamic(() => import('@monaco-editor/react'), { ssr: false });

interface ReviewComment {
  id: string;
  line_number: number;
  type: string;
  severity: string;
  message: string;
  suggestion?: string | null;
  improved_code?: string | null;
}

interface ReviewFile {
  id: string;
  file_path: string;
  language?: string | null;
  content: string;
  comments?: ReviewComment[];
}

interface ReviewDetail {
  id: string;
  title: string;
  status: 'pending' | 'processing' | 'completed' | 'failed' | string;
  mode?: string | null;
  created_at: string;
  overall_score: number | null;
  summary?: string | null;
  positives?: string[];
  pull_request_number?: number | null;
  files?: ReviewFile[];
}

interface FileCompletePayload {
  fileId?: string;
  issueCount?: number;
  score?: number;
}

const TYPE_CONFIG: Record<string, { icon: LucideIcon; color: string; label: string }> = {
  bug: { icon: Bug, color: '#ef4444', label: 'Bug' },
  security: { icon: Shield, color: '#f97316', label: 'Security' },
  performance: { icon: Zap, color: '#eab308', label: 'Performance' },
  style: { icon: Palette, color: '#3b82f6', label: 'Style' },
  best_practice: { icon: CheckCircle, color: '#22c55e', label: 'Best Practice' },
};

const SEVERITY_CONFIG: Record<string, { color: string; icon: LucideIcon }> = {
  critical: { color: '#ef4444', icon: AlertTriangle },
  major: { color: '#f59e0b', icon: AlertTriangle },
  minor: { color: '#3b82f6', icon: Info },
  info: { color: '#22c55e', icon: Info },
};

export default function ReviewDetailPage() {
  const backRef = useRef<HTMLDivElement>(null);
  useMetalBend(backRef);
  const params = useParams();
  const reviewId = params.id as string;
  const [review, setReview] = useState<ReviewDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeFile, setActiveFile] = useState(0);
  const [filterType, setFilterType] = useState<string | null>(null);
  const [expandedComment, setExpandedComment] = useState<string | null>(null);
  const [postingToGithub, setPostingToGithub] = useState(false);
  const [postedToGithub, setPostedToGithub] = useState(false);

  const { onEvent } = useSocket(reviewId);
  const [streamedRawText, setStreamedRawText] = useState('');
  const [completedFileMap, setCompletedFileMap] = useState<Record<string, CompletedFileProgress>>({});
  const [retrying, setRetrying] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const refreshReview = useCallback(async () => {
    try {
      const res = await reviewApi.getById(reviewId);
      setReview(res.data.data as ReviewDetail);
    } catch (error) {
      console.error('Failed to load review:', error);
    }
  }, [reviewId]);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await reviewApi.getById(reviewId);
        if (active) {
          setReview(res.data.data as ReviewDetail);
        }
      } catch (error) {
        console.error('Failed to load review:', error);
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    })();
    return () => {
      active = false;
    };
  }, [reviewId]);

  // Listen for real-time updates
  useEffect(() => {
    const unsub1 = onEvent('review:completed', () => refreshReview());
    const unsub2 = onEvent('review:file-complete', (payload: FileCompletePayload) => {
      if (payload?.fileId) {
        const fileId = payload.fileId;
        setCompletedFileMap((prev) => ({
          ...prev,
          [fileId]: {
            issueCount: typeof payload.issueCount === 'number' ? payload.issueCount : 0,
            score: typeof payload.score === 'number' ? payload.score : undefined,
          },
        }));
      }
      refreshReview();
    });
    const unsub3 = onEvent('review:failed', () => refreshReview());
    return () => { unsub1(); unsub2(); unsub3(); };
  }, [onEvent, refreshReview]);

  const reviewStatus = review?.status;

  // Lightweight polling safety net while review is active
  useEffect(() => {
    if (reviewStatus !== 'processing' && reviewStatus !== 'pending') return;
    const poll = setInterval(() => {
      refreshReview();
    }, 4000);
    return () => clearInterval(poll);
  }, [reviewStatus, refreshReview]);

  // Listen to SSE Stream if processing (handles both JSON { text } frames and raw chunk strings)
  useEffect(() => {
    if (reviewStatus !== 'processing') return;

    const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000/api';
    const token = localStorage.getItem('aicr_token');
    if (!token) return;

    const controller = new AbortController();

    (async () => {
      try {
        const response = await fetch(`${apiUrl}/reviews/${reviewId}/stream`, {
          headers: { Authorization: `Bearer ${token}` },
          signal: controller.signal,
        });
        if (!response.ok || !response.body) return;

        const reader = response.body.getReader();
        const decoder = new TextDecoder();
        let buffer = '';

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;

          buffer += decoder.decode(value, { stream: true });
          const frames = buffer.split('\n\n');
          buffer = frames.pop() ?? '';

          for (const frame of frames) {
            const rawPayload = frame
              .split('\n')
              .map((line) => (line.startsWith('data: ') ? line.slice(6) : line))
              .join('\n');
            if (!rawPayload) continue;

            try {
              const parsed = JSON.parse(rawPayload);
              if (parsed && typeof parsed === 'object' && typeof parsed.text === 'string') {
                setStreamedRawText((prev) => prev + parsed.text);
              } else {
                setStreamedRawText((prev) => prev + rawPayload);
              }
            } catch {
              // Gemini streams partial JSON text chunks directly via Redis pub/sub
              setStreamedRawText((prev) => prev + rawPayload);
            }
          }
        }
      } catch (err: unknown) {
        if (!(err instanceof DOMException && err.name === 'AbortError')) {
          console.error('SSE connection error:', err);
        }
      }
    })();

    return () => {
      controller.abort();
    };
  }, [reviewStatus, reviewId]);

  const handleRetryReview = async () => {
    if (!review || retrying) return;
    setRetrying(true);
    try {
      await reviewApi.retryReview(review.id);
      setStreamedRawText('');
      setCompletedFileMap({});
      toast.notify('Review re-queued for analysis');
      await refreshReview();
    } catch (error: unknown) {
      const apiErr = error as { response?: { data?: { error?: { message?: string } } } };
      const msg = apiErr?.response?.data?.error?.message || 'Failed to retry review.';
      toast.notify(msg);
    } finally {
      setRetrying(false);
    }
  };

  const handlePostToGithub = async () => {
    if (!review || !review.pull_request_number) return;
    setPostingToGithub(true);
    try {
      await reviewApi.postToGitHub(review.id);
      setPostedToGithub(true);
      toast.notify('Review posted to GitHub Pull Request');
    } catch (error) {
      console.error('Failed to post to GitHub:', error);
      toast.notify('Failed to post review to GitHub. Please try again.');
    } finally {
      setPostingToGithub(false);
    }
  };

  function handleCopyCode(code: string, commentId: string) {
    navigator.clipboard.writeText(code).then(() => {
      setCopiedId(commentId);
      toast.notify('Snippet copied to clipboard');
      setTimeout(() => setCopiedId(null), 2000);
    });
  }

  function handleExportMarkdown() {
    if (!review) return;
    const allFiles = review.files || [];
    let md = `# VANTA Code Review — ${review.title}\n\n`;
    md += `**Score:** ${review.overall_score ?? 'N/A'}/100  \n`;
    md += `**Status:** ${review.status}  \n`;
    md += `**Date:** ${new Date(review.created_at).toLocaleString()}  \n`;
    md += `**Files:** ${allFiles.length}  \n\n`;
    if (review.summary) md += `## Summary\n\n${review.summary}\n\n`;
    if (review.positives && review.positives.length > 0) {
      md += `## Positives\n\n${review.positives.map((p: string) => `- ${p}`).join('\n')}\n\n`;
    }
    allFiles.forEach((file: ReviewFile) => {
      md += `---\n\n## ${file.file_path}\n\n`;
      (file.comments || []).forEach((c: ReviewComment) => {
        md += `### [${c.severity.toUpperCase()}] ${c.type} — Line ${c.line_number}\n\n`;
        md += `${c.message}\n\n`;
        if (c.suggestion) md += `> **Suggestion:** ${c.suggestion}\n\n`;
        if (c.improved_code) md += `\`\`\`\n${c.improved_code}\n\`\`\`\n\n`;
      });
    });
    md += `---\n\n*Generated by ${VANTA_BRAND.name} — Crafted by [${VANTA_BRAND.author}](${VANTA_BRAND.profileUrl})*\n`;
    const blob = new Blob([md], { type: 'text/markdown' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `VANTA-Review-${review.title.replace(/[^a-zA-Z0-9]/g, '_')}.md`;
    a.click();
    URL.revokeObjectURL(url);
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <ThinkingOrb state="searching" size={64} theme="dark" />
        <span className="ml-3 text-sm" style={{ color: 'var(--color-text-secondary)' }}>Loading review...</span>
      </div>
    );
  }

  if (!review) {
    return <VantaNotFound inDashboard />;
  }

  const currentFile = review.files?.[activeFile];
  const comments = currentFile?.comments || [];
  const filteredComments = filterType ? comments.filter((c) => c.type === filterType) : comments;

  // Score gauge
  const score = review.overall_score || 0;
  const scoreColor = score >= 80 ? '#22c55e' : score >= 60 ? '#f59e0b' : '#ef4444';

  // Comment counts by type
  const allComments = review.files?.flatMap((f) => f.comments || []) || [];
  const typeCounts = allComments.reduce<Record<string, number>>((acc, c) => {
    acc[c.type] = (acc[c.type] || 0) + 1;
    return acc;
  }, {});

  // Monaco decorations for highlighted lines
  const handleEditorDidMount: OnMount = (editor, monaco) => {
    if (!currentFile?.comments) return;

    const decorations = currentFile.comments.map((comment) => {
      const severity = SEVERITY_CONFIG[comment.severity] || SEVERITY_CONFIG.info;
      return {
        range: new monaco.Range(comment.line_number, 1, comment.line_number, 1),
        options: {
          isWholeLine: true,
          className: `review-highlight-${comment.severity}`,
          glyphMarginClassName: `review-glyph-${comment.type}`,
          overviewRuler: {
            color: severity.color,
            position: monaco.editor.OverviewRulerLane.Right,
          },
        },
      };
    });

    editor.deltaDecorations([], decorations);
  };

  const isReviewInProgress = review.status === 'processing' || review.status === 'pending';
  const isReviewFailed = review.status === 'failed';

  return (
    <div>
      <div className="flex items-center gap-3 mb-5">
        <Link href="/dashboard/reviews" aria-label="Back to Reviews">
          <MetalCircleButton
            size={34}
            icon={<ArrowLeft size={14} className="text-zinc-400 group-hover:text-white" />}
            tabIndex={-1}
          />
        </Link>
        <span className="text-xs text-[#898989] font-medium tracking-wide">Back to Reviews</span>
      </div>

      {/* Minimal Header */}
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 mb-6 pb-5 border-b border-white/[0.06]">
        <div className="min-w-0">
          <h1 className="metal-h1 text-xl sm:text-2xl truncate">{review.title}</h1>

          <p className="text-xs mt-1.5" style={{ color: 'var(--color-text-muted)' }}>
            {timeAgo(review.created_at)} · {review.files?.length || 0} {(review.files?.length || 0) === 1 ? 'file' : 'files'}
          </p>

          {review.status === 'completed' && (
            <div className="flex items-center gap-2 mt-3">
              <DarkPill
                chevron={false}
                onClick={() => {
                  navigator.clipboard.writeText(window.location.href);
                  toast.notify('Link copied to clipboard', { label: 'Dismiss', onClick: () => {} });
                }}
                label="Copy Link"
                className="print:hidden"
              />
              <DarkPill
                chevron={false}
                onClick={() => window.print()}
                label="Export PDF"
                className="print:hidden"
              />
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {/* Download Report */}
          {review.status === 'completed' && (
            <button
              onClick={handleExportMarkdown}
              className="flex items-center gap-2 px-3.5 py-2 rounded-xl transition-all text-xs sm:text-sm font-medium"
              style={{ background: 'var(--color-bg-hover)', color: 'var(--color-text-primary)', border: '1px solid var(--color-border)' }}
            >
              <Download size={15} />
              <span>Download Report</span>
            </button>
          )}

          {/* Post to GitHub button for PRs */}
          {review.status === 'completed' && review.pull_request_number && (
            <MetalFx preset="chromatic" theme="dark" strength={1} innerShadow>
              <button
                onClick={handlePostToGithub}
                disabled={postingToGithub || postedToGithub}
                className="flex items-center gap-2 px-3.5 py-2 rounded-xl transition-all text-xs sm:text-sm font-medium"
                style={{
                  background: postedToGithub ? 'rgba(34,197,94,0.1)' : 'var(--color-bg-hover)',
                  color: postedToGithub ? '#22c55e' : 'var(--color-text-primary)',
                  border: `1px solid ${postedToGithub ? 'rgba(34,197,94,0.2)' : 'var(--color-border)'}`,
                  opacity: (postingToGithub || postedToGithub) ? 0.7 : 1,
                  cursor: (postingToGithub || postedToGithub) ? 'default' : 'pointer',
                }}
              >
                {postingToGithub ? (
                  <ThinkingOrb state="connecting" size={20} theme="dark" />
                ) : postedToGithub ? (
                  <CheckCircle size={15} />
                ) : (
                  <GitPullRequest size={15} />
                )}
                <span>
                  {postingToGithub ? 'Posting...' : postedToGithub ? 'Posted to PR' : 'Post to GitHub'}
                </span>
              </button>
            </MetalFx>
          )}

          {/* Status pill */}
          {isReviewInProgress ? (
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full border border-white/15 bg-white/[0.03] text-[#e4e4e7]">
              <ThinkingOrb state="solving" size={20} theme="dark" />
              <span className="text-[11px] uppercase tracking-[0.16em] font-medium">
                {review.status === 'pending' ? 'Queued' : 'Auditing'}
              </span>
            </div>
          ) : isReviewFailed ? (
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full border border-red-500/25 bg-red-500/10 text-red-300">
              <AlertTriangle size={13} />
              <span className="text-[11px] uppercase tracking-[0.16em] font-medium">Interrupted</span>
            </div>
          ) : review.status === 'completed' ? (
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full border border-white/15 bg-white/[0.04] text-[#e4e4e7]">
              <CheckCircle size={13} className="text-emerald-400" />
              <span className="text-[11px] uppercase tracking-[0.16em] font-medium">Complete</span>
            </div>
          ) : null}

          {/* Mode badge */}
          {review.mode && (
            <AuraBadge scale={0.9}>
              {review.mode.replace('_', ' ').toUpperCase()}
            </AuraBadge>
          )}
        </div>
      </div>

      {/* Focused Live Audit View (hides premature score, raw green terminal, and empty editor/issues) */}
      {isReviewInProgress && (
        <ReviewAuditStage
          reviewTitle={review.title}
          mode={review.mode}
          status={review.status}
          createdAt={review.created_at}
          files={review.files || []}
          completedFileMap={completedFileMap}
          streamedText={streamedRawText}
        />
      )}

      {/* Clean Failed State with One-Click Retry */}
      {isReviewFailed && (
        <div className="flex items-center justify-center py-12 px-2 animate-fade-in-up">
          <GlowCard className="w-full max-w-lg p-7 sm:p-8 text-center bg-[#08080b]/95 border border-[var(--color-border)]">
            <div className="flex justify-center mb-4">
              <ThinkingOrb state="searching" size={64} theme="dark" />
            </div>
            <h2 className="metal-h1 text-lg mb-2">Audit Interrupted</h2>
            <p className="text-xs sm:text-sm text-[#898989] max-w-md mx-auto mb-6 leading-relaxed">
              The analysis pipeline encountered an interruption before finishing all files. Re-run the audit cleanly with one click.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3">
              <NewReviewButton
                label={retrying ? 'Re-queuing...' : 'Retry Audit'}
                icon={<RotateCcw size={14} className={retrying ? 'animate-spin' : ''} />}
                onClick={handleRetryReview}
                disabled={retrying}
                size="large"
                animated
              />
              <Link
                href="/dashboard/reviews"
                className="btn-metal inline-flex items-center gap-2 px-5 h-10 rounded-full text-xs uppercase tracking-[0.14em] font-medium"
              >
                <ArrowLeft size={14} />
                All Reviews
              </Link>
            </div>
          </GlowCard>
        </div>
      )}

      {/* Completed Workspace */}
      {!isReviewInProgress && !isReviewFailed && (
        <div className="animate-fade-in-up">
      {/* Score + Summary Row */}
      {review.overall_score !== null && (
        <div className="grid lg:grid-cols-4 gap-4 mb-6">
          {/* Score gauge */}
          <div className="glass-card p-6 flex flex-col items-center justify-center">
            <div className="relative w-24 h-24">
              <svg viewBox="0 0 100 100" className="w-full h-full -rotate-90">
                <circle cx="50" cy="50" r="42" fill="none" stroke="var(--color-bg-hover)" strokeWidth="8" />
                <circle cx="50" cy="50" r="42" fill="none" stroke={scoreColor} strokeWidth="8"
                  strokeDasharray={`${score * 2.64} 264`} strokeLinecap="round"
                  style={{ transition: 'stroke-dasharray 1s ease-out' }} />
              </svg>
              <div className="absolute inset-0 flex items-center justify-center">
                <span className="text-2xl font-bold" style={{ color: scoreColor }}>{score}</span>
              </div>
            </div>
            <p className="text-xs mt-2" style={{ color: 'var(--color-text-muted)' }}>Quality Score</p>
          </div>

          {/* Summary */}
          <div className="lg:col-span-3 glass-card p-6 flex flex-col justify-center">
            {review.summary && (
              <p className="text-base mb-5" style={{ color: 'var(--color-text-primary)', lineHeight: 1.7, fontWeight: 400 }}>{review.summary}</p>
            )}

            {/* Issue type counts */}
            <div className="flex flex-wrap gap-3 mb-5">
              {Object.entries(typeCounts).map(([type, count]) => {
                const cfg = TYPE_CONFIG[type] || TYPE_CONFIG.bug;
                return (
                  <button key={type} onClick={() => setFilterType(filterType === type ? null : type)}
                    className="flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all"
                    style={{
                      background: filterType === type ? `${cfg.color}20` : 'var(--color-bg-elevated)',
                      color: filterType === type ? cfg.color : 'var(--color-text-primary)',
                      border: `1px solid ${filterType === type ? `${cfg.color}50` : 'var(--color-border-hover)'}`,
                      boxShadow: filterType === type ? `0 0 10px ${cfg.color}20` : 'none'
                    }}>
                    <cfg.icon size={16} /> {cfg.label}: {count as number}
                  </button>
                );
              })}
            </div>

            {/* Positives */}
            {review.positives && review.positives.length > 0 && (
              <div className="space-y-2 mt-2 bg-green-950/10 p-4 rounded-xl border border-green-900/30">
                {review.positives.map((p: string, i: number) => (
                  <div key={i} className="flex items-start gap-2 text-sm font-medium" style={{ color: '#4ade80' }}>
                    <CheckCircle size={16} className="mt-0.5 shrink-0" /> {p}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Editor + Comments */}
      <div className="grid lg:grid-cols-3 gap-4">
        {/* File tabs + Monaco Editor */}
        <div className="lg:col-span-2 glass-card overflow-hidden">
          {/* File tabs */}
          <div className="flex overflow-x-auto" style={{ borderBottom: '1px solid var(--color-border)' }}>
            {review.files?.map((file, idx) => (
              <button key={file.id} onClick={() => setActiveFile(idx)}
                className="px-5 py-3 text-sm font-medium whitespace-nowrap transition-all shrink-0"
                style={{
                  background: idx === activeFile ? 'var(--color-bg-hover)' : 'transparent',
                  color: idx === activeFile ? 'var(--color-text-primary)' : 'var(--color-text-secondary)',
                  borderBottom: idx === activeFile ? '2px solid var(--color-accent-start)' : '2px solid transparent',
                }}>
                <FileCode size={16} className="inline mr-2 -mt-0.5" />
                {file.file_path.split('/').pop()}
                {file.comments && file.comments.length > 0 && (
                  <span className="ml-2 px-2 py-0.5 rounded-full text-xs font-bold"
                    style={{ background: '#ef444420', color: '#ef4444' }}>
                    {file.comments.length}
                  </span>
                )}
              </button>
            ))}
          </div>

          {/* Monaco Editor */}
          <div className="h-[500px]">
            {currentFile ? (
              <Editor
                height="100%"
                language={currentFile.language || 'javascript'}
                value={currentFile.content}
                theme="vs-dark"
                onMount={handleEditorDidMount}
                options={{
                  readOnly: true,
                  minimap: { enabled: false },
                  fontSize: 13,
                  fontFamily: "'JetBrains Mono', 'Fira Code', monospace",
                  lineNumbers: 'on',
                  scrollBeyondLastLine: false,
                  renderLineHighlight: 'none',
                  glyphMargin: true,
                  folding: true,
                  wordWrap: 'on',
                }}
              />
            ) : (
              <div className="flex items-center justify-center h-full">
                <p className="text-sm" style={{ color: 'var(--color-text-muted)' }}>No file selected</p>
              </div>
            )}
          </div>
        </div>

        {/* Comments panel */}
        <div className="glass-card p-5 overflow-y-auto max-h-[580px]">
          <h3 className="text-base font-semibold mb-5" style={{ color: 'var(--color-text-primary)' }}>
            Issues ({filteredComments.length})
          </h3>

          {filteredComments.length === 0 ? (
            <div className="text-center py-8">
              <CheckCircle size={24} className="mx-auto mb-2" style={{ color: '#22c55e' }} />
              <p className="text-sm" style={{ color: 'var(--color-text-secondary)' }}>
                {review.status === 'processing' ? 'AI is analyzing...' : 'No issues found!'}
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {filteredComments.map((comment) => {
                const typeConfig = TYPE_CONFIG[comment.type] || TYPE_CONFIG.bug;
                const severityConfig = SEVERITY_CONFIG[comment.severity] || SEVERITY_CONFIG.info;
                const isExpanded = expandedComment === comment.id;

                return (
                  <div key={comment.id}
                    className="rounded-xl overflow-hidden transition-all duration-200"
                    style={{ 
                      background: isExpanded ? 'var(--color-bg-elevated)' : 'var(--color-bg-hover)', 
                      border: `1px solid ${isExpanded ? typeConfig.color : typeConfig.color + '40'}`,
                      boxShadow: isExpanded ? `0 4px 20px ${typeConfig.color}15` : 'none'
                    }}>
                    <button onClick={() => setExpandedComment(isExpanded ? null : comment.id)}
                      className="w-full p-4 text-left">
                      <div className="flex items-start gap-3">
                        <typeConfig.icon size={18} className="mt-0.5 shrink-0" style={{ color: typeConfig.color }} />
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 mb-2">
                            <span className="text-xs font-bold px-2 py-0.5 rounded capitalize"
                              style={{ background: `${severityConfig.color}20`, color: severityConfig.color }}>
                              {comment.severity}
                            </span>
                            <span className="text-sm font-medium" style={{ color: 'var(--color-text-primary)' }}>Line {comment.line_number}</span>
                          </div>
                          <p className="text-sm" style={{ color: 'var(--color-text-primary)', lineHeight: 1.6 }}>
                            {comment.message}
                          </p>
                        </div>
                        {isExpanded ? <ChevronDown size={18} /> : <ChevronRight size={18} />}
                      </div>
                    </button>

                    {isExpanded && (
                      <div className="px-4 pb-4 space-y-3" style={{ borderTop: `1px solid ${typeConfig.color}20` }}>
                        {comment.suggestion && (
                          <div className="flex items-start gap-2 pt-3">
                            <Lightbulb size={16} className="mt-0.5 shrink-0" style={{ color: '#eab308' }} />
                            <p className="text-sm" style={{ color: 'var(--color-text-primary)', lineHeight: 1.6 }}>
                              {comment.suggestion}
                            </p>
                          </div>
                        )}
                        {comment.improved_code && (
                          <div className="relative mt-2">
                            <button
                              onClick={() => handleCopyCode(comment.improved_code ?? '', comment.id)}
                              className="absolute top-2 right-2 p-1.5 rounded-md transition-all z-10"
                              style={{ background: 'rgba(255,255,255,0.08)', color: copiedId === comment.id ? '#4ade80' : '#9ca3af' }}
                              title={copiedId === comment.id ? 'Copied!' : 'Copy code'}>
                              {copiedId === comment.id ? <Check size={14} /> : <Copy size={14} />}
                            </button>
                            <pre className="p-3 rounded-lg text-sm overflow-x-auto shadow-inner"
                              style={{ background: '#000000', color: '#4ade80', border: '1px solid #1f2937', fontFamily: 'var(--font-mono)' }}>
                              {comment.improved_code}
                            </pre>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
        </div>
      )}
    </div>
  );
}
