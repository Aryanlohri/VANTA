'use client';

import React, { useState, useEffect, forwardRef, ComponentProps } from 'react';
import {
  MetalFx as BaseMetalFx,
  MetalBadge as BaseMetalBadge,
  MetalText as BaseMetalText,
  setCursorLightConfig,
  useMetalBend,
  useMetalTextReflection,
} from 'metal-fx';

setCursorLightConfig({ cursor: false });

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
    const scale = props.scale ?? 1;
    const textColor = props.textColor || '#1e1e24';
    return (
      <span
        className="inline-flex items-center justify-center font-semibold tracking-tight bg-white border border-white/40 shadow-sm transition-all"
        style={{
          width: 45 * scale,
          height: 25 * scale,
          borderRadius: 12.222 * scale,
          fontSize: `${11 * scale}px`,
          color: textColor,
        }}
      >
        {props.children || 'New'}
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
