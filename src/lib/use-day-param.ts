"use client";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useCallback } from "react";
import { isValidISODate, todayISO } from "./dates";

/** The selected date lives in the URL (?date=YYYY-MM-DD) so it survives reloads. */
export function useDayParam(): [string, (d: string) => void] {
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const raw = params.get("date");
  const day = isValidISODate(raw) ? raw : todayISO();
  const setDay = useCallback(
    (d: string) => {
      const next = new URLSearchParams(params.toString());
      if (d === todayISO()) next.delete("date");
      else next.set("date", d);
      const qs = next.toString();
      router.replace(qs ? `${pathname}?${qs}` : pathname);
    },
    [params, router, pathname],
  );
  return [day, setDay];
}
