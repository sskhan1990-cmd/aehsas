import type { Material } from "@/lib/types";
import { KINDS, kindDef, pruneFacts, type MatKind } from "@/lib/materialKinds";
import { Field, Input, Select } from "@/components/ui/ui";

type Draft = Pick<Material, "kind" | "facts">;

/** Material class picker plus the fields that belong to that class. Kept at module scope so inputs never remount while typing. */
export function MaterialFields({ value, onChange, disabled }: { value: Draft; onChange: (v: Draft) => void; disabled?: boolean }) {
  const def = kindDef(value.kind);
  const setKind = (k: string) => onChange({ kind: (k || undefined) as MatKind | undefined, facts: k ? pruneFacts(k as MatKind, value.facts) : {} });
  const setFact = (key: string, v: string) => onChange({ kind: value.kind, facts: { ...(value.facts ?? {}), [key]: v } });
  return (
    <>
      <Field label="Material class" hint="Pick what it is made of to see the details a factory should record.">{(a) => (
        <Select {...a} disabled={disabled} value={value.kind ?? ""} onChange={(e) => setKind(e.target.value)}>
          <option value="">Not set</option>
          {KINDS.map((k) => <option key={k.value} value={k.value}>{k.label}</option>)}
        </Select>
      )}</Field>
      {def && def.fields.length > 0 && (
        <div className="space-y-3 rounded-2xl border border-border bg-muted/40 p-4" data-testid="kind-fields">
          <p className="text-[13px] font-semibold">{def.label} details <span className="font-normal text-muted-foreground">(all optional)</span></p>
          {def.intro && <p className="text-xs text-muted-foreground">{def.intro}</p>}
          {def.fields.map((f) => (
            <Field key={`${def.value}-${f.key}`} label={f.label} hint={f.hint}>{(a) => f.options
              ? <Select {...a} disabled={disabled} value={value.facts?.[f.key] ?? ""} onChange={(e) => setFact(f.key, e.target.value)}><option value="">Not set</option>{f.options.map((o) => <option key={o} value={o}>{o}</option>)}</Select>
              : <Input {...a} disabled={disabled} value={value.facts?.[f.key] ?? ""} onChange={(e) => setFact(f.key, e.target.value)} placeholder={f.placeholder} />}</Field>
          ))}
        </div>
      )}
    </>
  );
}
