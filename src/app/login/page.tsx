"use client";
import { hardNavigate } from "@/lib/hard-navigate";
import { useState } from "react";
import { supabase } from "@/lib/supabase/client";
import { ShapePhysics } from "@/components/shape-physics";
import { ThemeToggle } from "@/components/theme-toggle";
import { Button, ErrorNote, Field, inputClass } from "@/components/ui";

export default function LoginPage() {
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setNotice(null);
    const sb = supabase();
    if (mode === "signin") {
      const { error } = await sb.auth.signInWithPassword({ email, password });
      setBusy(false);
      if (error) return setError(error.message);
      hardNavigate("/board");
    } else {
      const { data, error } = await sb.auth.signUp({
        email,
        password,
        options: { emailRedirectTo: `${window.location.origin}/board` },
      });
      setBusy(false);
      if (error) return setError(error.message);
      if (data.session) {
        hardNavigate("/board");
      } else {
        setNotice("Check your email for a link to confirm your account, then sign in.");
        setMode("signin");
      }
    }
  }

  return (
    <main className="relative flex flex-1 items-center justify-center overflow-hidden bg-gradient-to-b from-teal-50 via-white to-emerald-50 dark:from-[#0b1f1c] dark:via-[#0c1513] dark:to-[#0a1a22] p-6">
      <ShapePhysics />
      <div className="absolute right-4 top-4 z-10">
        <ThemeToggle />
      </div>
      <div className="relative w-full max-w-sm rounded-3xl border border-white/70 bg-white/75 dark:border-white/10 dark:bg-stone-900/75 p-7 shadow-2xl shadow-teal-900/10 backdrop-blur-xl">
        <h1 className="gradient-title mb-1 text-3xl font-bold tracking-tight">Grooming Credits</h1>
        <p className="mb-6 text-stone-500 dark:text-stone-400">{mode === "signin" ? "Sign in to your shop" : "Create your login"}</p>
        <form onSubmit={submit} className="space-y-4">
          <Field label="Email">
            <input
              className={inputClass}
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </Field>
          <Field label="Password">
            <input
              className={inputClass}
              type="password"
              autoComplete={mode === "signin" ? "current-password" : "new-password"}
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
          </Field>
          <ErrorNote error={error} />
          {notice && <p className="rounded-lg bg-teal-50 dark:bg-teal-950 px-3 py-2 text-sm text-teal-800 dark:text-teal-300">{notice}</p>}
          <Button variant="primary" type="submit" disabled={busy} className="w-full">
            {busy ? "Please wait…" : mode === "signin" ? "Sign in" : "Create account"}
          </Button>
        </form>
        <button
          className="mt-4 w-full text-center text-sm text-teal-700 dark:text-teal-300 underline"
          onClick={() => {
            setMode(mode === "signin" ? "signup" : "signin");
            setError(null);
          }}
        >
          {mode === "signin" ? "New here? Create an account" : "Already have an account? Sign in"}
        </button>
      </div>
    </main>
  );
}
