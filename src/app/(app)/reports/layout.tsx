"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

const tabs = [
  { href: "/reports/totals", label: "Credit totals" },
  { href: "/reports/team", label: "Hours & goals" },
  { href: "/reports/capacity", label: "Booking capacity" },
  { href: "/reports/pay", label: "Pay" },
];

export default function ReportsLayout({ children }: { children: React.ReactNode }) {
  const path = usePathname();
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
      {children}
    </div>
  );
}
