'use client';

import { useId, useState, useEffect, useRef, useSyncExternalStore } from 'react';
import { VANTA_BRAND } from '@/lib/brand';

interface VantaMarkProps {
  size?: number;
  className?: string;
}

function subscribeReducedMotion(callback: () => void) {
  const mediaQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  mediaQuery.addEventListener('change', callback);
  return () => mediaQuery.removeEventListener('change', callback);
}

function getReducedMotionSnapshot() {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export function VantaMark({ size = 28, className = '' }: VantaMarkProps) {
  const gradientId = useId();
  const reducedMotion = useSyncExternalStore(
    subscribeReducedMotion,
    getReducedMotionSnapshot,
    () => false
  );
  const [isVisible, setIsVisible] = useState(true);
  const svgRef = useRef<SVGSVGElement>(null);

  useEffect(() => {
    if (reducedMotion) return;

    const handleVisibility = () => {
      if (document.hidden) {
        setIsVisible(false);
      } else if (svgRef.current) {
        const rect = svgRef.current.getBoundingClientRect();
        setIsVisible(rect.top < window.innerHeight && rect.bottom > 0);
      }
    };

    document.addEventListener('visibilitychange', handleVisibility);

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          setIsVisible(entry.isIntersecting && !document.hidden);
        });
      },
      { threshold: 0 }
    );

    if (svgRef.current) {
      observer.observe(svgRef.current);
    }

    return () => {
      document.removeEventListener('visibilitychange', handleVisibility);
      observer.disconnect();
    };
  }, [reducedMotion]);

  const shouldAnimate = !reducedMotion && isVisible;

  return (
    <svg
      ref={svgRef}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      data-crafted-by={VANTA_BRAND.author}
      aria-hidden="true"
    >
      <title>{`${VANTA_BRAND.name} — Crafted by ${VANTA_BRAND.author}`}</title>
      <defs>
        <linearGradient
          id={gradientId}
          gradientUnits="userSpaceOnUse"
          x1="0"
          y1="0"
          x2="0"
          y2="24"
          spreadMethod="reflect"
          gradientTransform="rotate(30, 12, 12)"
        >
          <stop offset="0" stopColor="#f5f5f5" />
          <stop offset="0.35" stopColor="#7a7a7a" />
          <stop offset="0.6" stopColor="#e6e6e6" />
          <stop offset="1" stopColor="#5c5c5c" />
          {shouldAnimate && (
            <animateTransform
              attributeName="gradientTransform"
              type="translate"
              from="0 0"
              to="0 -48"
              dur="7s"
              repeatCount="indefinite"
              additive="sum"
            />
          )}
        </linearGradient>
      </defs>
      <polygon
        points="2,2 12,22 22,2 17,2 12,12 7,2"
        fill={`url(#${gradientId})`}
      />
    </svg>
  );
}
