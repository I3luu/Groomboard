import { describe, expect, it } from "vitest";
import { appointmentStatus, appointmentStepCredits, computeTotals, sumSteps } from "./credits";
import { addDays, weekStart } from "./dates";

const r3 = { precut: 0, bath: 0.5, dry: 1, clipper: 1, scissor: 1.5 };
const L2_1 = { precut: 0, bath: 0.25, dry: 0.25, clipper: 0.25, scissor: 0.25 };
const nt = { precut: 0.25, bath: 0, dry: 0, clipper: 0, scissor: 0 };
const bo1 = { precut: 0, bath: "0.25", dry: "0.25", clipper: 0, scissor: 0 } as never;

describe("appointment credits", () => {
  it("adds stacked codes step by step (r3 + L2)", () => {
    const c = appointmentStepCredits([r3, L2_1]);
    expect(c).toEqual({ precut: 0, bath: 0.75, dry: 1.25, clipper: 1.25, scissor: 1.75 });
    expect(sumSteps(c)).toBe(5);
  });

  it("accepts numeric strings from Postgres", () => {
    expect(sumSteps(appointmentStepCredits([bo1]))).toBe(0.5);
  });
});

describe("status", () => {
  it("is ready only when every step with credits is signed", () => {
    const c = appointmentStepCredits([r3]);
    const appt = { arrived_at: "x", picked_up_at: null };
    expect(appointmentStatus({ arrived_at: null, picked_up_at: null }, c, [])).toBe("booked");
    expect(appointmentStatus(appt, c, [{ step: "bath" }, { step: "dry" }, { step: "clipper" }])).toBe("in");
    // precut is 0 for r3 so it is not needed
    expect(
      appointmentStatus(appt, c, [{ step: "bath" }, { step: "dry" }, { step: "clipper" }, { step: "scissor" }]),
    ).toBe("ready");
    expect(appointmentStatus({ arrived_at: "x", picked_up_at: "y" }, c, [])).toBe("picked_up");
  });

  it("a nail trim is ready once precut is signed", () => {
    expect(appointmentStatus({ arrived_at: "x", picked_up_at: null }, nt, [{ step: "precut" }])).toBe("ready");
  });

  it("an appointment with no codes is never ready", () => {
    expect(
      appointmentStatus({ arrived_at: "x", picked_up_at: null }, appointmentStepCredits([]), []),
    ).toBe("in");
  });
});

describe("totals", () => {
  it("credits each employee for the steps they signed, plus tasks", () => {
    const t = computeTotals({
      services: [
        { appointment_id: "a", ...r3 },
        { appointment_id: "a", ...L2_1 },
        { appointment_id: "b", ...nt },
      ],
      signoffs: [
        { appointment_id: "a", step: "bath", employee_id: "livia" },
        { appointment_id: "a", step: "dry", employee_id: "livia" },
        { appointment_id: "a", step: "scissor", employee_id: "jenn" },
        { appointment_id: "b", step: "precut", employee_id: "kailey" },
      ],
      tasks: [
        { credits: 0.5, employee_id: "kailey" },
        { credits: 0.5, employee_id: null },
      ],
    });
    expect(t.booked).toEqual({ precut: 0.25, bath: 0.75, dry: 1.25, clipper: 1.25, scissor: 1.75, tasks: 1 });
    expect(t.bookedTotal).toBe(6.25);
    expect(t.byEmployee.livia.total).toBe(2);
    expect(t.byEmployee.livia.bath).toBe(0.75);
    expect(t.byEmployee.jenn.total).toBe(1.75);
    expect(t.byEmployee.kailey).toMatchObject({ precut: 0.25, tasks: 0.5, total: 0.75 });
    expect(t.earned.clipper).toBe(0);
    expect(t.earnedTotal).toBe(4.5);
  });
});

describe("dates", () => {
  it("finds the Monday of a week", () => {
    expect(weekStart("2026-12-29")).toBe("2026-12-28");
    expect(weekStart("2026-12-28")).toBe("2026-12-28");
    expect(weekStart("2027-01-03")).toBe("2026-12-28");
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
  });
});
