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

export function MetalBadge({
  children = 'New',
  scale = 1,
  theme = 'dark',
  strength = 0.85,
  glow = 0.35,
  textColor = '#18181b',
}: ComponentProps<typeof BaseMetalBadge>) {
  const mounted = useIsMounted();
  const fontSize = Math.max(10, Math.round(11 * scale));
  const pill = (
    <span
      className="inline-flex items-center justify-center rounded-full whitespace-nowrap font-semibold tracking-[0.08em] uppercase select-none border border-white/60 shadow-[inset_0_1px_0_rgba(255,255,255,0.9),0_2px_8px_rgba(0,0,0,0.45)]"
      style={{
        padding: `${Math.max(4, Math.round(5 * scale))}px ${Math.max(10, Math.round(13 * scale))}px`,
        fontSize: `${fontSize}px`,
        lineHeight: 1.1,
        color: textColor,
        background: 'linear-gradient(180deg, #fafafa 0%, #dfe2e8 58%, #c2c6d0 100%)',
      }}
    >
      {children}
    </span>
  );

  if (!mounted) {
    return pill;
  }

  return (
    <BaseMetalFx
      preset="silver"
      theme={theme}
      variant="button"
      strength={strength}
      glowGain={glow}
      innerShadow
      normalizeHostStyles={false}
    >
      {pill}
    </BaseMetalFx>
  );
}

export function MetalText(props: ComponentProps<typeof BaseMetalText>) {
  const mounted = useIsMounted();

  if (!mounted) {
    return <span className={props.className}>{props.children}</span>;
  }

  return <BaseMetalText {...props} />;
}

export { useMetalBend, useMetalTextReflection };
