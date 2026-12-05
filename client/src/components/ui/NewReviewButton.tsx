'use client';

import Link from 'next/link';
import React, { useEffect, useRef, useState } from 'react';
import { isMetalFxSupported } from 'metal-fx';
import { MetalFx, useMetalBend } from '@/components/ui/MetalFx';
import { Plus } from 'lucide-react';
import { cn } from '@/lib/utils';
import styles from './NewReviewButton.module.css';

type SharedProps = {
  label?: React.ReactNode;
  icon?: React.ReactNode;
  size?: 'small' | 'medium' | 'large';
  width?: 'auto' | 'full';
  align?: 'center' | 'start';
  animated?: boolean;
  loading?: boolean;
  disabled?: boolean;
  className?: string;
  title?: string;
  'aria-label'?: string;
  onMouseEnter?: React.MouseEventHandler<HTMLButtonElement | HTMLAnchorElement>;
};

type LinkProps = SharedProps & {
  href: string;
  onClick?: React.MouseEventHandler<HTMLAnchorElement>;
};

type ButtonProps = SharedProps & {
  href?: undefined;
  onClick?: React.MouseEventHandler<HTMLButtonElement>;
  type?: React.ButtonHTMLAttributes<HTMLButtonElement>['type'];
};

export type NewReviewButtonProps = LinkProps | ButtonProps;

function AnimatedSurface({
  children,
  paused,
  fullWidth,
}: {
  children: React.ReactElement;
  paused: boolean;
  fullWidth: boolean;
}) {
  const fxRef = useRef<HTMLDivElement>(null);
  useMetalBend(fxRef);

  return (
    <MetalFx
      ref={fxRef}
      preset="silver"
      theme="dark"
      variant="button"
      strength={0.85}
      glowGain={0.35}
      innerShadow
      normalizeHostStyles={false}
      paused={paused}
      className={fullWidth ? styles.fullWidth : undefined}
    >
      {children}
    </MetalFx>
  );
}

export function NewReviewButton({
  href,
  onClick,
  label = 'New Review',
  icon = <Plus size={14} strokeWidth={1.8} />,
  size = 'medium',
  width = 'auto',
  align = 'center',
  animated = false,
  loading = false,
  disabled = false,
  className,
  title,
  'aria-label': ariaLabelProp,
  onMouseEnter,
  ...buttonProps
}: NewReviewButtonProps) {
  const hostRef = useRef<HTMLSpanElement>(null);
  const [fxAvailable, setFxAvailable] = useState(false);
  const [inView, setInView] = useState(false);
  const [tabVisible, setTabVisible] = useState(true);
  const unavailable = disabled || loading;
  const ariaLabel = ariaLabelProp ?? (typeof label === 'string' ? label : 'New Review');

  useEffect(() => {
    if (!animated) return;

    const motionPreference = window.matchMedia('(prefers-reduced-motion: reduce)');
    const updateFxAvailability = () => {
      setFxAvailable(isMetalFxSupported() && !motionPreference.matches);
    };
    updateFxAvailability();
    motionPreference.addEventListener('change', updateFxAvailability);

    const host = hostRef.current;
    let observer: IntersectionObserver | undefined;
    if (host && typeof IntersectionObserver !== 'undefined') {
      observer = new IntersectionObserver(([entry]) => setInView(entry.isIntersecting));
      observer.observe(host);
    } else {
      setInView(true);
    }

    const updateTabVisibility = () => setTabVisible(document.visibilityState === 'visible');
    updateTabVisibility();
    document.addEventListener('visibilitychange', updateTabVisibility);

    return () => {
      motionPreference.removeEventListener('change', updateFxAvailability);
      observer?.disconnect();
      document.removeEventListener('visibilitychange', updateTabVisibility);
    };
  }, [animated]);

  const hasLabel = label !== null && label !== undefined && label !== false;
  const buttonClassName = cn(
    'btn-get-started',
    styles.button,
    size === 'small' && styles.small,
    size === 'large' && styles.large,
    !hasLabel && styles.iconOnly,
    width === 'full' && styles.fullWidth,
    align === 'start' && styles.alignStart,
    animated && fxAvailable && styles.animated,
    className
  );
  const buttonContents = (
    <>
      {icon && <span className={styles.icon} aria-hidden="true">{icon}</span>}
      {hasLabel && <span>{label}</span>}
    </>
  );

  let control: React.ReactElement;
  if (href) {
    const onLinkClick: React.MouseEventHandler<HTMLAnchorElement> = (event) => {
      if (unavailable) {
        event.preventDefault();
        return;
      }
      onClick?.(event);
    };
    control = (
      <Link
        href={href}
        onClick={onLinkClick}
        onMouseEnter={onMouseEnter as React.MouseEventHandler<HTMLAnchorElement> | undefined}
        aria-label={ariaLabel}
        aria-disabled={unavailable || undefined}
        aria-busy={loading || undefined}
        tabIndex={unavailable ? -1 : undefined}
        title={title}
        className={buttonClassName}
      >
        {buttonContents}
      </Link>
    );
  } else {
    const { type = 'button' } = buttonProps as ButtonProps;
    control = (
      <button
        {...buttonProps}
        type={type}
        onClick={onClick as React.MouseEventHandler<HTMLButtonElement> | undefined}
        onMouseEnter={onMouseEnter as React.MouseEventHandler<HTMLButtonElement> | undefined}
        disabled={unavailable}
        aria-label={ariaLabel}
        aria-busy={loading || undefined}
        title={title}
        className={buttonClassName}
      >
        {buttonContents}
      </button>
    );
  }

  return (
    <span
      ref={hostRef}
      className={cn(styles.frame, width === 'full' && styles.fullWidth)}
    >
      {animated && fxAvailable ? (
        <AnimatedSurface paused={!inView || !tabVisible} fullWidth={width === 'full'}>
          {control}
        </AnimatedSurface>
      ) : control}
    </span>
  );
}
