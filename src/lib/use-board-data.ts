"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { supabase } from "@/lib/supabase/client";
import type { Appointment, AppointmentService, ShopTask, StepSignoff } from "./types";

export type AppointmentRow = Appointment & {
  appointment_services: AppointmentService[];
  step_signoffs: StepSignoff[];
};

const TABLES = ["appointments", "appointment_services", "step_signoffs", "shop_tasks"] as const;

/**
 * Loads appointments (with their codes and sign-offs) and shop tasks for a
 * date range, and reloads whenever anyone in the shop changes them.
 */
export function useBoardData(shopId: string, from: string, to: string) {
  const [appointments, setAppointments] = useState<AppointmentRow[]>([]);
  const [tasks, setTasks] = useState<ShopTask[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const seq = useRef(0);

  const reload = useCallback(async () => {
    const mine = ++seq.current;
    const sb = supabase();
    const [a, t] = await Promise.all([
      sb
        .from("appointments")
        .select("*, appointment_services(*), step_signoffs(*)")
        .eq("shop_id", shopId)
        .gte("day", from)
        .lte("day", to)
        .order("day")
        .order("time_in", { nullsFirst: false })
        .order("created_at"),
      sb
        .from("shop_tasks")
        .select("*")
        .eq("shop_id", shopId)
        .gte("day", from)
        .lte("day", to)
        .order("created_at"),
    ]);
    if (mine !== seq.current) return; // a newer load started
    if (a.error || t.error) {
      setError((a.error ?? t.error)!.message);
    } else {
      setError(null);
      setAppointments(
        (a.data as AppointmentRow[]).map((r) => ({
          ...r,
          appointment_services: [...r.appointment_services].sort((x, y) => x.created_at.localeCompare(y.created_at)),
        })),
      );
      setTasks(t.data as ShopTask[]);
    }
    setLoading(false);
  }, [shopId, from, to]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- fetch on mount and when the range changes
    reload();
  }, [reload]);

  // Live updates: any change to this shop's board triggers a (debounced) reload.
  useEffect(() => {
    const sb = supabase();
    let timer: ReturnType<typeof setTimeout> | undefined;
    const kick = () => {
      clearTimeout(timer);
      timer = setTimeout(reload, 250);
    };
    let channel = sb.channel(`board-${shopId}-${from}-${to}`);
    for (const table of TABLES) {
      channel = channel
        .on("postgres_changes", { event: "INSERT", schema: "public", table, filter: `shop_id=eq.${shopId}` }, kick)
        .on("postgres_changes", { event: "UPDATE", schema: "public", table, filter: `shop_id=eq.${shopId}` }, kick)
        // Delete events can't be filtered by column, so listen to all of them.
        .on("postgres_changes", { event: "DELETE", schema: "public", table }, kick);
    }
    channel.subscribe();
    const onFocus = () => kick();
    window.addEventListener("focus", onFocus);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("focus", onFocus);
      sb.removeChannel(channel);
    };
  }, [shopId, from, to, reload]);

  return { appointments, tasks, loading, error, reload };
}
