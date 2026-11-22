'use client';

import React, { useState, useEffect, forwardRef, ComponentProps } from 'react';
import {
  MetalFx as BaseMetalFx,
  MetalBadge as BaseMetalBadge,
  MetalText as BaseMetalText,
  useMetalBend,
  useMetalTextReflection,
} from 'metal-fx';

export const MetalFx = forwardRef<HTMLDivElement, ComponentProps<typeof BaseMetalFx>>(
  (props, ref) => {
    const [mounted, setMounted] = useState(false);

    useEffect(() => {
      setMounted(true);
    }, []);

    if (!mounted) {
      return (
        <div
          ref={ref}
          className={`metal-fx-fallback inline-flex ${props.className || ''}`}
          style={props.style}
        >
          {props.children}
        </div>
      );
    }

    return <BaseMetalFx ref={ref} {...props} />;
  }
);

MetalFx.displayName = 'MetalFx';

export function MetalBadge(props: ComponentProps<typeof BaseMetalBadge>) {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  if (!mounted) {
    return (
      <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-semibold uppercase tracking-wider text-[#e8e8e8] bg-white/5 border border-white/10">
        {props.children}
      </span>
    );
  }

  return <BaseMetalBadge {...props} />;
}

export function MetalText(props: ComponentProps<typeof BaseMetalText>) {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  if (!mounted) {
    return <span className={props.className}>{props.children}</span>;
  }

  return <BaseMetalText {...props} />;
}

export { useMetalBend, useMetalTextReflection };
