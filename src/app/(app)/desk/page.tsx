"use client";
import { AnimatePresence, motion } from "motion/react";
import { Suspense, useState } from "react";
import { DateNav } from "@/components/date-nav";
import { ShinyText } from "@/components/fx";
import { Button, ErrorNote } from "@/components/ui";
import { appointmentStatus, appointmentStepCredits, sumSteps, fmt, type AppointmentStatus } from "@/lib/credits";
import { displayTime, nowTime } from "@/lib/dates";
import { useShop } from "@/lib/shop-context";
import { supabase } from "@/lib/supabase/client";
import { STEPS, STEP_LABELS } from "@/lib/types";
import { useBoardData, type AppointmentRow } from "@/lib/use-board-data";
import { useDayParam } from "@/lib/use-day-param";

const COLUMNS: { key: AppointmentStatus; title: string; empty: string; tone: string; dot: string }[] = [
  { key: "booked", title: "Arriving", empty: "Everyone booked is here.", tone: "border-sky-300 dark:border-sky-800", dot: "bg-sky-500" },
  { key: "in", title: "Being groomed", empty: "No pets in progress.", tone: "border-amber-300 dark:border-amber-800", dot: "bg-amber-500" },
  { key: "ready", title: "Ready for pickup", empty: "Nobody waiting to go home.", tone: "border-emerald-400 dark:border-emerald-700", dot: "bg-emerald-500" },
];

/** Front desk: who's coming, who's in, who can go home. One tap to check in or hand back. */
function Desk() {
  const { shop, employees } = useShop();
  const [day, setDay] = useDayParam();
  const { appointments, error, reload } = useBoardData(shop.id, day, day);
  const [actionError, setActionError] = useState<string | null>(null);
  const [showDone, setShowDone] = useState(false);
  const name = (id: string | null) => employees.find((e) => e.id === id)?.name ?? "—";

  const rows = appointments.map((a) => {
    const credits = appointmentStepCredits(a.appointment_services);
    return { a, credits, status: appointmentStatus(a, credits, a.step_signoffs) };
  });
  const done = rows.filter((r) => r.status === "picked_up");

  async function update(id: string, fields: Record<string, unknown>) {
    setActionError(null);
    const { error } = await supabase().from("appointments").update(fields).eq("id", id);
    if (error) setActionError(error.message);
    reload();
  }

  const card = ({ a, credits, status }: (typeof rows)[number]) => {
    const needed = STEPS.filter((s) => credits[s] > 0);
    const signed = new Set(a.step_signoffs.map((s) => s.step));
    const nextStep = needed.find((s) => !signed.has(s));
    return (
      <motion.li
        key={a.id}
        layout
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.95 }}
        className={`rounded-2xl border bg-white p-3 shadow-md dark:bg-stone-900 ${status === "ready" ? "ready-glow border-emerald-400" : "border-stone-200 dark:border-stone-700"}`}
      >
        <div className="flex items-start justify-between gap-2">
          <div>
            <div className="text-lg font-semibold leading-tight">{status === "ready" ? <ShinyText>{a.pet_name}</ShinyText> : a.pet_name}</div>
            <div className="text-sm text-stone-500 dark:text-stone-400">
              {displayTime(a.time_in)} · {a.appointment_services.map((s) => s.code).join(" + ") || "no codes"} · {name(a.lead_employee_id)}
            </div>
          </div>
          <span className="rounded-full bg-stone-100 px-2 py-0.5 text-sm font-semibold tabular-nums dark:bg-stone-800">{fmt(sumSteps(credits))} cr</span>
        </div>
        {a.notes && <p className="mt-1.5 rounded-lg bg-amber-50 px-2 py-1 text-sm text-amber-900 dark:bg-amber-950/50 dark:text-amber-200">{a.notes}</p>}
        {status !== "booked" && (
          <div className="mt-2 flex gap-1" aria-label="Progress">
            {needed.map((s) => (
              <div key={s} className="flex-1">
                <div className={`h-1.5 rounded-full ${signed.has(s) ? "bg-emerald-500" : s === nextStep ? "animate-pulse bg-amber-400" : "bg-stone-200 dark:bg-stone-700"}`} />
                <div className="mt-0.5 text-center text-[11px] text-stone-500 dark:text-stone-400">{STEP_LABELS[s]}</div>
              </div>
            ))}
          </div>
        )}
        <div className="mt-2.5 flex gap-2">
          {status === "booked" && (
            <Button variant="primary" className="flex-1" onClick={() => update(a.id, { arrived_at: new Date().toISOString() })}>
              Check in
            </Button>
          )}
          {status === "in" && <p className="text-sm text-stone-500 dark:text-stone-400">Next up: {nextStep ? STEP_LABELS[nextStep] : "—"}</p>}
          {status === "ready" && (
            <Button
              variant="primary"
              className="flex-1"
              onClick={() => update(a.id, { picked_up_at: new Date().toISOString(), ...(a.time_out ? {} : { time_out: nowTime() }) })}
            >
              Picked up
            </Button>
          )}
        </div>
      </motion.li>
    );
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <DateNav day={day} onChange={setDay} />
        <div className="flex gap-2 text-sm">
          <span className="rounded-full bg-white px-3 py-1.5 font-medium shadow-sm dark:bg-stone-900">{rows.length} booked</span>
          <span className="rounded-full bg-white px-3 py-1.5 font-medium shadow-sm dark:bg-stone-900">{done.length} gone home</span>
        </div>
      </div>
      <ErrorNote error={error ?? actionError} />
      <div className="grid gap-4 md:grid-cols-3">
        {COLUMNS.map((col) => {
          const list = rows.filter((r) => r.status === col.key);
          return (
            <section key={col.key} className={`rounded-3xl border-t-4 bg-white/70 p-3 shadow-sm backdrop-blur dark:bg-stone-900/70 ${col.tone}`}>
              <h2 className="mb-2 flex items-center gap-2 text-lg font-semibold">
                <span className={`h-2.5 w-2.5 rounded-full ${col.dot}`} />
                {col.title}
                <span className="ml-auto rounded-full bg-stone-100 px-2 text-sm dark:bg-stone-800">{list.length}</span>
              </h2>
              <ul className="space-y-2">
                <AnimatePresence initial={false}>{list.map(card)}</AnimatePresence>
              </ul>
              {list.length === 0 && <p className="py-6 text-center text-sm text-stone-500 dark:text-stone-400">{col.empty}</p>}
            </section>
          );
        })}
      </div>
      {done.length > 0 && (
        <div>
          <button className="text-sm font-medium text-stone-600 underline dark:text-stone-300" onClick={() => setShowDone(!showDone)}>
            {showDone ? "Hide" : "Show"} {done.length} picked up
          </button>
          {showDone && (
            <ul className="mt-2 flex flex-wrap gap-2">
              {done.map(({ a }) => (
                <li key={a.id} className="flex items-center gap-2 rounded-full bg-white px-3 py-1.5 text-sm shadow-sm dark:bg-stone-900">
                  {a.pet_name} <span className="text-stone-400">{displayTime(a.time_out)}</span>
                  <button className="text-stone-500 underline" onClick={() => update(a.id, { picked_up_at: null })}>
                    undo
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}

export default function DeskPage() {
  return (
    <Suspense>
      <Desk />
    </Suspense>
  );
}
