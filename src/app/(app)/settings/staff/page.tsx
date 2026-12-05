"use client";
import { useState } from "react";
import { Button, ErrorNote, inputClass } from "@/components/ui";
import { useShop } from "@/lib/shop-context";
import { supabase } from "@/lib/supabase/client";
import type { Employee } from "@/lib/types";

const POSITIONS = ["Groomer", "Bather", "Trainee", "Front desk", "Manager"];

function StaffRow({ e, canManage, onSaved }: { e: Employee; canManage: boolean; onSaved: () => void }) {
  const [name, setName] = useState(e.name);
  const [position, setPosition] = useState(e.position ?? "");
  const [error, setError] = useState<string | null>(null);
  const dirty = name !== e.name || position !== (e.position ?? "");

  async function save(fields: Partial<Employee>) {
    setError(null);
    const { error } = await supabase().from("employees").update(fields).eq("id", e.id);
    if (error) return setError(error.message.includes("duplicate") ? "Someone already has that name" : error.message);
    onSaved();
  }

  return (
    <div className={`flex flex-wrap items-center gap-2 rounded-xl border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-900 p-2 ${e.active ? "" : "opacity-60"}`}>
      <input className={`${inputClass} max-w-48`} value={name} disabled={!canManage} onChange={(ev) => setName(ev.target.value)} aria-label="Name" />
      <input className={`${inputClass} max-w-40`} value={position} disabled={!canManage} list="positions" placeholder="Position" onChange={(ev) => setPosition(ev.target.value)} aria-label="Position" />
      {canManage && dirty && (
        <Button variant="primary" onClick={() => save({ name: name.trim(), position: position.trim() || null })} disabled={!name.trim()}>
          Save
        </Button>
      )}
      <span className="flex-1" />
      {canManage && (
        <Button variant="ghost" onClick={() => save({ active: !e.active })}>
          {e.active ? "Mark as left" : "Bring back"}
        </Button>
      )}
      <ErrorNote error={error} />
    </div>
  );
}

export default function StaffPage() {
  const { shop, employees, reloadSettings, canManage } = useShop();
  const [name, setName] = useState("");
  const [position, setPosition] = useState("Groomer");
  const [error, setError] = useState<string | null>(null);

  async function add(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const sort = Math.max(0, ...employees.map((x) => x.sort_order)) + 10;
    const { error } = await supabase()
      .from("employees")
      .insert({ shop_id: shop.id, name: name.trim(), position: position.trim() || null, sort_order: sort });
    if (error) return setError(error.message.includes("duplicate") ? "Someone already has that name" : error.message);
    setName("");
    reloadSettings();
  }

  return (
    <div className="max-w-3xl space-y-3">
      <p className="text-stone-600 dark:text-stone-300">
        These are the names staff pick when they sign off a step. People who have left stay in past totals; mark them as
        left to hide them from the board.
      </p>
      <datalist id="positions">
        {POSITIONS.map((p) => (
          <option key={p} value={p} />
        ))}
      </datalist>
      {employees.map((e) => (
        <StaffRow key={`${e.id}-${e.name}-${e.position}-${e.active}`} e={e} canManage={canManage} onSaved={reloadSettings} />
      ))}
      {canManage && (
        <form onSubmit={add} className="flex flex-wrap items-center gap-2 pt-2">
          <input className={`${inputClass} max-w-48`} placeholder="Name" value={name} onChange={(e) => setName(e.target.value)} />
          <input className={`${inputClass} max-w-40`} list="positions" placeholder="Position" value={position} onChange={(e) => setPosition(e.target.value)} />
          <Button variant="primary" type="submit" disabled={!name.trim()}>
            Add person
          </Button>
        </form>
      )}
      <ErrorNote error={error} />
    </div>
  );
}
