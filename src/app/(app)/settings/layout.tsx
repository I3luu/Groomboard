"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useShop } from "@/lib/shop-context";

const tabs = [
  { href: "/settings/codes", label: "Service codes" },
  { href: "/settings/staff", label: "Staff" },
  { href: "/settings/shop", label: "Shops & logins" },
];

export default function SettingsLayout({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const { canManage } = useShop();
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-1 border-b border-stone-200 dark:border-stone-700">
        {tabs.map((t) => (
          <Link
            key={t.href}
            href={t.href}
            className={`-mb-px flex min-h-11 items-center border-b-2 px-4 font-medium ${
              path.startsWith(t.href) ? "border-teal-700 text-teal-800 dark:text-teal-300" : "border-transparent text-stone-600 dark:text-stone-300"
            }`}
          >
            {t.label}
          </Link>
        ))}
      </div>
      {!canManage && (
        <p className="rounded-lg bg-amber-50 dark:bg-amber-950/50 px-3 py-2 text-sm text-amber-800 dark:text-amber-200">
          You can view these settings. Only the shop owner or a manager can change them.
        </p>
      )}
      {children}
    </div>
  );
}
