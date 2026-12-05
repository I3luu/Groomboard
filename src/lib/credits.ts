import {
  STEPS,
  type Appointment,
  type AppointmentService,
  type ShopTask,
  type Step,
  type StepCredits,
  type StepSignoff,
} from "./types";

/** Postgres numerics arrive as strings or numbers; normalise to numbers. */
export function num(v: unknown): number {
  const n = typeof v === "number" ? v : parseFloat(String(v ?? 0));
  return Number.isFinite(n) ? n : 0;
}

/** Round to 2 decimals to avoid 0.1 + 0.2 style noise in totals. */
export function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

export function fmt(n: number): string {
  return String(round2(n));
}

export function emptySteps(): StepCredits {
  return { precut: 0, bath: 0, dry: 0, clipper: 0, scissor: 0 };
}

export function sumSteps(s: StepCredits): number {
  return round2(STEPS.reduce((t, k) => t + num(s[k]), 0));
}

/** Credits per step for one appointment, from all of its codes. */
export function appointmentStepCredits(services: Pick<AppointmentService, Step>[]): StepCredits {
  const out = emptySteps();
  for (const s of services) for (const k of STEPS) out[k] = round2(out[k] + num(s[k]));
  return out;
}

export type AppointmentStatus = "booked" | "in" | "ready" | "picked_up";

/**
 * A dog is ready for pickup when every step that carries credits has a name on it.
 * Steps worth 0 credits don't need a sign-off.
 */
export function appointmentStatus(
  appt: Pick<Appointment, "arrived_at" | "picked_up_at">,
  credits: StepCredits,
  signoffs: Pick<StepSignoff, "step">[],
): AppointmentStatus {
  if (appt.picked_up_at) return "picked_up";
  const needed = STEPS.filter((k) => credits[k] > 0);
  const signed = new Set(signoffs.map((s) => s.step));
  if (needed.length > 0 && needed.every((k) => signed.has(k))) return "ready";
  if (appt.arrived_at) return "in";
  return "booked";
}

export type Category = Step | "tasks";
export const CATEGORIES: Category[] = [...STEPS, "tasks"];

export interface Totals {
  /** Credits booked for the period, per step (whether or not signed off). */
  booked: Record<Category, number>;
  /** Credits earned (signed off), per step. */
  earned: Record<Category, number>;
  /** Credits earned per employee id, broken down by step. */
  byEmployee: Record<string, Record<Category, number> & { total: number }>;
  bookedTotal: number;
  earnedTotal: number;
}

function zeroCats(): Record<Category, number> {
  return { precut: 0, bath: 0, dry: 0, clipper: 0, scissor: 0, tasks: 0 };
}

export function computeTotals(input: {
  services: Pick<AppointmentService, "appointment_id" | Step>[];
  signoffs: Pick<StepSignoff, "appointment_id" | "step" | "employee_id">[];
  tasks: Pick<ShopTask, "credits" | "employee_id">[];
}): Totals {
  const perAppt = new Map<string, StepCredits>();
  for (const s of input.services) {
    const cur = perAppt.get(s.appointment_id) ?? emptySteps();
    for (const k of STEPS) cur[k] = round2(cur[k] + num(s[k]));
    perAppt.set(s.appointment_id, cur);
  }

  const booked = zeroCats();
  for (const c of perAppt.values()) for (const k of STEPS) booked[k] = round2(booked[k] + c[k]);

  const earned = zeroCats();
  const byEmployee: Totals["byEmployee"] = {};
  const bump = (emp: string, cat: Category, amount: number) => {
    if (!byEmployee[emp]) byEmployee[emp] = { ...zeroCats(), total: 0 };
    byEmployee[emp][cat] = round2(byEmployee[emp][cat] + amount);
    byEmployee[emp].total = round2(byEmployee[emp].total + amount);
    earned[cat] = round2(earned[cat] + amount);
  };

  for (const so of input.signoffs) {
    const amount = perAppt.get(so.appointment_id)?.[so.step] ?? 0;
    bump(so.employee_id, so.step, amount);
  }

  for (const t of input.tasks) {
    const amount = num(t.credits);
    booked.tasks = round2(booked.tasks + amount);
    if (t.employee_id) bump(t.employee_id, "tasks", amount);
  }

  const total = (r: Record<Category, number>) => round2(CATEGORIES.reduce((a, k) => a + r[k], 0));
  return { booked, earned, byEmployee, bookedTotal: total(booked), earnedTotal: total(earned) };
}
