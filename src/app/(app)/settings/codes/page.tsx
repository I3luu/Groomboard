"use client";
import { useState } from "react";
import { Button, ErrorNote, inputClass } from "@/components/ui";
import { fmt, num, sumSteps } from "@/lib/credits";
import { useShop } from "@/lib/shop-context";
import { supabase } from "@/lib/supabase/client";
import { STEPS, STEP_LABELS, type ServiceCode } from "@/lib/types";

type Draft = Pick<ServiceCode, "code" | "family" | "label" | "is_addon" | "active"> & Record<(typeof STEPS)[number], string>;

function toDraft(c?: ServiceCode): Draft {
  return {
    code: c?.code ?? "",
    family: c?.family ?? "Other",
    label: c?.label ?? "",
    is_addon: c?.is_addon ?? false,
    active: c?.active ?? true,
    precut: String(num(c?.precut)),
    bath: String(num(c?.bath)),
    dry: String(num(c?.dry)),
    clipper: String(num(c?.clipper)),
    scissor: String(num(c?.scissor)),
  };
}

function CodeRow({ code, onSaved, canManage }: { code?: ServiceCode; onSaved: () => void; canManage: boolean }) {
  const { shop, codes } = useShop();
  const [d, setD] = useState<Draft>(toDraft(code));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const original = toDraft(code);
  const dirty = JSON.stringify(d) !== JSON.stringify(original);
  const total = sumSteps({
    precut: num(d.precut),
    bath: num(d.bath),
    dry: num(d.dry),
    clipper: num(d.clipper),
    scissor: num(d.scissor),
  });

  async function save() {
    setBusy(true);
    setError(null);
    const row = {
      code: d.code.trim(),
      family: d.family.trim() || "Other",
      label: d.label?.trim() || null,
      is_addon: d.is_addon,
      active: d.active,
      precut: num(d.precut),
      bath: num(d.bath),
      dry: num(d.dry),
      clipper: num(d.clipper),
      scissor: num(d.scissor),
    };
    const sb = supabase();
    const maxSort = Math.max(0, ...codes.map((c) => c.sort_order));
    const { error } = code
      ? await sb.from("service_codes").update(row).eq("id", code.id)
      : await sb.from("service_codes").insert({ ...row, shop_id: shop.id, sort_order: maxSort + 10 });
    setBusy(false);
    if (error) return setError(error.message.includes("duplicate") ? `Code "${row.code}" already exists` : error.message);
    if (!code) setD(toDraft());
    onSaved();
  }

  const cell = `${inputClass} !min-h-10 !px-2 text-right tabular-nums`;
  return (
    <tr className={`border-b border-stone-100 dark:border-stone-800 ${d.active ? "" : "opacity-50"}`}>
      <td className="p-1">
        <input className={`${inputClass} !min-h-10 !px-2 font-mono`} value={d.code} disabled={!canManage} onChange={(e) => setD({ ...d, code: e.target.value })} placeholder="code" aria-label="Code" />
      </td>
      <td className="p-1">
        <input className={`${inputClass} !min-h-10 !px-2`} value={d.label ?? ""} disabled={!canManage} onChange={(e) => setD({ ...d, label: e.target.value })} placeholder="Description" aria-label="Description" />
      </td>
      {STEPS.map((s) => (
        <td key={s} className="w-20 p-1">
          <input className={cell} type="number" step="0.25" min="0" value={d[s]} disabled={!canManage} onChange={(e) => setD({ ...d, [s]: e.target.value })} aria-label={STEP_LABELS[s]} />
        </td>
      ))}
      <td className="px-2 text-right font-semibold tabular-nums">{fmt(total)}</td>
      <td className="p-1 text-center">
        <input type="checkbox" className="h-5 w-5" checked={d.active} disabled={!canManage} onChange={(e) => setD({ ...d, active: e.target.checked })} aria-label="Active" />
      </td>
      <td className="p-1">
        {canManage && (dirty || !code) && (
          <Button variant="primary" className="!min-h-10 !px-3" disabled={busy || !d.code.trim()} onClick={save}>
            {code ? "Save" : "Add"}
          </Button>
        )}
        {error && <div className="mt-1 max-w-40"><ErrorNote error={error} /></div>}
      </td>
    </tr>
  );
}

export default function CodesPage() {
  const { codes, reloadSettings, canManage } = useShop();
  const [newFamily, setNewFamily] = useState("");
  const families = [...new Set(codes.map((c) => c.family))];

  return (
    <div className="space-y-6">
      <p className="text-stone-600 dark:text-stone-300">
        Each code&apos;s credits are split across the five steps. Changes apply to pets added from now on; pets already on a
        board keep the credits they were booked with (remove and re-add a code on a pet to pick up a new value).
      </p>
      {families.map((family) => (
        <section key={family} className="space-y-2">
          <h2 className="text-lg font-semibold">{family}</h2>
          <div className="overflow-x-auto rounded-xl border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-900">
            <table className="w-full min-w-[900px] text-left text-sm">
              <thead className="border-b border-stone-200 dark:border-stone-700 text-stone-500 dark:text-stone-400">
                <tr>
                  <th className="w-28 px-2 py-2 font-medium">Code</th>
                  <th className="px-2 py-2 font-medium">Description</th>
                  {STEPS.map((s) => (
                    <th key={s} className="px-2 py-2 text-right font-medium">
                      {STEP_LABELS[s]}
                    </th>
                  ))}
                  <th className="px-2 py-2 text-right font-medium">Total</th>
                  <th className="px-2 py-2 text-center font-medium">Active</th>
                  <th className="w-24" />
                </tr>
              </thead>
              <tbody>
                {codes
                  .filter((c) => c.family === family)
                  .map((c) => (
                    <CodeRow key={`${c.id}-${c.code}-${c.total}-${c.active}-${c.label}`} code={c} onSaved={reloadSettings} canManage={canManage} />
                  ))}
                {canManage && <NewCodeRow family={family} onSaved={reloadSettings} />}
              </tbody>
            </table>
          </div>
        </section>
      ))}
      {canManage && (
        <section className="flex flex-wrap items-center gap-2">
          <input className={`${inputClass} max-w-xs`} placeholder="New group name, e.g. Puppy" value={newFamily} onChange={(e) => setNewFamily(e.target.value)} />
          <NewFamily family={newFamily.trim()} onSaved={() => { setNewFamily(""); reloadSettings(); }} />
        </section>
      )}
    </div>
  );
}

function NewCodeRow({ family, onSaved }: { family: string; onSaved: () => void }) {
  const { shop, codes } = useShop();
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  async function add() {
    setBusy(true);
    setError(null);
    const maxSort = Math.max(0, ...codes.filter((c) => c.family === family).map((c) => c.sort_order));
    const { error } = await supabase()
      .from("service_codes")
      .insert({ shop_id: shop.id, code: code.trim(), family: family, sort_order: maxSort + 1 });
    setBusy(false);
    if (error) return setError(error.message.includes("duplicate") ? `Code "${code.trim()}" already exists` : error.message);
    setCode("");
    onSaved();
  }
  return (
    <tr>
      <td className="p-1">
        <input className={`${inputClass} !min-h-10 !px-2 font-mono`} placeholder="new code" value={code} onChange={(e) => setCode(e.target.value)} aria-label="New code" />
      </td>
      <td className="p-1" colSpan={9}>
        <div className="flex items-center gap-2">
          <Button className="!min-h-10" disabled={busy || !code.trim()} onClick={add}>
            Add code to {family}
          </Button>
          <span className="text-xs text-stone-400 dark:text-stone-500">then fill in its credits and save</span>
          <ErrorNote error={error} />
        </div>
      </td>
    </tr>
  );
}

function NewFamily({ family, onSaved }: { family: string; onSaved: () => void }) {
  const { shop } = useShop();
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  return (
    <>
      <input className={`${inputClass} max-w-40 font-mono`} placeholder="First code" value={code} onChange={(e) => setCode(e.target.value)} />
      <Button
        disabled={!family || !code.trim()}
        onClick={async () => {
          setError(null);
          const { error } = await supabase()
            .from("service_codes")
            .insert({ shop_id: shop.id, code: code.trim(), family, sort_order: 100000 });
          if (error) return setError(error.message.includes("duplicate") ? `Code "${code.trim()}" already exists` : error.message);
          setCode("");
          onSaved();
        }}
      >
        Add group
      </Button>
      <ErrorNote error={error} />
    </>
  );
}
