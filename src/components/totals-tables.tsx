"use client";
import { CATEGORIES, fmt, type Category, type Totals } from "@/lib/credits";
import { CountUp, Fill } from "./fx";
import type { Employee } from "@/lib/types";
import { STEP_LABELS } from "@/lib/types";

const label = (c: Category) => (c === "tasks" ? "Tasks" : STEP_LABELS[c]);

/** Per-step strip: booked credits and how many are signed off so far. */
export function StepTotals({ totals }: { totals: Totals }) {
  return (
    <div className="grid grid-cols-3 gap-2 sm:grid-cols-7">
      {CATEGORIES.map((c) => (
        <div key={c} className="rounded-2xl border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-900 px-3 py-2.5 shadow-md">
          <div className="text-xs font-medium text-stone-500 dark:text-stone-400">{label(c)}</div>
          <div className="text-lg font-semibold">
            <CountUp value={totals.earned[c]} />
            <span className="text-sm font-normal text-stone-400 dark:text-stone-500"> / {fmt(totals.booked[c])}</span>
          </div>
          <Fill value={totals.earned[c]} max={totals.booked[c]} className="mt-1.5" />
        </div>
      ))}
      <div className="col-span-3 rounded-2xl bg-gradient-to-br from-teal-600 via-teal-700 to-emerald-800 px-3 py-2.5 text-white shadow-lg shadow-teal-900/20 sm:col-span-1">
        <div className="text-xs font-medium opacity-80">Total</div>
        <div className="text-lg font-semibold">
          <CountUp value={totals.earnedTotal} />
          <span className="text-sm font-normal opacity-70"> / {fmt(totals.bookedTotal)}</span>
        </div>
        <Fill value={totals.earnedTotal} max={totals.bookedTotal} className="mt-1.5 bg-white/20" barClass="bg-white dark:bg-stone-900" />
      </div>
    </div>
  );
}

/** Credits earned per employee, broken down by step. */
export function EmployeeTotals({ totals, employees }: { totals: Totals; employees: Employee[] }) {
  const known = new Set(employees.map((e) => e.id));
  const rows = [
    ...employees.filter((e) => e.active || totals.byEmployee[e.id]),
    ...Object.keys(totals.byEmployee)
      .filter((id) => !known.has(id))
      .map((id) => ({ id, name: "Unknown", position: null }) as Pick<Employee, "id" | "name" | "position">),
  ];
  return (
    <div className="overflow-x-auto rounded-2xl border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-900 shadow-md">
      <table className="w-full min-w-[640px] text-left tabular-nums">
        <thead className="border-b border-stone-200 dark:border-stone-700 text-sm text-stone-500 dark:text-stone-400">
          <tr>
            <th className="px-3 py-2 font-medium">Employee</th>
            {CATEGORIES.map((c) => (
              <th key={c} className="px-3 py-2 text-right font-medium">
                {label(c)}
              </th>
            ))}
            <th className="px-3 py-2 text-right font-semibold text-stone-800 dark:text-stone-100">Total</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((e) => {
            const t = totals.byEmployee[e.id];
            return (
              <tr key={e.id} className="border-b border-stone-100 dark:border-stone-800 last:border-0">
                <td className="px-3 py-2 font-medium">
                  {e.name}
                  {e.position && <span className="ml-2 text-xs text-stone-400 dark:text-stone-500">{e.position}</span>}
                </td>
                {CATEGORIES.map((c) => (
                  <td key={c} className={`px-3 py-2 text-right ${t?.[c] ? "" : "text-stone-300 dark:text-stone-600"}`}>
                    {fmt(t?.[c] ?? 0)}
                  </td>
                ))}
                <td className="px-3 py-2 text-right font-semibold">
                  <CountUp value={t?.total ?? 0} />
                </td>
              </tr>
            );
          })}
          {rows.length === 0 && (
            <tr>
              <td className="px-3 py-4 text-stone-500 dark:text-stone-400" colSpan={CATEGORIES.length + 2}>
                No staff yet.
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}
