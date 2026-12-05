"use client";
import { useState } from "react";
import { appointmentStepCredits, fmt, num, sumSteps } from "@/lib/credits";
import { useShop } from "@/lib/shop-context";
import { supabase } from "@/lib/supabase/client";
import { STEPS, STEP_LABELS, type StepCredits } from "@/lib/types";
import type { AppointmentRow } from "@/lib/use-board-data";
import { CodePicker } from "./code-picker";
import { Button, ErrorNote, Field, Modal, inputClass } from "./ui";

type Item = StepCredits & { key: string; code: string; serviceId?: string; codeId?: string };

export function AppointmentForm({
  day,
  existing,
  onClose,
  onSaved,
}: {
  day: string;
  existing?: AppointmentRow;
  onClose: () => void;
  onSaved: () => void;
}) {
  const { shop, employees, codes } = useShop();
  const [pet, setPet] = useState(existing?.pet_name ?? "");
  const [timeIn, setTimeIn] = useState(existing?.time_in?.slice(0, 5) ?? "");
  const [timeOut, setTimeOut] = useState(existing?.time_out?.slice(0, 5) ?? "");
  const [lead, setLead] = useState(existing?.lead_employee_id ?? "");
  const [notes, setNotes] = useState(existing?.notes ?? "");
  const [items, setItems] = useState<Item[]>(
    existing?.appointment_services.map((s) => ({
      key: s.id,
      serviceId: s.id,
      code: s.code,
      precut: num(s.precut),
      bath: num(s.bath),
      dry: num(s.dry),
      clipper: num(s.clipper),
      scissor: num(s.scissor),
    })) ?? [],
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const split = appointmentStepCredits(items);
  const total = sumSteps(split);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const sb = supabase();
    const fields = {
      pet_name: pet.trim(),
      time_in: timeIn || null,
      time_out: timeOut || null,
      lead_employee_id: lead || null,
      notes: notes.trim() || null,
    };
    let apptId = existing?.id;
    if (existing) {
      const { error } = await sb.from("appointments").update(fields).eq("id", existing.id);
      if (error) return fail(error.message);
      const keep = new Set(items.filter((i) => i.serviceId).map((i) => i.serviceId));
      const removed = existing.appointment_services.filter((s) => !keep.has(s.id)).map((s) => s.id);
      if (removed.length) {
        const { error } = await sb.from("appointment_services").delete().in("id", removed);
        if (error) return fail(error.message);
      }
    } else {
      const { data, error } = await sb
        .from("appointments")
        .insert({ ...fields, shop_id: shop.id, day })
        .select("id")
        .single();
      if (error) return fail(error.message);
      apptId = data.id;
    }
    const added = items.filter((i) => !i.serviceId && i.codeId);
    if (added.length) {
      const { error } = await sb.from("appointment_services").insert(
        added.map((i) => ({ shop_id: shop.id, appointment_id: apptId, service_code_id: i.codeId })),
      );
      if (error) return fail(error.message);
    }
    setBusy(false);
    onSaved();
    onClose();
  }

  async function remove() {
    if (!existing) return;
    if (!window.confirm(`Remove ${existing.pet_name} from the board? Their step sign-offs are removed too.`)) return;
    setBusy(true);
    const { error } = await supabase().from("appointments").delete().eq("id", existing.id);
    if (error) return fail(error.message);
    onSaved();
    onClose();
  }

  function fail(msg: string) {
    setBusy(false);
    setError(msg);
  }

  return (
    <Modal title={existing ? `Edit ${existing.pet_name}` : "Add a pet"} onClose={onClose} wide>
      <form onSubmit={save} className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Pet name">
            <input className={inputClass} value={pet} onChange={(e) => setPet(e.target.value)} required autoFocus={!existing} />
          </Field>
          <Field label="Lead groomer">
            <select className={inputClass} value={lead} onChange={(e) => setLead(e.target.value)}>
              <option value="">None</option>
              {employees
                .filter((e) => e.active || e.id === lead)
                .map((e) => (
                  <option key={e.id} value={e.id}>
                    {e.name}
                  </option>
                ))}
            </select>
          </Field>
          <Field label="Time in">
            <input className={inputClass} type="time" value={timeIn} onChange={(e) => setTimeIn(e.target.value)} />
          </Field>
          <Field label="Time out">
            <input className={inputClass} type="time" value={timeOut} onChange={(e) => setTimeOut(e.target.value)} />
          </Field>
        </div>

        <div>
          <span className="mb-1 block text-sm font-medium text-stone-600 dark:text-stone-300">Service codes</span>
          <div className="mb-2 flex min-h-11 flex-wrap items-center gap-2 rounded-lg border border-dashed border-stone-300 dark:border-stone-600 p-2">
            {items.length === 0 && <span className="text-sm text-stone-400 dark:text-stone-500">No codes yet. Pick one below.</span>}
            {items.map((i) => (
              <span key={i.key} className="inline-flex items-center gap-1 rounded-full bg-teal-50 dark:bg-teal-950 py-1 pl-3 pr-1 font-mono text-teal-900 dark:text-teal-200">
                {i.code}
                <button
                  type="button"
                  aria-label={`Remove ${i.code}`}
                  onClick={() => setItems(items.filter((x) => x.key !== i.key))}
                  className="h-7 w-7 rounded-full text-lg leading-none hover:bg-teal-100 dark:hover:bg-teal-900"
                >
                  ×
                </button>
              </span>
            ))}
          </div>
          <CodePicker
            codes={codes}
            onAdd={(c) =>
              setItems([
                ...items,
                {
                  key: `${c.id}-${Date.now()}`,
                  codeId: c.id,
                  code: c.code,
                  precut: num(c.precut),
                  bath: num(c.bath),
                  dry: num(c.dry),
                  clipper: num(c.clipper),
                  scissor: num(c.scissor),
                },
              ])
            }
          />
        </div>

        <div className="grid grid-cols-6 gap-1 rounded-lg bg-stone-50 dark:bg-stone-800 p-2 text-center text-sm">
          {STEPS.map((s) => (
            <div key={s}>
              <div className="text-stone-500 dark:text-stone-400">{STEP_LABELS[s]}</div>
              <div className="font-semibold">{fmt(split[s])}</div>
            </div>
          ))}
          <div>
            <div className="text-stone-500 dark:text-stone-400">Total</div>
            <div className="font-semibold">{fmt(total)}</div>
          </div>
        </div>

        <Field label="Notes (e.g. EXPRESS, nails at pickup)">
          <input className={inputClass} value={notes} onChange={(e) => setNotes(e.target.value)} />
        </Field>

        <ErrorNote error={error} />
        <div className="flex flex-wrap justify-between gap-2">
          {existing ? (
            <Button type="button" variant="danger" onClick={remove} disabled={busy}>
              Remove from board
            </Button>
          ) : (
            <span />
          )}
          <div className="flex gap-2">
            <Button type="button" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" disabled={busy || !pet.trim()}>
              {busy ? "Saving…" : "Save"}
            </Button>
          </div>
        </div>
      </form>
    </Modal>
  );
}
