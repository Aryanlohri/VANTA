'use client';

import React, { useState, useRef, useEffect, forwardRef } from 'react';
import { ArrowUp, ChevronDown, Check, Sparkles } from 'lucide-react';
import { MetalFx, MetalBadge } from '@/components/ui/MetalFx';
import { cn } from '@/lib/utils';
import { AnimatePresence, m } from 'framer-motion';

// ============================================================================
// 1. LIVE MODE BADGE ("The Live Thing" from the reference photo)
// ============================================================================

export interface LiveModeBadgeProps {
  label?: string;
  badgeText?: string;
  isActive?: boolean;
  onToggle?: () => void;
  scale?: number;
  showAura?: boolean;
  className?: string;
}

export function LiveModeBadge({
  label = 'Live mode',
  badgeText = 'New',
  isActive = true,
  onToggle,
  scale = 0.95,
  showAura = true,
  className,
}: LiveModeBadgeProps) {
  const isClickable = Boolean(onToggle);

  return (
    <div
      onClick={onToggle}
      role={isClickable ? 'button' : undefined}
      tabIndex={isClickable ? 0 : undefined}
      onKeyDown={
        isClickable
          ? (e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                onToggle?.();
              }
            }
          : undefined
      }
      className={cn(
        'inline-flex items-center gap-2.5 select-none transition-all duration-200',
        isClickable && 'cursor-pointer hover:opacity-90 active:scale-[0.98]',
        className
      )}
    >
      {label && (
        <span className="text-xs sm:text-[13px] font-normal tracking-wide text-zinc-300">
          {label}
        </span>
      )}

      {/* Atmospheric glowing container for the badge */}
      <div className="relative inline-flex items-center justify-center">
        {showAura && isActive && (
          <div
            aria-hidden="true"
            className="absolute -top-1 left-1/2 -translate-x-1/2 w-14 h-9 rounded-full pointer-events-none opacity-60 blur-md transition-opacity duration-300"
            style={{
              background:
                'radial-gradient(ellipse at 50% 40%, rgba(255, 255, 255, 0.75) 0%, rgba(186, 215, 255, 0.4) 40%, transparent 75%)',
            }}
          />
        )}
        <MetalBadge scale={scale} theme="dark" textColor="#1e1e24">
          {badgeText}
        </MetalBadge>
      </div>
    </div>
  );
}

// ============================================================================
// 2. DARK PILL BUTTON ("Agent ⌵" and "Auto ⌵" from the reference photo)
// ============================================================================

export interface DarkPillOption {
  id: string;
  label: string;
  icon?: React.ComponentType<{ size?: number; className?: string }>;
  description?: string;
}

export interface DarkPillProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  label: React.ReactNode;
  icon?: React.ReactNode;
  chevron?: boolean;
  selectedOptionId?: string;
  options?: DarkPillOption[];
  onSelectOption?: (option: DarkPillOption) => void;
  isActive?: boolean;
}

export const DarkPill = forwardRef<HTMLButtonElement, DarkPillProps>(
  (
    {
      label,
      icon,
      chevron = true,
      selectedOptionId,
      options,
      onSelectOption,
      isActive,
      className,
      onClick,
      disabled,
      ...props
    },
    ref
  ) => {
    const [open, setOpen] = useState(false);
    const dropdownRef = useRef<HTMLDivElement>(null);

    // Close on click outside
    useEffect(() => {
      if (!open) return;
      function handleDocClick(e: MouseEvent) {
        if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
          setOpen(false);
        }
      }
      document.addEventListener('mousedown', handleDocClick);
      return () => document.removeEventListener('mousedown', handleDocClick);
    }, [open]);

    const hasDropdown = options && options.length > 0;

    const handleClick = (e: React.MouseEvent<HTMLButtonElement>) => {
      if (hasDropdown) {
        setOpen((prev) => !prev);
      }
      onClick?.(e);
    };

    return (
      <div className="relative inline-flex" ref={dropdownRef}>
        <button
          ref={ref}
          type="button"
          disabled={disabled}
          onClick={handleClick}
          aria-expanded={hasDropdown ? open : undefined}
          aria-haspopup={hasDropdown ? 'listbox' : undefined}
          className={cn(
            'group relative inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium transition-all duration-200 select-none outline-none',
            'bg-[#19191d] hover:bg-[#232328] active:bg-[#28282f]',
            'text-zinc-300 hover:text-white',
            'border border-white/[0.09] hover:border-white/[0.18]',
            'shadow-[0_1px_3px_rgba(0,0,0,0.4),inset_0_1px_0_rgba(255,255,255,0.06)]',
            isActive && 'border-white/30 text-white bg-[#222228]',
            disabled && 'opacity-50 cursor-not-allowed',
            className
          )}
          {...props}
        >
          {icon && <span className="shrink-0 text-zinc-400 group-hover:text-zinc-200">{icon}</span>}
          <span className="truncate">{label}</span>
          {chevron && (
            <ChevronDown
              size={12}
              className={cn(
                'shrink-0 text-zinc-400 group-hover:text-zinc-200 transition-transform duration-200',
                open && 'rotate-180 text-white'
              )}
            />
          )}
        </button>

        {/* Dropdown menu */}
        <AnimatePresence>
          {open && hasDropdown && (
            <m.div
              initial={{ opacity: 0, y: 4, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 2, scale: 0.96 }}
              transition={{ duration: 0.14, ease: 'easeOut' }}
              className="absolute left-0 top-full mt-1.5 min-w-[170px] z-50 p-1 rounded-xl bg-[#141417]/95 backdrop-blur-xl border border-white/10 shadow-2xl"
            >
              <div className="space-y-0.5" role="listbox">
                {options.map((opt) => {
                  const isSelected = selectedOptionId === opt.id;
                  const Icon = opt.icon;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      role="option"
                      aria-selected={isSelected}
                      onClick={() => {
                        onSelectOption?.(opt);
                        setOpen(false);
                      }}
                      className={cn(
                        'w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg text-xs font-medium text-left transition-colors',
                        isSelected
                          ? 'bg-white/10 text-white font-semibold'
                          : 'text-zinc-400 hover:text-zinc-100 hover:bg-white/5'
                      )}
                    >
                      <div className="flex items-center gap-2 truncate">
                        {Icon && <Icon size={13} className="shrink-0 text-zinc-400" />}
                        <span className="truncate">{opt.label}</span>
                      </div>
                      {isSelected && <Check size={12} className="shrink-0 text-zinc-200" />}
                    </button>
                  );
                })}
              </div>
            </m.div>
          )}
        </AnimatePresence>
      </div>
    );
  }
);

DarkPill.displayName = 'DarkPill';

// ============================================================================
// 3. CIRCULAR ACTION BUTTON ("( ↑ )" from the reference photo)
// ============================================================================

export interface MetalCircleButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  icon?: React.ReactNode;
  reflectionTargets?: ReadonlyArray<any>;
  preset?: 'chromatic' | 'silver' | 'gold';
  strength?: number;
  size?: number; // width/height in px, default 36
}

export const MetalCircleButton = forwardRef<HTMLButtonElement, MetalCircleButtonProps>(
  (
    {
      icon,
      reflectionTargets,
      preset = 'chromatic',
      strength = 1,
      size = 36,
      className,
      disabled,
      ...props
    },
    ref
  ) => {
    return (
      <MetalFx
        variant="circle"
        preset={preset}
        theme="dark"
        strength={strength}
        innerShadow
        reflectionTargets={reflectionTargets}
        style={{ width: size, height: size }}
        className="shrink-0 inline-flex"
      >
        <button
          ref={ref}
          type={props.type || 'button'}
          disabled={disabled}
          aria-label={props['aria-label'] || 'Submit'}
          className={cn(
            'w-full h-full rounded-full flex items-center justify-center transition-all duration-200 select-none outline-none',
            'bg-[#131316] hover:bg-[#1a1a1f] active:bg-[#0f0f11] active:scale-95',
            'text-white hover:text-white',
            'shadow-[inset_0_1px_1px_rgba(255,255,255,0.12),0_2px_6px_rgba(0,0,0,0.6)]',
            disabled && 'opacity-40 cursor-not-allowed',
            className
          )}
          {...props}
        >
          {icon || <ArrowUp size={16} strokeWidth={2.4} className="text-white" />}
        </button>
      </MetalFx>
    );
  }
);

MetalCircleButton.displayName = 'MetalCircleButton';

// ============================================================================
// 4. INTEGRATED AI COMMAND BAR (The exact upper cluster from reference photo)
// ============================================================================

export interface AiActionBarProps {
  agentLabel?: string;
  agentOptions?: DarkPillOption[];
  selectedAgentId?: string;
  onSelectAgent?: (opt: DarkPillOption) => void;
  autoLabel?: string;
  autoOptions?: DarkPillOption[];
  selectedAutoId?: string;
  onSelectAuto?: (opt: DarkPillOption) => void;
  onSubmit?: () => void;
  submitDisabled?: boolean;
  submitLoading?: boolean;
  submitTooltip?: string;
  className?: string;
  extraLeading?: React.ReactNode;
}

export function AiActionBar({
  agentLabel = 'Agent',
  agentOptions,
  selectedAgentId,
  onSelectAgent,
  autoLabel = 'Auto',
  autoOptions,
  selectedAutoId,
  onSelectAuto,
  onSubmit,
  submitDisabled = false,
  submitLoading = false,
  submitTooltip = 'Send to AI',
  className,
  extraLeading,
}: AiActionBarProps) {
  // Proximity reflection: The auto pill receives reflection from the adjacent circular button!
  const autoPillRef = useRef<HTMLButtonElement>(null);

  return (
    <div className={cn('inline-flex items-center gap-2 select-none', className)}>
      {extraLeading}

      {/* Pill 1: Agent ⌵ */}
      <DarkPill
        label={agentLabel}
        options={agentOptions}
        selectedOptionId={selectedAgentId}
        onSelectOption={onSelectAgent}
      />

      {/* Pill 2: Auto ⌵ (Catches reflection from the circle button!) */}
      <DarkPill
        ref={autoPillRef}
        label={autoLabel}
        options={autoOptions}
        selectedOptionId={selectedAutoId}
        onSelectOption={onSelectAuto}
      />

      {/* Circular Button: ( ↑ ) with chromatic liquid ring */}
      <MetalCircleButton
        type="button"
        title={submitTooltip}
        aria-label={submitTooltip}
        disabled={submitDisabled || submitLoading}
        onClick={onSubmit}
        reflectionTargets={[autoPillRef]}
      />
    </div>
  );
}
