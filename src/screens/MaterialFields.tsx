import { useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import type { Material } from "@/lib/types";
import { kindDef, kindOptions, pruneFacts, visibleFields, type ItemType } from "@/lib/materialKinds";
import { addCustomKind, removeKind, restoreKinds } from "@/lib/store";
import { useWs } from "./common";
import { Button, CountrySelect, Field, Input, Modal, Select, Textarea } from "@/components/ui/ui";

export type MatDraft = Pick<Material, "kind" | "kindOther" | "facts">;

/** Class picker. Shown first in the form. Module scope so inputs never remount while typing. */
export function MaterialClass({ type, value, onChange, disabled }: { type: ItemType; value: MatDraft; onChange: (v: MatDraft) => void; disabled?: boolean }) {
  const w = useWs(); const ws = w.me.ws ?? undefined; const comp = type === "component";
  const [adding, setAdding] = useState(false); const [name, setName] = useState(""); const [err, setErr] = useState(""); const [manage, setManage] = useState(false);
  const opts = kindOptions(ws, type, value.kind && value.kind !== "other" ? value.kind : undefined);
  const setKind = (k: string) => onChange({ kind: k || undefined, kindOther: "", facts: k ? pruneFacts({ kind: k, type }, value.facts) : {} });
  const add = () => { const r = addCustomKind(type, name); if (!r.ok) return setErr(r.error ?? "Could not add."); setKind(r.value!); setAdding(false); setName(""); setErr(""); };
  const hiddenCount = (ws?.hiddenKinds ?? []).filter((x) => x.startsWith(`${type}:`)).length;
  const noun = comp ? "component" : "material";
  return (
    <>
      <Field label={comp ? "Component class" : "Material class"} hint={comp ? "Screws, hinges, slides and other bought in parts. Pick one to see what to record." : "Pick what it is made of to see the details a factory should record."}>{(a) => (
        <Select {...a} disabled={disabled} value={adding ? "__new" : value.kind === "other" ? "" : value.kind ?? ""} onChange={(e) => { if (e.target.value === "__new") { setAdding(true); setErr(""); } else { setAdding(false); setKind(e.target.value); } }}>
          <option value="">Not set</option>
          {opts.map((k) => <option key={k.value} value={k.value}>{k.label}</option>)}
          {!disabled && <option value="__new">Add a new class</option>}
        </Select>
      )}</Field>
      {value.kind === "other" && !adding && <p className="-mt-2 text-xs text-muted-foreground">This {noun} uses the old "Other" class{value.kindOther ? `, ${value.kindOther}` : ""}. Pick a class above to replace it.</p>}
      {adding && (
        <div className="space-y-2 rounded-xl border border-primary/30 bg-primary-soft/40 p-3">
          <Field label="New class name" error={err}>{(a) => <Input {...a} autoFocus value={name} onChange={(e) => { setName(e.target.value); setErr(""); }} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); add(); } }} placeholder={comp ? "Magnet, strap, wheel axle" : "Brass, rattan, cork"} />}</Field>
          <div className="flex gap-2"><Button size="sm" disabled={!name.trim()} onClick={add}><Plus className="size-4" />Add class</Button><Button size="sm" variant="ghost" onClick={() => { setAdding(false); setName(""); setErr(""); }}>Cancel</Button></div>
        </div>
      )}
      {!disabled && <button type="button" onClick={() => setManage(true)} className="-mt-2 self-start text-xs font-medium text-muted-foreground underline-offset-2 hover:text-foreground hover:underline">Manage {noun} classes</button>}
      <Modal open={manage} onClose={() => setManage(false)} title={`Manage ${noun} classes`} description="Remove the classes you never use so the list stays short. Items already saved keep their class."
        footer={<>{hiddenCount > 0 && <Button variant="outline" className="mr-auto" onClick={() => restoreKinds(type)}>Restore {hiddenCount} removed</Button>}<Button onClick={() => setManage(false)}>Done</Button></>}>
        <ul className="divide-y divide-border" aria-label={`${noun} classes`}>
          {kindOptions(ws, type).map((k) => (
            <li key={k.value} className="flex min-h-12 items-center justify-between gap-3 py-1.5"><span className="min-w-0 truncate text-sm font-medium">{k.label}{k.custom && <span className="ml-2 text-xs font-normal text-muted-foreground">Yours</span>}</span>
              <Button size="sm" variant="ghost" aria-label={`Remove ${k.label}`} onClick={() => { removeKind(type, k.value); if (value.kind === k.value) { /* keep the item's class; it only leaves the list */ } }}><Trash2 className="size-4" />Remove</Button></li>
          ))}
          {kindOptions(ws, type).length === 0 && <li className="py-6 text-center text-sm text-muted-foreground">No classes left. Use Add a new class in the form.</li>}
        </ul>
      </Modal>
    </>
  );
}

const USE_FIELDS = [
  { key: "care", label: "Care instructions", ph: "Wipe with a damp cloth. Avoid direct sun." },
  { key: "recycling", label: "Recycling guidance", ph: "Untreated timber can go to wood recycling." },
  { key: "repair", label: "Repair information", ph: "Sand lightly and re oil." },
  { key: "disassembly", label: "Disassembly information", ph: "Unscrew from the frame." },
] as const;
export type UseDraft = Pick<Material, "care" | "recycling" | "repair" | "disassembly">;
/** What a user needs to know about a material once the product is in use. It is copied into any product that picks it, where it stays editable. */
export function MaterialUse({ value, onChange, disabled }: { value: UseDraft; onChange: (v: UseDraft) => void; disabled?: boolean }) {
  return (
    <div className="space-y-3 rounded-2xl border border-border p-4" data-testid="material-use">
      <div><p className="text-sm font-medium">Use and end of life <span className="font-normal text-muted-foreground">(optional)</span></p><p className="mt-1 text-xs text-muted-foreground">Filled into every product that uses this one. You can still edit it on the product.</p></div>
      {USE_FIELDS.map((f) => <Field key={f.key} label={f.label}>{(a) => <Textarea {...a} rows={2} disabled={disabled} value={value[f.key] ?? ""} onChange={(e) => onChange({ ...value, [f.key]: e.target.value })} placeholder={f.ph} />}</Field>)}
    </div>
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
      <div><p className="text-sm font-medium">{def.label} <span className="font-normal text-muted-foreground">(all optional)</span></p>{def.intro && <p className="mt-1 text-xs text-muted-foreground">{def.intro}</p>}</div>
      {groups.map((g) => (
        <div key={g} className="space-y-3">
          {groups.length > 1 && <p className="text-xs font-medium uppercase tracking-wider text-primary">{g}</p>}
          {fields.filter((f) => f.group === g).map((f) => (
            <Field key={`${def.value}-${f.key}`} label={f.label} hint={f.hint}>{(a) => f.country ? <CountrySelect {...a} disabled={disabled} value={value.facts?.[f.key] ?? ""} onChange={(v) => setFact(f.key, v)} empty="Not set" /> : f.options
              ? <Select {...a} disabled={disabled} value={value.facts?.[f.key] ?? ""} onChange={(e) => setFact(f.key, e.target.value)}><option value="">Not set</option>{f.options.map((o) => <option key={o} value={o}>{o}</option>)}</Select>
              : <Input {...a} disabled={disabled} value={value.facts?.[f.key] ?? ""} onChange={(e) => setFact(f.key, e.target.value)} placeholder={f.placeholder} />}</Field>
          ))}
        </div>
      ))}
    </div>
  );
}
