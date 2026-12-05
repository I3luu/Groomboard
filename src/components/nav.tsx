"use client";
import { hardNavigate } from "@/lib/hard-navigate";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { supabase } from "@/lib/supabase/client";
import { useShop } from "@/lib/shop-context";
import { GlassSlabLogo } from "./logo";
import { ThemeToggle } from "./theme-toggle";

const links = [
  { href: "/board", match: "/board", label: "Board" },
  { href: "/desk", match: "/desk", label: "Front desk" },
  { href: "/me", match: "/me", label: "My day" },
  { href: "/reports/totals", match: "/reports", label: "Reports" },
  { href: "/settings", match: "/settings", label: "Settings" },
];

export function Nav() {
  const path = usePathname();
  const { shop, shops, switchShop } = useShop();

  async function signOut() {
    await supabase().auth.signOut();
    hardNavigate("/login");
  }

  return (
    <header className="sticky top-0 z-40 border-b border-stone-200 dark:border-stone-700 bg-white/95 dark:bg-stone-900/95 shadow-sm backdrop-blur">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-2 px-3 py-2 sm:px-5">
        {shops.length > 1 ? (
          <select
            aria-label="Shop"
            value={shop.id}
            onChange={(e) => switchShop(e.target.value)}
            className="min-h-11 rounded-lg border border-stone-300 dark:border-stone-600 bg-white dark:bg-stone-900 px-3 text-base font-semibold"
          >
            {shops.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        ) : (
          <span className="gradient-title px-2 text-lg font-bold">{shop.name}</span>
        )}
        <nav className="-mx-1 flex min-w-0 flex-1 basis-full items-center gap-1 overflow-x-auto px-1 whitespace-nowrap sm:basis-auto">
          {[...(shops.filter((s) => s.role !== "staff").length > 1 ? [{ href: "/shops", match: "/shops", label: "All shops" }] : []), ...links].map((l) => {
            const active = path.startsWith(l.match);
            return (
              <Link
                key={l.href}
                href={l.href}
                className={`flex min-h-11 items-center rounded-lg px-3 text-base font-medium ${
                  active ? "bg-gradient-to-b from-teal-600 to-teal-700 text-white shadow-md shadow-teal-900/20" : "text-stone-700 dark:text-stone-200 hover:bg-white/80 dark:hover:bg-stone-800"
                }`}
              >
                {l.label}
              </Link>
            );
          })}
          <GlassSlabLogo size={50} className="ml-2" />
        </nav>
        <ThemeToggle />
        <button onClick={signOut} className="min-h-11 rounded-lg px-3 text-sm text-stone-500 dark:text-stone-400 hover:bg-stone-100 dark:hover:bg-stone-800">
          Sign out
        </button>
      </div>
    </header>
  );
}
