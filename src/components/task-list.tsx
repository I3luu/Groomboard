"use client";
import { useState } from "react";
import { fmt, num } from "@/lib/credits";
import { useShop } from "@/lib/shop-context";
import { supabase } from "@/lib/supabase/client";
import type { ShopTask } from "@/lib/types";
import { EmployeePicker } from "./employee-picker";
import { Button, ErrorNote, inputClass } from "./ui";

const SUGGESTIONS = ["Disinfect puzzle pieces", "Poop trash"];

export function TaskList({ day, tasks, onChange }: { day: string; tasks: ShopTask[]; onChange: () => void }) {
  const { shop, employees } = useShop();
  const [name, setName] = useState("");
  const [credits, setCredits] = useState("0.5");
  const [picking, setPicking] = useState<ShopTask | null>(null);
  const [error, setError] = useState<string | null>(null);
  const who = (id: string | null) => employees.find((e) => e.id === id)?.name;

  async function add(taskName: string) {
    if (!taskName.trim()) return;
    setError(null);
    const { error } = await supabase()
      .from("shop_tasks")
      .insert({ shop_id: shop.id, day, name: taskName.trim(), credits: num(credits) });
    if (error) return setError(error.message);
    setName("");
    onChange();
  }

  async function sign(task: ShopTask, employeeId: string | null) {
    setPicking(null);
    const { error } = await supabase()
      .from("shop_tasks")
      .update({ employee_id: employeeId, done_at: employeeId ? new Date().toISOString() : null })
      .eq("id", task.id);
    if (error) setError(error.message);
    onChange();
  }

  async function remove(task: ShopTask) {
    if (!window.confirm(`Remove "${task.name}"?`)) return;
    const { error } = await supabase().from("shop_tasks").delete().eq("id", task.id);
    if (error) setError(error.message);
    onChange();
  }

  return (
    <section className="space-y-2">
      <h2 className="text-lg font-semibold">Shop tasks</h2>
      {tasks.map((t) => (
        <div key={t.id} className="flex items-center gap-2 rounded-xl border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-900 p-2 pl-3">
          <span className="flex-1 font-medium">{t.name}</span>
          <span className="text-sm text-stone-500 dark:text-stone-400">{fmt(num(t.credits))} cr</span>
          <button
            onClick={() => setPicking(t)}
            className={`min-h-11 min-w-28 rounded-lg border px-3 font-semibold ${
              t.employee_id ? "border-teal-700 bg-teal-700 text-white" : "border-stone-300 dark:border-stone-600 hover:bg-teal-50 dark:hover:bg-teal-950"
            }`}
          >
            {t.employee_id ? who(t.employee_id) ?? "?" : "Sign"}
          </button>
          <button onClick={() => remove(t)} className="min-h-11 min-w-11 rounded-lg text-xl text-stone-400 dark:text-stone-500 hover:bg-stone-100 dark:hover:bg-stone-800" aria-label={`Remove ${t.name}`}>
            ×
          </button>
        </div>
      ))}
      <form
        className="flex flex-wrap items-center gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          add(name);
        }}
      >
        <input
          className={`${inputClass} flex-1 sm:max-w-xs`}
          placeholder="Add a task"
          list="task-suggestions"
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
        <datalist id="task-suggestions">
          {SUGGESTIONS.map((s) => (
            <option key={s} value={s} />
          ))}
        </datalist>
        <input
          className={`${inputClass} w-24`}
          type="number"
          step="0.25"
          min="0"
          aria-label="Credits"
          value={credits}
          onChange={(e) => setCredits(e.target.value)}
        />
        <Button type="submit" disabled={!name.trim()}>
          Add task
        </Button>
      </form>
      <ErrorNote error={error} />
      {picking && (
        <EmployeePicker
          title={`Who did "${picking.name}"?`}
          current={picking.employee_id}
          onPick={(id) => sign(picking, id)}
          onClear={() => sign(picking, null)}
          onClose={() => setPicking(null)}
        />
      )}
    </section>
  );
}
