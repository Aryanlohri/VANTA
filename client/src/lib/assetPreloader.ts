'use client';

export type PreloadStage =
  | 'initializing'
  | 'fonts'
  | 'media'
  | 'runtime'
  | 'ready';

export interface PreloadProgress {
  progress: number;
  stage: PreloadStage;
  label: string;
}

export interface PreloadResult {
  fontsLoaded: boolean;
  mediaLoaded: boolean;
  runtimeWarmed: boolean;
  editorWarmed: boolean;
  constrainedNetwork: boolean;
  timedOut: boolean;
}

interface NetworkInformationLike {
  saveData?: boolean;
  effectiveType?: string;
}

interface NavigatorWithConnection extends Navigator {
  connection?: NetworkInformationLike;
}

let cachedPromise: Promise<PreloadResult> | null = null;
let editorPreloaded = false;

export function isEditorPreloaded(): boolean {
  return editorPreloaded;
}

export function markEditorPreloaded(): void {
  editorPreloaded = true;
}

function isConstrainedConnection(): boolean {
  if (typeof navigator === 'undefined') return false;
  const nav = navigator as NavigatorWithConnection;
  const conn = nav.connection;
  if (!conn) return false;
  return Boolean(
    conn.saveData ||
      conn.effectiveType === '2g' ||
      conn.effectiveType === 'slow-2g'
  );
}

function withTimeout<T>(promise: Promise<T>, ms: number, fallback: T): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  return Promise.race([
    promise.finally(() => {
      if (timer) clearTimeout(timer);
    }),
    new Promise<T>((resolve) => {
      timer = setTimeout(() => resolve(fallback), ms);
    }),
  ]);
}

async function preloadFonts(): Promise<boolean> {
  if (typeof document === 'undefined' || !('fonts' in document)) {
    return true;
  }

  try {
    const unloadedFaces = Array.from(document.fonts).filter(
      (face) => face.status === 'unloaded'
    );
    if (unloadedFaces.length > 0) {
      await Promise.allSettled(unloadedFaces.map((face) => face.load()));
    }
    await document.fonts.ready;
    return true;
  } catch {
    return false;
  }
}

function preloadImageUrl(src: string): Promise<void> {
  return new Promise((resolve) => {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => resolve();
    img.onerror = () => resolve();
    img.src = src;
  });
}

async function preloadMediaAssets(): Promise<boolean> {
  if (typeof document === 'undefined') return true;

  try {
    if (document.readyState === 'loading') {
      await new Promise<void>((resolve) => {
        document.addEventListener('DOMContentLoaded', () => resolve(), { once: true });
      });
    }

    const tasks: Promise<void>[] = [preloadImageUrl('/favicon.ico')];

    const domImages = Array.from(document.querySelectorAll('img'));
    for (const img of domImages) {
      if (img.complete) continue;
      if (typeof img.decode === 'function') {
        tasks.push(img.decode().catch(() => {}));
      } else {
        tasks.push(
          new Promise<void>((resolve) => {
            img.addEventListener('load', () => resolve(), { once: true });
            img.addEventListener('error', () => resolve(), { once: true });
          })
        );
      }
    }

    await Promise.allSettled(tasks);
    return true;
  } catch {
    return false;
  }
}

/**
 * Loads all critical and route-level UI assets exclusively during the initial
 * VANTA loading screen. Idempotent, respects data-saver / 2G connections,
 * and enforces hard timeouts so slow networks never stall entry.
 */
export function preloadAppAssets(
  onProgress?: (info: PreloadProgress) => void,
  options?: { maxWaitMs?: number }
): Promise<PreloadResult> {
  if (cachedPromise) {
    return cachedPromise;
  }

  const maxWaitMs = options?.maxWaitMs ?? 3800;
  const constrained = isConstrainedConnection();

  const report = (progress: number, stage: PreloadStage, label: string) => {
    onProgress?.({ progress: Math.max(0, Math.min(1, progress)), stage, label });
  };

  const run = async (): Promise<PreloadResult> => {
    report(0.08, 'initializing', 'INITIALIZING');

    report(0.18, 'fonts', 'LOADING TYPOGRAPHY');
    const fontsLoaded = await withTimeout(preloadFonts(), 1800, false);
    report(0.42, 'media', 'DECODING ASSETS');

    const mediaLoaded = await withTimeout(preloadMediaAssets(), 1400, false);
    report(0.66, 'runtime', 'WARMING ENGINE');

    let runtimeWarmed = false;
    let editorWarmed = false;

    const coreRuntimeImports: Promise<unknown>[] = [
      import('metal-fx').catch(() => {}),
      import('framer-motion').catch(() => {}),
      import('lucide-react').catch(() => {}),
    ];

    if (!constrained) {
      coreRuntimeImports.push(
        import('thinking-orbs').catch(() => {}),
        import('recharts').catch(() => {}),
        import('socket.io-client').catch(() => {})
      );
    }

    try {
      await withTimeout(Promise.allSettled(coreRuntimeImports), 1400, []);
      runtimeWarmed = true;
    } catch {
      runtimeWarmed = false;
    }

    report(0.86, 'runtime', 'CALIBRATING SURFACE');

    if (!constrained) {
      await withTimeout(
        import('@monaco-editor/react')
          .then(() => {
            editorWarmed = true;
            editorPreloaded = true;
          })
          .catch(() => {}),
        1200,
        undefined
      );
    }

    report(1, 'ready', 'READY');
    return {
      fontsLoaded,
      mediaLoaded,
      runtimeWarmed,
      editorWarmed,
      constrainedNetwork: constrained,
      timedOut: false,
    };
  };

  const fallbackResult: PreloadResult = {
    fontsLoaded: false,
    mediaLoaded: false,
    runtimeWarmed: false,
    editorWarmed: false,
    constrainedNetwork: constrained,
    timedOut: true,
  };

  cachedPromise = withTimeout(run(), maxWaitMs, fallbackResult).then((res) => {
    if (res.timedOut) {
      report(1, 'ready', 'READY');
    }
    return res;
  });

  return cachedPromise;
}
