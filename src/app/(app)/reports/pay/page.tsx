"use client";
import { Suspense, useMemo, useState } from "react";
import { SampleNote } from "@/components/sample-note";
import { ErrorNote, inputClass } from "@/components/ui";
import { computeTotals, fmt, round2 } from "@/lib/credits";
import { addDays, shortDate, todayISO } from "@/lib/dates";
import { goalRate, payPeriod, scheduledHours } from "@/lib/mock/plan";
import { useShop } from "@/lib/shop-context";
import { useBoardData } from "@/lib/use-board-data";

type Model = "hourly_bonus" | "per_credit" | "greater_of";
const MODELS: { key: Model; label: string; help: string }[] = [
  { key: "hourly_bonus", label: "Hourly + credit bonus", help: "Base hourly wage, plus a bonus for every credit over their goal." },
  { key: "per_credit", label: "Pay per credit", help: "Every credit earned pays a set amount, like commission." },
  { key: "greater_of", label: "Greater of the two", help: "Hourly wage or per-credit pay, whichever is higher (a common commission floor)." },
];

const money = (n: number) => n.toLocaleString(undefined, { style: "currency", currency: "USD" });
const navBtn = "min-h-11 min-w-11 rounded-lg border border-stone-300 bg-white px-3 text-lg dark:border-stone-600 dark:bg-stone-900";

/** Pay report: turn a pay period's credits and hours into a payroll draft. */
function Pay() {
  const { shop, employees } = useShop();
  const [anchor, setAnchor] = useState(todayISO());
  const { from, to } = payPeriod(anchor);
  const { appointments, tasks, error } = useBoardData(shop.id, from, to);
  const [model, setModel] = useState<Model>("hourly_bonus");
  const [hourly, setHourly] = useState(16);
  const [bonus, setBonus] = useState(8);
  const [perCredit, setPerCredit] = useState(14);

  const totals = useMemo(
    () => computeTotals({ services: appointments.flatMap((a) => a.appointment_services), signoffs: appointments.flatMap((a) => a.step_signoffs), tasks }),
    [appointments, tasks],
  );

  // Until there's a time clock, count scheduled hours only on days that have a board.
  const workedDays = new Set(appointments.map((a) => a.day));
  const rows = employees
    .filter((e) => e.active)
    .map((e, i) => {
      let hours = 0;
      for (let d = from; d <= to; d = addDays(d, 1)) if (workedDays.has(d)) hours += scheduledHours(i, d);
      const goal = round2(hours * goalRate(e));
      const credits = totals.byEmployee[e.id]?.total ?? 0;
      const over = Math.max(0, round2(credits - goal));
      const hourlyPay = hours * hourly;
      const creditPay = credits * perCredit;
      const pay = model === "hourly_bonus" ? hourlyPay + over * bonus : model === "per_credit" ? creditPay : Math.max(hourlyPay, creditPay);
      return { e, hours, goal, credits, over, hourlyPay, creditPay, pay };
    });
  const total = rows.reduce((t, r) => t + r.pay, 0);
  const totalCredits = rows.reduce((t, r) => t + r.credits, 0);
  const num = (v: string) => Math.max(0, parseFloat(v) || 0);

  const rateInput = (label: string, value: number, set: (n: number) => void) => (
    <label className="block text-sm">
      <span className="mb-1 block font-medium text-stone-600 dark:text-stone-300">{label}</span>
      <input type="number" min={0} step={0.5} className={inputClass} value={value} onChange={(e) => set(num(e.target.value))} />
    </label>
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <button className={navBtn} onClick={() => setAnchor(addDays(from, -1))} aria-label="Previous pay period">‹</button>
        <button className={navBtn} onClick={() => setAnchor(addDays(to, 1))} aria-label="Next pay period">›</button>
        <h1 className="text-xl font-semibold sm:text-2xl">
          Pay period {shortDate(from)} – {shortDate(to)}
        </h1>
      </div>
      <SampleNote>
        We still need to confirm how the shop pays from credits, so these pay models and rates are examples. Hours come from the sample schedule (days with a board only); credits are real
        sign-offs.
      </SampleNote>
      <ErrorNote error={error} />

      <div className="grid gap-3 lg:grid-cols-[1fr_2fr]">
        <div className="space-y-3 rounded-3xl border border-stone-200 bg-white p-4 shadow-md dark:border-stone-700 dark:bg-stone-900">
          <h2 className="font-semibold">How credits turn into pay</h2>
          <div className="space-y-1.5">
            {MODELS.map((m) => (
              <label
                key={m.key}
                className={`block cursor-pointer rounded-xl border p-2.5 ${model === m.key ? "border-teal-600 bg-teal-50 dark:bg-teal-950/50" : "border-stone-200 dark:border-stone-700"}`}
              >
                <input type="radio" name="model" className="mr-2 accent-teal-700" checked={model === m.key} onChange={() => setModel(m.key)} />
                <span className="font-medium">{m.label}</span>
                <span className="mt-0.5 block pl-6 text-sm text-stone-500 dark:text-stone-400">{m.help}</span>
              </label>
            ))}
          </div>
          <div className="grid grid-cols-2 gap-2">
            {model !== "per_credit" && rateInput("Hourly wage ($)", hourly, setHourly)}
            {model === "hourly_bonus" && rateInput("Bonus per credit over goal ($)", bonus, setBonus)}
            {model !== "hourly_bonus" && rateInput("Pay per credit ($)", perCredit, setPerCredit)}
          </div>
          <div className="rounded-2xl bg-gradient-to-br from-teal-600 via-teal-700 to-emerald-800 p-3 text-white">
            <div className="text-sm opacity-80">Payroll so far this period</div>
            <div className="text-3xl font-bold tabular-nums">{money(total)}</div>
            <div className="text-sm opacity-80">{totalCredits ? `${money(total / totalCredits)} per credit earned` : "No credits yet"}</div>
          </div>
        </div>

        <div className="overflow-x-auto rounded-3xl border border-stone-200 bg-white shadow-md dark:border-stone-700 dark:bg-stone-900">
          <table className="w-full min-w-[620px] text-left tabular-nums">
            <thead className="border-b border-stone-200 text-sm text-stone-500 dark:border-stone-700 dark:text-stone-400">
              <tr>
                <th className="px-3 py-2 font-medium">Employee</th>
                <th className="px-3 py-2 text-right font-medium">Hours</th>
                <th className="px-3 py-2 text-right font-medium">Credits</th>
                <th className="px-3 py-2 text-right font-medium">Goal</th>
                <th className="px-3 py-2 text-right font-medium">Over goal</th>
                <th className="px-3 py-2 text-right font-semibold text-stone-800 dark:text-stone-100">Pay</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.e.id} className="border-b border-stone-100 dark:border-stone-800">
                  <td className="px-3 py-2">
                    <div className="font-medium">{r.e.name}</div>
                    <div className="text-xs text-stone-500 dark:text-stone-400">{r.e.position}</div>
                  </td>
                  <td className="px-3 py-2 text-right">{fmt(r.hours)}</td>
                  <td className="px-3 py-2 text-right font-semibold">{fmt(r.credits)}</td>
                  <td className="px-3 py-2 text-right text-stone-500 dark:text-stone-400">{fmt(r.goal)}</td>
                  <td className={`px-3 py-2 text-right ${r.over ? "text-emerald-700 dark:text-emerald-300" : "text-stone-300 dark:text-stone-600"}`}>
                    {r.over ? `+${fmt(r.over)}` : "0"}
                  </td>
                  <td className="px-3 py-2 text-right font-semibold">
                    {money(r.pay)}
                    {model === "greater_of" && (
                      <div className="text-xs font-normal text-stone-500 dark:text-stone-400">{r.creditPay > r.hourlyPay ? "per credit" : "hourly"}</div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="flex justify-end p-3">
            <button className="min-h-11 rounded-lg border border-stone-300 px-4 text-sm font-medium text-stone-400 dark:border-stone-600" disabled title="Coming later">
              Export for payroll (CSV)
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function PayPage() {
  return (
    <Suspense>
      <Pay />
    </Suspense>
  );
}
