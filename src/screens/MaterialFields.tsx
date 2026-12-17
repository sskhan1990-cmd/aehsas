import type { Material } from "@/lib/types";
import { kindDef, kindsFor, pruneFacts, visibleFields, type ItemType } from "@/lib/materialKinds";
import { Field, Input, Select } from "@/components/ui/ui";

export type MatDraft = Pick<Material, "kind" | "kindOther" | "facts">;

/** Class picker. Shown first in the form. Module scope so inputs never remount while typing. */
export function MaterialClass({ type, value, onChange, disabled }: { type: ItemType; value: MatDraft; onChange: (v: MatDraft) => void; disabled?: boolean }) {
  const comp = type === "component";
  const setKind = (k: string) => onChange({ kind: k || undefined, kindOther: k === "other" ? value.kindOther : "", facts: k ? pruneFacts({ kind: k, type }, value.facts) : {} });
  return (
    <>
      <Field label={comp ? "Component class" : "Material class"} hint={comp ? "Screws, hinges, slides and other bought in parts. Pick one to see what to record." : "Pick what it is made of to see the details a factory should record."}>{(a) => (
        <Select {...a} disabled={disabled} value={value.kind ?? ""} onChange={(e) => setKind(e.target.value)}>
          <option value="">Not set</option>
          {kindsFor(type).map((k) => <option key={k.value} value={k.value}>{k.label}</option>)}
        </Select>
      )}</Field>
      {value.kind === "other" && (
        <Field label="Other, please type it">{(a) => <Input {...a} disabled={disabled} value={value.kindOther ?? ""} onChange={(e) => onChange({ ...value, kindOther: e.target.value })} placeholder={comp ? "Magnet, strap, wheel axle" : "Brass, rattan, cork"} />}</Field>
      )}
    </>
  );
}

/** Class specific fields, grouped. Shown after Composition. Fields with a condition appear only when it is met. */
export function MaterialDetails({ type, value, onChange, disabled }: { type: ItemType; value: MatDraft; onChange: (v: MatDraft) => void; disabled?: boolean }) {
  const def = kindDef(value.kind, type);
  const fields = visibleFields({ kind: value.kind, type, facts: value.facts });
  if (!def || fields.length === 0) return null;
  const setFact = (key: string, v: string) => onChange({ ...value, facts: { ...(value.facts ?? {}), [key]: v } });
  const groups = [...new Set(fields.map((f) => f.group))];
  return (
    <div className="space-y-5 rounded-2xl border border-border bg-muted/40 p-4" data-testid="kind-fields">
      <div><p className="text-[13px] font-semibold">{def.label} <span className="font-normal text-muted-foreground">(all optional)</span></p>{def.intro && <p className="mt-1 text-xs text-muted-foreground">{def.intro}</p>}</div>
      {groups.map((g) => (
        <div key={g} className="space-y-3">
          {groups.length > 1 && <p className="text-[11px] font-bold uppercase tracking-wider text-primary">{g}</p>}
          {fields.filter((f) => f.group === g).map((f) => (
            <Field key={`${def.value}-${f.key}`} label={f.label} hint={f.hint}>{(a) => f.options
              ? <Select {...a} disabled={disabled} value={value.facts?.[f.key] ?? ""} onChange={(e) => setFact(f.key, e.target.value)}><option value="">Not set</option>{f.options.map((o) => <option key={o} value={o}>{o}</option>)}</Select>
              : <Input {...a} disabled={disabled} value={value.facts?.[f.key] ?? ""} onChange={(e) => setFact(f.key, e.target.value)} placeholder={f.placeholder} />}</Field>
          ))}
        </div>
      ))}
    </div>
  );
}
