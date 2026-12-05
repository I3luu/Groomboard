"use client";
import { motion } from "motion/react";
import { Suspense, useMemo } from "react";
import { DateNav } from "@/components/date-nav";
import { CountUp } from "@/components/fx";
import { SampleNote } from "@/components/sample-note";
import { ErrorNote } from "@/components/ui";
import { computeTotals, fmt, round2 } from "@/lib/credits";
import { todayISO } from "@/lib/dates";
import { goalRate, scheduledHours, shiftLabel } from "@/lib/mock/plan";
import { useShop } from "@/lib/shop-context";
import { useBoardData } from "@/lib/use-board-data";
import { useDayParam } from "@/lib/use-day-param";

/** How far through an 8-hour-ish shop day we are, for "on pace" today. */
function dayProgress(day: string): number {
  if (day < todayISO()) return 1;
  if (day > todayISO()) return 0;
  const now = new Date();
  const h = now.getHours() + now.getMinutes() / 60;
  return Math.min(1, Math.max(0, (h - 7) / 9)); // 7am .. 4pm
}

type Verdict = { label: string; cls: string };
function verdict(earned: number, goal: number, progress: number): Verdict {
  if (goal === 0) return earned > 0 ? { label: "Worked a day off", cls: "bg-violet-100 text-violet-800 dark:bg-violet-900/60 dark:text-violet-200" } : { label: "Off", cls: "bg-stone-100 text-stone-500 dark:bg-stone-800 dark:text-stone-400" };
  // Over the full day's goal is overwork; under the pace for this time of day is behind.
  if (earned > goal * 1.15) return { label: "Overworked", cls: "bg-rose-100 text-rose-800 dark:bg-rose-900/60 dark:text-rose-200" };
  if (earned < goal * progress * 0.8) return { label: progress < 1 ? "Behind pace" : "Under goal", cls: "bg-amber-100 text-amber-800 dark:bg-amber-900/60 dark:text-amber-200" };
  return { label: progress < 1 ? "On pace" : "On goal", cls: "bg-emerald-100 text-emerald-800 dark:bg-emerald-900/60 dark:text-emerald-200" };
}

function Team() {
  const { shop, employees } = useShop();
  const [day, setDay] = useDayParam();
  const { appointments, tasks, error } = useBoardData(shop.id, day, day);
  const totals = useMemo(
    () => computeTotals({ services: appointments.flatMap((a) => a.appointment_services), signoffs: appointments.flatMap((a) => a.step_signoffs), tasks }),
    [appointments, tasks],
  );
  const progress = dayProgress(day);
  const staff = employees.filter((e) => e.active).map((e, i) => {
    const hours = scheduledHours(i, day);
    const rate = goalRate(e);
    const goal = round2(hours * rate);
    const earned = totals.byEmployee[e.id]?.total ?? 0;
    return { e, i, hours, rate, goal, earned, v: verdict(earned, goal, progress) };
  });
  const sum = (k: "hours" | "goal" | "earned") => round2(staff.reduce((t, s) => t + s[k], 0));

  return (
    <div className="space-y-4">
      <DateNav day={day} onChange={setDay} />
      <SampleNote>Shifts and credit goals are placeholders (groomers 1.25 credits/hr, bathers 1, trainees 0.75). Credits earned are real sign-offs from the board.</SampleNote>
      <ErrorNote error={error} />

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {[
          ["Staff on", String(staff.filter((s) => s.hours > 0).length)],
          ["Hours scheduled", fmt(sum("hours"))],
          ["Credit goal", fmt(sum("goal"))],
        ].map(([k, v]) => (
          <div key={k} className="rounded-2xl border border-stone-200 bg-white px-3 py-2.5 shadow-md dark:border-stone-700 dark:bg-stone-900">
            <div className="text-xs font-medium text-stone-500 dark:text-stone-400">{k}</div>
            <div className="text-2xl font-semibold tabular-nums">{v}</div>
          </div>
        ))}
        <div className="rounded-2xl bg-gradient-to-br from-teal-600 via-teal-700 to-emerald-800 px-3 py-2.5 text-white shadow-lg">
          <div className="text-xs font-medium opacity-80">Earned so far</div>
          <div className="text-2xl font-semibold tabular-nums">
            <CountUp value={sum("earned")} />
          </div>
        </div>
      </div>

      <div className="overflow-x-auto rounded-2xl border border-stone-200 bg-white shadow-md dark:border-stone-700 dark:bg-stone-900">
        <table className="w-full min-w-[760px] text-left tabular-nums">
          <thead className="border-b border-stone-200 text-sm text-stone-500 dark:border-stone-700 dark:text-stone-400">
            <tr>
              <th className="px-3 py-2 font-medium">Employee</th>
              <th className="px-3 py-2 font-medium">Shift</th>
              <th className="px-3 py-2 text-right font-medium">Hours</th>
              <th className="px-3 py-2 text-right font-medium">Goal / hr</th>
              <th className="px-3 py-2 text-right font-medium">Goal</th>
              <th className="px-3 py-2 text-right font-medium">Earned</th>
              <th className="w-56 px-3 py-2 font-medium">Progress</th>
              <th className="px-3 py-2 font-medium">Status</th>
            </tr>
          </thead>
          <tbody>
            {staff.map((s) => {
              const pct = s.goal > 0 ? (s.earned / s.goal) * 100 : 0;
              return (
                <tr key={s.e.id} className="border-b border-stone-100 dark:border-stone-800">
                  <td className="px-3 py-2">
                    <div className="font-medium">{s.e.name}</div>
                    <div className="text-xs text-stone-500 dark:text-stone-400">{s.e.position}</div>
                  </td>
                  <td className="px-3 py-2 text-sm text-stone-600 dark:text-stone-300">{shiftLabel(s.i, s.hours)}</td>
                  <td className="px-3 py-2 text-right">{fmt(s.hours)}</td>
                  <td className="px-3 py-2 text-right">{fmt(s.rate)}</td>
                  <td className="px-3 py-2 text-right">{fmt(s.goal)}</td>
                  <td className="px-3 py-2 text-right font-semibold">{fmt(s.earned)}</td>
                  <td className="px-3 py-2">
                    <div className="relative h-2.5 overflow-hidden rounded-full bg-stone-200/70 dark:bg-stone-700/70">
                      <motion.div
                        className={`h-full rounded-full ${s.v.label === "Overworked" ? "bg-rose-500" : s.v.label.startsWith("Behind") || s.v.label.startsWith("Under") ? "bg-amber-400" : "bg-emerald-500"}`}
                        initial={{ width: 0 }}
                        animate={{ width: `${Math.min(100, pct)}%` }}
                        transition={{ type: "spring", stiffness: 100, damping: 20 }}
                      />
                      {progress > 0 && progress < 1 && s.goal > 0 && (
                        <div className="absolute inset-y-0 w-0.5 bg-stone-900/60 dark:bg-white/70" style={{ left: `${progress * 100}%` }} title="Where they should be by now" />
                      )}
                    </div>
                    <div className="mt-0.5 text-xs text-stone-500 dark:text-stone-400">{s.goal ? `${Math.round(pct)}% of goal` : "—"}</div>
                  </td>
                  <td className="px-3 py-2">
                    <span className={`rounded-full px-2 py-0.5 text-sm font-medium ${s.v.cls}`}>{s.v.label}</span>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {progress > 0 && progress < 1 && <p className="text-sm text-stone-500 dark:text-stone-400">The dark tick on each bar is where someone should be by now for an even pace through the day.</p>}
    </div>
  );
}

export default function TeamPage() {
  return (
    <Suspense>
      <Team />
    </Suspense>
  );
}
