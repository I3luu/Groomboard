"use client";
import { Suspense, useMemo, useState } from "react";
import { DateNav } from "@/components/date-nav";
import { EmployeeTotals, StepTotals } from "@/components/totals-tables";
import { ErrorNote } from "@/components/ui";
import { computeTotals, fmt } from "@/lib/credits";
import { addDays, shortDate, weekStart } from "@/lib/dates";
import { useShop } from "@/lib/shop-context";
import { useBoardData } from "@/lib/use-board-data";
import { useDayParam } from "@/lib/use-day-param";

function Totals() {
  const { shop, employees } = useShop();
  const [day, setDay] = useDayParam();
  const [range, setRange] = useState<"day" | "week">("week");
  const from = range === "week" ? weekStart(day) : day;
  const to = range === "week" ? addDays(from, 6) : day;
  const { appointments, tasks, error } = useBoardData(shop.id, from, to);

  const days = useMemo(() => {
    const out: string[] = [];
    for (let d = from; d <= to; d = addDays(d, 1)) out.push(d);
    return out;
  }, [from, to]);

  const totalsFor = (filterDay?: string) => {
    const appts = filterDay ? appointments.filter((a) => a.day === filterDay) : appointments;
    return computeTotals({
      services: appts.flatMap((a) => a.appointment_services),
      signoffs: appts.flatMap((a) => a.step_signoffs),
      tasks: filterDay ? tasks.filter((t) => t.day === filterDay) : tasks,
    });
  };
  const totals = totalsFor();
  const perDay = days.map((d) => ({ day: d, totals: totalsFor(d) }));
  const staff = employees.filter((e) => e.active || totals.byEmployee[e.id]);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <DateNav
          day={range === "week" ? from : day}
          onChange={setDay}
          step={range === "week" ? 7 : 1}
          label={range === "week" ? `Week of ${shortDate(from)}` : undefined}
        />
        <div className="flex rounded-lg border border-stone-300 dark:border-stone-600 bg-white dark:bg-stone-900 p-1">
          {(["day", "week"] as const).map((r) => (
            <button
              key={r}
              onClick={() => setRange(r)}
              className={`min-h-10 rounded-md px-4 font-medium ${range === r ? "bg-teal-700 text-white" : "text-stone-600 dark:text-stone-300"}`}
            >
              {r === "day" ? "Day" : "Week"}
            </button>
          ))}
        </div>
      </div>
      <ErrorNote error={error} />

      <section className="space-y-2">
        <h2 className="text-lg font-semibold">By step</h2>
        <p className="text-sm text-stone-500 dark:text-stone-400">Signed off / booked.</p>
        <StepTotals totals={totals} />
      </section>

      <section className="space-y-2">
        <h2 className="text-lg font-semibold">By employee</h2>
        <EmployeeTotals totals={totals} employees={employees} />
      </section>

      {range === "week" && (
        <section className="space-y-2">
          <h2 className="text-lg font-semibold">Each day</h2>
          <div className="overflow-x-auto rounded-xl border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-900">
            <table className="w-full min-w-[720px] text-left tabular-nums">
              <thead className="border-b border-stone-200 dark:border-stone-700 text-sm text-stone-500 dark:text-stone-400">
                <tr>
                  <th className="px-3 py-2 font-medium">Employee</th>
                  {perDay.map((d) => (
                    <th key={d.day} className="px-3 py-2 text-right font-medium">
                      <button className="underline-offset-2 hover:underline" onClick={() => { setRange("day"); setDay(d.day); }}>
                        {shortDate(d.day)}
                      </button>
                    </th>
                  ))}
                  <th className="px-3 py-2 text-right font-semibold text-stone-800 dark:text-stone-100">Week</th>
                </tr>
              </thead>
              <tbody>
                {staff.map((e) => (
                  <tr key={e.id} className="border-b border-stone-100 dark:border-stone-800">
                    <td className="px-3 py-2 font-medium">{e.name}</td>
                    {perDay.map((d) => {
                      const v = d.totals.byEmployee[e.id]?.total ?? 0;
                      return (
                        <td key={d.day} className={`px-3 py-2 text-right ${v ? "" : "text-stone-300 dark:text-stone-600"}`}>
                          {fmt(v)}
                        </td>
                      );
                    })}
                    <td className="px-3 py-2 text-right font-semibold">{fmt(totals.byEmployee[e.id]?.total ?? 0)}</td>
                  </tr>
                ))}
                <tr className="bg-stone-50 dark:bg-stone-800 font-semibold">
                  <td className="px-3 py-2">Booked</td>
                  {perDay.map((d) => (
                    <td key={d.day} className="px-3 py-2 text-right">
                      {fmt(d.totals.bookedTotal)}
                    </td>
                  ))}
                  <td className="px-3 py-2 text-right">{fmt(totals.bookedTotal)}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}

export default function TotalsPage() {
  return (
    <Suspense>
      <Totals />
    </Suspense>
  );
}
