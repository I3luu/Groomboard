"use client";
/**
 * Small animated building blocks in the spirit of React Bits:
 * count-up numbers, shiny text, click sparks and a progress fill. Every one of them sits still when the device asks for
 * reduced motion.
 */
import { animate, motion, useMotionValue, useReducedMotion, useTransform } from "motion/react";
import { useEffect, useRef, useState, type ReactNode } from "react";

/** A number that rolls to its new value. */
export function CountUp({ value, className = "" }: { value: number; className?: string }) {
  const reduce = useReducedMotion();
  const mv = useMotionValue(value);
  const text = useTransform(mv, (v) => String(Math.round(v * 100) / 100));
  useEffect(() => {
    if (reduce) {
      mv.set(value);
      return;
    }
    const controls = animate(mv, value, { duration: 0.6, ease: [0.16, 1, 0.3, 1] });
    return () => controls.stop();
  }, [value, reduce, mv]);
  return <motion.span className={`tabular-nums ${className}`}>{text}</motion.span>;
}

/** Text with a light sweep moving across it. */
export function ShinyText({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <span className={`shiny-text ${className}`}>{children}</span>;
}

type Spark = { id: number; x: number; y: number };

/** Wrap a button: a burst of sparks shoots out from where it was tapped. */
export function ClickSpark({
  children,
  color = "#14b8a6",
  className = "",
}: {
  children: ReactNode;
  color?: string;
  className?: string;
}) {
  const reduce = useReducedMotion();
  const [sparks, setSparks] = useState<Spark[]>([]);
  const ref = useRef<HTMLDivElement>(null);
  const next = useRef(0);

  return (
    <div
      ref={ref}
      className={`relative ${className}`}
      onPointerDown={(e) => {
        if (reduce || !ref.current) return;
        const r = ref.current.getBoundingClientRect();
        const s = { id: next.current++, x: e.clientX - r.left, y: e.clientY - r.top };
        setSparks((all) => [...all, s]);
        setTimeout(() => setSparks((all) => all.filter((x) => x.id !== s.id)), 600);
      }}
    >
      {children}
      {sparks.map((s) => (
        <span key={s.id} className="pointer-events-none absolute" style={{ left: s.x, top: s.y }} aria-hidden>
          {Array.from({ length: 8 }, (_, i) => {
            const a = (i / 8) * Math.PI * 2;
            return (
              <motion.span
                key={i}
                className="absolute block h-[3px] w-3 rounded-full"
                style={{ background: color, rotate: `${(a * 180) / Math.PI}deg`, originX: 0 }}
                initial={{ x: 0, y: 0, opacity: 1, scaleX: 1 }}
                animate={{ x: Math.cos(a) * 26, y: Math.sin(a) * 26, opacity: 0, scaleX: 0.2 }}
                transition={{ duration: 0.5, ease: "easeOut" }}
              />
            );
          })}
        </span>
      ))}
    </div>
  );
}


/** A thin bar that fills to value/max. */
export function Fill({ value, max, className = "", barClass = "bg-teal-500" }: { value: number; max: number; className?: string; barClass?: string }) {
  const pct = max > 0 ? Math.min(100, (value / max) * 100) : 0;
  return (
    <div className={`h-1.5 overflow-hidden rounded-full bg-stone-200/70 dark:bg-stone-700/70 ${className}`}>
      <motion.div
        className={`h-full rounded-full ${barClass}`}
        initial={false}
        animate={{ width: `${pct}%` }}
        transition={{ type: "spring", stiffness: 120, damping: 20 }}
      />
    </div>
  );
}
