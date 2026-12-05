import { useMemo } from "react";
import { navigate, useRoute } from "./router-store";

export function usePathname() {
  return useRoute().path;
}
export function useSearchParams() {
  const { query } = useRoute();
  return useMemo(() => new URLSearchParams(query), [query]);
}
export function useRouter() {
  return { replace: navigate, push: navigate, back: () => history.back(), refresh: () => {} };
}
export function redirect(path: string): never {
  navigate(path);
  throw new Error("redirect");
}
