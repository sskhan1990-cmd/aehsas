import type { Material } from "@/lib/types";
import { KINDS, kindDef, pruneFacts, type MatKind } from "@/lib/materialKinds";
import { Field, Input, Select } from "@/components/ui/ui";

export type MatDraft = Pick<Material, "kind" | "kindOther" | "facts">;

/** Class picker. Shown first in the form. Module scope so inputs never remount while typing. */
export function MaterialClass({ value, onChange, disabled }: { value: MatDraft; onChange: (v: MatDraft) => void; disabled?: boolean }) {
  const setKind = (k: string) => onChange({ kind: (k || undefined) as MatKind | undefined, kindOther: k === "other" ? value.kindOther : "", facts: k ? pruneFacts(k as MatKind, value.facts) : {} });
  return (
    <>
      <Field label="Material class" hint="Pick what it is made of to see the details a factory should record.">{(a) => (
        <Select {...a} disabled={disabled} value={value.kind ?? ""} onChange={(e) => setKind(e.target.value)}>
          <option value="">Not set</option>
          {KINDS.map((k) => <option key={k.value} value={k.value}>{k.label}</option>)}
        </Select>
      )}</Field>
      {value.kind === "other" && (
        <Field label="Other, please type it">{(a) => <Input {...a} disabled={disabled} value={value.kindOther ?? ""} onChange={(e) => onChange({ ...value, kindOther: e.target.value })} placeholder="Brass, glass, stone, rattan" />}</Field>
      )}
    </>
  );
}

/** Class specific fields. Shown after Composition. */
export function MaterialDetails({ value, onChange, disabled }: { value: MatDraft; onChange: (v: MatDraft) => void; disabled?: boolean }) {
  const def = kindDef(value.kind);
  if (!def || def.fields.length === 0) return null;
  const setFact = (key: string, v: string) => onChange({ ...value, facts: { ...(value.facts ?? {}), [key]: v } });
  return (
    <div className="space-y-3 rounded-2xl border border-border bg-muted/40 p-4" data-testid="kind-fields">
      <p className="text-[13px] font-semibold">{def.label} details <span className="font-normal text-muted-foreground">(all optional)</span></p>
      {def.intro && <p className="text-xs text-muted-foreground">{def.intro}</p>}
      {def.fields.map((f) => (
        <Field key={`${def.value}-${f.key}`} label={f.label} hint={f.hint}>{(a) => f.options
          ? <Select {...a} disabled={disabled} value={value.facts?.[f.key] ?? ""} onChange={(e) => setFact(f.key, e.target.value)}><option value="">Not set</option>{f.options.map((o) => <option key={o} value={o}>{o}</option>)}</Select>
          : <Input {...a} disabled={disabled} value={value.facts?.[f.key] ?? ""} onChange={(e) => setFact(f.key, e.target.value)} placeholder={f.placeholder} />}</Field>
      ))}
    </div>
  );
}
