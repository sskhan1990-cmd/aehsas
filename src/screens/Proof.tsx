import { useState } from "react";
import { Archive, Check, Plus, RotateCcw } from "lucide-react";
import { useWs } from "./common";
import { archive, markReviewed, newId, restore, save } from "@/lib/store";
import { ASSURANCE_LABEL, claimStatus, daysFromNow, evidenceStatus, fmtDate, nowIso, ROLE_LABEL } from "@/lib/rules";
import type { Claim, Evidence } from "@/lib/types";
import { Button, Checkbox, Chip, Confirm, DataTable, Drawer, Empty, Field, FileDrop, Input, PageHeader, Select } from "@/components/ui/ui";

const TYPES = ["Certificate", "Test report", "Report", "Supplier letter", "Invoice", "Other"];

export function EvidencePage() {
  const w = useWs(); const [edit, setEdit] = useState<Evidence | null>(null); const [file, setFile] = useState<string | undefined>(); const [arch, setArch] = useState(false); const [showArch, setShowArch] = useState(false);
  const isNew = edit && !w.evidence.some((e) => e.id === edit.id);
  const err = edit && (!edit.name.trim() ? "Document name is required." : edit.assurance === "independent" && (!edit.issuer.trim() || !edit.reportNo.trim()) ? "Independently assured evidence needs an issuer and report number." : isNew && !file ? "Attach the document. Evidence without a file cannot back a claim." : "");
  const used = (e: Evidence) => w.claims.filter((c) => !c.archived && c.evidenceIds.includes(e.id)).length;
  const blank = (): Evidence => ({ id: newId("e"), wsId: w.me.wsId!, name: "", type: "Certificate", assurance: "supplier", issuer: "", reportNo: "", validUntil: "", updatedAt: nowIso() });
  const rows = w.evidence.filter((e) => !!e.archived === showArch);
  const Status = ({ e }: { e: Evidence }) => { const s = evidenceStatus(e); return <Chip tone={s === "valid" ? "green" : s === "expiring" ? "amber" : "red"}>{s === "valid" ? "Valid" : s === "expiring" ? "Expiring soon" : "Expired"}</Chip>; };
  return (
    <>
      <PageHeader title="Evidence" subtitle="Documents that back your claims. AEhsas does not verify evidence." actions={<Button disabled={!w.canWrite} onClick={() => { setFile(undefined); setEdit(blank()); }}><Plus className="size-4" />Upload evidence</Button>} />
      <div className="mb-4 flex justify-end"><Checkbox checked={showArch} onChange={setShowArch} label="Archived" /></div>
      <DataTable ariaLabel="Evidence" rows={rows} onRowClick={(e) => { setFile(undefined); setEdit(e); }} empty={<Empty title="No evidence yet" body="Upload certificates, reports and supplier letters, then link them to claims." action={w.canWrite ? <Button onClick={() => setEdit(blank())}>Upload evidence</Button> : undefined} />}
        cols={[{ key: "n", header: "Document", render: (e) => <span><b>{e.name}</b>{!e.file && <span className="block text-xs text-warning">No file attached</span>}</span> }, { key: "t", header: "Type", render: (e) => e.type }, { key: "a", header: "Assurance level", render: (e) => <Chip tone={e.assurance === "independent" ? "blue" : e.assurance === "reviewed" ? "green" : "grey"}>{ASSURANCE_LABEL[e.assurance]}</Chip> },
          { key: "i", header: "Issuer", render: (e) => e.issuer || "None" }, { key: "v", header: "Valid until", render: (e) => e.validUntil ? <span>{fmtDate(e.validUntil)}</span> : "No expiry" },
          { key: "c", header: "Used by", render: (e) => `${used(e)} ${used(e) === 1 ? "claim" : "claims"}` }, { key: "s", header: "Status", render: (e) => <Status e={e} /> }]} />
      <Drawer open={!!edit} onClose={() => setEdit(null)} title={isNew ? "Upload evidence" : edit?.name || "Evidence"}
        footer={edit && <>{!isNew && w.canWrite && (edit.archived ? <Button variant="secondary" onClick={() => { restore("evidence", edit.id, "evidence"); setEdit(null); }}><RotateCcw className="size-4" />Restore</Button> : <Button variant="ghost" onClick={() => setArch(true)}><Archive className="size-4" />Archive</Button>)}<Button variant="secondary" onClick={() => setEdit(null)}>Close</Button><Button disabled={!w.canWrite || !!err} onClick={() => save("evidence", file ? { ...edit, file } : edit, "evidence") && setEdit(null)}>Save</Button></>}>
        {edit && <>
          {isNew && <FileDrop label="File" accept=".pdf,image/*,.doc,.docx" value={file} onChange={(v) => { setFile(v); }} hint="PDF or image, up to 4 MB." />}
          <Field label="Document name" required>{(a) => <Input {...a} disabled={!w.canWrite} value={edit.name} onChange={(e) => setEdit({ ...edit, name: e.target.value })} />}</Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Type">{(a) => <Select {...a} disabled={!w.canWrite} value={edit.type} onChange={(e) => setEdit({ ...edit, type: e.target.value })}>{TYPES.map((t) => <option key={t}>{t}</option>)}</Select>}</Field>
            <Field label="Valid until" hint="Leave empty if it never expires.">{(a) => <Input {...a} type="date" disabled={!w.canWrite} value={edit.validUntil} onChange={(e) => setEdit({ ...edit, validUntil: e.target.value })} />}</Field>
          </div>
          <Field label="Assurance level" required hint="AEhsas does not verify evidence.">{(a) => <Select {...a} disabled={!w.canWrite || edit.assurance === "reviewed"} value={edit.assurance} onChange={(e) => setEdit({ ...edit, assurance: e.target.value as any })}>{(Object.keys(ASSURANCE_LABEL) as (keyof typeof ASSURANCE_LABEL)[]).filter((k) => k !== "reviewed" || edit.assurance === "reviewed").map((k) => <option key={k} value={k}>{ASSURANCE_LABEL[k]}</option>)}</Select>}</Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Issuer" required={edit.assurance === "independent"}>{(a) => <Input {...a} disabled={!w.canWrite} value={edit.issuer} onChange={(e) => setEdit({ ...edit, issuer: e.target.value })} />}</Field>
            <Field label="Report number" required={edit.assurance === "independent"}>{(a) => <Input {...a} disabled={!w.canWrite} value={edit.reportNo} onChange={(e) => setEdit({ ...edit, reportNo: e.target.value })} />}</Field>
          </div>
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
function ReviewButton({ id, onDone }: { id: string; onDone: () => void }) {
  const [ok, setOk] = useState(false);
  return <div className="mt-2 space-y-2"><Checkbox checked={ok} onChange={setOk} label="I checked this document" /><Button size="sm" disabled={!ok} onClick={() => { markReviewed(id); onDone(); }}><Check className="size-4" />Mark as reviewed</Button></div>;
}

export function ClaimsPage() {
  const w = useWs(); const { db } = w; const [edit, setEdit] = useState<Claim | null>(null); const [arch, setArch] = useState(false); const [showArch, setShowArch] = useState(false);
  const isNew = edit && !w.claims.some((c) => c.id === edit.id);
  const blank = (): Claim => ({ id: newId("c"), wsId: w.me.wsId!, statement: "", productIds: [], evidenceIds: [], updatedAt: nowIso() });
  const rows = w.claims.filter((c) => !!c.archived === showArch);
  const toggle = (key: "productIds" | "evidenceIds", id: string, on: boolean) => edit && setEdit({ ...edit, [key]: on ? [...edit[key], id] : edit[key].filter((x) => x !== id) });
  return (
    <>
      <PageHeader title="Claims" subtitle="Optional statements on your passports. A claim shows publicly only while valid evidence backs it." actions={<Button disabled={!w.canWrite} onClick={() => setEdit(blank())}><Plus className="size-4" />Add claim</Button>} />
      <div className="mb-4 flex justify-end"><Checkbox checked={showArch} onChange={setShowArch} label="Archived" /></div>
      <DataTable ariaLabel="Claims" rows={rows} onRowClick={setEdit} empty={<Empty title="Claims are optional" body="Add a claim such as FSC certified, then back it with evidence." action={w.canWrite ? <Button onClick={() => setEdit(blank())}>Add claim</Button> : undefined} />}
        cols={[{ key: "s", header: "Statement", render: (c) => <b>{c.statement}</b> }, { key: "a", header: "Applies to", render: (c) => c.productIds.length ? c.productIds.map((id) => db.records.find((r) => r.id === id)?.name).filter(Boolean).slice(0, 2).join(", ") + (c.productIds.length > 2 ? ` +${c.productIds.length - 2}` : "") : "None" },
          { key: "b", header: "Backed by", render: (c) => `${c.evidenceIds.length} ${c.evidenceIds.length === 1 ? "document" : "documents"}` },
          { key: "st", header: "Status", render: (c) => { const s = claimStatus(c, db); return <Chip tone={s === "backed" ? "green" : s === "expired" ? "red" : "amber"}>{s === "backed" ? "Backed" : s === "expired" ? "Evidence expired" : "No evidence"}</Chip>; } },
          { key: "u", header: "Updated", render: (c) => <span className="text-muted-foreground">{fmtDate(c.updatedAt)}</span> }]} />
      <Drawer open={!!edit} onClose={() => setEdit(null)} title={isNew ? "Add claim" : "Claim"}
        footer={edit && <>{!isNew && w.canWrite && (edit.archived ? <Button variant="secondary" onClick={() => { restore("claims", edit.id, "claim"); setEdit(null); }}><RotateCcw className="size-4" />Restore</Button> : <Button variant="ghost" onClick={() => setArch(true)}><Archive className="size-4" />Archive</Button>)}<Button variant="secondary" onClick={() => setEdit(null)}>Close</Button><Button disabled={!w.canWrite || !edit.statement.trim()} onClick={() => save("claims", edit, "claim") && setEdit(null)}>Save</Button></>}>
        {edit && <>
          <Field label="Statement" required>{(a) => <Input {...a} disabled={!w.canWrite} value={edit.statement} onChange={(e) => setEdit({ ...edit, statement: e.target.value })} placeholder="Made from FSC certified oak" />}</Field>
          <div><p className="text-[13px] font-semibold">Evidence</p><div className="mt-2 space-y-2">{w.evidence.filter((e) => !e.archived).map((e) => <div key={e.id} className="flex items-center justify-between"><Checkbox disabled={!w.canWrite} checked={edit.evidenceIds.includes(e.id)} onChange={(v) => toggle("evidenceIds", e.id, v)} label={e.name} />{evidenceStatus(e) !== "valid" && <Chip tone={evidenceStatus(e) === "expired" ? "red" : "amber"}>{evidenceStatus(e)}</Chip>}</div>)}{!w.evidence.length && <p className="text-sm text-muted-foreground">Upload evidence first.</p>}</div></div>
          <div><p className="text-[13px] font-semibold">Applies to</p><div className="mt-2 space-y-2">{w.records.filter((r) => !r.archived).map((r) => <Checkbox key={r.id} disabled={!w.canWrite} checked={edit.productIds.includes(r.id)} onChange={(v) => toggle("productIds", r.id, v)} label={r.name} />)}</div></div>
        </>}
      </Drawer>
      <Confirm open={arch} onClose={() => setArch(false)} title="Archive this claim?" confirmLabel="Archive" danger body={<p>It stops showing on public passports straight away.</p>} onConfirm={() => { if (edit) archive("claims", edit.id, "claim"); setEdit(null); }} />
    </>
  );
}
