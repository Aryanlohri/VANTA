'use client';

import { useEffect, useRef, useState } from 'react';
import { preloadAppAssets } from '@/lib/assetPreloader';

interface Star {
  nx: number;
  ny: number;
  r: number;
  baseAlpha: number;
  phase: number;
  litAt: number;
}

interface TrailPoint {
  x: number;
  y: number;
  age: number;
}

interface Shooter {
  fired: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  trail: TrailPoint[];
}

function easeInOutQuart(t: number): number {
  return t < 0.5 ? 8 * t * t * t * t : 1 - Math.pow(-2 * t + 2, 4) / 2;
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function VantaLoader() {
  const [dismissed, setDismissed] = useState(false);
  const [fadingOut, setFadingOut] = useState(false);

  const rootRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const progressFillRef = useRef<HTMLDivElement>(null);
  const statusTextRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const html = document.documentElement;

    // Skip immediately on repeat visits in the same session
    let alreadyLoaded = html.classList.contains('vanta-skip-loader');
    try {
      if (window.sessionStorage.getItem('vanta_loaded') === 'true') {
        alreadyLoaded = true;
      }
    } catch {
      // Ignore restricted sessionStorage contexts
    }

    if (alreadyLoaded) {
      html.dataset.vantaReady = 'true';
      queueMicrotask(() => setDismissed(true));
      return;
    }

    const previousOverflow = html.style.overflow;
    html.style.overflow = 'hidden';

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d', { alpha: false }) ?? null;

    let rafId = 0;
    let exitTimer: ReturnType<typeof setTimeout> | undefined;
    let exited = false;
    let assetsReady = false;
    let targetProgress = 0.08;
    let displayProgress = 0.02;

    const triggerExit = () => {
      if (exited) return;
      exited = true;
      clearTimeout(safetyTimer);

      if (progressFillRef.current) {
        progressFillRef.current.style.transform = 'scaleX(1)';
      }
      if (statusTextRef.current) {
        statusTextRef.current.textContent = 'READY';
      }

      try {
        window.sessionStorage.setItem('vanta_loaded', 'true');
      } catch {
        // Ignore restricted sessionStorage contexts
      }

      html.dataset.vantaReady = 'true';
      html.style.overflow = previousOverflow;
      window.dispatchEvent(new CustomEvent('vanta:loader-complete'));

      setFadingOut(true);

      const node = rootRef.current;
      const finish = () => {
        setDismissed(true);
      };

      if (node) {
        const onTransitionEnd = (e: TransitionEvent) => {
          if (e.target === node && e.propertyName === 'opacity') {
            node.removeEventListener('transitionend', onTransitionEnd);
            finish();
          }
        };
        node.addEventListener('transitionend', onTransitionEnd);
      }

      exitTimer = setTimeout(finish, 680);
    };

    preloadAppAssets(
      (info) => {
        targetProgress = Math.max(targetProgress, info.progress);
        if (statusTextRef.current && !exited) {
          statusTextRef.current.textContent = info.label;
        }
      },
      { maxWaitMs: reducedMotion ? 1200 : 3600 }
    ).then(() => {
      assetsReady = true;
      targetProgress = 1;
      if (reducedMotion) {
        triggerExit();
      }
    });

    // Hard fail-safe cap so slow networks can never trap the user
    const safetyTimer = setTimeout(() => {
      assetsReady = true;
      triggerExit();
    }, reducedMotion ? 1400 : 4200);

    if (!canvas || !ctx) {
      return () => {
        html.style.overflow = previousOverflow;
        if (exitTimer) clearTimeout(exitTimer);
        clearTimeout(safetyTimer);
      };
    }

    let W = window.innerWidth;
    let H = window.innerHeight;
    let DPR = Math.min(window.devicePixelRatio || 1, 2);

    const resizeCanvas = () => {
      W = window.innerWidth;
      H = window.innerHeight;
      DPR = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(W * DPR);
      canvas.height = Math.floor(H * DPR);
      canvas.style.width = `${W}px`;
      canvas.style.height = `${H}px`;
      ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    };

    resizeCanvas();
    window.addEventListener('resize', resizeCanvas);

    // Build normalized V A N T A letter strokes
    const buildGeometry = () => {
      const lh = Math.max(76, Math.min(H * 0.22, W * 0.24));
      const lw = lh * 0.56;
      const gap = lw * 0.32;
      const totalW = 5 * lw + 4 * gap;
      const ox = W / 2 - totalW / 2;
      const oy = H / 2 - lh / 2 - 22;

      const letter = (index: number, segs: [number, number][][]) => {
        const x = ox + index * (lw + gap);
        const y = oy;
        return segs.map((seg) =>
          seg.map(([px, py]) => [x + px * lw, y + py * lh] as [number, number])
        );
      };

      const strokes = [
        ...letter(0, [
          [[0, 0], [0.5, 1]],
          [[1, 0], [0.5, 1]],
        ]),
        ...letter(1, [
          [[0, 1], [0.5, 0]],
          [[1, 1], [0.5, 0]],
          [[0.18, 0.58], [0.82, 0.58]],
        ]),
        ...letter(2, [
          [[0, 0], [0, 1]],
          [[0, 0], [1, 1]],
          [[1, 0], [1, 1]],
        ]),
        ...letter(3, [
          [[0, 0], [1, 0]],
          [[0.5, 0], [0.5, 1]],
        ]),
        ...letter(4, [
          [[0, 1], [0.5, 0]],
          [[1, 1], [0.5, 0]],
          [[0.18, 0.58], [0.82, 0.58]],
        ]),
      ];

      return { strokes, ox, oy, totalW, lh, lw };
    };

    const STROKE_DURATION = 520;
    const STROKE_GAP = 88;
    const STAR_START = 950;
    const SHOOT_START = 1150;
    const SHEEN_START = 1320;
    const SHEEN_DURATION = 780;
    const MIN_ANIMATION_MS = 2150;

    const stars: Star[] = Array.from({ length: 30 }, () => ({
      nx: Math.random(),
      ny: Math.random() * 0.85,
      r: Math.random() * 0.75 + 0.3,
      baseAlpha: Math.random() * 0.14 + 0.04,
      phase: Math.random() * Math.PI * 2,
      litAt: STAR_START + Math.random() * 550,
    }));

    const shooter: Shooter = {
      fired: false,
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      life: 0,
      trail: [],
    };

    const fireShooter = () => {
      shooter.fired = true;
      shooter.x = W * (0.1 + Math.random() * 0.15);
      shooter.y = H * (0.08 + Math.random() * 0.1);
      const speedPxPerSec = Math.max(240, Math.min(420, W * 0.28));
      const angle = Math.PI / 6.5;
      shooter.vx = Math.cos(angle) * speedPxPerSec;
      shooter.vy = Math.sin(angle) * speedPxPerSec;
      shooter.life = 1;
      shooter.trail = [];
    };

    let startTs: number | null = null;
    let lastTs: number | null = null;

    const renderFrame = (ts: number) => {
      if (startTs === null) startTs = ts;
      if (lastTs === null) lastTs = ts;

      const dt = Math.min((ts - lastTs) / 1000, 0.05);
      lastTs = ts;
      const el = ts - startTs;

      // Damped smooth progress bar update (zero React re-renders)
      const visualTarget = assetsReady
        ? 1
        : Math.min(0.94, Math.max(targetProgress, (el / MIN_ANIMATION_MS) * 0.72));
      displayProgress += (visualTarget - displayProgress) * (1 - Math.exp(-9 * dt));
      if (progressFillRef.current) {
        progressFillRef.current.style.transform = `scaleX(${Math.min(1, displayProgress).toFixed(4)})`;
      }

      // Background + subtle obsidian metallic ambient glow
      ctx.fillStyle = '#050505';
      ctx.fillRect(0, 0, W, H);

      const glow = ctx.createRadialGradient(
        W / 2,
        H / 2 - 20,
        0,
        W / 2,
        H / 2 - 20,
        Math.max(W, H) * 0.45
      );
      glow.addColorStop(0, 'rgba(210, 218, 232, 0.045)');
      glow.addColorStop(0.55, 'rgba(137, 137, 148, 0.015)');
      glow.addColorStop(1, 'rgba(5, 5, 5, 0)');
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, W, H);

      // Cold twinkling starfield (elapsed-time driven)
      if (!reducedMotion) {
        for (let i = 0; i < stars.length; i++) {
          const s = stars[i];
          const lit = Math.max(0, Math.min(1, (el - s.litAt) / 450));
          const twinkle = lit * (0.5 + 0.5 * Math.sin(el * 0.0022 + s.phase));
          const alpha = s.baseAlpha + lit * 0.4 * twinkle;
          if (alpha <= 0.01) continue;
          ctx.beginPath();
          ctx.arc(s.nx * W, s.ny * H, s.r + lit * 0.35, 0, Math.PI * 2);
          ctx.fillStyle = `rgba(224, 232, 245, ${alpha.toFixed(3)})`;
          ctx.fill();
        }
      }

      // Metallic V A N T A letter strokes
      const { strokes, ox, oy, totalW, lh, lw } = buildGeometry();
      const strokeGrad = ctx.createLinearGradient(ox, oy, ox, oy + lh);
      strokeGrad.addColorStop(0, 'rgba(255, 255, 255, 0.92)');
      strokeGrad.addColorStop(0.45, 'rgba(196, 196, 206, 0.82)');
      strokeGrad.addColorStop(0.75, 'rgba(134, 134, 146, 0.72)');
      strokeGrad.addColorStop(1, 'rgba(228, 228, 236, 0.86)');

      const lineW = Math.max(1.4, Math.min(2.1, lw * 0.024));

      // Specular light sweep position across wordmark
      const sheenRaw = Math.max(0, Math.min(1, (el - SHEEN_START) / SHEEN_DURATION));
      const sheenX = lerp(ox - totalW * 0.25, ox + totalW * 1.25, easeInOutQuart(sheenRaw));

      for (let i = 0; i < strokes.length; i++) {
        const seg = strokes[i];
        const delay = reducedMotion ? 0 : i * STROKE_GAP;
        const raw = reducedMotion
          ? 1
          : Math.max(0, Math.min(1, (el - delay) / STROKE_DURATION));
        const p = easeInOutQuart(raw);
        if (p <= 0) continue;

        const [p0, p1] = seg;
        const ex = lerp(p0[0], p1[0], p);
        const ey = lerp(p0[1], p1[1], p);

        ctx.beginPath();
        ctx.moveTo(p0[0], p0[1]);
        ctx.lineTo(ex, ey);
        ctx.strokeStyle = strokeGrad;
        ctx.lineWidth = lineW;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.stroke();

        // Specular sheen highlight pass once letters are mostly drawn
        if (!reducedMotion && sheenRaw > 0 && sheenRaw < 1 && raw > 0.8) {
          const sheenBand = ctx.createLinearGradient(
            sheenX - totalW * 0.16,
            oy,
            sheenX + totalW * 0.16,
            oy + lh * 0.3
          );
          sheenBand.addColorStop(0, 'rgba(255,255,255,0)');
          sheenBand.addColorStop(0.5, 'rgba(255,255,255,0.55)');
          sheenBand.addColorStop(1, 'rgba(255,255,255,0)');
          ctx.beginPath();
          ctx.moveTo(p0[0], p0[1]);
          ctx.lineTo(ex, ey);
          ctx.strokeStyle = sheenBand;
          ctx.lineWidth = lineW + 0.5;
          ctx.stroke();
        }

        // Crisp leading-edge photon flare (radial gradient — zero shadowBlur lag)
        if (!reducedMotion && raw > 0.02 && raw < 0.995) {
          const halo = ctx.createRadialGradient(ex, ey, 0, ex, ey, 9);
          halo.addColorStop(0, 'rgba(255, 255, 255, 0.95)');
          halo.addColorStop(0.35, 'rgba(216, 224, 240, 0.35)');
          halo.addColorStop(1, 'rgba(255, 255, 255, 0)');
          ctx.beginPath();
          ctx.arc(ex, ey, 9, 0, Math.PI * 2);
          ctx.fillStyle = halo;
          ctx.fill();
        }
      }

      // Delta-time smooth tapered shooting star
      if (!reducedMotion) {
        if (el >= SHOOT_START && !shooter.fired) {
          fireShooter();
        }
        if (shooter.fired && shooter.life > 0) {
          shooter.trail.push({ x: shooter.x, y: shooter.y, age: 0 });
          shooter.x += shooter.vx * dt;
          shooter.y += shooter.vy * dt;
          shooter.life = Math.max(0, shooter.life - dt * 0.9);

          for (let i = shooter.trail.length - 1; i >= 0; i--) {
            shooter.trail[i].age += dt;
            if (shooter.trail[i].age > 0.32) {
              shooter.trail.splice(i, 1);
            }
          }

          if (shooter.trail.length > 1) {
            for (let i = 1; i < shooter.trail.length; i++) {
              const prev = shooter.trail[i - 1];
              const curr = shooter.trail[i];
              const frac = i / shooter.trail.length;
              const fade = Math.max(0, 1 - curr.age / 0.32) * shooter.life;
              ctx.beginPath();
              ctx.moveTo(prev.x, prev.y);
              ctx.lineTo(curr.x, curr.y);
              ctx.strokeStyle = `rgba(235, 240, 250, ${(0.55 * frac * fade).toFixed(3)})`;
              ctx.lineWidth = Math.max(0.4, 1.5 * frac);
              ctx.lineCap = 'round';
              ctx.stroke();
            }
          }

          const headGlow = ctx.createRadialGradient(
            shooter.x,
            shooter.y,
            0,
            shooter.x,
            shooter.y,
            6
          );
          headGlow.addColorStop(0, `rgba(255, 255, 255, ${shooter.life.toFixed(3)})`);
          headGlow.addColorStop(1, 'rgba(255, 255, 255, 0)');
          ctx.beginPath();
          ctx.arc(shooter.x, shooter.y, 6, 0, Math.PI * 2);
          ctx.fillStyle = headGlow;
          ctx.fill();
        }
      }

      if (!exited && el >= MIN_ANIMATION_MS && assetsReady) {
        triggerExit();
      }

      if (!exited) {
        rafId = requestAnimationFrame(renderFrame);
      }
    };

    rafId = requestAnimationFrame(renderFrame);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resizeCanvas);
      html.style.overflow = previousOverflow;
      if (exitTimer) clearTimeout(exitTimer);
      if (safetyTimer) clearTimeout(safetyTimer);
    };
  }, []);

  if (dismissed) return null;

  return (
    <div
      id="vanta-loader"
      ref={rootRef}
      className={fadingOut ? 'fade-out' : undefined}
      role="status"
      aria-live="polite"
      aria-label="Loading VANTA"
    >
      <canvas id="loader-canvas" ref={canvasRef} aria-hidden="true" />
      <div className="pointer-events-none absolute inset-x-0 bottom-[18%] flex flex-col items-center gap-3 px-6">
        <div className="w-40 h-px bg-white/[0.08] overflow-hidden rounded-full">
          <div
            ref={progressFillRef}
            className="h-full w-full origin-left rounded-full"
            style={{
              transform: 'scaleX(0.02)',
              background:
                'linear-gradient(90deg, rgba(138,138,148,0.4) 0%, rgba(255,255,255,0.92) 100%)',
            }}
          />
        </div>
        <span
          ref={statusTextRef}
          className="text-[9px] uppercase tracking-[0.28em] text-[#616161]"
          style={{ fontFamily: 'var(--font-mono)' }}
        >
          INITIALIZING
        </span>
      </div>
    </div>
  );
}
