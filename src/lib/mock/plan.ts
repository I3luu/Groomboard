/**
 * PLACEHOLDER planning data for the mockup screens (hours, goals, pay).
 * We don't have the shop's real hours / goals yet, so these numbers are made
 * up and derived from each employee's position and list order. Replace with
 * real tables (employee_shifts, employee_goals, pay_settings) once we have it.
 */
import type { Employee } from "../types";
import { addDays, weekStart } from "../dates";

/** Credits per hour we expect from each position (placeholder). */
export function goalRate(e: Pick<Employee, "position">): number {
  const p = (e.position ?? "").toLowerCase();
  if (p.includes("trainee")) return 0.75;
  if (p.includes("bather")) return 1;
  return 1.25;
}

// Weekly pattern of scheduled hours, Mon..Sun (closed Sundays), cycled across staff.
const PATTERNS = [
  [0, 8, 8, 8, 8, 8, 0],
  [8, 0, 8, 8, 8, 8, 0],
  [6, 6, 0, 6, 6, 6, 0],
  [8, 8, 8, 0, 8, 8, 0],
  [8, 8, 8, 8, 0, 8, 0],
  [5, 5, 5, 5, 5, 5, 0],
  [4, 4, 4, 0, 4, 4, 0],
  [4, 0, 4, 4, 4, 4, 0],
  [0, 4, 4, 4, 4, 4, 0],
];

/** Scheduled hours for an employee on a day (placeholder). */
export function scheduledHours(index: number, day: string): number {
  const dow = (new Date(day + "T12:00:00").getDay() + 6) % 7; // Mon = 0
  return PATTERNS[index % PATTERNS.length][dow];
}

/** Placeholder shift start/end for display, e.g. "7:00 – 3:00". */
export function shiftLabel(index: number, hours: number): string {
  if (!hours) return "Off";
  const start = 7 + (index % 3) * 0.5;
  const end = start + hours + (hours >= 6 ? 0.5 : 0); // 30 min unpaid lunch on long shifts
  const t = (h: number) => {
    const hh = Math.floor(h);
    const mm = h % 1 ? "30" : "00";
    return `${hh > 12 ? hh - 12 : hh}:${mm}`;
  };
  return `${t(start)} – ${t(end)}`;
}

/** Shop capacity in credits for a day: scheduled hours x goal rate, summed. */
export function dayCapacity(employees: Employee[], day: string): number {
  return employees
    .filter((e) => e.active)
    .reduce((sum, e, i) => sum + scheduledHours(i, day) * goalRate(e), 0);
}

/** Share of capacity to book ahead, leaving the rest for walk-ins and add-ons. */
export const BOOKING_TARGET = 0.8;

/** Made-up booked credits for days with no real bookings yet (deterministic). */
export function sampleBooked(capacity: number, day: string): number {
  let h = 0;
  for (const ch of day) h = (h * 31 + ch.charCodeAt(0)) % 997;
  const fill = 0.45 + (h % 55) / 100; // 45% .. 99%
  return Math.round(capacity * fill * 2) / 2;
}

/** Days of the two-week pay period containing `day`. */
export function payPeriod(day: string): { from: string; to: string } {
  const ws = weekStart(day);
  // Anchor periods to even ISO weeks so they don't move around.
  const weekNo = Math.floor(new Date(ws + "T12:00:00").getTime() / (7 * 864e5));
  const from = weekNo % 2 === 0 ? ws : addDays(ws, -7);
  return { from, to: addDays(from, 13) };
}
