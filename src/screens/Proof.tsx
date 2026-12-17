import { useEffect, useState } from "react";
import { query, usePath } from "@/lib/router";
import { Archive, Check, Plus, RotateCcw, Upload } from "lucide-react";
import { toast } from "sonner";
import { useWs } from "./common";
import { archive, markReviewed, newId, restore, save } from "@/lib/store";
import { ASSURANCE_LABEL, claimStatus, daysFromNow, evidenceStatus, fmtDate, nowIso, ROLE_LABEL } from "@/lib/rules";
import type { Claim, Evidence } from "@/lib/types";
import { Button, Checkbox, Chip, Confirm, DataTable, Drawer, Empty, Field, FileDrop, Input, PageHeader, Select, StatTiles, useDirty, optionsOf } from "@/components/ui/ui";

const TYPES = ["Certificate", "Management system certificate", "Test report", "Report", "Supplier letter", "Invoice", "Other"];
const FACTORY_TYPES = ["Management system certificate", "Certificate", "Audit report", "Other"];
const FACTORY_NAMES = ["ISO 9001 quality management", "ISO 14001 environmental management", "ISO 45001 health and safety", "FSC chain of custody", "PEFC chain of custody", "OEKO-TEX STeP", "BSCI or amfori audit", "SMETA audit"];

function DropZone({ onFile }: { onFile: (name: string, dataUrl: string) => void }) {
  const [over, setOver] = useState(false);
  const read = (f?: File) => {
    if (!f) return; if (f.size > 4_000_000) return void toast.error("File is too large. Keep it under 4 MB.");
    const fr = new FileReader(); fr.onload = () => onFile(f.name.replace(/\.[^.]+$/, "").replace(/[-_]+/g, " "), String(fr.result)); fr.readAsDataURL(f);
  };
  return (
    <label onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)} onDrop={(e) => { e.preventDefault(); setOver(false); read(e.dataTransfer.files[0]); }}
      className={`mb-6 flex cursor-pointer flex-col items-center rounded-2xl border border-dashed px-6 py-6 text-center transition-colors ${over ? "border-foreground bg-muted" : "border-border hover:bg-muted/50"}`}>
      <span className="flex size-10 items-center justify-center rounded-full bg-muted"><Upload className="size-4 text-muted-foreground" /></span>
      <span className="mt-2 text-[15px] font-medium">Drag and drop a file, or browse</span><span className="mt-1 text-sm text-muted-foreground">PDF or image, up to 4 MB. You choose what it applies to next.</span>
      <input type="file" accept=".pdf,image/*,.doc,.docx" className="sr-only" onChange={(e) => { read(e.target.files?.[0]); e.target.value = ""; }} />
    </label>);
}

export function EvidencePage() {
  const w = useWs(); const [edit, setEdit] = useState<Evidence | null>(null); const [file, setFile] = useState<string | undefined>(); const dirty = useDirty(edit, file); const [arch, setArch] = useState(false); const [showArch, setShowArch] = useState(false);
  const isNew = edit && !w.evidence.some((e) => e.id === edit.id);
  const err = edit && (!edit.name.trim() ? "Document name is required." : edit.assurance === "independent" && (!edit.issuer.trim() || !edit.reportNo.trim()) ? "Independently assured evidence needs an issuer and report number." : isNew && !file ? "Attach the document. Evidence without a file cannot back a claim." : "");
  const used = (e: Evidence) => w.claims.filter((c) => !c.archived && c.evidenceIds.includes(e.id)).length;
  const blank = (): Evidence => ({ id: newId("e"), wsId: w.me.wsId!, name: "", type: "Certificate", assurance: "supplier", issuer: "", reportNo: "", validUntil: "", updatedAt: nowIso() });
  const rows = w.evidence.filter((e) => !!e.archived === showArch);
  const path = usePath();
  useEffect(() => { // /evidence?new=factory:ID opens a new document that is already linked
    const n = query(path).get("new"); if (!n || !w.me.wsId) return;
    const [k, tid] = n.split(":"); const b = blank();
    if (k === "factory") { b.factoryIds = [tid]; b.type = "Management system certificate"; } else if (k === "record") b.recordIds = [tid]; else if (k === "material") b.materialIds = [tid];
    setFile(undefined); setEdit(b); history.replaceState(null, "", "/evidence");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [path]);
  const links = (e: Evidence) => [...(e.factoryIds ?? []).map((i) => w.db.factories.find((f) => f.id === i)?.name), ...(e.recordIds ?? []).map((i) => w.db.records.find((r) => r.id === i)?.name), ...(e.materialIds ?? []).map((i) => w.db.materials.find((m) => m.id === i)?.name)].filter(Boolean) as string[];
  const Status = ({ e }: { e: Evidence }) => { const s = evidenceStatus(e); return <Chip tone={s === "valid" ? "green" : s === "expiring" ? "amber" : "red"}>{s === "valid" ? "Valid" : s === "expiring" ? "Expiring soon" : "Expired"}</Chip>; };
  return (
    <>
      <PageHeader title="Evidence" subtitle="Documents that back your claims. AEhsas does not verify evidence." actions={<Button disabled={!w.canWrite} onClick={() => { setFile(undefined); setEdit(blank()); }}><Plus className="size-4" />Upload evidence</Button>} />
      {w.canWrite && <DropZone onFile={(name, data) => { setFile(data); setEdit({ ...blank(), name }); }} />}
      <DataTable ariaLabel="Evidence" toolbarExtra={<Checkbox checked={showArch} onChange={setShowArch} label="Archived" />} search={(x) => [x.name, x.issuer, x.reportNo, x.type].filter(Boolean).join(" ")} searchPlaceholder="Search evidence" filters={[{ key: "t", label: "All types", options: optionsOf(rows, (x) => x.type), get: (x) => x.type }, { key: "a", label: "All assurance levels", options: (Object.keys(ASSURANCE_LABEL) as (keyof typeof ASSURANCE_LABEL)[]).map((k) => ({ value: k, label: ASSURANCE_LABEL[k] })), get: (x) => x.assurance }, { key: "s", label: "All statuses", options: [{ value: "valid", label: "Valid" }, { value: "expiring", label: "Expiring soon" }, { value: "expired", label: "Expired" }], get: (x) => evidenceStatus(x) }]} rows={rows} onRowClick={(e) => { setFile(undefined); setEdit(e); }} empty={<Empty title="No evidence yet" body="Upload certificates, reports and supplier letters, then link them to claims." action={w.canWrite ? <Button onClick={() => setEdit(blank())}>Upload evidence</Button> : undefined} />}
        cols={[{ key: "n", sort: (x) => x.name, header: "Document", className: "whitespace-normal", render: (e) => <span><b>{e.name}</b>{!e.file && <span className="block text-xs text-warning">No file attached</span>}</span> }, { key: "t", hide: "xl", sort: (x) => x.type, header: "Type", render: (e) => e.type }, { key: "a", sort: (x) => x.assurance, header: "Assurance level", render: (e) => <Chip tone={e.assurance === "independent" ? "blue" : e.assurance === "reviewed" ? "green" : "grey"}>{ASSURANCE_LABEL[e.assurance]}</Chip> },
          { key: "i", hide: "xxl", sort: (x) => x.issuer, header: "Issuer", render: (e) => e.issuer || "None" }, { key: "v", sort: (x) => x.validUntil || "9999", header: "Valid until", render: (e) => e.validUntil ? <span>{fmtDate(e.validUntil)}</span> : "No expiry" },
          { key: "l", hide: "xxl", sort: (x) => links(x).length, header: "Linked to", className: "whitespace-normal", render: (e) => { const l = links(e); return l.length ? <span className="text-sm">{l.slice(0, 2).join(", ")}{l.length > 2 ? ` +${l.length - 2}` : ""}</span> : <span className="text-muted-foreground">Not linked</span>; } }, { key: "c", hide: "xl", sort: (x) => used(x), header: "Used by", render: (e) => `${used(e)} ${used(e) === 1 ? "claim" : "claims"}` }, { key: "s", sort: (x) => evidenceStatus(x), header: "Status", render: (e) => <Status e={e} /> }]} />
      <Drawer open={!!edit} dirty={dirty} onClose={() => setEdit(null)} title={isNew ? "Upload evidence" : edit?.name || "Evidence"}
        footer={edit && <><span role="status" className="mr-auto self-center text-xs font-semibold text-destructive">{err}</span>{!isNew && w.canWrite && (edit.archived ? <Button variant="outline" onClick={() => { restore("evidence", edit.id, "evidence"); setEdit(null); }}><RotateCcw className="size-4" />Restore</Button> : <Button variant="ghost" onClick={() => setArch(true)}><Archive className="size-4" />Archive</Button>)}<Button variant="outline" onClick={() => setEdit(null)}>Close</Button><Button disabled={!w.canWrite || !!err} onClick={() => save("evidence", file ? { ...edit, file } : edit, "evidence") && setEdit(null)}>Save</Button></>}>
        {edit && <>
          {isNew && <FileDrop label="File" accept=".pdf,image/*,.doc,.docx" value={file} onChange={(v) => { setFile(v); }} hint="PDF or image, up to 4 MB." />}
          <Field label="Document name" required>{(a) => <Input {...a} list="ev-names" disabled={!w.canWrite} value={edit.name} onChange={(e) => setEdit({ ...edit, name: e.target.value })} />}</Field>
          <datalist id="ev-names">{FACTORY_NAMES.map((n) => <option key={n} value={n} />)}</datalist>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Type">{(a) => <Select {...a} disabled={!w.canWrite} value={edit.type} onChange={(e) => setEdit({ ...edit, type: e.target.value })}>{(edit.factoryIds?.length ? FACTORY_TYPES.concat(TYPES.filter((t) => !FACTORY_TYPES.includes(t))) : TYPES).map((t) => <option key={t}>{t}</option>)}</Select>}</Field>
            <Field label="Valid until" hint="Leave empty if it never expires.">{(a) => <Input {...a} type="date" disabled={!w.canWrite} value={edit.validUntil} onChange={(e) => setEdit({ ...edit, validUntil: e.target.value })} />}</Field>
          </div>
          <Field label="Assurance level" required hint="AEhsas does not verify evidence.">{(a) => <Select {...a} disabled={!w.canWrite || edit.assurance === "reviewed"} value={edit.assurance} onChange={(e) => setEdit({ ...edit, assurance: e.target.value as any })}>{(Object.keys(ASSURANCE_LABEL) as (keyof typeof ASSURANCE_LABEL)[]).filter((k) => k !== "reviewed" || edit.assurance === "reviewed").map((k) => <option key={k} value={k}>{ASSURANCE_LABEL[k]}</option>)}</Select>}</Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Issuer" required={edit.assurance === "independent"}>{(a) => <Input {...a} disabled={!w.canWrite} value={edit.issuer} onChange={(e) => setEdit({ ...edit, issuer: e.target.value })} />}</Field>
            <Field label="Report number" required={edit.assurance === "independent"}>{(a) => <Input {...a} disabled={!w.canWrite} value={edit.reportNo} onChange={(e) => setEdit({ ...edit, reportNo: e.target.value })} />}</Field>
          </div>
          <LinkPickers edit={edit} setEdit={setEdit} disabled={!w.canWrite} />
          {err && edit.name.trim() && <p className="text-xs font-semibold text-destructive">{err}</p>}
          {edit.assurance === "reviewed" ? <div className="rounded-xl bg-success-soft p-3 text-sm text-success"><b>Reviewed by {edit.reviewedBy}</b>, {edit.reviewedRole ? ROLE_LABEL[edit.reviewedRole as keyof typeof ROLE_LABEL] ?? edit.reviewedRole : ""}, {fmtDate(edit.reviewedAt)}</div>
            : edit.assurance === "supplier" && !isNew && w.canWrite && <div className="rounded-xl border border-border p-4"><p className="text-sm font-semibold">Reviewed this document yourself?</p><ReviewButton id={edit.id} onDone={() => setEdit(null)} /></div>}
          {!isNew && daysFromNow(edit.validUntil) < 0 && edit.validUntil && <p className="text-xs font-semibold text-destructive">Expired. Claims that rely only on this document are no longer shown publicly.</p>}
        </>}
      </Drawer>
      <Confirm open={arch} onClose={() => setArch(false)} title="Archive this evidence?" confirmLabel="Archive" danger body={<p>Claims that rely only on it will no longer be backed.</p>} onConfirm={() => { if (edit) archive("evidence", edit.id, "evidence"); setEdit(null); }} />
    </>
  );
}
function LinkPickers({ edit, setEdit, disabled }: { edit: Evidence; setEdit: (e: Evidence) => void; disabled: boolean }) {
  const w = useWs();
  const tog = (key: "factoryIds" | "recordIds" | "materialIds", id: string, on: boolean) => { const cur = edit[key] ?? []; setEdit({ ...edit, [key]: on ? [...cur, id] : cur.filter((x) => x !== id) }); };
  const grp = (title: string, key: "factoryIds" | "recordIds" | "materialIds", items: { id: string; name: string }[]) => items.length > 0 && (
    <div><p className="text-xs font-bold uppercase tracking-wider text-muted-foreground">{title}</p><div className="mt-1.5 grid gap-1.5 sm:grid-cols-2">{items.map((i) => <Checkbox key={i.id} disabled={disabled} checked={(edit[key] ?? []).includes(i.id)} onChange={(v) => tog(key, i.id, v)} label={i.name} />)}</div></div>);
  return (
    <div className="space-y-3 rounded-2xl border border-border p-4"><div><p className="text-[13px] font-semibold">Applies to</p><p className="text-xs text-muted-foreground">Link this document to factories, products, materials or components. Materials and factories carry through to every product that uses them.</p></div>
      {grp("Factories", "factoryIds", w.factories.filter((f) => !f.archived))}
      {grp("Materials and components", "materialIds", w.materials.filter((m) => !m.archived))}
      {grp("Products", "recordIds", w.records.filter((r) => !r.archived))}
    </div>);
}
function ReviewButton({ id, onDone }: { id: string; onDone: () => void }) {
  const [ok, setOk] = useState(false);
  return <div className="mt-2 space-y-2"><Checkbox checked={ok} onChange={setOk} label="I checked this document" /><Button size="sm" disabled={!ok} onClick={() => { markReviewed(id); onDone(); }}><Check className="size-4" />Mark as reviewed</Button></div>;
}

export function ClaimsPage() {
  const w = useWs(); const { db } = w; const [edit, setEdit] = useState<Claim | null>(null); const dirty = useDirty(edit); const [arch, setArch] = useState(false); const [showArch, setShowArch] = useState(false);
  const isNew = edit && !w.claims.some((c) => c.id === edit.id);
  const blank = (): Claim => ({ id: newId("c"), wsId: w.me.wsId!, statement: "", productIds: [], evidenceIds: [], updatedAt: nowIso() });
  const rows = w.claims.filter((c) => !!c.archived === showArch);
  const toggle = (key: "productIds" | "materialIds" | "evidenceIds", id: string, on: boolean) => edit && setEdit({ ...edit, [key]: on ? [...(edit[key] ?? []), id] : (edit[key] ?? []).filter((x) => x !== id) });
  return (
    <>
      <PageHeader title="Claims" subtitle="Optional statements on your passports. A claim shows publicly only while valid evidence backs it." actions={<Button disabled={!w.canWrite} onClick={() => setEdit(blank())}><Plus className="size-4" />Add claim</Button>} />
      <StatTiles items={[{ label: "Backed", value: w.claims.filter((c) => !c.archived && claimStatus(c, db) === "backed").length, tone: "good" }, { label: "No evidence", value: w.claims.filter((c) => !c.archived && claimStatus(c, db) === "none").length, tone: "warn" }, { label: "Evidence expired", value: w.claims.filter((c) => !c.archived && claimStatus(c, db) === "expired").length, tone: "bad" }, { label: "Total", value: w.claims.filter((c) => !c.archived).length }]} />
      <DataTable ariaLabel="Claims" toolbarExtra={<Checkbox checked={showArch} onChange={setShowArch} label="Archived" />} search={(x) => x.statement} searchPlaceholder="Search claims" filters={[{ key: "s", label: "All statuses", options: [{ value: "backed", label: "Backed" }, { value: "expired", label: "Evidence expired" }, { value: "none", label: "No evidence" }], get: (x) => claimStatus(x, db) }]} rows={rows} onRowClick={setEdit} empty={<Empty title="Claims are optional" body="Add a claim such as FSC certified, then back it with evidence." action={w.canWrite ? <Button onClick={() => setEdit(blank())}>Add claim</Button> : undefined} />}
        cols={[{ key: "s", sort: (x) => x.statement, header: "Statement", className: "whitespace-normal min-w-[220px]", render: (c) => <b>{c.statement}</b> }, { key: "a", hide: "xl", sort: (x) => x.productIds.length + (x.materialIds ?? []).length, header: "Applies to", className: "whitespace-normal", render: (c) => (c.materialIds ?? []).length ? `${(c.materialIds ?? []).map((id) => db.materials.find((m) => m.id === id)?.name).filter(Boolean).join(", ")} (and products using it)` : c.productIds.length ? c.productIds.map((id) => db.records.find((r) => r.id === id)?.name).filter(Boolean).slice(0, 2).join(", ") + (c.productIds.length > 2 ? ` +${c.productIds.length - 2}` : "") : "None" },
          { key: "b", sort: (x) => x.evidenceIds.length, header: "Backed by", render: (c) => `${c.evidenceIds.length} ${c.evidenceIds.length === 1 ? "document" : "documents"}` },
          { key: "st", sort: (x) => claimStatus(x, db), header: "Status", render: (c) => { const s = claimStatus(c, db); return <Chip tone={s === "backed" ? "green" : s === "expired" ? "red" : "amber"}>{s === "backed" ? "Backed" : s === "expired" ? "Evidence expired" : "No evidence"}</Chip>; } },
          { key: "u", hide: "wide", sort: (x) => x.updatedAt, header: "Updated", render: (c) => <span className="text-muted-foreground">{fmtDate(c.updatedAt)}</span> }]} />
      <Drawer open={!!edit} dirty={dirty} onClose={() => setEdit(null)} title={isNew ? "Add claim" : "Claim"}
        footer={edit && <>{!edit.statement.trim() && <span role="status" className="mr-auto self-center text-xs font-semibold text-destructive">Statement is required.</span>}{!isNew && w.canWrite && (edit.archived ? <Button variant="outline" onClick={() => { restore("claims", edit.id, "claim"); setEdit(null); }}><RotateCcw className="size-4" />Restore</Button> : <Button variant="ghost" onClick={() => setArch(true)}><Archive className="size-4" />Archive</Button>)}<Button variant="outline" onClick={() => setEdit(null)}>Close</Button><Button disabled={!w.canWrite || !edit.statement.trim()} onClick={() => save("claims", edit, "claim") && setEdit(null)}>Save</Button></>}>
        {edit && <>
          <Field label="Statement" required>{(a) => <Input {...a} disabled={!w.canWrite} value={edit.statement} onChange={(e) => setEdit({ ...edit, statement: e.target.value })} placeholder="Made from FSC certified oak" />}</Field>
          <div><p className="text-[13px] font-semibold">Evidence</p><div className="mt-2 space-y-2">{w.evidence.filter((e) => !e.archived).map((e) => <div key={e.id} className="flex items-center justify-between"><Checkbox disabled={!w.canWrite} checked={edit.evidenceIds.includes(e.id)} onChange={(v) => toggle("evidenceIds", e.id, v)} label={e.name} />{evidenceStatus(e) !== "valid" && <Chip tone={evidenceStatus(e) === "expired" ? "red" : "amber"}>{evidenceStatus(e)}</Chip>}</div>)}{!w.evidence.length && <p className="text-sm text-muted-foreground">Upload evidence first.</p>}</div></div>
          <div><p className="text-[13px] font-semibold">Applies to materials and components</p><p className="text-xs text-muted-foreground">Every product that uses one of these shows the claim.</p><div className="mt-2 space-y-2">{w.materials.filter((m) => !m.archived).map((m) => <Checkbox key={m.id} disabled={!w.canWrite} checked={(edit.materialIds ?? []).includes(m.id)} onChange={(v) => toggle("materialIds", m.id, v)} label={m.name} />)}</div></div>
          <div><p className="text-[13px] font-semibold">Applies to products</p><div className="mt-2 space-y-2">{w.records.filter((r) => !r.archived).map((r) => <Checkbox key={r.id} disabled={!w.canWrite} checked={edit.productIds.includes(r.id)} onChange={(v) => toggle("productIds", r.id, v)} label={r.name} />)}</div></div>
        </>}
      </Drawer>
      <Confirm open={arch} onClose={() => setArch(false)} title="Archive this claim?" confirmLabel="Archive" danger body={<p>It stops showing on public passports straight away.</p>} onConfirm={() => { if (edit) archive("claims", edit.id, "claim"); setEdit(null); }} />
    </>
  );
}
