export const STEPS = ["precut", "bath", "dry", "clipper", "scissor"] as const;
export type Step = (typeof STEPS)[number];

export const STEP_LABELS: Record<Step, string> = {
  precut: "Precut",
  bath: "Bath",
  dry: "Dry",
  clipper: "Clipper",
  scissor: "Scissor",
};

export type ShopRole = "owner" | "manager" | "staff";

export interface Shop {
  id: string;
  name: string;
  location: string | null;
}

export interface Employee {
  id: string;
  shop_id: string;
  name: string;
  position: string | null;
  active: boolean;
  sort_order: number;
}

export interface StepCredits {
  precut: number;
  bath: number;
  dry: number;
  clipper: number;
  scissor: number;
}

export interface ServiceCode extends StepCredits {
  id: string;
  shop_id: string;
  code: string;
  family: string;
  label: string | null;
  is_addon: boolean;
  total: number;
  active: boolean;
  sort_order: number;
}

export interface AppointmentService extends StepCredits {
  id: string;
  shop_id: string;
  appointment_id: string;
  service_code_id: string | null;
  code: string;
  created_at: string;
}

export interface StepSignoff {
  id: string;
  shop_id: string;
  appointment_id: string;
  step: Step;
  employee_id: string;
  signed_at: string;
}

export interface Appointment {
  id: string;
  shop_id: string;
  day: string;
  time_in: string | null;
  time_out: string | null;
  pet_name: string;
  lead_employee_id: string | null;
  notes: string | null;
  arrived_at: string | null;
  picked_up_at: string | null;
  created_at: string;
}

export interface ShopTask {
  id: string;
  shop_id: string;
  day: string;
  name: string;
  credits: number;
  employee_id: string | null;
  done_at: string | null;
  created_at: string;
}
