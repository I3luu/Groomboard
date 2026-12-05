"use client";
import { AnimatePresence, motion } from "motion/react";
import { Suspense, useMemo, useState } from "react";
import { AppointmentCard } from "@/components/appointment-card";
import { AppointmentForm } from "@/components/appointment-form";
import { DateNav } from "@/components/date-nav";
import { EmployeePicker } from "@/components/employee-picker";
import { TaskList } from "@/components/task-list";
import { EmployeeTotals, StepTotals } from "@/components/totals-tables";
import { Button, ErrorNote } from "@/components/ui";
import { appointmentStatus, appointmentStepCredits, computeTotals, fmt } from "@/lib/credits";
import { nowTime } from "@/lib/dates";
import { useShop } from "@/lib/shop-context";
import { supabase } from "@/lib/supabase/client";
import { STEP_LABELS, type Step } from "@/lib/types";
import { useBoardData, type AppointmentRow } from "@/lib/use-board-data";
import { useDayParam } from "@/lib/use-day-param";

type Filter = "all" | "here" | "ready";

function Board() {
  const { shop, employees } = useShop();
  const [day, setDay] = useDayParam();
  const { appointments, tasks, loading, error, reload } = useBoardData(shop.id, day, day);
  const [editing, setEditing] = useState<AppointmentRow | "new" | null>(null);
  const [signing, setSigning] = useState<{ appt: AppointmentRow; step: Step } | null>(null);
  const [filter, setFilter] = useState<Filter>("all");
  const [actionError, setActionError] = useState<string | null>(null);

  const totals = useMemo(
    () =>
      computeTotals({
        services: appointments.flatMap((a) => a.appointment_services),
        signoffs: appointments.flatMap((a) => a.step_signoffs),
        tasks,
      }),
    [appointments, tasks],
  );

  const withStatus = appointments.map((a) => ({
    a,
    status: appointmentStatus(a, appointmentStepCredits(a.appointment_services), a.step_signoffs),
  }));
  const counts = {
    all: withStatus.length,
    here: withStatus.filter((x) => x.status === "in" || x.status === "ready").length,
    ready: withStatus.filter((x) => x.status === "ready").length,
  };
  // Picked-up pets drop to the bottom so the live work stays on top.
  withStatus.sort((x, y) => Number(x.status === "picked_up") - Number(y.status === "picked_up"));
  const shown = withStatus.filter(({ status }) =>
    filter === "all" ? true : filter === "ready" ? status === "ready" : status === "in" || status === "ready",
  );

  async function run(p: PromiseLike<{ error: { message: string } | null }>) {
    setActionError(null);
    const { error } = await p;
    if (error) setActionError(error.message);
    reload();
  }

  const sb = supabase();
  const update = (id: string, fields: Record<string, unknown>) => run(sb.from("appointments").update(fields).eq("id", id));

  async function signStep(appt: AppointmentRow, step: Step, employeeId: string | null) {
    setSigning(null);
    if (employeeId) {
      await run(
        sb
          .from("step_signoffs")
          .upsert(
            { shop_id: shop.id, appointment_id: appt.id, step, employee_id: employeeId, signed_at: new Date().toISOString() },
            { onConflict: "appointment_id,step" },
          ),
      );
    } else {
      await run(sb.from("step_signoffs").delete().eq("appointment_id", appt.id).eq("step", step));
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <DateNav day={day} onChange={setDay} />
        <Button variant="primary" onClick={() => setEditing("new")}>
          + Add pet
        </Button>
      </div>

      <StepTotals totals={totals} />

      <div className="flex flex-wrap gap-1">
        {(
          [
            ["all", "All pets"],
            ["here", "In the building"],
            ["ready", "Ready for pickup"],
          ] as [Filter, string][]
        ).map(([f, label]) => (
          <button
            key={f}
            onClick={() => setFilter(f)}
            className={`min-h-11 rounded-full border px-4 text-sm font-medium ${
              filter === f ? "border-transparent bg-stone-900 text-white shadow-md dark:bg-teal-500 dark:text-stone-950" : "border-stone-300 dark:border-stone-600 bg-white dark:bg-stone-900 shadow-sm"
            }`}
          >
            {label} ({counts[f]})
          </button>
        ))}
      </div>

      <ErrorNote error={error ?? actionError} />

      <div className="space-y-2">
        {loading && appointments.length === 0 && <p className="text-stone-500 dark:text-stone-400">Loading…</p>}
        {!loading && appointments.length === 0 && (
          <p className="rounded-xl border border-dashed border-stone-300 dark:border-stone-600 p-6 text-center text-stone-500 dark:text-stone-400">
            No pets on the board for this day yet. Tap “Add pet” to start.
          </p>
        )}
        <AnimatePresence initial={false}>
        {shown.map(({ a }) => (
          <motion.div
            key={a.id}
            layout
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97 }}
            transition={{ type: "spring", stiffness: 300, damping: 32 }}
          >
          <AppointmentCard
            appt={a}
            onEdit={() => setEditing(a)}
            onCheckIn={() => update(a.id, { arrived_at: new Date().toISOString() })}
            onUndoCheckIn={() => update(a.id, { arrived_at: null })}
            onPickedUp={() =>
              update(a.id, { picked_up_at: new Date().toISOString(), ...(a.time_out ? {} : { time_out: nowTime() }) })
            }
            onUndoPickedUp={() => update(a.id, { picked_up_at: null })}
            onStep={(step) => setSigning({ appt: a, step })}
          />
          </motion.div>
        ))}
        </AnimatePresence>
      </div>

      <TaskList day={day} tasks={tasks} onChange={reload} />

      <section className="space-y-2">
        <h2 className="text-lg font-semibold">Credits today</h2>
        <EmployeeTotals totals={totals} employees={employees} />
      </section>

      {editing && (
        <AppointmentForm
          day={day}
          existing={editing === "new" ? undefined : editing}
          onClose={() => setEditing(null)}
          onSaved={reload}
        />
      )}
      {signing && (
        <EmployeePicker
          title={`${STEP_LABELS[signing.step]} for ${signing.appt.pet_name}`}
          subtitle={`${fmt(appointmentStepCredits(signing.appt.appointment_services)[signing.step])} credits. Who did it?`}
          current={signing.appt.step_signoffs.find((s) => s.step === signing.step)?.employee_id}
          onPick={(id) => signStep(signing.appt, signing.step, id)}
          onClear={() => signStep(signing.appt, signing.step, null)}
          onClose={() => setSigning(null)}
        />
      )}
    </div>
  );
}

export default function BoardPage() {
  return (
    <Suspense>
      <Board />
    </Suspense>
  );
}
