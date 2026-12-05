"use client";
import { motion } from "motion/react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { CountUp, Fill } from "@/components/fx";
import { SampleNote } from "@/components/sample-note";
import { appointmentStatus, appointmentStepCredits, computeTotals, fmt, round2 } from "@/lib/credits";
import { longDate, todayISO } from "@/lib/dates";
import { dayCapacity } from "@/lib/mock/plan";
import { useShop } from "@/lib/shop-context";
import { supabase } from "@/lib/supabase/client";
import type { Employee, Shop, ShopRole } from "@/lib/types";
import { useBoardData } from "@/lib/use-board-data";

function ShopCard({ shop, index, onOpen }: { shop: Shop & { role: ShopRole }; index: number; onOpen: (path: string) => void }) {
  const day = todayISO();
  const { appointments, tasks } = useBoardData(shop.id, day, day);
  const [staff, setStaff] = useState<Employee[]>([]);
  useEffect(() => {
    supabase()
      .from("employees")
      .select("*")
      .eq("shop_id", shop.id)
      .order("sort_order")
      .then(({ data }) => setStaff((data as Employee[]) ?? []));
  }, [shop.id]);

  const totals = useMemo(
    () => computeTotals({ services: appointments.flatMap((a) => a.appointment_services), signoffs: appointments.flatMap((a) => a.step_signoffs), tasks }),
    [appointments, tasks],
  );
  const statuses = appointments.map((a) => appointmentStatus(a, appointmentStepCredits(a.appointment_services), a.step_signoffs));
  const count = (s: string) => statuses.filter((x) => x === s).length;
  const capacity = round2(dayCapacity(staff, day));
  const load = capacity ? totals.bookedTotal / capacity : 0;
  const top = Object.entries(totals.byEmployee).sort((a, b) => b[1].total - a[1].total)[0];
  const topName = top ? staff.find((e) => e.id === top[0])?.name : null;

  return (
    <motion.article
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: index * 0.08 }}
      className="overflow-hidden rounded-3xl border border-stone-200 bg-white shadow-lg dark:border-stone-700 dark:bg-stone-900"
    >
      <div className="bg-gradient-to-br from-teal-600 via-teal-700 to-emerald-800 p-4 text-white">
        <div className="flex items-start justify-between">
          <div>
            <h2 className="text-xl font-semibold">{shop.name}</h2>
            <p className="text-sm opacity-80">{shop.location ?? ""} · {staff.filter((e) => e.active).length} staff</p>
          </div>
          <span className="rounded-full bg-white/20 px-2 py-0.5 text-xs font-medium capitalize">{shop.role}</span>
        </div>
        <div className="mt-3 text-4xl font-bold tabular-nums">
          <CountUp value={totals.earnedTotal} />
          <span className="text-lg font-normal opacity-70"> / {fmt(totals.bookedTotal)} credits</span>
        </div>
        <Fill value={totals.earnedTotal} max={totals.bookedTotal} className="mt-2 h-2 bg-white/20" barClass="bg-white" />
      </div>
      <div className="grid grid-cols-4 divide-x divide-stone-100 border-b border-stone-100 text-center dark:divide-stone-800 dark:border-stone-800">
        {[
          ["Coming", count("booked")],
          ["In", count("in")],
          ["Ready", count("ready")],
          ["Home", count("picked_up")],
        ].map(([k, v]) => (
          <div key={k} className="py-2.5">
            <div className="text-2xl font-semibold tabular-nums">{v}</div>
            <div className="text-xs text-stone-500 dark:text-stone-400">{k}</div>
          </div>
        ))}
      </div>
      <div className="space-y-2 p-4 text-sm">
        <div className="flex justify-between">
          <span className="text-stone-500 dark:text-stone-400">Booked vs capacity</span>
          <span className={`font-semibold ${load > 0.95 ? "text-rose-600" : load > 0.85 ? "text-amber-600" : "text-emerald-700 dark:text-emerald-300"}`}>
            {capacity ? `${Math.round(load * 100)}%` : "closed"}
          </span>
        </div>
        <Fill value={totals.bookedTotal} max={capacity} barClass={load > 0.95 ? "bg-rose-500" : load > 0.85 ? "bg-amber-400" : "bg-emerald-500"} />
        <div className="flex justify-between">
          <span className="text-stone-500 dark:text-stone-400">Top producer today</span>
          <span className="font-medium">{topName ? `${topName} · ${fmt(top![1].total)}` : "—"}</span>
        </div>
        <div className="flex gap-2 pt-2">
          <button onClick={() => onOpen("/board")} className="min-h-11 flex-1 rounded-lg bg-gradient-to-b from-teal-600 to-teal-700 font-medium text-white shadow-md">
            Open board
          </button>
          <button onClick={() => onOpen("/reports/totals")} className="min-h-11 flex-1 rounded-lg border border-stone-200 font-medium dark:border-stone-700">
            Reports
          </button>
        </div>
      </div>
    </motion.article>
  );
}

/** Owner overview: every shop at a glance, then jump into one. */
export default function ShopsPage() {
  const { shops, switchShop } = useShop();
  const router = useRouter();
  const owned = shops.filter((s) => s.role !== "staff");
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h1 className="text-2xl font-semibold">All shops</h1>
          <p className="text-stone-500 dark:text-stone-400">{longDate(todayISO())}</p>
        </div>
        <Link href="/settings/shop" className="flex min-h-11 items-center rounded-lg border border-stone-200 bg-white px-4 font-medium shadow-sm dark:border-stone-700 dark:bg-stone-900">
          + Add a shop
        </Link>
      </div>
      <SampleNote>Capacity uses the sample schedule. Credits and pet counts are live from each shop&apos;s board.</SampleNote>
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {owned.map((s, i) => (
          <ShopCard
            key={s.id}
            shop={s}
            index={i}
            onOpen={(path) => {
              switchShop(s.id);
              router.push(path);
            }}
          />
        ))}
      </div>
    </div>
  );
}
