'use client';

import { isEditorPreloaded } from './assetPreloader';

/**
 * Retained for API compatibility; editor and UI assets are preloaded
 * centrally during the VANTA loading screen via `preloadAppAssets`.
 */
export function preloadEditor(): boolean {
  return isEditorPreloaded();
}
