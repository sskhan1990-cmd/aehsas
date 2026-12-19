import { useState } from "react";
import { ExternalLink, Link2, Pencil, Plus, X } from "lucide-react";
import { useWs } from "./common";
import { linkEvidence, newId, save } from "@/lib/store";
import { evidenceFor, evidenceForRecord, evidenceKey, evidenceStatus, fmtDate, nowIso, type LinkKind } from "@/lib/rules";
import type { Evidence } from "@/lib/types";
import { navigate } from "@/lib/router";
import { Button, Card, Checkbox, Chip, Field, FileDrop, Input, Modal, Select } from "@/components/ui/ui";

const toneOf = (s: string) => (s === "valid" ? "green" : s === "expiring" ? "amber" : "red") as "green" | "amber" | "red";
const labelOf = (s: string) => (s === "valid" ? "Valid" : s === "expiring" ? "Expiring soon" : "Expired");

/** Documents linked to one factory, product or material. Link an existing one, or add a new one that arrives pre-linked. */
export function LinkedEvidence({ kind, id, bare, form }: { kind: LinkKind; id: string; bare?: boolean; form?: { materialIds: string[]; factoryId: string } }) {
  const w = useWs(); const { db } = w; const [pick, setPick] = useState(""); const [adding, setAdding] = useState(false);
  const direct = evidenceFor(db, kind, id);
  const inherited = kind === "record" ? evidenceForRecord(db, db.records.find((r) => r.id === id)!).filter((x) => !direct.some((d) => d.id === x.e.id)) : [];
  const free = w.evidence.filter((e) => !e.archived && !direct.some((d) => d.id === e.id));
  const noun = kind === "factory" ? "factory" : kind === "record" ? "product" : "material";
  const rec = kind === "record" ? db.records.find((r) => r.id === id) : undefined; const [linksFor, setLinksFor] = useState<string | null>(null);
  const fid = form?.factoryId ?? rec?.factoryId; const mids = form?.materialIds ?? rec?.materialIds ?? [];
  const targets: Target[] = rec ? [
    ...(fid && db.factories.find((f) => f.id === fid) ? [{ kind: "factory" as const, id: fid, label: db.factories.find((f) => f.id === fid)!.name, group: "Factory" }] : []),
    ...mids.map((m) => db.materials.find((x) => x.id === m)).filter(Boolean).map((m) => ({ kind: "material" as const, id: m!.id, label: m!.name, group: "Materials and components" })),
  ] : [];
  const body = (
    <div className="space-y-3" data-testid={`evidence-${kind}`}>
      <div className="flex items-center justify-between gap-2"><h3 className="text-sm font-medium">Evidence and certificates</h3>
        {!adding && <Button variant="outline" disabled={!w.canWrite} onClick={() => setAdding(true)}><Plus className="size-4" />Add evidence</Button>}</div>
      {adding && <NewDocForm kind={kind} targets={targets} onCancel={() => setAdding(false)} onAdd={(d) => { commitDraft(kind, id, w.me.wsId!, { linkIds: [], docs: [d] }); setAdding(false); }} />}
      {direct.length === 0 && inherited.length === 0 && <p className="text-sm text-muted-foreground">Nothing linked to this {noun} yet.</p>}
      {(() => {
        const list = (d: typeof direct, i: typeof inherited) => (
      <ul className="space-y-2">
        {d.map((e) => <li key={e.id} className="flex items-center justify-between gap-2 rounded-xl bg-muted/60 px-3 py-2 text-sm">
          <span className="min-w-0"><b className="block truncate">{e.name}</b><span className="text-xs text-muted-foreground">{e.type}{e.validUntil ? `, until ${fmtDate(e.validUntil)}` : ""}</span></span>
          <span className="flex shrink-0 items-center gap-1"><Chip tone={toneOf(evidenceStatus(e))}>{labelOf(evidenceStatus(e))}</Chip>
            {kind === "record" && w.canWrite && <button aria-label={`Edit what ${e.name} applies to`} onClick={() => setLinksFor(e.id)} className="rounded-lg p-1.5 text-muted-foreground hover:bg-card hover:text-foreground"><Pencil className="size-4" /></button>}
            <button aria-label={`Open ${e.name} in Evidence`} onClick={() => navigate(`/evidence?open=${e.id}`)} className="rounded-lg p-1.5 text-muted-foreground hover:bg-card hover:text-foreground"><ExternalLink className="size-4" /></button>
            {w.canWrite && <button aria-label={`Unlink ${e.name}`} onClick={() => linkEvidence(e.id, kind, id, false)} className="rounded-lg p-1.5 text-muted-foreground hover:bg-card hover:text-destructive"><X className="size-4" /></button>}</span></li>)}
        {i.map(({ e, via }) => <li key={e.id} className="flex items-center justify-between gap-2 rounded-xl border border-dashed border-border px-3 py-2 text-sm">
          <span className="min-w-0"><b className="block truncate">{e.name}</b><span className="text-xs text-muted-foreground">Carried from {via.join(", ")}</span></span>
          <span className="flex shrink-0 items-center gap-1"><Chip tone={toneOf(evidenceStatus(e))}>{labelOf(evidenceStatus(e))}</Chip><button aria-label={`Open ${e.name} in Evidence`} onClick={() => navigate(`/evidence?open=${e.id}`)} className="rounded-lg p-1.5 text-muted-foreground hover:bg-card hover:text-foreground"><ExternalLink className="size-4" /></button></span></li>)}
      </ul>
        );
        if (kind !== "record") return list(direct, inherited);
        const groups: ["public" | "internal", string, string][] = [["public", "On the public passport", "Anyone with the QR code can see these."], ["internal", "Internal only", "Stays inside your company. Reviewers see these."]];
        return <div className="space-y-4">{groups.map(([v, title, hint]) => { const d = direct.filter((e) => (e.visibility ?? "internal") === v); const i = inherited.filter((x) => (x.e.visibility ?? "internal") === v); if (!d.length && !i.length) return null;
          return <div key={v}><div className="mb-2 flex items-baseline gap-2"><h4 className="text-xs font-medium uppercase tracking-wider text-muted-foreground">{title}</h4><span className="text-xs text-muted-foreground">{hint}</span></div>{list(d, i)}</div>; })}</div>;
      })()}
      {rec && <EvidenceLinksModal evidenceId={linksFor} onClose={() => setLinksFor(null)} recordId={rec.id} targets={targets} />}
      {w.canWrite && free.length > 0 && <div className="flex gap-2"><Select aria-label={`Link existing evidence to this ${noun}`} value={pick} onChange={(e) => setPick(e.target.value)}><option value="">Link existing evidence</option>{free.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}</Select>
        <Button disabled={!pick} onClick={() => { linkEvidence(pick, kind, id, true); setPick(""); }}><Link2 className="size-4" />Link</Button></div>}
    </div>
  );
  return bare ? <div className="rounded-2xl border border-border p-4">{body}</div> : <Card className="p-5">{body}</Card>;
}

export type Target = { kind: LinkKind; id: string; label: string; group: string };
export type DraftDoc = { name: string; type: string; validUntil: string; visibility?: "public" | "internal"; file?: string; extra?: { kind: LinkKind; id: string }[] };
export type EvidenceDraft = { linkIds: string[]; docs: DraftDoc[] };
export const emptyDraft = (): EvidenceDraft => ({ linkIds: [], docs: [] });
export const draftError = (d: EvidenceDraft) => (d.docs.some((x) => !x.name.trim() || !x.file) ? "Each new document needs a name and a file." : "");

/** Saves everything in a draft once the item itself exists: links picked documents and creates new ones already linked. */
export function commitDraft(kind: LinkKind, targetId: string, wsId: string, d: EvidenceDraft) {
  d.linkIds.forEach((id) => linkEvidence(id, kind, targetId, true));
  d.docs.forEach((x) => {
    const links: Partial<Record<"factoryIds" | "recordIds" | "materialIds", string[]>> = { [evidenceKey(kind)]: [targetId] };
    for (const t of x.extra ?? []) { const k = evidenceKey(t.kind); links[k] = [...new Set([...(links[k] ?? []), t.id])]; }
    save("evidence", { id: newId("e"), wsId, name: x.name.trim(), type: x.type, assurance: "supplier", issuer: "", reportNo: "", validUntil: x.validUntil, visibility: x.visibility ?? "internal", file: x.file, ...links, updatedAt: nowIso() } as Evidence, "evidence");
  });
}

/** Evidence section for an item that is still being created. Nothing is saved until the item is. */
export function EvidenceDraftEditor({ kind, value, onChange }: { kind: LinkKind; value: EvidenceDraft; onChange: (v: EvidenceDraft) => void }) {
  const w = useWs(); const [pick, setPick] = useState(""); const [open, setOpen] = useState(false);
  const free = w.evidence.filter((e) => !e.archived && !value.linkIds.includes(e.id));
  const add = (doc: DraftDoc) => { onChange({ ...value, docs: [...value.docs, doc] }); setOpen(false); };
  return (
    <div className="space-y-3 rounded-2xl border border-border p-4" data-testid={`evidence-draft-${kind}`}>
      <div className="flex items-center justify-between gap-2"><h3 className="text-sm font-medium">Evidence and certificates</h3>
        {!open && <Button variant="outline" onClick={() => setOpen(true)}><Plus className="size-4" />Add evidence</Button>}</div>
      <ul className="space-y-2">
        {value.linkIds.map((id) => <li key={id} className="flex items-center justify-between rounded-xl bg-muted/60 px-3 py-2 text-sm"><b className="truncate">{w.evidence.find((e) => e.id === id)?.name}</b><button aria-label="Remove link" onClick={() => onChange({ ...value, linkIds: value.linkIds.filter((x) => x !== id) })} className="rounded-lg p-1.5 text-muted-foreground hover:text-destructive"><X className="size-4" /></button></li>)}
        {value.docs.map((x, i) => <li key={i} className="flex items-center justify-between rounded-xl bg-primary-soft/50 px-3 py-2 text-sm"><span className="min-w-0"><b className="block truncate">{x.name}</b><span className="text-xs text-muted-foreground">New, uploads when you save</span></span><button aria-label={`Remove ${x.name}`} onClick={() => onChange({ ...value, docs: value.docs.filter((_, j) => j !== i) })} className="rounded-lg p-1.5 text-muted-foreground hover:text-destructive"><X className="size-4" /></button></li>)}
      </ul>
      {open && <NewDocForm kind={kind} onAdd={add} onCancel={() => setOpen(false)} />}
      {free.length > 0 && <div className="flex gap-2"><Select aria-label="Link existing evidence" value={pick} onChange={(e) => setPick(e.target.value)}><option value="">Link existing evidence</option>{free.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}</Select>
        <Button disabled={!pick} onClick={() => { onChange({ ...value, linkIds: [...value.linkIds, pick] }); setPick(""); }}><Link2 className="size-4" />Link</Button></div>}
    </div>
  );
}

/** Small form for one new document. Used while creating an item and on the page of an existing one. */
function NewDocForm({ kind, onAdd, onCancel, targets = [] }: { kind: LinkKind; onAdd: (d: DraftDoc) => void; onCancel: () => void; targets?: Target[] }) {
  const blank: DraftDoc = { name: "", type: kind === "factory" ? "Management system certificate" : "Certificate", validUntil: "" };
  const [doc, setDoc] = useState<DraftDoc>(blank);
  const types = kind === "factory" ? ["Management system certificate", "Certificate", "Audit report", "Other"] : ["Certificate", "Test report", "Report", "Supplier letter", "Other"];
  return (
    <div className="space-y-3 rounded-xl border border-primary/30 bg-primary-soft/40 p-3">
        <FileDrop label="File" accept=".pdf,image/*,.doc,.docx" value={doc.file} onChange={(v) => setDoc((d) => ({ ...d, file: v }))} hint="PDF or image, up to 4 MB." />
        <Field label="Document name" required>{(a) => <Input {...a} value={doc.name} onChange={(e) => setDoc({ ...doc, name: e.target.value })} placeholder={kind === "factory" ? "ISO 9001 quality management" : "FSC chain of custody"} />}</Field>
        <div className="grid gap-3 sm:grid-cols-2"><Field label="Type">{(a) => <Select {...a} value={doc.type} onChange={(e) => setDoc({ ...doc, type: e.target.value })}>{types.map((t) => <option key={t}>{t}</option>)}</Select>}</Field>
          <Field label="Valid until">{(a) => <Input {...a} type="date" value={doc.validUntil} onChange={(e) => setDoc({ ...doc, validUntil: e.target.value })} />}</Field></div>
        <Field label="Who can see it" hint="Public documents are listed on the public passport.">{(a) => <Select {...a} value={doc.visibility ?? "internal"} onChange={(e) => setDoc({ ...doc, visibility: e.target.value as "public" | "internal" })}><option value="internal">Internal only</option><option value="public">Public, shown on the passport</option></Select>}</Field>
        {targets.length > 0 && (
          <div className="space-y-2"><div><p className="text-sm font-medium">Also applies to</p><p className="text-xs text-muted-foreground">It is always linked to this product. Tick anything else it covers, so it shows under that item in Evidence.</p></div>
            {[...new Set(targets.map((t) => t.group))].map((g) => <div key={g}><p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">{g}</p><div className="mt-1 grid gap-1.5 sm:grid-cols-2">{targets.filter((t) => t.group === g).map((t) => <Checkbox key={t.id} checked={!!doc.extra?.some((x) => x.id === t.id)} onChange={(v) => setDoc((d) => ({ ...d, extra: v ? [...(d.extra ?? []), { kind: t.kind, id: t.id }] : (d.extra ?? []).filter((x) => x.id !== t.id) }))} label={t.label} />)}</div></div>)}
          </div>)}
        <div className="flex gap-2"><Button disabled={!doc.name.trim() || !doc.file} onClick={() => onAdd(doc)}>Add document</Button><Button variant="ghost" onClick={onCancel}>Cancel</Button></div>
    </div>
  );
}

/** Change what one document covers without leaving the product. Each tick saves straight away. */
function EvidenceLinksModal({ evidenceId, onClose, recordId, targets }: { evidenceId: string | null; onClose: () => void; recordId: string; targets: Target[] }) {
  const w = useWs(); const e = w.evidence.find((x) => x.id === evidenceId); const r = w.records.find((x) => x.id === recordId);
  const has = (t: { kind: LinkKind; id: string }) => !!e && (e[evidenceKey(t.kind)] ?? []).includes(t.id);
  return (
    <Modal open={!!e} onClose={onClose} title="What this document covers" description={e?.name}
      footer={<Button onClick={onClose}>Done</Button>}>
      {e && <div className="space-y-4">
        <div><p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Product</p><div className="mt-1.5"><Checkbox checked={has({ kind: "record", id: recordId })} onChange={(v) => linkEvidence(e.id, "record", recordId, v)} label={r?.name ?? "This product"} /></div></div>
        {[...new Set(targets.map((t) => t.group))].map((g) => <div key={g}><p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">{g}</p><div className="mt-1.5 grid gap-1.5">{targets.filter((t) => t.group === g).map((t) => <Checkbox key={t.id} checked={has(t)} onChange={(v) => linkEvidence(e.id, t.kind, t.id, v)} label={t.label} />)}</div></div>)}
        <p className="text-xs text-muted-foreground">Ticking a material or factory also shows the document under every other product that uses it.</p>
      </div>}
    </Modal>
  );
}
