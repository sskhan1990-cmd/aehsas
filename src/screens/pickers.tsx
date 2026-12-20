import { EvidenceDraftEditor, commitDraft, draftError, emptyDraft, type EvidenceDraft } from "./LinkedEvidence";
import { useEffect, useState } from "react";
import { Plus } from "lucide-react";
import { useWs } from "./common";
import { newId, save } from "@/lib/store";
import { nowIso } from "@/lib/rules";
import { MaterialClass, MaterialDetails, MaterialUse, type MatDraft, type UseDraft } from "./MaterialFields";
import { Button, CountrySelect, Checkbox, Chip, Field, Input, Modal, Segmented } from "@/components/ui/ui";

const clean = (u: UseDraft): UseDraft => ({ care: u.care?.trim() || undefined, recycling: u.recycling?.trim() || undefined, repair: u.repair?.trim() || undefined, disassembly: u.disassembly?.trim() || undefined });

export function MaterialPicker({ open, onClose, selected, onDone }: { open: boolean; onClose: () => void; selected: string[]; onDone: (ids: string[]) => void }) {
  const w = useWs(); const [sel, setSel] = useState<string[]>(selected); const [adding, setAdding] = useState(false); const [name, setName] = useState(""); const [origin, setOrigin] = useState(""); const [comp, setComp] = useState(""); const [kd, setKd] = useState<MatDraft>({}); const [use, setUse] = useState<UseDraft>({}); const [ev, setEv] = useState<EvidenceDraft>(emptyDraft()); const [type, setType] = useState<"material" | "component">("material");
  useEffect(() => { if (open) { setSel(selected); setAdding(false); } }, [open]); // eslint-disable-line
  const addNew = () => { if (!name.trim()) return; const id = newId("m"); if (save("materials", { id, wsId: w.me.wsId!, name: name.trim(), type, origin: origin.trim(), composition: comp.trim(), kind: kd.kind, kindOther: kd.kindOther, facts: kd.facts, ...clean(use), updatedAt: nowIso() }, type)) { commitDraft("material", id, w.me.wsId!, ev); setEv(emptyDraft()); setSel((s) => [...s, id]); setAdding(false); setName(""); setOrigin(""); setComp(""); setKd({}); setUse({}); } };
  return (
    <Modal open={open} onClose={onClose} dirty={adding ? !!name.trim() || ev.docs.length > 0 || ev.linkIds.length > 0 : [...sel].sort().join() !== [...selected].sort().join()} title="Choose materials and components" footer={<><Button variant="outline" onClick={onClose}>Cancel</Button><Button onClick={() => { onDone(sel); onClose(); }}>Use {sel.length} selected</Button></>}>
      <div className="space-y-3">
        {adding ? (
          <div className="space-y-3 rounded-2xl border border-primary/30 bg-primary-soft/40 p-4">
            <Segmented label="Type" value={type} onChange={(v) => { setType(v); setKd({}); }} options={[{ value: "material", label: "Material" }, { value: "component", label: "Component" }]} />
            <MaterialClass type={type} value={kd} onChange={setKd} />
            <Field label="Name" required>{(a) => <Input {...a} value={name} onChange={(e) => setName(e.target.value)} />}</Field>
            <Field label="Origin">{(a) => <CountrySelect {...a} value={origin} onChange={setOrigin} empty="Choose where it comes from" />}</Field>
            <Field label={type === "component" ? "Made of" : "Composition"}>{(a) => <Input {...a} value={comp} onChange={(e) => setComp(e.target.value)} placeholder={type === "component" ? "Zinc plated steel" : "100% solid oak"} />}</Field>
            <MaterialDetails type={type} value={kd} onChange={setKd} />
            <MaterialUse value={use} onChange={setUse} />
            <EvidenceDraftEditor kind="material" value={ev} onChange={setEv} />
            <div className="flex gap-2"><Button disabled={!!draftError(ev)} onClick={addNew}>Add and select</Button><Button variant="ghost" onClick={() => setAdding(false)}>Cancel</Button></div>
          </div>
        ) : <Button variant="outline" className="w-full" onClick={() => setAdding(true)}><Plus className="size-4" />Add new</Button>}
        <div className="divide-y divide-border">
          {w.materials.filter((m) => !m.archived).map((m) => (
            <div key={m.id} className="flex items-center justify-between py-2.5"><Checkbox checked={sel.includes(m.id)} onChange={(v) => setSel((s) => (v ? [...s, m.id] : s.filter((x) => x !== m.id)))} label={<span className="font-semibold">{m.name} <span className="font-normal text-muted-foreground">{m.origin}</span>{m.composition && <span className="block text-xs font-normal text-muted-foreground">{m.composition}</span>}</span>} /><Chip tone={m.type === "material" ? "grey" : "blue"}>{m.type}</Chip></div>
          ))}
        </div>
      </div>
    </Modal>
  );
}

export function ArtisanPicker({ open, onClose, selected, onDone, factoryId }: { open: boolean; onClose: () => void; selected: string[]; onDone: (ids: string[]) => void; factoryId?: string }) {
  const w = useWs(); const [sel, setSel] = useState<string[]>(selected);
  useEffect(() => { if (open) setSel(selected); }, [open]); // eslint-disable-line
  return (
    <Modal open={open} onClose={onClose} dirty={[...sel].sort().join() !== [...selected].sort().join()} title="Choose artisans" description="Only artisans with recorded consent appear publicly." footer={<><Button variant="outline" onClick={onClose}>Cancel</Button><Button onClick={() => { onDone(sel); onClose(); }}>Use {sel.length} selected</Button></>}>
      <div className="divide-y divide-border">
        {w.artisans.filter((a) => !a.archived).map((a) => (
          <div key={a.id} className="flex items-center justify-between py-2.5"><Checkbox checked={sel.includes(a.id)} onChange={(v) => setSel((s) => (v ? [...s, a.id] : s.filter((x) => x !== a.id)))} label={<span className="font-semibold">{a.publicName} <span className="font-normal text-muted-foreground">{a.role}</span>{factoryId && a.factoryId && a.factoryId !== factoryId && <span className="block text-xs font-normal text-warning">Works at {w.factories.find((f) => f.id === a.factoryId)?.name ?? "another factory"}, not this product's factory</span>}</span>} />
            <Chip tone={a.consent === "given" ? "green" : a.consent === "withdrawn" ? "red" : "grey"}>{a.consent === "given" ? "Consent" : a.consent === "withdrawn" ? "Withdrawn" : "Not recorded"}</Chip></div>
        ))}
        {!w.artisans.filter((a) => !a.archived).length && <p className="py-6 text-center text-sm text-muted-foreground">No artisans yet. Add them under Artisans.</p>}
      </div>
    </Modal>
  );
}
