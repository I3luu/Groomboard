"use client";
/**
 * Physics background: soft shapes (circles, rounded squares, pills and paw
 * prints) drop in, pile up and bounce off each other. Moving a finger or the
 * mouse through them pushes them away; tapping flings them upward.
 * Shapes collide as circles, which looks right and stays cheap on tablets.
 */
import { useEffect, useRef } from "react";

type Kind = "circle" | "square" | "pill" | "paw";
type Body = { x: number; y: number; vx: number; vy: number; r: number; a: number; kind: Kind; color: string };

const COLORS = [
  "#14b8a6", // teal
  "#f97362", // coral
  "#fbbf24", // sunshine
  "#60a5fa", // sky
  "#a78bfa", // lavender
  "#f472b6", // pink
  "#34d399", // mint
  "#fb923c", // tangerine
  "#22d3ee", // cyan
  "#facc15", // lemon
  "#c084fc", // violet
  "#4ade80", // green
];
const KINDS: Kind[] = ["circle", "square", "pill", "paw", "circle", "square"];

function drawShape(ctx: CanvasRenderingContext2D, b: Body) {
  ctx.save();
  ctx.translate(b.x, b.y);
  ctx.rotate(b.a);
  ctx.fillStyle = b.color;
  const r = b.r;
  ctx.beginPath();
  if (b.kind === "circle") {
    ctx.arc(0, 0, r, 0, Math.PI * 2);
  } else if (b.kind === "square") {
    const s = r * 1.55;
    ctx.roundRect(-s / 2, -s / 2, s, s, r * 0.35);
  } else if (b.kind === "pill") {
    ctx.roundRect(-r * 1.0, -r * 0.55, r * 2.0, r * 1.1, r * 0.55);
  } else {
    // paw print: pad plus four toes
    ctx.ellipse(0, r * 0.25, r * 0.55, r * 0.45, 0, 0, Math.PI * 2);
    for (const [tx, ty, tr] of [[-0.62, -0.25, 0.22], [-0.22, -0.62, 0.24], [0.22, -0.62, 0.24], [0.62, -0.25, 0.22]]) {
      ctx.moveTo(tx * r + tr * r, ty * r);
      ctx.arc(tx * r, ty * r, tr * r, 0, Math.PI * 2);
    }
  }
  ctx.fill();
  ctx.restore();
}

export function ShapePhysics({ className = "" }: { className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    let W = 0;
    let H = 0;
    let dpr = 1;
    const bodies: Body[] = [];
    const pointer = { x: -9999, y: -9999, active: false };

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      W = rect.width;
      H = rect.height;
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();

    // Fill roughly the bottom third of the screen, scaled to its size.
    const count = Math.max(18, Math.min(70, Math.round((W * H) / 16000)));
    const unit = Math.max(16, Math.min(34, Math.sqrt(W * H) / 30));
    for (let i = 0; i < count; i++) {
      const r = unit * (0.7 + Math.random() * 0.8);
      bodies.push({
        x: r + Math.random() * Math.max(1, W - 2 * r),
        y: reduce ? H - r - Math.random() * H * 0.3 : -Math.random() * H * 1.2 - r,
        vx: (Math.random() - 0.5) * 2,
        vy: 0,
        r,
        // Paws stand upright; other shapes get a small fixed tilt.
        a: KINDS[i % KINDS.length] === "paw" ? 0 : (Math.random() - 0.5) * 0.5,
        kind: KINDS[i % KINDS.length],
        color: COLORS[Math.floor(Math.random() * COLORS.length)],
      });
    }

    const G = 0.35;
    const step = () => {
      for (const b of bodies) {
        b.vy += G;
        // pointer pushes shapes away
        if (pointer.active) {
          const dx = b.x - pointer.x;
          const dy = b.y - pointer.y;
          const d2 = dx * dx + dy * dy;
          const reach = 110 + b.r;
          if (d2 < reach * reach && d2 > 1) {
            const d = Math.sqrt(d2);
            const f = (1 - d / reach) * 1.6;
            b.vx += (dx / d) * f;
            b.vy += (dy / d) * f;
          }
        }
        b.vx *= 0.995;
        b.vy *= 0.995;
        b.x += b.vx;
        b.y += b.vy;
        // Shapes keep their angle: no spinning.
        // walls (no ceiling, so shapes can drop in from above)
        if (b.y + b.r > H) {
          b.y = H - b.r;
          b.vy *= -0.35;
          b.vx *= 0.92;
        }
        if (b.x - b.r < 0) {
          b.x = b.r;
          b.vx *= -0.5;
        }
        if (b.x + b.r > W) {
          b.x = W - b.r;
          b.vx *= -0.5;
        }
      }
      // circle-circle collisions, a few passes for a stable pile
      for (let pass = 0; pass < 3; pass++) {
        for (let i = 0; i < bodies.length; i++) {
          const p = bodies[i];
          for (let j = i + 1; j < bodies.length; j++) {
            const q = bodies[j];
            const dx = q.x - p.x;
            const dy = q.y - p.y;
            const min = p.r + q.r;
            const d2 = dx * dx + dy * dy;
            if (d2 >= min * min || d2 === 0) continue;
            const d = Math.sqrt(d2);
            const nx = dx / d;
            const ny = dy / d;
            const overlap = (min - d) / 2;
            p.x -= nx * overlap;
            p.y -= ny * overlap;
            q.x += nx * overlap;
            q.y += ny * overlap;
            const rel = (q.vx - p.vx) * nx + (q.vy - p.vy) * ny;
            if (rel < 0) {
              const imp = -rel * 0.6;
              p.vx -= nx * imp;
              p.vy -= ny * imp;
              q.vx += nx * imp;
              q.vy += ny * imp;
            }
          }
        }
      }
    };

    const draw = () => {
      ctx.clearRect(0, 0, W, H);
      ctx.globalAlpha = 0.85;
      for (const b of bodies) drawShape(ctx, b);
      ctx.globalAlpha = 1;
    };

    let raf = 0;
    let running = true;
    const loop = () => {
      if (!running) return;
      step();
      draw();
      raf = requestAnimationFrame(loop);
    };
    if (reduce) draw();
    else loop();

    const toLocal = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      pointer.x = e.clientX - rect.left;
      pointer.y = e.clientY - rect.top;
    };
    const onMove = (e: PointerEvent) => {
      toLocal(e);
      pointer.active = true;
    };
    const onLeave = () => {
      pointer.active = false;
    };
    const onDown = (e: PointerEvent) => {
      // Ignore taps on the form itself.
      if ((e.target as HTMLElement | null)?.closest("form, button, input, a")) return;
      toLocal(e);
      for (const b of bodies) {
        const dx = b.x - pointer.x;
        const dy = b.y - pointer.y;
        const d = Math.hypot(dx, dy);
        if (d < 220) {
          const f = (1 - d / 220) * 14;
          b.vx += (dx / (d || 1)) * f * 0.6;
          b.vy -= f;
        }
      }
    };
    const onVisibility = () => {
      running = document.visibilityState === "visible" && !reduce;
      if (running) loop();
      else cancelAnimationFrame(raf);
    };

    const ro = new ResizeObserver(() => {
      resize();
      if (reduce) draw();
    });
    ro.observe(canvas);
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerdown", onDown);
    window.addEventListener("pointerleave", onLeave);
    const onUp = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") onLeave();
    };
    window.addEventListener("pointerup", onUp);
    document.addEventListener("visibilitychange", onVisibility);

    return () => {
      running = false;
      cancelAnimationFrame(raf);
      ro.disconnect();
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerdown", onDown);
      window.removeEventListener("pointerleave", onLeave);
      window.removeEventListener("pointerup", onUp);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, []);

  return <canvas ref={ref} className={`pointer-events-none absolute inset-0 h-full w-full ${className}`} aria-hidden />;
}
