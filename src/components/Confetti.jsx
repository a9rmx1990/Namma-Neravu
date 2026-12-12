import { useEffect, useRef } from 'react';

const COLORS = ['--color-orange', '--color-green', '--color-blue', '--color-navy'];
const DURATION_MS = 2600;

/**
 * One burst of confetti over its positioned parent (pointer-events: none). No dependency; nothing is drawn
 * for people who prefer reduced motion.
 */
export default function Confetti({ count = 140 }) {
  const ref = useRef(null);
  useEffect(() => {
    const canvas = ref.current;
    if (!canvas || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined;
    const ctx = canvas.getContext('2d');
    const css = getComputedStyle(document.documentElement);
    const colors = COLORS.map((v) => css.getPropertyValue(v).trim()).filter(Boolean);
    const { width, height } = canvas.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    canvas.width = width * dpr;
    canvas.height = height * dpr;
    ctx.scale(dpr, dpr);
    const bits = Array.from({ length: count }, (_, i) => ({
      x: width / 2, y: height * 0.35,
      vx: (Math.random() - 0.5) * 9, vy: -Math.random() * 9 - 3,
      size: 5 + Math.random() * 5, rot: Math.random() * Math.PI, spin: (Math.random() - 0.5) * 0.3,
      color: colors[i % colors.length],
    }));
    const start = performance.now();
    let frame;
    const draw = (t) => {
      const age = t - start;
      ctx.clearRect(0, 0, width, height);
      ctx.globalAlpha = Math.max(0, 1 - age / DURATION_MS);
      for (const b of bits) {
        b.vy += 0.25; // gravity
        b.vx *= 0.99;
        b.x += b.vx;
        b.y += b.vy;
        b.rot += b.spin;
        ctx.save();
        ctx.translate(b.x, b.y);
        ctx.rotate(b.rot);
        ctx.fillStyle = b.color;
        ctx.fillRect(-b.size / 2, -b.size / 4, b.size, b.size / 2);
        ctx.restore();
      }
      if (age < DURATION_MS) frame = requestAnimationFrame(draw);
    };
    frame = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(frame);
  }, [count]);
  return <canvas ref={ref} aria-hidden="true" className="pointer-events-none absolute inset-0 h-full w-full" />;
}
