/** Turns form strings into database values: empty becomes null, listed fields become numbers. */
export function clean(values: Record<string, string>, numeric: string[] = []) {
  const out: Record<string, string | number | null> = {};
  for (const [k, v] of Object.entries(values)) {
    const t = v.trim();
    out[k] = t === "" ? null : numeric.includes(k) ? Number(t) : t;
  }
  return out;
}
