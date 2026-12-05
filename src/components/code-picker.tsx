"use client";
import { useMemo, useState } from "react";
import { fmt, num } from "@/lib/credits";
import type { ServiceCode } from "@/lib/types";
import { inputClass } from "./ui";

/** Searchable, grouped list of a shop's active service codes. */
export function CodePicker({ codes, onAdd }: { codes: ServiceCode[]; onAdd: (c: ServiceCode) => void }) {
  const [q, setQ] = useState("");
  const [family, setFamily] = useState<string | null>(null);
  const active = codes.filter((c) => c.active);
  const families = useMemo(() => [...new Set(active.map((c) => c.family))], [active]);
  const query = q.trim().toLowerCase();
  const shown = active.filter((c) => {
    if (query) return c.code.toLowerCase().includes(query) || (c.label ?? "").toLowerCase().includes(query);
    return family ? c.family === family : false;
  });

  return (
    <div className="space-y-2">
      <input
        className={inputClass}
        placeholder="Type a code, like r3 or bo2"
        value={q}
        onChange={(e) => setQ(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            const exact = active.find((c) => c.code.toLowerCase() === query) ?? (shown.length === 1 ? shown[0] : null);
            if (exact) {
              onAdd(exact);
              setQ("");
            }
          }
        }}
      />
      {!query && (
        <div className="flex flex-wrap gap-1">
          {families.map((f) => (
            <button
              type="button"
              key={f}
              onClick={() => setFamily(family === f ? null : f)}
              className={`min-h-9 rounded-full border px-3 text-sm ${
                family === f ? "border-teal-700 bg-teal-700 text-white" : "border-stone-300 dark:border-stone-600 bg-white dark:bg-stone-900"
              }`}
            >
              {f}
            </button>
          ))}
        </div>
      )}
      {shown.length > 0 && (
        <div className="grid max-h-56 grid-cols-3 gap-1 overflow-y-auto sm:grid-cols-4">
          {shown.map((c) => (
            <button
              type="button"
              key={c.id}
              onClick={() => {
                onAdd(c);
                setQ("");
              }}
              title={c.label ?? c.code}
              className="min-h-12 rounded-lg border border-stone-300 dark:border-stone-600 bg-white dark:bg-stone-900 px-2 py-1 text-left hover:border-teal-600 hover:bg-teal-50 dark:hover:bg-teal-950"
            >
              <span className="block font-mono font-semibold">{c.code}</span>
              <span className="block text-xs text-stone-500 dark:text-stone-400">{fmt(num(c.total))} cr</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
