"use client";
import { useState } from "react";
import { supabase } from "@/lib/supabase/client";
import { Button, ErrorNote, Field, inputClass } from "./ui";

export function CreateShopForm({ onCreated }: { onCreated: (id: string) => void | Promise<void> }) {
  const [name, setName] = useState("");
  const [location, setLocation] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const { data, error } = await supabase().rpc("create_shop", { p_name: name, p_location: location || null });
    setBusy(false);
    if (error) return setError(error.message);
    await onCreated(data as string);
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <Field label="Shop name">
        <input className={inputClass} value={name} onChange={(e) => setName(e.target.value)} required />
      </Field>
      <Field label="Location (optional)">
        <input className={inputClass} value={location} onChange={(e) => setLocation(e.target.value)} />
      </Field>
      <p className="text-sm text-stone-500 dark:text-stone-400">
        The new shop starts with the standard service code price list. You can change it under Settings.
      </p>
      <ErrorNote error={error} />
      <Button variant="primary" disabled={busy || !name.trim()} type="submit">
        {busy ? "Creating…" : "Create shop"}
      </Button>
    </form>
  );
}
