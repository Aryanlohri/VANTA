'use client';

import React, { useSyncExternalStore, forwardRef, ComponentProps } from 'react';
import {
  MetalFx as BaseMetalFx,
  MetalBadge as BaseMetalBadge,
  MetalText as BaseMetalText,
  PRESETS,
  setCursorLightConfig,
  useMetalBend,
  useMetalTextReflection,
} from 'metal-fx';

const emptySubscribe = () => () => {};
function useIsMounted() {
  return useSyncExternalStore(emptySubscribe, () => true, () => false);
}

setCursorLightConfig({ cursor: false });

// Enforce pure monochromatic titanium-silver reflection with zero RGB dispersion
PRESETS.silver.modes.dark = {
  ...PRESETS.silver.modes.dark,
  colorTint: '#d8dce640',
  shiftRed: 0,
  shiftBlue: 0,
  repetition: 1.8,
  softness: 0.08,
  shaderOpacity: 0.9,
};
PRESETS.silver.modes.light = {
  ...PRESETS.silver.modes.light,
  shiftRed: 0,
  shiftBlue: 0,
};

export const MetalFx = forwardRef<HTMLDivElement, ComponentProps<typeof BaseMetalFx>>(
  ({ preset = 'silver', theme = 'dark', ...props }, ref) => {
    const mounted = useIsMounted();

    if (!mounted) {
      return (
        <div
          ref={ref}
          className={`metal-fx-fallback inline-flex rounded-full bg-[#0b0b0d] border border-white/15 ${props.className || ''}`}
          style={props.style}
        >
          {props.children}
        </div>
      );
    }

    return <BaseMetalFx ref={ref} preset={preset} theme={theme} {...props} />;
  }
);

MetalFx.displayName = 'MetalFx';

export function MetalBadge(props: ComponentProps<typeof BaseMetalBadge>) {
  const mounted = useIsMounted();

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
  const mounted = useIsMounted();

  if (!mounted) {
    return <span className={props.className}>{props.children}</span>;
  }

  return <BaseMetalText {...props} />;
}

export { useMetalBend, useMetalTextReflection };
