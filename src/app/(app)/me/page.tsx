"use client";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useMemo, useState } from "react";
import { ClickSpark, CountUp, Fill } from "@/components/fx";
import { SampleNote } from "@/components/sample-note";
import { ErrorNote } from "@/components/ui";
import { appointmentStatus, appointmentStepCredits, computeTotals, fmt } from "@/lib/credits";
import { displayTime, todayISO } from "@/lib/dates";
import { goalRate, scheduledHours, shiftLabel } from "@/lib/mock/plan";
import { useShop } from "@/lib/shop-context";
import { supabase } from "@/lib/supabase/client";
import { STEPS, STEP_LABELS, type Step } from "@/lib/types";
import { useBoardData, type AppointmentRow } from "@/lib/use-board-data";

const ME_KEY = "grooming-credits.me";

/**
 * "My day": a phone view for one groomer. Pick your name once, then sign off
 * the steps you finish right from your pocket. Built for big teams where one
 * shared tablet becomes a queue.
 */
export default function MyDayPage() {
  const { shop, employees } = useShop();
  const day = todayISO();
  const { appointments, tasks, error, reload } = useBoardData(shop.id, day, day);
  const [meId, setMeId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  useEffect(() => {
    const saved = localStorage.getItem(`${ME_KEY}.${shop.id}`);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- read saved choice on mount
    setMeId(saved && employees.some((e) => e.id === saved) ? saved : null);
  }, [shop.id, employees]);

  const choose = (id: string | null) => {
    if (id) localStorage.setItem(`${ME_KEY}.${shop.id}`, id);
    else localStorage.removeItem(`${ME_KEY}.${shop.id}`);
    setMeId(id);
  };

  const totals = useMemo(
    () => computeTotals({ services: appointments.flatMap((a) => a.appointment_services), signoffs: appointments.flatMap((a) => a.step_signoffs), tasks }),
    [appointments, tasks],
  );

  const active = employees.filter((e) => e.active);
  const meIndex = active.findIndex((e) => e.id === meId);
  const me = active[meIndex];

  if (!me) {
    return (
      <div className="mx-auto max-w-md space-y-4">
        <h1 className="text-2xl font-semibold">Who&apos;s grooming?</h1>
        <p className="text-stone-600 dark:text-stone-300">Pick your name. This phone remembers you.</p>
        <div className="grid grid-cols-2 gap-2">
          {active.map((e, i) => (
            <motion.button
              key={e.id}
              onClick={() => choose(e.id)}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.03 }}
              className="min-h-16 rounded-2xl border border-stone-200 bg-white px-4 text-left shadow-md hover:border-teal-500 dark:border-stone-700 dark:bg-stone-900"
            >
              <div className="text-lg font-semibold">{e.name}</div>
              <div className="text-sm text-stone-500 dark:text-stone-400">{e.position ?? "Staff"}</div>
            </motion.button>
          ))}
        </div>
      </div>
    );
  }

  const hours = scheduledHours(meIndex, day);
  const goal = hours * goalRate(me);
  const earned = totals.byEmployee[me.id]?.total ?? 0;

  async function sign(appt: AppointmentRow, step: Step, mine: boolean) {
    setActionError(null);
    const sb = supabase();
    const { error } = mine
      ? await sb.from("step_signoffs").delete().eq("appointment_id", appt.id).eq("step", step)
      : await sb
          .from("step_signoffs")
          .upsert(
            { shop_id: shop.id, appointment_id: appt.id, step, employee_id: me.id, signed_at: new Date().toISOString() },
            { onConflict: "appointment_id,step" },
          );
    if (error) setActionError(error.message);
    reload();
  }

  const inBuilding = appointments
    .map((a) => ({ a, credits: appointmentStepCredits(a.appointment_services) }))
    .map((x) => ({ ...x, status: appointmentStatus(x.a, x.credits, x.a.step_signoffs) }))
    .filter((x) => x.status === "in");
  const mineFirst = [...inBuilding].sort((x, y) => Number(y.a.lead_employee_id === me.id) - Number(x.a.lead_employee_id === me.id));

  return (
    <div className="mx-auto max-w-md space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold">Hi, {me.name}</h1>
          <p className="text-sm text-stone-500 dark:text-stone-400">Shift {shiftLabel(meIndex, hours)}</p>
        </div>
        <button className="min-h-11 rounded-lg px-3 text-sm text-stone-500 underline dark:text-stone-400" onClick={() => choose(null)}>
          Not you?
        </button>
      </div>

      <div className="rounded-3xl bg-gradient-to-br from-teal-600 via-teal-700 to-emerald-800 p-4 text-white shadow-lg shadow-teal-900/20">
        <div className="text-sm opacity-80">Your credits today</div>
        <div className="text-4xl font-bold tabular-nums">
          <CountUp value={earned} />
          <span className="text-lg font-normal opacity-70"> / {fmt(goal)} goal</span>
        </div>
        <Fill value={earned} max={goal} className="mt-2 h-2 bg-white/20" barClass="bg-white" />
        <div className="mt-1.5 text-sm opacity-90">
          {goal === 0 ? "You're off today." : earned >= goal ? "Goal hit. Nice work!" : `${fmt(goal - earned)} credits to go`}
        </div>
      </div>
      <SampleNote>Shift times and goals are sample numbers until we have the hours tab.</SampleNote>
      <ErrorNote error={error ?? actionError} />

      <h2 className="text-lg font-semibold">In the building ({inBuilding.length})</h2>
      <ul className="space-y-2">
        <AnimatePresence initial={false}>
          {mineFirst.map(({ a, credits }) => (
            <motion.li
              key={a.id}
              layout
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, x: 40 }}
              className="rounded-2xl border border-stone-200 bg-white p-3 shadow-md dark:border-stone-700 dark:bg-stone-900"
            >
              <div className="mb-2 flex items-baseline justify-between">
                <div className="text-lg font-semibold">
                  {a.pet_name}
                  {a.lead_employee_id === me.id && <span className="ml-2 rounded-full bg-teal-100 px-2 py-0.5 text-xs font-medium text-teal-800 dark:bg-teal-900 dark:text-teal-200">yours</span>}
                </div>
                <div className="text-sm text-stone-500 dark:text-stone-400">
                  {displayTime(a.time_in)} · {a.appointment_services.map((s) => s.code).join(" + ")}
                </div>
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                {STEPS.filter((s) => credits[s] > 0).map((s) => {
                  const so = a.step_signoffs.find((x) => x.step === s);
                  const mine = so?.employee_id === me.id;
                  const other = so && !mine ? employees.find((e) => e.id === so.employee_id)?.name ?? "someone" : null;
                  return (
                    <ClickSpark key={s}>
                      <button
                        disabled={!!other}
                        onClick={() => sign(a, s, mine)}
                        className={`min-h-14 w-full rounded-xl border px-2 text-left text-sm transition ${
                          mine
                            ? "border-emerald-500 bg-emerald-500 text-white"
                            : other
                              ? "border-stone-200 bg-stone-100 text-stone-400 dark:border-stone-700 dark:bg-stone-800"
                              : "border-stone-300 bg-white hover:border-teal-500 dark:border-stone-600 dark:bg-stone-900"
                        }`}
                      >
                        <div className="font-semibold">{STEP_LABELS[s]}</div>
                        <div className="text-xs opacity-80">{mine ? "✓ you · tap to undo" : other ? `✓ ${other}` : `${fmt(credits[s])} cr · tap when done`}</div>
                      </button>
                    </ClickSpark>
                  );
                })}
              </div>
            </motion.li>
          ))}
        </AnimatePresence>
      </ul>
      {inBuilding.length === 0 && <p className="py-6 text-center text-stone-500 dark:text-stone-400">No pets waiting on a step right now.</p>}
    </div>
  );
}
