/** Sample data for the demo: one owner with two shops, staff, and a week of boards. */
import defaultCodes from "./default-codes.json";
import { addDays, todayISO, weekStart } from "../src/lib/dates";

type Row = Record<string, unknown>;

export const DEMO_USER = { id: "user-owner", email: "owner@example.com" };

const STEPS = ["precut", "bath", "dry", "clipper", "scissor"] as const;
let n = 0;
const id = (p: string) => `${p}-${++n}`;

const PETS = [
  "Biscuit", "Luna", "Murphy", "Pepper", "Rosie", "Teddy", "Maple", "Ziggy", "Olive", "Bruno",
  "Hazel", "Winston", "Cleo", "Gus", "Daisy", "Otis", "Penny", "Louie", "Willow", "Moose",
];

export function seed(): Record<string, Row[]> {
  n = 0;
  const now = new Date().toISOString();
  const db: Record<string, Row[]> = {
    users: [DEMO_USER, { id: "user-desk", email: "frontdesk@example.com" }],
    shops: [],
    shop_members: [],
    employees: [],
    service_codes: [],
    appointments: [],
    appointment_services: [],
    step_signoffs: [],
    shop_tasks: [],
  };

  const mkShop = (name: string, location: string, staff: [string, string][]) => {
    const shopId = id("shop");
    db.shops.push({ id: shopId, name, location, created_at: now });
    db.shop_members.push({ shop_id: shopId, user_id: DEMO_USER.id, role: "owner", created_at: now });
    staff.forEach(([nm, pos], i) =>
      db.employees.push({ id: id("emp"), shop_id: shopId, name: nm, position: pos, active: true, sort_order: (i + 1) * 10, created_at: now }),
    );
    for (const c of defaultCodes) db.service_codes.push({ id: id("code"), shop_id: shopId, active: true, created_at: now, ...c });
    return shopId;
  };

  const main = mkShop("Main Street Grooming", "Main street", [
    ["Morgan", "Groomer"], ["Priya", "Groomer"], ["Casey", "Groomer"], ["Alex", "Groomer"], ["Dana", "Groomer"],
    ["Jordan", "Groomer"], ["Sky", "Trainee"], ["Robin", "Trainee"], ["Quinn", "Trainee"],
  ]);
  db.shop_members.push({ shop_id: main, user_id: "user-desk", role: "staff", created_at: now });
  const south = mkShop("Main Street Grooming South", "Second location", [["Sam", "Groomer"], ["Riley", "Bather"]]);

  const staffOf = (shop: string) => db.employees.filter((e) => e.shop_id === shop).map((e) => e.id as string);
  const codeOf = (shop: string, code: string) => db.service_codes.find((c) => c.shop_id === shop && c.code === code)!;

  const addPet = (
    shop: string,
    day: string,
    time: string,
    pet: string,
    codes: string[],
    state: "booked" | "in" | "partial" | "ready" | "picked_up",
    k: number,
    notes: string | null = null,
  ) => {
    const staff = staffOf(shop);
    const apptId = id("appt");
    const at = `${day}T${time}:00`;
    db.appointments.push({
      id: apptId, shop_id: shop, day, time_in: `${time}:00`,
      time_out: state === "picked_up" ? `${String(Number(time.slice(0, 2)) + 3).padStart(2, "0")}:${time.slice(3)}:00` : null,
      pet_name: pet, lead_employee_id: staff[k % Math.min(6, staff.length)], notes,
      arrived_at: state === "booked" ? null : new Date(at).toISOString(),
      picked_up_at: state === "picked_up" ? new Date(at).toISOString() : null,
      created_at: now,
    });
    const credits: Record<string, number> = { precut: 0, bath: 0, dry: 0, clipper: 0, scissor: 0 };
    for (const c of codes) {
      const sc = codeOf(shop, c);
      db.appointment_services.push({
        id: id("svc"), shop_id: shop, appointment_id: apptId, service_code_id: sc.id, code: sc.code,
        ...Object.fromEntries(STEPS.map((s) => [s, sc[s]])), created_at: now,
      });
      for (const s of STEPS) credits[s] += Number(sc[s]);
    }
    const needed = STEPS.filter((s) => credits[s] > 0);
    const signCount = state === "ready" || state === "picked_up" ? needed.length : state === "partial" ? Math.ceil(needed.length / 2) : 0;
    needed.slice(0, signCount).forEach((s, i) =>
      db.step_signoffs.push({
        id: id("so"), shop_id: shop, appointment_id: apptId, step: s,
        employee_id: staff[(k + i * 2) % Math.min(6, staff.length)], signed_at: now,
      }),
    );
  };

  const today = todayISO();
  const todays: [string, string[], Parameters<typeof addPet>[5], string?][] = [
    ["07:30", ["r3"], "picked_up"],
    ["07:30", ["bo2"], "picked_up", "EXPRESS"],
    ["08:00", ["r5", "L2-5"], "picked_up"],
    ["08:00", ["bp4"], "ready"],
    ["08:30", ["r2"], "ready"],
    ["08:30", ["cb"], "ready"],
    ["09:00", ["r7"], "partial"],
    ["09:00", ["bo6", "ss6"], "partial"],
    ["09:30", ["r4", "nt"], "in"],
    ["10:00", ["r1"], "in", "nails at pickup"],
    ["10:30", ["cbc"], "booked"],
    ["11:00", ["r6", "L3-3"], "booked"],
  ];
  todays.forEach(([t, codes, st, note], i) => addPet(main, today, t, PETS[i], codes, st, i, note ?? null));
  db.shop_tasks.push(
    { id: id("task"), shop_id: main, day: today, name: "Disinfect puzzle pieces", credits: 0.5, employee_id: staffOf(main)[5], done_at: now, created_at: now },
    { id: id("task"), shop_id: main, day: today, name: "Poop trash", credits: 0.5, employee_id: null, done_at: null, created_at: now },
  );

  // Earlier days this week, all finished, so the week totals have something in them.
  const mix = [["r3"], ["bo3"], ["r5"], ["bp2"], ["r2", "L2-2"], ["r8"], ["bo1"], ["r4"], ["cb"], ["r6"]];
  for (let d = weekStart(today), k = 0; d < today; d = addDays(d, 1), k++) {
    for (let i = 0; i < 8; i++) {
      addPet(main, d, `${String(7 + Math.floor(i / 2)).padStart(2, "0")}:${i % 2 ? "30" : "00"}`, PETS[(i + k * 3) % PETS.length], mix[(i + k) % mix.length], "picked_up", i + k);
    }
    db.shop_tasks.push({ id: id("task"), shop_id: main, day: d, name: "Poop trash", credits: 0.5, employee_id: staffOf(main)[(k + 2) % 6], done_at: now, created_at: now });
  }

  addPet(south, today, "08:00", "Scout", ["r3"], "in", 0);
  addPet(south, today, "09:00", "Nala", ["bo4"], "booked", 1);
  return db;
}
