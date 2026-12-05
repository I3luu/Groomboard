"use client";
import { AnimatePresence, motion } from "motion/react";
import { ClickSpark, ShinyText } from "./fx";
import { appointmentStatus, appointmentStepCredits, fmt, sumSteps, type AppointmentStatus } from "@/lib/credits";
import { displayTime } from "@/lib/dates";
import { useShop } from "@/lib/shop-context";
import { STEPS, STEP_LABELS, type Step } from "@/lib/types";
import type { AppointmentRow } from "@/lib/use-board-data";

const statusStyle: Record<AppointmentStatus, { card: string; badge: string; label: string }> = {
  booked: { card: "border-stone-300 dark:border-stone-600 bg-white dark:bg-stone-900", badge: "bg-stone-100 dark:bg-stone-800 text-stone-600 dark:text-stone-300", label: "Not here yet" },
  in: { card: "border-amber-400 bg-amber-50 dark:bg-[#271b0d]", badge: "bg-amber-100 dark:bg-amber-900/60 text-amber-800 dark:text-amber-200", label: "In the building" },
  ready: { card: "ready-glow border-emerald-500 bg-emerald-50 dark:bg-[#0d2620]", badge: "bg-gradient-to-r from-emerald-500 to-teal-600 text-white shadow-sm", label: "Ready for pickup" },
  picked_up: { card: "border-stone-300 dark:border-stone-600 bg-stone-100 dark:bg-stone-800 opacity-75 saturate-50", badge: "bg-stone-200 dark:bg-stone-700 text-stone-600 dark:text-stone-300", label: "Picked up" },
};

export function AppointmentCard({
  appt,
  onCheckIn,
  onUndoCheckIn,
  onPickedUp,
  onUndoPickedUp,
  onStep,
  onEdit,
}: {
  appt: AppointmentRow;
  onCheckIn: () => void;
  onUndoCheckIn: () => void;
  onPickedUp: () => void;
  onUndoPickedUp: () => void;
  onStep: (step: Step) => void;
  onEdit: () => void;
}) {
  const { employees } = useShop();
  const name = (id: string | null | undefined) => employees.find((e) => e.id === id)?.name ?? "?";
  const credits = appointmentStepCredits(appt.appointment_services);
  const status = appointmentStatus(appt, credits, appt.step_signoffs);
  const style = statusStyle[status];
  const signed = new Map(appt.step_signoffs.map((s) => [s.step, s.employee_id]));

  return (
    <div className={`rounded-2xl border-2 p-3 shadow-md transition-colors duration-500 ${style.card}`}>
      <div className="flex flex-wrap items-start gap-x-4 gap-y-2">
        <button onClick={onEdit} className="min-w-0 flex-1 basis-full text-left sm:basis-auto" aria-label={`Edit ${appt.pet_name}`}>
          <div className="flex flex-wrap items-baseline gap-x-3">
            <span className="text-sm font-medium tabular-nums text-stone-500 dark:text-stone-400">{displayTime(appt.time_in) || "No time"}</span>
            <span className="text-xl font-semibold">{appt.pet_name}</span>
            <span className="font-mono text-sm text-stone-600 dark:text-stone-300">
              {appt.appointment_services.map((s) => s.code).join(", ") || "no codes"}
            </span>
            <span className="text-sm text-stone-500 dark:text-stone-400">{fmt(sumSteps(credits))} cr</span>
          </div>
          <div className="mt-0.5 text-sm text-stone-500 dark:text-stone-400">
            {appt.lead_employee_id && <>Lead: {name(appt.lead_employee_id)}</>}
            {appt.notes && <span className="ml-2 font-medium text-stone-700 dark:text-stone-200">{appt.notes}</span>}
            {appt.time_out && <span className="ml-2">Out {displayTime(appt.time_out)}</span>}
          </div>
        </button>
        <div className="flex items-center gap-2">
          <AnimatePresence mode="popLayout" initial={false}>
            <motion.span
              key={status}
              initial={{ opacity: 0, scale: 0.8 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.8 }}
              transition={{ type: "spring", stiffness: 500, damping: 30 }}
              className={`rounded-full px-3 py-1 text-sm font-medium ${style.badge}`}
            >
              {status === "ready" ? <ShinyText>{style.label}</ShinyText> : style.label}
            </motion.span>
          </AnimatePresence>
          {status === "booked" && (
            <button onClick={onCheckIn} className="min-h-11 rounded-xl bg-gradient-to-b from-amber-400 to-amber-500 px-4 font-semibold text-white shadow-md shadow-amber-900/15 hover:from-amber-500 hover:to-amber-600 active:scale-95">
              Check in
            </button>
          )}
          {status === "in" && (
            <button onClick={onUndoCheckIn} className="min-h-11 rounded-lg px-3 text-sm text-stone-500 dark:text-stone-400 hover:bg-stone-200/60 dark:hover:bg-stone-700/60">
              Undo check-in
            </button>
          )}
          {status === "ready" && (
            <button onClick={onPickedUp} className="min-h-11 rounded-xl bg-gradient-to-b from-emerald-600 to-emerald-700 px-4 font-semibold text-white shadow-md shadow-emerald-900/20 hover:from-emerald-700 hover:to-emerald-800 active:scale-95">
              Mark picked up
            </button>
          )}
          {status === "picked_up" && (
            <button onClick={onUndoPickedUp} className="min-h-11 rounded-lg px-3 text-sm text-stone-500 dark:text-stone-400 hover:bg-stone-200/60 dark:hover:bg-stone-700/60">
              Undo
            </button>
          )}
        </div>
      </div>

      <div className="mt-3 grid grid-cols-5 gap-1.5">
        {STEPS.map((step) => {
          const c = credits[step];
          const who = signed.get(step);
          if (c === 0 && !who) {
            return (
              <div key={step} className="flex min-h-14 flex-col items-center justify-center rounded-lg text-xs text-stone-300 dark:text-stone-600">
                {STEP_LABELS[step]}
              </div>
            );
          }
          return (
            <ClickSpark key={step}>
              <motion.button
                onClick={() => onStep(step)}
                whileTap={{ scale: 0.94 }}
                className={`flex min-h-14 w-full flex-col items-center justify-center rounded-xl border px-1 py-1 text-center transition-colors duration-300 ${
                  who
                    ? "border-transparent bg-gradient-to-b from-teal-600 to-teal-700 text-white shadow-md shadow-teal-900/20"
                    : "border-stone-300 dark:border-stone-600 bg-stone-50 dark:bg-stone-800 text-stone-700 dark:text-stone-200 hover:border-teal-500 hover:bg-teal-50 dark:hover:bg-teal-950"
                }`}
              >
                <span className="text-xs opacity-80">
                  {STEP_LABELS[step]} · {fmt(c)}
                </span>
                <AnimatePresence mode="wait" initial={false}>
                  <motion.span
                    key={who ?? "none"}
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    transition={{ duration: 0.18 }}
                    className="block max-w-full truncate text-base font-semibold"
                  >
                    {who ? name(who) : "Sign"}
                  </motion.span>
                </AnimatePresence>
              </motion.button>
            </ClickSpark>
          );
        })}
      </div>
    </div>
  );
}
