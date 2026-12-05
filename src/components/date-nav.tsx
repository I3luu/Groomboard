"use client";
import { addDays, longDate, todayISO } from "@/lib/dates";

export function DateNav({ day, onChange, step = 1, label }: { day: string; onChange: (d: string) => void; step?: number; label?: string }) {
  const btn = "min-h-11 min-w-11 rounded-lg border border-stone-300 dark:border-stone-600 bg-white dark:bg-stone-900 px-3 text-lg hover:bg-stone-50 dark:hover:bg-stone-800";
  return (
    <div className="flex flex-wrap items-center gap-2">
      <button className={btn} onClick={() => onChange(addDays(day, -step))} aria-label="Previous">
        ‹
      </button>
      <button className={btn} onClick={() => onChange(addDays(day, step))} aria-label="Next">
        ›
      </button>
      <h1 className="text-xl font-semibold sm:text-2xl">{label ?? longDate(day)}</h1>
      <input
        type="date"
        aria-label="Pick a date"
        className="min-h-11 rounded-lg border border-stone-300 dark:border-stone-600 bg-white dark:bg-stone-900 px-2"
        value={day}
        onChange={(e) => e.target.value && onChange(e.target.value)}
      />
      {day !== todayISO() && (
        <button className="min-h-11 rounded-lg px-3 text-teal-700 dark:text-teal-300 underline" onClick={() => onChange(todayISO())}>
          Today
        </button>
      )}
    </div>
  );
}
