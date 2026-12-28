import { useEffect, useRef } from 'react';

interface SpeedLinesOverlayProps {
  intensityRef: React.MutableRefObject<{ intensity: number; nitro: boolean }>;
}

/**
 * High-speed radial motion-blur lines rendered on a lightweight 2D overlay canvas.
 * Avoids expensive multi-pass WebGL post-processing so mobile & software GL stay smooth.
 */
export function SpeedLinesOverlay({ intensityRef }: SpeedLinesOverlayProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const lines = Array.from({ length: 42 }, () => ({
      angle: Math.random() * Math.PI * 2,
      dist: 0.32 + Math.random() * 0.38,
      len: 0.14 + Math.random() * 0.22,
      speed: 0.7 + Math.random() * 1.1,
      width: 1 + Math.random() * 1.6,
    }));

    let rafId = 0;
    const resize = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    };
    resize();
    window.addEventListener('resize', resize);

    const draw = () => {
      const { intensity, nitro } = intensityRef.current;
      const w = canvas.width;
      const h = canvas.height;
      ctx.clearRect(0, 0, w, h);

      if (intensity > 0.04) {
        const cx = w * 0.5;
        const cy = h * 0.5;
        const maxR = Math.hypot(cx, cy);

        // Subtle vignette pulse when boosting
        const vig = ctx.createRadialGradient(cx, cy, maxR * 0.42, cx, cy, maxR);
        vig.addColorStop(0, 'rgba(0,0,0,0)');
        vig.addColorStop(
          1,
          nitro
            ? `rgba(6, 182, 212, ${intensity * 0.22})`
            : `rgba(15, 23, 42, ${intensity * 0.26})`
        );
        ctx.fillStyle = vig;
        ctx.fillRect(0, 0, w, h);

        ctx.lineCap = 'round';
        for (let i = 0; i < lines.length; i++) {
          const l = lines[i];
          l.dist += 0.018 * l.speed * (0.6 + intensity);
          if (l.dist > 1.05) {
            l.dist = 0.28 + Math.random() * 0.18;
            l.angle = Math.random() * Math.PI * 2;
          }
          const r0 = l.dist * maxR;
          const r1 = (l.dist + l.len * (0.5 + intensity * 0.8)) * maxR;
          const x0 = cx + Math.cos(l.angle) * r0;
          const y0 = cy + Math.sin(l.angle) * r0;
          const x1 = cx + Math.cos(l.angle) * r1;
          const y1 = cy + Math.sin(l.angle) * r1;

          const alpha = Math.min(0.68, intensity * (nitro ? 0.55 : 0.34));
          ctx.strokeStyle = nitro
            ? `rgba(56, 189, 248, ${alpha})`
            : `rgba(248, 250, 252, ${alpha})`;
          ctx.lineWidth = l.width * (nitro ? 1.45 : 1);
          ctx.beginPath();
          ctx.moveTo(x0, y0);
          ctx.lineTo(x1, y1);
          ctx.stroke();
        }
      }

      rafId = requestAnimationFrame(draw);
    };
    rafId = requestAnimationFrame(draw);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, [intensityRef]);

  return (
    <canvas
      ref={canvasRef}
      className="pointer-events-none fixed inset-0 z-[5] w-full h-full"
      aria-hidden="true"
    />
  );
}
