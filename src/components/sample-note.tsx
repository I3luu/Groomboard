import type { ReactNode } from "react";

/** Marks a mockup screen or section that shows placeholder numbers. */
export function SampleNote({ children }: { children: ReactNode }) {
  return (
    <p className="flex items-start gap-2 rounded-xl border border-violet-200 dark:border-violet-800 bg-violet-50/90 dark:bg-violet-950/60 px-3 py-2 text-sm text-violet-900 dark:text-violet-200">
      <span className="mt-0.5 rounded-md bg-violet-600 px-1.5 py-0.5 text-[11px] font-bold uppercase tracking-wide text-white">Mockup</span>
      <span>{children}</span>
    </p>
  );
}
