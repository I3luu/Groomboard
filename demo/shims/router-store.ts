/** Hash-based stand-in for Next's router, for the single-file demo. */
import { useSyncExternalStore } from "react";

const toHash = (path: string) => "#" + (path.replace(/^\//, "").replace(/\//g, "-") || "board");
const fromHash = (hash: string) => {
  const h = hash.replace(/^#/, "") || "board";
  const known = [
    "board", "desk", "me", "shops", "login",
    "reports-totals", "reports-team", "reports-capacity", "reports-pay",
    "settings-codes", "settings-staff", "settings-shop",
  ];
  if (!known.includes(h)) return "/board";
  return "/" + h.replace(/^(settings|reports)-/, "$1/");
};

// The demo always opens signed in, so a saved #login link lands on the board.
const startPath = fromHash(typeof location !== "undefined" ? location.hash : "");
let state = { path: startPath === "/login" ? "/board" : startPath, query: "" };
const subs = new Set<() => void>();
const emit = () => subs.forEach((s) => s());

if (typeof window !== "undefined") {
  window.addEventListener("hashchange", () => {
    const p = fromHash(location.hash);
    if (p !== state.path) {
      state = { path: p, query: "" };
      emit();
    }
  });
}

export function navigate(url: string) {
  const [rawPath, query = ""] = url.split("?");
  let path = rawPath || state.path;
  if (path === "/settings") path = "/settings/codes";
  if (path === "/reports") path = "/reports/totals";
  if (path === "/") path = "/board";
  const samePath = path === state.path;
  state = { path, query: samePath ? query : query };
  try {
    if (location.hash !== toHash(path)) history.replaceState(null, "", toHash(path));
  } catch {}
  emit();
  if (!samePath) window.scrollTo?.(0, 0);
}

export function useRoute() {
  return useSyncExternalStore(
    (cb) => (subs.add(cb), () => subs.delete(cb)),
    () => state,
    () => state,
  );
}
