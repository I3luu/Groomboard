"use client";
import { motion } from "motion/react";
import { Suspense, useMemo, useState } from "react";
import { SampleNote } from "@/components/sample-note";
import { ErrorNote } from "@/components/ui";
import { computeTotals, fmt, round2 } from "@/lib/credits";
import { addDays, shortDate, todayISO, weekStart } from "@/lib/dates";
import { BOOKING_TARGET, dayCapacity, sampleBooked } from "@/lib/mock/plan";
import { useShop } from "@/lib/shop-context";
import { useBoardData } from "@/lib/use-board-data";

const DOW = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

function tone(ratio: number) {
  if (ratio > 0.95) return { bar: "bg-rose-500", text: "text-rose-700 dark:text-rose-300", label: "Overbooked" };
  if (ratio > BOOKING_TARGET + 0.05) return { bar: "bg-amber-400", text: "text-amber-700 dark:text-amber-300", label: "Tight" };
  if (ratio >= BOOKING_TARGET - 0.1) return { bar: "bg-emerald-500", text: "text-emerald-700 dark:text-emerald-300", label: "On target" };
  return { bar: "bg-sky-400", text: "text-sky-700 dark:text-sky-300", label: "Room to book" };
}

/**
 * Booking capacity: credits booked vs what the scheduled team can do, so the
 * front desk books to ~80% and leaves room for walk-ins, add-ons and the
 * dog that takes twice as long.
 */
function Capacity() {
  const { shop, employees } = useShop();
  const [start, setStart] = useState(() => weekStart(todayISO()));
  const end = addDays(start, 13);
  const { appointments, tasks, error } = useBoardData(shop.id, start, end);

  const days = useMemo(() => {
    const out = [];
    for (let i = 0; i < 14; i++) {
      const d = addDays(start, i);
      const appts = appointments.filter((a) => a.day === d);
      const capacity = round2(dayCapacity(employees, d));
      const real = appts.length > 0;
      const booked = real
        ? computeTotals({ services: appts.flatMap((a) => a.appointment_services), signoffs: [], tasks: tasks.filter((t) => t.day === d) }).bookedTotal
        : d >= todayISO() && capacity > 0
          ? sampleBooked(capacity, d)
          : 0;
      out.push({ d, i, capacity, booked, real, pets: appts.length });
    }
    return out;
  }, [start, appointments, tasks, employees]);

  const maxCap = Math.max(1, ...days.map((d) => d.capacity));
  const open = days.filter((d) => d.d >= todayISO() && d.capacity > 0);
  const toBook = round2(open.reduce((t, d) => t + Math.max(0, d.capacity * BOOKING_TARGET - d.booked), 0));

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <button className="min-h-11 min-w-11 rounded-lg border border-stone-300 bg-white px-3 text-lg dark:border-stone-600 dark:bg-stone-900" onClick={() => setStart(addDays(start, -7))} aria-label="Previous week">
          ‹
        </button>
        <button className="min-h-11 min-w-11 rounded-lg border border-stone-300 bg-white px-3 text-lg dark:border-stone-600 dark:bg-stone-900" onClick={() => setStart(addDays(start, 7))} aria-label="Next week">
          ›
        </button>
        <h1 className="text-xl font-semibold sm:text-2xl">
          {shortDate(start)} – {shortDate(end)}
        </h1>
      </div>
      <SampleNote>
        Capacity = each person&apos;s scheduled hours × their credit goal per hour (placeholder schedule). Days with real bookings use them; later days show
        sample bookings, marked with a dotted outline.
      </SampleNote>
      <ErrorNote error={error} />

      <div className="grid gap-2 sm:grid-cols-3">
        <div className="rounded-2xl bg-gradient-to-br from-teal-600 via-teal-700 to-emerald-800 px-4 py-3 text-white shadow-lg">
          <div className="text-sm opacity-80">Credits you can still book (to {Math.round(BOOKING_TARGET * 100)}%)</div>
          <div className="text-3xl font-bold tabular-nums">{fmt(toBook)}</div>
        </div>
        <div className="rounded-2xl border border-stone-200 bg-white px-4 py-3 shadow-md dark:border-stone-700 dark:bg-stone-900">
          <div className="text-sm text-stone-500 dark:text-stone-400">Overbooked days ahead</div>
          <div className="text-3xl font-bold tabular-nums">{open.filter((d) => d.booked / d.capacity > 0.95).length}</div>
        </div>
        <div className="rounded-2xl border border-stone-200 bg-white px-4 py-3 shadow-md dark:border-stone-700 dark:bg-stone-900">
          <div className="text-sm text-stone-500 dark:text-stone-400">Target</div>
          <div className="text-lg font-semibold">Book {Math.round(BOOKING_TARGET * 100)}%, keep {Math.round((1 - BOOKING_TARGET) * 100)}% open</div>
        </div>
      </div>

      <div className="rounded-3xl border border-stone-200 bg-white p-4 shadow-md dark:border-stone-700 dark:bg-stone-900">
        <div className="grid grid-cols-7 gap-2">
          {days.map((x) => {
            const ratio = x.capacity ? x.booked / x.capacity : 0;
            const t = tone(ratio);
            const h = 180;
            const capH = (x.capacity / maxCap) * h;
            const bookedH = Math.min(x.booked, x.capacity * 1.15) / maxCap * h;
            const isToday = x.d === todayISO();
            return (
              <div key={x.d} className={`rounded-2xl p-2 ${isToday ? "bg-teal-50 ring-2 ring-teal-500 dark:bg-teal-950/50" : ""}`}>
                <div className="text-center text-xs font-medium text-stone-500 dark:text-stone-400">
                  {DOW[x.i % 7]} <span className="text-stone-400">{shortDate(x.d).replace(/^\w+,?\s*/, "")}</span>
                </div>
                <div className="relative mx-auto mt-2 w-10" style={{ height: h }}>
                  {x.capacity > 0 ? (
                    <>
                      <div className="absolute bottom-0 w-full rounded-lg bg-stone-100 dark:bg-stone-800" style={{ height: capH }} />
                      <div className="absolute w-full border-t-2 border-dashed border-stone-400 dark:border-stone-500" style={{ bottom: capH * BOOKING_TARGET }} title="80% target" />
                      <motion.div
                        className={`absolute bottom-0 w-full rounded-lg ${t.bar} ${x.real ? "" : "opacity-60 outline-2 outline-dotted outline-offset-1 outline-stone-400"}`}
                        initial={{ height: 0 }}
                        animate={{ height: bookedH }}
                        transition={{ type: "spring", stiffness: 90, damping: 18, delay: x.i * 0.03 }}
                      />
                    </>
                  ) : (
                    <div className="absolute inset-x-0 bottom-0 text-center text-xs text-stone-400">Closed</div>
                  )}
                </div>
                {x.capacity > 0 && (
                  <div className="mt-1.5 text-center">
                    <div className="text-sm font-semibold tabular-nums">
                      {fmt(x.booked)}<span className="font-normal text-stone-400">/{fmt(x.capacity)}</span>
                    </div>
                    <div className={`text-[11px] font-medium ${t.text}`}>{t.label}</div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
        <div className="mt-3 flex flex-wrap gap-3 text-xs text-stone-500 dark:text-stone-400">
          <span className="flex items-center gap-1"><span className="h-2.5 w-2.5 rounded bg-sky-400" />Room to book</span>
          <span className="flex items-center gap-1"><span className="h-2.5 w-2.5 rounded bg-emerald-500" />On target</span>
          <span className="flex items-center gap-1"><span className="h-2.5 w-2.5 rounded bg-amber-400" />Tight</span>
          <span className="flex items-center gap-1"><span className="h-2.5 w-2.5 rounded bg-rose-500" />Overbooked</span>
          <span className="flex items-center gap-1"><span className="w-4 border-t-2 border-dashed border-stone-400" />{Math.round(BOOKING_TARGET * 100)}% line</span>
        </div>
      </div>
    </div>
  );
}

export default function CapacityPage() {
  return (
    <Suspense>
      <Capacity />
    </Suspense>
  );
}
