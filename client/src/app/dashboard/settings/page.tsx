'use client';

import { useState } from 'react';
import { ThinkingOrb } from 'thinking-orbs';
import {
  Save,
  Bot,
  Shield,
  Zap,
  Sliders,
  Check,
  FileCode,
  GitBranch,
  Bell,
  GitCommit,
  GitPullRequest,
  MessageSquareCode,
  Filter,
  LayoutGrid,
  Hash,
  Sparkles,
} from 'lucide-react';
import { PageHeader } from '@/components/ui/PageHeader';
import { GlowCard } from '@/components/dashboard/GlowCard';
import { NewReviewButton } from '@/components/ui/NewReviewButton';
import { authApi } from '@/lib/api';
import { useAuthStore } from '@/lib/auth';
import { toast } from '@/lib/toast';
import { cn } from '@/lib/utils';

type SettingsTab = 'ai' | 'automation' | 'preferences';
type ReviewModeId = 'standard' | 'security' | 'performance' | 'style';

interface SettingsFormState {
  reviewMode: ReviewModeId;
  customInstructions: string;
  ignoredPaths: string;
  autoCommitReview: boolean;
  autoReviewPRs: boolean;
  autoPostPrComments: boolean;
  respectIgnorePaths: boolean;
  emailNotifications: boolean;
  showLineNumbers: boolean;
  compactView: boolean;
}

const DEFAULT_SETTINGS: SettingsFormState = {
  reviewMode: 'standard',
  customInstructions: '',
  ignoredPaths: 'node_modules/, dist/, *.min.js, package-lock.json',
  autoCommitReview: false,
  autoReviewPRs: true,
  autoPostPrComments: false,
  respectIgnorePaths: true,
  emailNotifications: true,
  showLineNumbers: true,
  compactView: false,
};

function mergeUserSettings(raw?: Record<string, unknown>): SettingsFormState {
  const mode = raw?.reviewMode ?? raw?.defaultMode;
  const validMode: ReviewModeId =
    mode === 'security' || mode === 'performance' || mode === 'style' ? mode : 'standard';

  return {
    reviewMode: validMode,
    customInstructions:
      typeof raw?.customInstructions === 'string' ? raw.customInstructions : DEFAULT_SETTINGS.customInstructions,
    ignoredPaths:
      typeof raw?.ignoredPaths === 'string' ? raw.ignoredPaths : DEFAULT_SETTINGS.ignoredPaths,
    autoCommitReview: raw?.autoCommitReview === true,
    autoReviewPRs: raw?.autoReviewPRs !== false,
    autoPostPrComments: raw?.autoPostPrComments === true,
    respectIgnorePaths: raw?.respectIgnorePaths !== false,
    emailNotifications: raw?.emailNotifications !== false,
    showLineNumbers: raw?.showLineNumbers !== false,
    compactView: raw?.compactView === true,
  };
}

interface ToggleRowProps {
  icon: React.ComponentType<{ size?: number; className?: string }>;
  title: string;
  description: string;
  badge?: string;
  checked: boolean;
  onChange: (next: boolean) => void;
}

function MetalToggleRow({
  icon: Icon,
  title,
  description,
  badge,
  checked,
  onChange,
}: ToggleRowProps) {
  return (
    <div
      onClick={() => onChange(!checked)}
      role="switch"
      aria-checked={checked}
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onChange(!checked);
        }
      }}
      className={cn(
        'group flex items-center justify-between gap-4 p-4 rounded-xl border transition-all cursor-pointer select-none',
        checked
          ? 'bg-white/[0.035] border-white/25 shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]'
          : 'bg-[#08080a] border-[var(--color-border)] hover:border-white/15 hover:bg-white/[0.015]'
      )}
    >
      <div className="flex items-start gap-3.5 min-w-0">
        <div
          className={cn(
            'w-9 h-9 rounded-lg flex items-center justify-center shrink-0 border transition-colors mt-0.5',
            checked
              ? 'bg-white/10 border-white/25 text-[#f4f4f6]'
              : 'bg-white/[0.03] border-[var(--color-border)] text-[#6b6b73] group-hover:text-[#a1a1aa]'
          )}
        >
          <Icon size={16} />
        </div>
        <div className="min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <h4 className="text-sm font-medium text-[#e8e8e8]">{title}</h4>
            {badge && (
              <span
                className={cn(
                  'px-2 py-0.5 rounded-full text-[10px] uppercase tracking-[0.12em] font-medium border',
                  checked
                    ? 'bg-white/10 text-[#e8e8e8] border-white/25'
                    : 'bg-white/[0.02] text-[#7a7a85] border-[var(--color-border)]'
                )}
              >
                {badge}
              </span>
            )}
          </div>
          <p className="text-xs text-[#898989] mt-1 leading-relaxed">{description}</p>
        </div>
      </div>

      {/* Obsidian-Titanium Switch */}
      <button
        type="button"
        aria-label={title}
        onClick={(e) => {
          e.stopPropagation();
          onChange(!checked);
        }}
        className={cn(
          'relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border transition-all duration-200',
          checked
            ? 'bg-gradient-to-b from-[#e4e4e7] to-[#a1a1aa] border-white/70 shadow-[0_0_12px_rgba(255,255,255,0.18)]'
            : 'bg-[#121216] border-[var(--color-border)] hover:border-white/20'
        )}
      >
        <span
          className={cn(
            'inline-block h-4 w-4 rounded-full transition-transform duration-200 shadow-sm',
            checked ? 'translate-x-6 bg-[#09090b]' : 'translate-x-1 bg-[#6b6b75]'
          )}
        />
      </button>
    </div>
  );
}

export default function SettingsPage() {
  const { user } = useAuthStore();
  const [activeTab, setActiveTab] = useState<SettingsTab>('ai');
  const [saving, setSaving] = useState(false);
  const [reauthing, setReauthing] = useState(false);
  const [draftSettings, setDraftSettings] = useState<SettingsFormState | null>(null);

  const serverSettings = mergeUserSettings(user?.settings as Record<string, unknown> | undefined);
  const settings = draftSettings ?? serverSettings;
  const setSettings = (updater: (prev: SettingsFormState) => SettingsFormState) => {
    setDraftSettings((prev) => updater(prev ?? serverSettings));
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const response = await authApi.updateSettings(settings);
      const saved = mergeUserSettings(response.data?.data ?? settings);
      setDraftSettings(null);
      if (user) {
        useAuthStore.setState({ user: { ...user, settings: saved } });
      }
      toast.notify('Settings saved successfully');
    } catch {
      toast.notify('Failed to save settings');
    } finally {
      setSaving(false);
    }
  };

  const handleReauthenticate = async () => {
    setReauthing(true);
    try {
      const res = await authApi.getLoginUrl();
      window.location.href = res.data.data.url;
    } catch {
      toast.notify('Unable to reach GitHub OAuth right now');
      setReauthing(false);
    }
  };

  const tabs: Array<{ id: SettingsTab; label: string; icon: React.ComponentType<{ size?: number }> }> = [
    { id: 'ai', label: 'AI & Prompts', icon: Bot },
    { id: 'automation', label: 'Optional Toggles', icon: Sliders },
    { id: 'preferences', label: 'Preferences', icon: Sparkles },
  ];

  const reviewModes: Array<{
    id: ReviewModeId;
    icon: React.ComponentType<{ size?: number; className?: string }>;
    title: string;
    desc: string;
  }> = [
    {
      id: 'standard',
      icon: Check,
      title: 'Standard',
      desc: 'Balanced reviews covering correctness, security, performance, and clarity.',
    },
    {
      id: 'security',
      icon: Shield,
      title: 'Security Audit',
      desc: 'Strict focus on injection, auth/IDOR flaws, secrets, and unsafe data flow.',
    },
    {
      id: 'performance',
      icon: Zap,
      title: 'Performance',
      desc: 'Targets Big-O complexity, N+1 queries, memory leaks, and async bottlenecks.',
    },
    {
      id: 'style',
      icon: FileCode,
      title: 'Style & Design',
      desc: 'Enforces modularity, clean naming, early returns, and idiomatic patterns.',
    },
  ];

  return (
    <div className="max-w-4xl pb-20">
      <PageHeader
        title="Settings"
        subtitle="Configure AI behavior, optional webhook triggers, and workspace preferences."
      />

      {/* Segmented Monochrome Tab Bar */}
      <div className="inline-flex p-1 rounded-xl border border-[var(--color-border)] bg-[#08080a] mb-8 overflow-x-auto max-w-full">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={cn(
                'flex items-center gap-2 px-4 py-2 rounded-lg text-xs uppercase tracking-[0.14em] font-medium transition-all whitespace-nowrap',
                active
                  ? 'bg-white/10 text-[#f4f4f6] border border-white/15 shadow-[inset_0_1px_0_rgba(255,255,255,0.12)]'
                  : 'text-[#7a7a85] hover:text-[#d4d4d8] border border-transparent'
              )}
            >
              <Icon size={14} />
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Tab 1: AI & Prompts */}
      {activeTab === 'ai' && (
        <div className="space-y-8 animate-fade-in">
          <section>
            <h3 className="text-sm uppercase tracking-[0.14em] text-[#a1a1aa] font-medium mb-4">
              Default Review Focus
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              {reviewModes.map((mode) => {
                const selected = settings.reviewMode === mode.id;
                return (
                  <button
                    key={mode.id}
                    type="button"
                    onClick={() => setSettings((s) => ({ ...s, reviewMode: mode.id }))}
                    className={cn(
                      'flex flex-col text-left p-4 rounded-xl border transition-all',
                      selected
                        ? 'border-white/40 bg-white/[0.06] shadow-[inset_0_1px_0_rgba(255,255,255,0.12)]'
                        : 'border-[var(--color-border)] bg-[#0A0A0A] hover:bg-white/[0.03] hover:border-white/20'
                    )}
                  >
                    <div className="flex items-center justify-between w-full mb-2">
                      <div className="flex items-center gap-2">
                        <mode.icon size={15} className={selected ? 'text-[#f4f4f6]' : 'text-[#898989]'} />
                        <span className="font-semibold text-[#e8e8e8] tracking-[0.1em] uppercase text-xs">
                          {mode.title}
                        </span>
                      </div>
                      {selected && (
                        <span className="w-2 h-2 rounded-full bg-[#e4e4e7] shadow-[0_0_8px_rgba(255,255,255,0.5)]" />
                      )}
                    </div>
                    <p className="text-xs text-[#898989] leading-relaxed">{mode.desc}</p>
                  </button>
                );
              })}
            </div>
          </section>

          <section>
            <h3 className="text-sm uppercase tracking-[0.14em] text-[#a1a1aa] font-medium mb-4">
              Custom Instructions
            </h3>
            <GlowCard className="overflow-hidden border border-[var(--color-border)] bg-[#0A0A0A]">
              <div className="p-4 border-b border-[var(--color-border)] bg-[#101013]">
                <label className="block text-sm font-medium text-[#e8e8e8]">Repository Guidelines</label>
                <p className="text-xs text-[#898989] mt-1">
                  Appended inside VANTA&apos;s sandboxed context block for automated and manual reviews.
                </p>
              </div>
              <textarea
                value={settings.customInstructions}
                onChange={(e) => setSettings((s) => ({ ...s, customInstructions: e.target.value }))}
                maxLength={2000}
                placeholder="e.g. Enforce strict TypeScript types, flag unawaited promises, and prefer early returns."
                className="w-full bg-transparent p-4 min-h-[120px] text-sm text-[#e8e8e8] placeholder-[#616161] focus:outline-none resize-none font-mono"
              />
            </GlowCard>
          </section>

          <section>
            <h3 className="text-sm uppercase tracking-[0.14em] text-[#a1a1aa] font-medium mb-4">
              Ignore Rules
            </h3>
            <GlowCard className="p-4 flex gap-4 border border-[var(--color-border)] bg-[#0A0A0A]">
              <div className="pt-1">
                <FileCode size={18} className="text-[#898989]" />
              </div>
              <div className="flex-1">
                <label className="block text-sm font-medium text-[#e8e8e8] mb-1">Global .vantaignore</label>
                <p className="text-xs text-[#898989] mb-3">
                  Comma-separated folder or extension patterns skipped by automated reviews.
                </p>
                <input
                  type="text"
                  value={settings.ignoredPaths}
                  onChange={(e) => setSettings((s) => ({ ...s, ignoredPaths: e.target.value }))}
                  className="w-full bg-[#121216] border border-[var(--color-border)] rounded-lg px-3 py-2 text-sm text-[#e8e8e8] font-mono focus:outline-none focus:border-white/30"
                />
              </div>
            </GlowCard>
          </section>
        </div>
      )}

      {/* Tab 2: Optional Automation Toggles */}
      {activeTab === 'automation' && (
        <div className="space-y-6 animate-fade-in">
          <GlowCard className="p-6 border border-[var(--color-border)] bg-[#0A0A0A]/90">
            <div className="flex items-center justify-between gap-4 pb-5 mb-5 border-b border-[var(--color-border)]">
              <div>
                <h3 className="text-base font-semibold text-[#e8e8e8]">Optional Review Automations</h3>
                <p className="text-xs text-[#898989] mt-1">
                  Control when VANTA runs automatically via GitHub webhooks. Commit reviews are disabled by default to preserve your quota.
                </p>
              </div>
            </div>

            <div className="space-y-3">
              <MetalToggleRow
                icon={GitCommit}
                title="Commit Reviews on Push"
                badge={settings.autoCommitReview ? 'Enabled' : 'Optional · Off by default'}
                description="Automatically review individual git push commits on connected branches. Leave off if you only want Pull Request and manual reviews."
                checked={settings.autoCommitReview}
                onChange={(val) => setSettings((s) => ({ ...s, autoCommitReview: val }))}
              />

              <MetalToggleRow
                icon={GitPullRequest}
                title="Pull Request Auto-Reviews"
                badge="Webhook"
                description="Automatically trigger a VANTA analysis whenever a Pull Request is opened or updated on GitHub."
                checked={settings.autoReviewPRs}
                onChange={(val) => setSettings((s) => ({ ...s, autoReviewPRs: val }))}
              />

              <MetalToggleRow
                icon={MessageSquareCode}
                title="PR Inline Annotation Ready"
                badge="Optional"
                description="Prepare line-level diff annotations cleanly formatted for one-click GitHub PR review publishing."
                checked={settings.autoPostPrComments}
                onChange={(val) => setSettings((s) => ({ ...s, autoPostPrComments: val }))}
              />

              <MetalToggleRow
                icon={Filter}
                title="Enforce Global .vantaignore"
                badge="Filter"
                description="Skip generated files, build directories, and lockfiles matching your ignore rules during webhook events."
                checked={settings.respectIgnorePaths}
                onChange={(val) => setSettings((s) => ({ ...s, respectIgnorePaths: val }))}
              />
            </div>
          </GlowCard>
        </div>
      )}

      {/* Tab 3: Preferences */}
      {activeTab === 'preferences' && (
        <div className="space-y-8 animate-fade-in">
          <section>
            <h3 className="text-sm uppercase tracking-[0.14em] text-[#a1a1aa] font-medium mb-4">
              Connected Account
            </h3>
            <GlowCard className="p-5 border border-[var(--color-border)] bg-[#0A0A0A]">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-center gap-4">
                  <div className="w-10 h-10 rounded-full bg-white/5 flex items-center justify-center border border-[var(--color-border)]">
                    <GitBranch size={18} className="text-[#e8e8e8]" />
                  </div>
                  <div>
                    <h4 className="text-sm font-medium text-[#e8e8e8]">GitHub OAuth</h4>
                    <p className="text-xs text-[#898989] mt-0.5">
                      Signed in as <span className="text-[#d4d4d8]">@{user?.username || 'developer'}</span>
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleReauthenticate}
                  disabled={reauthing}
                  className="btn-metal px-4 py-2 rounded-lg text-xs font-medium uppercase tracking-wider disabled:opacity-50 inline-flex items-center justify-center gap-2"
                >
                  {reauthing ? <ThinkingOrb state="connecting" size={20} theme="dark" /> : null}
                  {reauthing ? 'Connecting...' : 'Re-authenticate'}
                </button>
              </div>
            </GlowCard>
          </section>

          <section>
            <h3 className="text-sm uppercase tracking-[0.14em] text-[#a1a1aa] font-medium mb-4">
              Display & Alerts
            </h3>
            <div className="space-y-3">
              <MetalToggleRow
                icon={Bell}
                title="Critical Review Alerts"
                description="Highlight reviews containing critical security vulnerabilities or failed runs."
                checked={settings.emailNotifications}
                onChange={(val) => setSettings((s) => ({ ...s, emailNotifications: val }))}
              />

              <MetalToggleRow
                icon={Hash}
                title="Show Source Line Numbers"
                description="Display exact L-line anchors beside review findings and suggested patches."
                checked={settings.showLineNumbers}
                onChange={(val) => setSettings((s) => ({ ...s, showLineNumbers: val }))}
              />

              <MetalToggleRow
                icon={LayoutGrid}
                title="Compact Review Cards"
                badge="Optional"
                description="Use tighter vertical density on repository and review lists."
                checked={settings.compactView}
                onChange={(val) => setSettings((s) => ({ ...s, compactView: val }))}
              />
            </div>
          </section>
        </div>
      )}

      {/* Persistent Save Footer */}
      <div className="pt-8 mt-8 border-t border-[var(--color-border)] flex items-center justify-between gap-4">
        <p className="text-xs text-[#6b6b75]">
          Changes apply immediately to future manual and GitHub webhook reviews.
        </p>
        <NewReviewButton
          onClick={handleSave}
          loading={saving}
          disabled={saving}
          animated
          size="large"
          icon={saving ? <ThinkingOrb state="composing" size={20} theme="dark" /> : <Save size={15} />}
          label={saving ? 'Saving...' : 'Save Settings'}
        />
      </div>
    </div>
  );
}
