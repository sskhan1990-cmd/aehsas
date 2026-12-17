import { useSyncExternalStore } from "react";

const listeners = new Set<() => void>();
const notify = () => listeners.forEach((l) => l());
/** While set and returning true, navigation is blocked. The guard keeps the target and can call navigate again once the person decides. */
let guard: ((to: string) => boolean) | null = null;
export const setLeaveGuard = (g: ((to: string) => boolean) | null) => { guard = g; };
let current = location.pathname + location.search;
window.addEventListener("popstate", () => {
  const to = location.pathname + location.search;
  if (guard && to !== current) { history.pushState({}, "", current); if (guard(to)) return; history.replaceState({}, "", to); }
  current = location.pathname + location.search; notify();
});

export function navigate(to: string, replace = false) {
  if (to === location.pathname + location.search) return;
  if (guard && guard(to)) return;
  history[replace ? "replaceState" : "pushState"]({}, "", to);
  current = location.pathname + location.search;
  notify();
  window.scrollTo(0, 0);
}
export const usePath = () => useSyncExternalStore((cb) => { listeners.add(cb); return () => listeners.delete(cb); }, () => location.pathname + location.search);
export function match(path: string, pattern: string): Record<string, string> | null {
  const [p] = path.split("?");
  const a = p.replace(/\/+$/, "").split("/"), b = pattern.replace(/\/+$/, "").split("/");
  if (a.length !== b.length) return null;
  const out: Record<string, string> = {};
  for (let i = 0; i < a.length; i++) {
    if (b[i].startsWith(":")) out[b[i].slice(1)] = decodeURIComponent(a[i]);
    else if (a[i] !== b[i]) return null;
  }
  return out;
}
export const query = (path: string) => new URLSearchParams(path.split("?")[1] ?? "");
