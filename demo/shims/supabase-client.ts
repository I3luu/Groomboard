import type { SupabaseClient } from "@supabase/supabase-js";
import { fakeClient } from "../fake-supabase";
export function supabase(): SupabaseClient {
  return fakeClient as unknown as SupabaseClient;
}
