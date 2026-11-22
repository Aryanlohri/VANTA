'use client';

import { useEffect, useState, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { FileCode, FolderOpen, ChevronRight, Send, ArrowLeft, ArrowUp, Sparkles, Bot, Cpu } from 'lucide-react';
import { ThinkingOrb } from 'thinking-orbs';
import { MetalFx } from '@/components/ui/MetalFx';
import { AuraBadge, DarkPill, MetalCircleButton } from '@/components/ui/VibeButtons';
import Link from 'next/link';
import { repoApi, reviewApi } from '@/lib/api';
import { useAuthStore } from '@/lib/auth';
import { FileTree } from '@/components/FileTree';

export default function NewReviewPage() {
  const router = useRouter();
  const [repos, setRepos] = useState<any[]>([]);
  const [selectedRepo, setSelectedRepo] = useState<any>(null);
  const [files, setFiles] = useState<any[]>([]);
  const [selectedFiles, setSelectedFiles] = useState<string[]>([]);
  const [fileContents, setFileContents] = useState<Record<string, { content: string; language: string | null }>>({});
  const [title, setTitle] = useState('');
  const { user } = useAuthStore();
  const [mode, setMode] = useState((user as any)?.settings?.reviewMode || 'standard');
  const [loading, setLoading] = useState(true);
  const [loadingFiles, setLoadingFiles] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [step, setStep] = useState(1);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const autoPillRef = useRef<HTMLButtonElement>(null);
  const [scanType, setScanType] = useState('auto');

  const MODE_OPTIONS = [
    { id: 'standard', label: 'Standard Review' },
    { id: 'security', label: 'Strict Security Audit' },
    { id: 'performance', label: 'Performance Optimization' },
    { id: 'style', label: 'Style Enforcer' },
  ];

  const SCAN_OPTIONS = [
    { id: 'auto', label: 'Auto' },
    { id: 'deep', label: 'Deep Reasoning' },
    { id: 'quick', label: 'Fast Lint' },
  ];

  const currentModeOption = MODE_OPTIONS.find((m) => m.id === mode) || MODE_OPTIONS[0];
  const currentScanOption = SCAN_OPTIONS.find((s) => s.id === scanType) || SCAN_OPTIONS[0];

  useEffect(() => {
    async function load() {
      try {
        const res = await repoApi.listConnected();
        setRepos(res.data.data || []);
      } catch { /* */ }
      setLoading(false);
    }
    load();
  }, []);

  async function selectRepo(repo: any) {
    setSelectedRepo(repo);
    setLoadingFiles(true);
    setStep(2);
    try {
      const res = await repoApi.listFiles(repo.id);
      const codeFiles = (res.data.data || []).filter((f: any) =>
        f.type === 'file' && /\.(js|jsx|ts|tsx|py|java|go|rs|c|cpp|rb|php|swift|kt)$/i.test(f.path)
      );
      setFiles(codeFiles);
    } catch (error) {
      console.error('Failed to load files:', error);
    }
    setLoadingFiles(false);
  }

  async function toggleFile(path: string) {
    if (selectedFiles.includes(path)) {
      setSelectedFiles((prev) => prev.filter((f) => f !== path));
      return;
    }

    if (selectedFiles.length >= 20) return; // Max files

    setSelectedFiles((prev) => [...prev, path]);

    // Fetch content if not cached
    if (!fileContents[path]) {
      try {
        const res = await repoApi.getFileContent(selectedRepo.id, path);
        setFileContents((prev) => ({
          ...prev,
          [path]: { content: res.data.data.content, language: res.data.data.language },
        }));
      } catch (error) {
        console.error('Failed to fetch file:', error);
      }
    }
  }

  async function submitReview() {
    if (!selectedRepo || selectedFiles.length === 0 || !title) return;

    setSubmitting(true);
    try {
      const reviewFiles = selectedFiles
        .filter((path) => fileContents[path])
        .map((path) => ({
          path,
          content: fileContents[path].content,
          language: fileContents[path].language,
        }));

      const res = await reviewApi.create({
        repo_id: selectedRepo.id,
        title,
        mode,
        files: reviewFiles,
      });

      router.push(`/dashboard/reviews/${res.data.data.id}`);
    } catch (error: any) {
      const status = error?.response?.status;
      const msg =
        status === 429
          ? error?.response?.data?.error?.message || 'You have reached your review quota for this billing period. Upgrade your plan to continue.'
          : 'Failed to submit review. Please try again.';
      setSubmitError(msg);
      setSubmitting(false);
    }
  }

  return (
    <div>
      <Link href="/dashboard/reviews" className="inline-flex items-center gap-2 text-sm mb-6 transition-colors"
        style={{ color: 'var(--color-text-secondary)' }}>
        <ArrowLeft size={14} /> Back to Reviews
      </Link>

      <h1 className="text-2xl font-bold mb-1" style={{ color: 'var(--color-text-primary)' }}>New Review</h1>
      <p className="text-sm mb-8" style={{ color: 'var(--color-text-secondary)' }}>
        Select a repository, choose files, and submit for AI review.
      </p>

      {/* Steps indicator */}
      <div className="flex items-center gap-3 mb-8">
        {[
          { num: 1, label: 'Select Repo' },
          { num: 2, label: 'Choose Files' },
          { num: 3, label: 'Submit' },
        ].map((s, i) => (
          <div key={s.num} className="flex items-center gap-3">
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold"
                style={{
                  background: step >= s.num ? 'linear-gradient(135deg, var(--color-accent-start), var(--color-accent-end))' : 'var(--color-bg-hover)',
                  color: step >= s.num ? 'white' : 'var(--color-text-muted)',
                }}>
                {s.num}
              </div>
              <span className="text-xs font-medium" style={{ color: step >= s.num ? 'var(--color-text-primary)' : 'var(--color-text-muted)' }}>
                {s.label}
              </span>
            </div>
            {i < 2 && <ChevronRight size={14} style={{ color: 'var(--color-text-muted)' }} />}
          </div>
        ))}
      </div>

      {/* Step 1: Select repo */}
      {step === 1 && (
        <div className="grid md:grid-cols-2 gap-3 stagger">
          {loading ? (
            [1,2,3,4].map((i) => <div key={i} className="skeleton h-20" />)
          ) : repos.length === 0 ? (
            <div className="col-span-2 glass-card p-8 text-center">
              <p className="text-sm" style={{ color: 'var(--color-text-secondary)' }}>
                No connected repos. <Link href="/dashboard/repositories" className="underline" style={{ color: 'var(--color-accent-start)' }}>Connect one first</Link>.
              </p>
            </div>
          ) : repos.map((repo) => (
            <button key={repo.id} onClick={() => selectRepo(repo)}
              className="glass-card p-4 text-left transition-all duration-200 hover:scale-[1.02] hover:border-[var(--color-border-hover)]">
              <p className="text-sm font-semibold" style={{ color: 'var(--color-text-primary)' }}>{repo.full_name}</p>
              <p className="text-xs mt-1" style={{ color: 'var(--color-text-muted)' }}>{repo.language || 'Unknown'} · {repo.default_branch}</p>
            </button>
          ))}
        </div>
      )}

      {/* Step 2: Choose files */}
      {step === 2 && (
        <div>
          <div className="glass-card p-4 mb-4">
            <p className="text-sm font-medium" style={{ color: 'var(--color-text-primary)' }}>
              Repo: <span className="gradient-text">{selectedRepo?.full_name}</span>
            </p>
          </div>

          <div className="glass-card p-4 max-h-96 overflow-y-auto">
            {loadingFiles ? (
              <div className="flex items-center justify-center py-8">
                <ThinkingOrb state="searching" size={64} theme="dark" />
                <span className="ml-2 text-sm" style={{ color: 'var(--color-text-secondary)' }}>Loading files...</span>
              </div>
            ) : files.length === 0 ? (
              <p className="text-center py-8 text-sm" style={{ color: 'var(--color-text-muted)' }}>No reviewable code files found</p>
            ) : (
              <FileTree 
                files={files} 
                selectedFiles={selectedFiles} 
                onToggleFile={toggleFile} 
              />
            )}
          </div>

          <div className="flex justify-between mt-4">
            <button onClick={() => setStep(1)} className="px-4 py-2 rounded-lg text-sm"
              style={{ background: 'var(--color-bg-hover)', color: 'var(--color-text-secondary)' }}>
              Back
            </button>
            <button onClick={() => setStep(3)} disabled={selectedFiles.length === 0}
              className="px-6 py-2 rounded-lg text-sm font-medium transition-all disabled:opacity-50"
              style={{ background: 'linear-gradient(135deg, var(--color-accent-start), var(--color-accent-end))', color: 'white' }}>
              Next: {selectedFiles.length} files selected
            </button>
          </div>
        </div>
      )}

      {/* Step 3: Submit */}
      {step === 3 && (
        <div className="max-w-lg">
          <div className="glass-card p-6 space-y-4">
            <div>
              <label className="text-xs font-medium mb-1.5 block" style={{ color: 'var(--color-text-secondary)' }}>Review Title</label>
              <input value={title} onChange={(e) => setTitle(e.target.value)}
                placeholder={`Review of ${selectedRepo?.name}`}
                className="w-full px-4 py-2.5 rounded-lg text-sm outline-none"
                style={{ background: 'var(--color-bg-input)', color: 'var(--color-text-primary)', border: '1px solid var(--color-border)' }}
              />
            </div>

            {/* AI Prompt / Agent Controls - Vibe of reference photo */}
            <div>
              <label className="text-xs font-medium mb-2 block" style={{ color: 'var(--color-text-secondary)' }}>Review Mode & Execution</label>
              <div className="p-3.5 rounded-2xl bg-[#0c0c0e] border border-white/[0.08] flex flex-wrap items-center justify-between gap-3 shadow-inner">
                <div className="flex items-center gap-2">
                  <DarkPill
                    label={`Agent: ${currentModeOption.label.replace(' Review', '')}`}
                    options={MODE_OPTIONS}
                    selectedOptionId={mode}
                    onSelectOption={(opt) => setMode(opt.id)}
                  />
                  <DarkPill
                    ref={autoPillRef}
                    label={currentScanOption.label}
                    options={SCAN_OPTIONS}
                    selectedOptionId={scanType}
                    onSelectOption={(opt) => setScanType(opt.id)}
                  />
                </div>

                <div className="flex items-center gap-2">
                  <span className="text-[11px] text-zinc-500 hidden sm:inline">Launch</span>
                  <MetalCircleButton
                    title="Launch AI Review (↑)"
                    aria-label="Launch AI Review"
                    disabled={!title || submitting}
                    onClick={submitReview}
                    reflectionTargets={[autoPillRef]}
                    icon={submitting ? <ThinkingOrb state="working" size={20} theme="dark" /> : <ArrowUp size={16} strokeWidth={2.4} />}
                  />
                </div>
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-2">
                <p className="text-xs font-medium" style={{ color: 'var(--color-text-secondary)' }}>Files to review</p>
                <AuraBadge scale={0.8}>{`${selectedFiles.length} files`}</AuraBadge>
              </div>
              <div className="space-y-1">
                {selectedFiles.map((path) => (
                  <div key={path} className="flex items-center gap-2 text-xs px-3 py-1.5 rounded-lg"
                    style={{ background: 'var(--color-bg-hover)', color: 'var(--color-text-secondary)' }}>
                    <FileCode size={12} /> {path}
                  </div>
                ))}
              </div>
            </div>

            <div className="flex gap-3 pt-2">
              <button onClick={() => setStep(2)} className="px-4 py-2.5 rounded-xl text-xs font-medium uppercase tracking-wider transition-all"
                style={{ background: 'var(--color-bg-hover)', color: 'var(--color-text-secondary)', border: '1px solid var(--color-border)' }}>
                Back
              </button>
              <button onClick={submitReview} disabled={!title || submitting}
                className="flex-1 btn-metal flex items-center justify-center gap-2 py-2.5 rounded-xl text-xs font-medium uppercase tracking-wider transition-all disabled:opacity-50">
                {submitting ? <ThinkingOrb state="working" size={20} theme="dark" /> : <Send size={15} />}
                {submitting ? 'Submitting...' : 'Submit for AI Review'}
              </button>
            </div>

            {submitError && (
              <div className="mt-2 px-4 py-3 rounded-xl text-sm"
                style={{ background: 'rgba(239,68,68,0.08)', border: '1px solid rgba(239,68,68,0.25)', color: '#f87171' }}>
                {submitError}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
