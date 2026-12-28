import { useId, useRef, useState } from "react";
import { Check, ChevronDown, Plus, Search, X } from "lucide-react";
import { useWs } from "./common";
import { newId, save } from "@/lib/store";
import { applyMaterialsToProduct, compositionError, nowIso } from "@/lib/rules";
import { kindLabel } from "@/lib/materialKinds";
import type { Material, ProductRecord } from "@/lib/types";
import { MaterialClass, MaterialDetails, MaterialUse } from "./MaterialFields";
import { Button, Chip, CountrySelect, Field, Input, Modal, cn } from "@/components/ui/ui";

type Type = Material["type"];
type Option = { key: string; item?: Material; create?: Type };
/** Bought in, countable parts usually read like this. It only decides which "Add new" choice is offered first. */
const PART = /screw|bolt|\bnut|washer|dowel|hinge|slide|runner|handle|knob|\bleg|foot|feet|glide|castor|wheel|bracket|lock|catch|magnet|spring|gas lift|\bled\b|motor|cable|driver|zip/i;

/** Materials and components, added where the product is. Tick from the list or type a new name. Details can wait. */
export function ProductMaterials({ form, locked, onPatch }: { form: ProductRecord; locked: boolean; onPatch: (patch: Partial<ProductRecord>, filled: string[]) => void }) {
  const w = useWs(); const { db } = w; const id = useId(); const inputRef = useRef<HTMLInputElement>(null);
  const [q, setQ] = useState(""); const [open, setOpen] = useState(false); const [at, setAt] = useState(0); const [edit, setEdit] = useState<Material | null>(null); const [said, setSaid] = useState("");
  const chosen = form.materialIds.map((m) => db.materials.find((x) => x.id === m)).filter(Boolean) as Material[];
  const all = w.materials.filter((m) => !m.archived || form.materialIds.includes(m.id));
  const term = q.trim().toLowerCase();
  const uses = (m: Material, sameCategory: boolean) => w.records.filter((r) => r.id !== form.id && (!sameCategory || r.category === form.category) && r.materialIds.includes(m.id)).length;
  // Most used on this kind of product first. Ticking something never moves it, so the list stays still under the pointer.
  const ranked = [...all].sort((a, b) => uses(b, true) - uses(a, true) || uses(b, false) - uses(a, false) || a.name.localeCompare(b.name));
  const matches = ranked.filter((m) => !term || [m.name, m.composition, kindLabel(m)].join(" ").toLowerCase().includes(term));
  const exists = all.some((m) => m.name.trim().toLowerCase() === term);
  const order: Type[] = PART.test(term) ? ["component", "material"] : ["material", "component"];
  const options: Option[] = [...matches.map((m) => ({ key: m.id, item: m })), ...(term && !exists ? order.map((t) => ({ key: `new-${t}`, create: t })) : [])];

  const add = (m: Material, ids = form.materialIds) => { const r = applyMaterialsToProduct({ ...db, materials: [m, ...db.materials.filter((x) => x.id !== m.id)] }, form, [...ids, m.id]); onPatch(r.patch, r.filled); setSaid(`${m.name} added`); };
  const pick = (o?: Option, typed = false) => {
    if (!o) return;
    if (o.item) { if (form.materialIds.includes(o.item.id)) remove(o.item); else add(o.item); if (typed) { setQ(""); setAt(0); } }
    else {
      const m: Material = { id: newId("m"), wsId: w.me.wsId!, name: q.trim(), type: o.create!, origin: "", composition: "", updatedAt: nowIso() };
      if (!save("materials", m, m.type)) return;
      add(m); setQ(""); setAt(0);
    }
    inputRef.current?.focus();
  };
  const remove = (m: Material) => { const r = applyMaterialsToProduct(db, form, form.materialIds.filter((x) => x !== m.id)); onPatch(r.patch, []); setSaid(`${m.name} removed`); };
  const saveDetails = () => {
    if (!edit || !edit.name.trim() || compositionError(edit) || !save("materials", edit, edit.type)) return;
    // Take its old wording off the product, then copy the new wording on.
    const off = applyMaterialsToProduct(db, form, form.materialIds.filter((x) => x !== edit.id));
    const on = applyMaterialsToProduct({ ...db, materials: db.materials.map((x) => (x.id === edit.id ? edit : x)) }, { ...form, ...off.patch }, form.materialIds);
    onPatch({ ...off.patch, ...on.patch }, on.filled); setEdit(null);
  };
  const original = edit && db.materials.find((m) => m.id === edit.id);
  const move = (i: number) => { setAt(i); document.getElementById(`${id}-${i}`)?.scrollIntoView({ block: "nearest" }); };

  return (
    <div className="space-y-2">
      <label htmlFor={id} className="block text-sm font-medium">Materials and components <span className="text-destructive">*</span></label>
      {!locked && (
        <div className="relative" onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setOpen(false); }}>
          <Search aria-hidden className="pointer-events-none absolute left-4 top-3 size-4 text-muted-foreground" />
          <Input ref={inputRef} id={id} role="combobox" aria-expanded={open} aria-controls={`${id}-list`} aria-autocomplete="list" aria-activedescendant={open && options[at] ? `${id}-${at}` : undefined} autoComplete="off" className="pl-12 pr-12"
            placeholder="Select or type to add" value={q}
            onChange={(e) => { setQ(e.target.value); setOpen(true); setAt(0); }} onClick={() => setOpen(true)}
            onKeyDown={(e) => {
              if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); if (!open) return setOpen(true); const n = options.length; if (n) move((at + (e.key === "ArrowDown" ? 1 : n - 1)) % n); }
              else if (e.key === "Enter") { e.preventDefault(); if (open) pick(options[at], true); else setOpen(true); }
              else if (e.key === "Escape" && open) { e.stopPropagation(); setOpen(false); setQ(""); }
            }} />
          <button type="button" tabIndex={-1} aria-label={open ? "Close the list" : "Open the list"} onMouseDown={(e) => { e.preventDefault(); setOpen(!open); inputRef.current?.focus(); }} className="absolute right-0 top-0 flex size-10 items-center justify-center text-muted-foreground hover:text-foreground"><ChevronDown className={cn("size-4 transition-transform", open && "rotate-180")} /></button>
          {open && (
            <div className="absolute inset-x-0 top-12 z-20 overflow-hidden rounded-xl border border-border bg-card shadow-lg">
              <ul id={`${id}-list`} role="listbox" aria-multiselectable="true" aria-label="Materials and components" className="max-h-72 overflow-auto p-1">
                {options.map((o, i) => { const on = !!o.item && form.materialIds.includes(o.item.id); return (
                  <li key={o.key} id={`${id}-${i}`} role="option" aria-selected={on} onMouseMove={() => setAt(i)} onMouseDown={(e) => { e.preventDefault(); pick(o); }} className={cn("flex min-h-10 cursor-pointer items-center gap-4 rounded-lg px-4 py-2 text-sm", i === at && "bg-muted")}>
                    {o.item ? <><span aria-hidden className={cn("flex size-5 shrink-0 items-center justify-center rounded-md border", on ? "border-primary bg-primary text-white" : "border-input bg-card")}>{on && <Check className="size-4" strokeWidth={3} />}</span>
                      <span className="min-w-0 flex-1"><b className="block truncate font-medium">{o.item.name}</b>{(o.item.composition || o.item.origin) && <span className="block truncate text-xs text-muted-foreground">{[o.item.origin, o.item.composition].filter(Boolean).join(" · ")}</span>}</span>
                      <Chip tone={o.item.type === "material" ? "grey" : "blue"}>{o.item.type === "material" ? "Material" : "Component"}</Chip></>
                      : <><Plus aria-hidden className="size-5" /><span>Add “{q.trim()}” as a new {o.create}</span></>}
                  </li>); })}
                {options.length === 0 && <li className="px-4 py-4 text-sm text-muted-foreground">Nothing saved yet. Type a name to add your first one.</li>}
              </ul>
              <div className="flex items-center justify-between gap-4 border-t border-border px-4 py-2"><span className="text-xs text-muted-foreground">{chosen.length} selected. Type to add something new.</span><Button size="sm" onClick={() => { setOpen(false); setQ(""); }}>Done</Button></div>
            </div>
          )}
        </div>
      )}
      {chosen.length > 0 && (
        <ul className="divide-y divide-border rounded-xl border border-border" aria-label="Materials and components on this product">
          {chosen.map((m) => { const bare = !m.origin && !m.composition; const need = m.type === "material" && !m.origin; return (
            <li key={m.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 px-4 py-2">
              <span className="min-w-0 flex-1 text-sm"><b className="block truncate">{m.name}</b><span className="block text-xs text-muted-foreground">{[m.type === "component" ? "Component" : "Material", kindLabel(m), m.origin, m.composition].filter(Boolean).join(" · ")}</span></span>
              {need && <Chip tone="amber">Origin needed</Chip>}
              {!locked && <Button size="sm" variant={bare || need ? "outline" : "ghost"} aria-label={need ? `Add origin for ${m.name}` : `${bare ? "Add" : "Edit"} details for ${m.name}`} onClick={() => setEdit(m)}>{need ? "Add origin" : bare ? "Add details" : "Edit"}</Button>}
              {!locked && <button type="button" aria-label={`Remove ${m.name} from this product`} onClick={() => remove(m)} className="rounded-lg p-2 text-muted-foreground hover:bg-muted hover:text-destructive"><X className="size-4" /></button>}
            </li>); })}
        </ul>
      )}
      <p role="status" className="sr-only">{said}</p>
      {chosen.length > 0 && <p className="text-xs text-muted-foreground">What each one says about care, recycling, repair and disassembly is copied into the Care section. You can edit it there.</p>}
      <Modal open={!!edit} onClose={() => setEdit(null)} dirty={!!edit && JSON.stringify(edit) !== JSON.stringify(original)} title={edit?.name || "Details"} description={edit?.type === "material" ? "Origin is needed before you publish. The rest is optional. Saved for every product that uses it." : "All optional. Saved for every product that uses it."}
        footer={<><Button variant="outline" onClick={() => setEdit(null)}>Cancel</Button><Button disabled={!edit?.name.trim() || !!(edit && compositionError(edit))} onClick={saveDetails}>Save</Button></>}>
        {edit && <div className="space-y-4">
          <Field label="Name" required>{(a) => <Input {...a} value={edit.name} onChange={(e) => setEdit({ ...edit, name: e.target.value })} />}</Field>
          <Field label="Country of origin" required={edit.type === "material"}>{(a) => <CountrySelect {...a} value={edit.origin} onChange={(v) => setEdit({ ...edit, origin: v })} empty="Choose where it comes from" />}</Field>
          <Field label={edit.type === "component" ? "Made of" : "Composition"} error={compositionError(edit) || undefined}>{(a) => <Input {...a} value={edit.composition ?? ""} onChange={(e) => setEdit({ ...edit, composition: e.target.value })} placeholder={edit.type === "component" ? "Zinc plated steel" : "100% solid oak"} />}</Field>
          <MaterialClass type={edit.type} value={edit} onChange={(v) => setEdit({ ...edit, ...v })} />
          <MaterialDetails type={edit.type} value={edit} onChange={(v) => setEdit({ ...edit, ...v })} />
          <MaterialUse value={edit} onChange={(v) => setEdit({ ...edit, ...v })} />
        </div>}
      </Modal>
    </div>
  );
}
