import { useSyncExternalStore } from "react";

const listeners = new Set<() => void>();
const notify = () => listeners.forEach((l) => l());
window.addEventListener("popstate", notify);

export function navigate(to: string, replace = false) {
  if (to === location.pathname + location.search) return;
  history[replace ? "replaceState" : "pushState"]({}, "", to);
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
