import { useEffect, useState } from "react";
import { query, usePath } from "@/lib/router";
import { Archive, Check, Plus, RotateCcw, Send } from "lucide-react";
import { NewRequestModal } from "./Requests";
import { CertificateReader } from "@/components/CertificateReader";
import type { CertResult } from "@/lib/ai";
import { useWs } from "./common";
import { archive, markReviewed, newId, restore, save } from "@/lib/store";
import { ASSURANCE_LABEL, claimStatus, daysFromNow, evidenceStatus, EV_LABEL, EV_TONE, isProof, fmtDate, nowIso, ROLE_LABEL } from "@/lib/rules";
import type { Claim, Evidence } from "@/lib/types";
import { Button, Checkbox, Chip, Confirm, DataTable, Drawer, Empty, Field, FileDrop, Input, PageHeader, Select, useDirty, optionsOf, withFileName, fileNameOf, AttachedFile } from "@/components/ui/ui";

const TYPES = ["Certificate", "Management system certificate", "Test report", "Report", "Supplier letter", "Invoice", "Other"];
const FACTORY_TYPES = ["Management system certificate", "Certificate", "Audit report", "Other"];
const FACTORY_NAMES = ["ISO 9001 quality management", "ISO 14001 environmental management", "ISO 45001 health and safety", "FSC chain of custody", "PEFC chain of custody", "OEKO-TEX STeP", "BSCI or amfori audit", "SMETA audit"];

export function EvidencePage() {
  const w = useWs(); const [edit, setEdit] = useState<Evidence | null>(null); const [file, setFile] = useState<string | undefined>(); const [source, setSource] = useState<string | undefined>(); const dirty = useDirty(edit, file); const [arch, setArch] = useState(false); const [ask, setAsk] = useState(false);
  const isNew = edit && !w.evidence.some((e) => e.id === edit.id);
  const err = edit && (!edit.name.trim() ? "Document name is required." : edit.assurance === "independent" && (!edit.issuer.trim() || !edit.reportNo.trim()) ? "Independently assured evidence needs an issuer and report number." : !file && !edit.file ? "Attach the document. Without a file it is not proof." : "");
  const used = (e: Evidence) => w.claims.filter((c) => !c.archived && c.evidenceIds.includes(e.id)).length;
  const blank = (): Evidence => ({ id: newId("e"), wsId: w.me.wsId!, name: "", type: "Certificate", assurance: "supplier", issuer: "", reportNo: "", validUntil: "", updatedAt: nowIso() });
  const rows = w.evidence;
  const applyRead = (r: CertResult) => setEdit((e) => e && ({ ...e, name: e.name.trim() ? e.name : r.name || e.name, type: TYPES.includes(r.type) ? r.type : e.type, issuer: r.issuer || e.issuer, reportNo: r.reportNo || e.reportNo, validUntil: /^\d{4}-\d{2}-\d{2}$/.test(r.validUntil) ? r.validUntil : e.validUntil }));
  const useSample = async () => { try { const b = await (await fetch("/samples/sample-certificate.pdf")).blob(); const d = await new Promise<string>((ok) => { const fr = new FileReader(); fr.onload = () => ok(String(fr.result)); fr.readAsDataURL(b); }); setFile(withFileName(d, "Sample certificate.pdf")); setSource(d); } catch { /* the card stays as it was */ } };
  const path = usePath();
  useEffect(() => { // /evidence?new=factory:ID opens a new document that is already linked
    const open = query(path).get("open"); if (open) { const e = w.evidence.find((x) => x.id === open); history.replaceState(null, "", "/evidence"); if (e) { setSource(undefined); setFile(undefined); setEdit(e); } return; }
    const n = query(path).get("new"); if (!n || !w.me.wsId) return;
    const [k, tid] = n.split(":"); const b = blank();
    if (k === "factory") { b.factoryIds = [tid]; b.type = "Management system certificate"; } else if (k === "record") b.recordIds = [tid]; else if (k === "material") b.materialIds = [tid];
    setSource(undefined); setFile(undefined); setEdit(b); history.replaceState(null, "", "/evidence");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [path]);
  const links = (e: Evidence) => [...(e.factoryIds ?? []).map((i) => w.db.factories.find((f) => f.id === i)?.name), ...(e.recordIds ?? []).map((i) => w.db.records.find((r) => r.id === i)?.name), ...(e.materialIds ?? []).map((i) => w.db.materials.find((m) => m.id === i)?.name)].filter(Boolean) as string[];
  const Status = ({ e }: { e: Evidence }) => { const s = evidenceStatus(e); return <Chip tone={EV_TONE[s]}>{EV_LABEL[s]}</Chip>; };
  return (
    <>
      <PageHeader title="Evidence" subtitle="The documents behind your claims. Every one needs its file attached." actions={<><Button variant="outline" disabled={!w.canWrite} onClick={() => setAsk(true)}><Send className="size-4" />Request from supplier</Button><Button disabled={!w.canWrite} onClick={() => { setSource(undefined); setFile(undefined); setEdit(blank()); }}><Plus className="size-4" />Add evidence</Button></>} />
      <DataTable ariaLabel="Evidence" archived={(x) => !!x.archived} search={(x) => [x.name, x.issuer, x.reportNo, x.type].filter(Boolean).join(" ")} searchPlaceholder="Search evidence" filters={[{ key: "t", label: "Type", options: optionsOf(rows, (x) => x.type), get: (x) => x.type }, { key: "v", label: "Visibility", options: [{ value: "public", label: "Public" }, { value: "internal", label: "Internal" }], get: (x) => x.visibility ?? "internal" }, { key: "a", label: "Assurance level", options: (Object.keys(ASSURANCE_LABEL) as (keyof typeof ASSURANCE_LABEL)[]).map((k) => ({ value: k, label: ASSURANCE_LABEL[k] })), get: (x) => x.assurance }, { key: "s", label: "Status", options: [{ value: "valid", label: "Valid" }, { value: "expiring", label: "Expiring soon" }, { value: "expired", label: "Expired" }, { value: "nofile", label: "No file" }], get: (x) => evidenceStatus(x) }]} rows={rows} onRowClick={(e) => { setSource(undefined); setFile(undefined); setEdit(e); }} empty={<Empty title="No evidence yet" body="Upload certificates, reports and supplier letters, then link them to claims." action={w.canWrite ? <Button onClick={() => setEdit(blank())}><Plus className="size-4" />Add evidence</Button> : undefined} />}
        cols={[{ key: "n", sort: (x) => x.name, header: "Document", className: "whitespace-normal", render: (e) => <span className="block min-w-44"><b>{e.name}</b></span> }, { key: "t", hide: "wide", sort: (x) => x.type, header: "Type", render: (e) => e.type }, { key: "v", hide: "xl", sort: (x) => x.visibility ?? "internal", header: "Visibility", render: (e) => <Chip tone={e.visibility === "public" ? "green" : "grey"}>{e.visibility === "public" ? "Public" : "Internal"}</Chip> }, { key: "a", sort: (x) => x.assurance, header: "Assurance level", render: (e) => <Chip tone={e.assurance === "independent" ? "blue" : e.assurance === "reviewed" ? "green" : "grey"}>{ASSURANCE_LABEL[e.assurance]}</Chip> },
          { key: "i", hide: "xxl", sort: (x) => x.issuer, header: "Issuer", render: (e) => e.issuer || "None" }, { key: "v", sort: (x) => x.validUntil || "9999", header: "Valid until", render: (e) => e.validUntil ? <span>{fmtDate(e.validUntil)}</span> : "No expiry" },
          { key: "l", hide: "xxl", sort: (x) => links(x).length, header: "Linked to", className: "whitespace-normal", render: (e) => { const l = links(e); return l.length ? <span className="text-sm">{l.slice(0, 2).join(", ")}{l.length > 2 ? ` +${l.length - 2}` : ""}</span> : <span className="text-muted-foreground">Not linked</span>; } }, { key: "c", hide: "xl", sort: (x) => used(x), header: "Used by", render: (e) => `${used(e)} ${used(e) === 1 ? "claim" : "claims"}` }, { key: "s", sort: (x) => evidenceStatus(x), header: "Status", render: (e) => <Status e={e} /> }]} />
      <NewRequestModal open={ask} onClose={() => setAsk(false)} />
      <Drawer open={!!edit} dirty={dirty} onClose={() => setEdit(null)} title={isNew ? "Add evidence" : edit?.name || "Evidence"}
        footer={edit && <><span role="status" className="mr-auto self-center text-sm text-muted-foreground">{err}</span>{!isNew && w.canWrite && (edit.archived ? <Button variant="outline" onClick={() => { restore("evidence", edit.id, "evidence"); setEdit(null); }}><RotateCcw className="size-4" />Restore</Button> : <Button variant="ghost" onClick={() => setArch(true)}><Archive className="size-4" />Archive</Button>)}<Button variant="outline" onClick={() => setEdit(null)}>Close</Button><Button disabled={!w.canWrite || !!err} onClick={() => save("evidence", file ? { ...edit, file } : edit, "evidence") && setEdit(null)}>Save</Button></>}>
        {edit && <>
          {!edit.file && <FileDrop label="File" accept=".pdf,image/*,.doc,.docx" value={file} onChange={(v) => { setFile(v); if (!v) setSource(undefined); }} onSource={setSource} hint="PDF or image, up to 4 MB." />}
          {edit.file && <AttachedFile url={edit.file} />}
          {isNew && w.canWrite && <CertificateReader key={file ? "f" : "n"} source={source} company={w.me.ws?.name ?? ""} onRead={applyRead} onSample={useSample} />}
          <Field label="Document name" required>{(a) => <Input {...a} list="ev-names" disabled={!w.canWrite} value={edit.name} onChange={(e) => setEdit({ ...edit, name: e.target.value })} />}</Field>
          <datalist id="ev-names">{FACTORY_NAMES.map((n) => <option key={n} value={n} />)}</datalist>
          <div className="grid grid-cols-[minmax(0,1fr)] gap-4 sm:grid-cols-2">
            <Field label="Type">{(a) => <Select {...a} disabled={!w.canWrite} value={edit.type} onChange={(e) => setEdit({ ...edit, type: e.target.value })}>{(edit.factoryIds?.length ? FACTORY_TYPES.concat(TYPES.filter((t) => !FACTORY_TYPES.includes(t))) : TYPES).map((t) => <option key={t}>{t}</option>)}</Select>}</Field>
            <Field label="Valid until" hint="Leave empty if it never expires.">{(a) => <Input {...a} type="date" disabled={!w.canWrite} value={edit.validUntil} onChange={(e) => setEdit({ ...edit, validUntil: e.target.value })} />}</Field>
          </div>
          <Field label="Who can see it" hint="Public documents are listed on the public passport. Internal ones stay inside your company and are only seen by reviewers.">{(a) => <Select {...a} disabled={!w.canWrite} value={edit.visibility ?? "internal"} onChange={(e) => setEdit({ ...edit, visibility: e.target.value as "public" | "internal" })}><option value="internal">Internal only</option><option value="public">Public, shown on the passport</option></Select>}</Field>
          <Field label="Assurance level" required hint="AEhsas does not verify evidence.">{(a) => <Select {...a} disabled={!w.canWrite || edit.assurance === "reviewed"} value={edit.assurance} onChange={(e) => setEdit({ ...edit, assurance: e.target.value as any })}>{(Object.keys(ASSURANCE_LABEL) as (keyof typeof ASSURANCE_LABEL)[]).filter((k) => k !== "reviewed" || edit.assurance === "reviewed").map((k) => <option key={k} value={k}>{ASSURANCE_LABEL[k]}</option>)}</Select>}</Field>
          <div className="grid grid-cols-[minmax(0,1fr)] gap-4 sm:grid-cols-2">
            <Field label="Issuer" required={edit.assurance === "independent"}>{(a) => <Input {...a} disabled={!w.canWrite} value={edit.issuer} onChange={(e) => setEdit({ ...edit, issuer: e.target.value })} />}</Field>
            <Field label="Report number" required={edit.assurance === "independent"}>{(a) => <Input {...a} disabled={!w.canWrite} value={edit.reportNo} onChange={(e) => setEdit({ ...edit, reportNo: e.target.value })} />}</Field>
          </div>
          <LinkPickers edit={edit} setEdit={setEdit} disabled={!w.canWrite} />
          {err && edit.name.trim() && <p className="text-xs font-medium text-destructive">{err}</p>}
          {edit.assurance === "reviewed" ? <div className="rounded-xl bg-success-soft p-4 text-sm text-success"><b>Reviewed by {edit.reviewedBy}</b>, {edit.reviewedRole ? ROLE_LABEL[edit.reviewedRole as keyof typeof ROLE_LABEL] ?? edit.reviewedRole : ""}, {fmtDate(edit.reviewedAt)}</div>
            : edit.assurance === "supplier" && !isNew && w.canWrite && <div className="rounded-xl border border-border p-4"><p className="text-sm font-medium">Reviewed this document yourself?</p><ReviewButton id={edit.id} onDone={() => setEdit(null)} /></div>}
          {!isNew && daysFromNow(edit.validUntil) < 0 && edit.validUntil && <p className="text-xs font-medium text-destructive">Expired. Claims that rely only on this document are no longer shown publicly.</p>}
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
    <div><p className="text-sm font-medium text-muted-foreground">{title}</p><div className="mt-2 grid grid-cols-[minmax(0,1fr)] gap-2 sm:grid-cols-2">{items.map((i) => <Checkbox key={i.id} disabled={disabled} checked={(edit[key] ?? []).includes(i.id)} onChange={(v) => tog(key, i.id, v)} label={i.name} />)}</div></div>);
  return (
    <div className="space-y-4 rounded-2xl border border-border p-4"><div><p className="text-sm font-medium">Applies to</p><p className="text-xs text-muted-foreground">Link this document to factories, products, materials or components. Materials and factories carry through to every product that uses them.</p></div>
      {grp("Factories", "factoryIds", w.factories.filter((f) => !f.archived))}
      {grp("Materials and components", "materialIds", w.materials.filter((m) => !m.archived))}
      {grp("Products", "recordIds", w.records.filter((r) => !r.archived))}
    </div>);
}
function ReviewButton({ id, onDone }: { id: string; onDone: () => void }) {
  const [ok, setOk] = useState(false);
  return <div className="mt-2 space-y-2"><Checkbox checked={ok} onChange={setOk} label="I checked this document" /><Button disabled={!ok} onClick={() => { markReviewed(id); onDone(); }}><Check className="size-4" />Mark as reviewed</Button></div>;
}

export function ClaimsPage() {
  const w = useWs(); const { db } = w; const [edit, setEdit] = useState<Claim | null>(null); const dirty = useDirty(edit); const [arch, setArch] = useState(false);
  const [doc, setDoc] = useState<{ file?: string; name: string; validUntil: string } | null>(null); useEffect(() => setDoc(null), [edit?.id]);
  const isNew = edit && !w.claims.some((c) => c.id === edit.id);
  const blank = (): Claim => ({ id: newId("c"), wsId: w.me.wsId!, statement: "", productIds: [], evidenceIds: [], updatedAt: nowIso() });
  const rows = w.claims;
  const toggle = (key: "productIds" | "materialIds" | "evidenceIds", id: string, on: boolean) => edit && setEdit({ ...edit, [key]: on ? [...(edit[key] ?? []), id] : (edit[key] ?? []).filter((x) => x !== id) });
  return (
    <>
      <PageHeader title="Claims" subtitle="A claim goes public only while a valid document with its file is attached. No proof, no claim." actions={<Button disabled={!w.canWrite} onClick={() => setEdit(blank())}><Plus className="size-4" />Add claim</Button>} />
      <DataTable ariaLabel="Claims" archived={(x) => !!x.archived} search={(x) => x.statement} searchPlaceholder="Search claims" filters={[{ key: "s", label: "Status", options: [{ value: "backed", label: "Backed" }, { value: "expired", label: "Proof expired" }, { value: "none", label: "Needs proof" }], get: (x) => claimStatus(x, db) }]} rows={rows} onRowClick={setEdit} empty={<Empty title="No claims yet" body="Claims are optional. Add one only if you want to state something on a passport, then attach the evidence behind it. It shows publicly only while that evidence is valid." action={w.canWrite ? <Button onClick={() => setEdit(blank())}><Plus className="size-4" />Add claim</Button> : undefined} />}
        cols={[{ key: "s", sort: (x) => x.statement, header: "Statement", className: "whitespace-normal min-w-56", render: (c) => <b>{c.statement}</b> }, { key: "a", hide: "xl", sort: (x) => x.productIds.length + (x.materialIds ?? []).length, header: "Applies to", className: "whitespace-normal", render: (c) => (c.materialIds ?? []).length ? `${(c.materialIds ?? []).map((id) => db.materials.find((m) => m.id === id)?.name).filter(Boolean).join(", ")} (and products using it)` : c.productIds.length ? c.productIds.map((id) => db.records.find((r) => r.id === id)?.name).filter(Boolean).slice(0, 2).join(", ") + (c.productIds.length > 2 ? ` +${c.productIds.length - 2}` : "") : "None" },
          { key: "b", sort: (x) => x.evidenceIds.length, header: "Backed by", render: (c) => { const n = c.evidenceIds.filter((id) => { const e = db.evidence.find((x) => x.id === id); return e && isProof(e); }).length; return `${n} ${n === 1 ? "document" : "documents"}`; } },
          { key: "st", sort: (x) => claimStatus(x, db), header: "Status", render: (c) => { const s = claimStatus(c, db); return <Chip tone={s === "backed" ? "green" : s === "expired" ? "red" : "amber"}>{s === "backed" ? "Backed" : s === "expired" ? "Proof expired" : "Needs proof"}</Chip>; } },
          { key: "u", hide: "wide", sort: (x) => x.updatedAt, header: "Updated", render: (c) => <span className="text-muted-foreground">{fmtDate(c.updatedAt)}</span> }]} />
      <Drawer open={!!edit} dirty={dirty} onClose={() => setEdit(null)} title={isNew ? "Add claim" : "Claim"}
        footer={edit && <>{!edit.statement.trim() && <span role="status" className="mr-auto self-center text-sm text-muted-foreground">Statement is required.</span>}{!isNew && w.canWrite && (edit.archived ? <Button variant="outline" onClick={() => { restore("claims", edit.id, "claim"); setEdit(null); }}><RotateCcw className="size-4" />Restore</Button> : <Button variant="ghost" onClick={() => setArch(true)}><Archive className="size-4" />Archive</Button>)}<Button variant="outline" onClick={() => setEdit(null)}>Close</Button><Button disabled={!w.canWrite || !edit.statement.trim()} onClick={() => save("claims", edit, "claim") && setEdit(null)}>{claimStatus(edit, db) === "backed" ? "Save" : "Save as draft"}</Button></>}>
        {edit && <>
          <Field label="Statement" required>{(a) => <Input {...a} disabled={!w.canWrite} value={edit.statement} onChange={(e) => setEdit({ ...edit, statement: e.target.value })} placeholder="Made from FSC certified oak" />}</Field>
          {(() => { const s = claimStatus(edit, db); return <div role="status" className={s === "backed" ? "rounded-xl bg-success-soft px-4 py-2 text-sm text-success" : "rounded-xl bg-warning-soft px-4 py-2 text-sm text-warning"}>{s === "backed" ? "Backed by a valid document. It shows on passports you publish from now on." : s === "expired" ? "The document behind this has expired. The claim is hidden until you add a new one." : "This stays a private draft. It cannot go on a passport until a document with its file is attached."}</div>; })()}
          <section aria-label="Proof" className="space-y-4 rounded-2xl border border-border p-4">
            <div className="flex items-center justify-between gap-2"><h3 className="text-sm font-medium">Proof</h3>{!doc && w.canWrite && <Button variant="outline" onClick={() => setDoc({ name: "", validUntil: "" })}><Plus className="size-4" />Upload proof</Button>}</div>
            {doc && <div className="space-y-4 rounded-xl bg-muted/60 p-4">
              <FileDrop label="File" accept=".pdf,image/*" value={doc.file} onChange={(v) => setDoc({ ...doc, file: v, name: doc.name || (v ? fileNameOf(v).replace(/\.[^.]*$/, "") : "") })} hint="PDF or image, up to 4 MB." />
              <Field label="Document name" required>{(a) => <Input {...a} value={doc.name} onChange={(e) => setDoc({ ...doc, name: e.target.value })} />}</Field>
              <Field label="Valid until" hint="Leave empty if it never expires.">{(a) => <Input {...a} type="date" value={doc.validUntil} onChange={(e) => setDoc({ ...doc, validUntil: e.target.value })} />}</Field>
              <div className="flex gap-2"><Button disabled={!doc.file || !doc.name.trim()} onClick={() => { const id = newId("e"); if (save("evidence", { id, wsId: w.me.wsId!, name: doc.name.trim(), type: "Certificate", assurance: "supplier", issuer: "", reportNo: "", validUntil: doc.validUntil, visibility: "internal", materialIds: edit.materialIds, recordIds: edit.productIds, file: doc.file, updatedAt: nowIso() }, "evidence")) { setEdit({ ...edit, evidenceIds: [...edit.evidenceIds, id] }); setDoc(null); } }}>Add proof</Button><Button variant="ghost" onClick={() => setDoc(null)}>Cancel</Button></div></div>}
            <div className="space-y-2">{w.evidence.filter((e) => !e.archived).map((e) => { const s = evidenceStatus(e); const on = edit.evidenceIds.includes(e.id); return <div key={e.id} className="flex items-center justify-between gap-2"><Checkbox disabled={!w.canWrite || (!isProof(e) && !on)} checked={on} onChange={(v) => toggle("evidenceIds", e.id, v)} label={e.name} />{s !== "valid" && <Chip tone={EV_TONE[s]}>{EV_LABEL[s]}</Chip>}</div>; })}{!w.evidence.length && !doc && <p className="text-sm text-muted-foreground">No documents yet. Upload the first one here.</p>}</div>
          </section>
          <div><p className="text-sm font-medium">Applies to materials and components</p><p className="text-xs text-muted-foreground">Every product that uses one of these shows the claim.</p><div className="mt-2 space-y-2">{w.materials.filter((m) => !m.archived).map((m) => <Checkbox key={m.id} disabled={!w.canWrite} checked={(edit.materialIds ?? []).includes(m.id)} onChange={(v) => toggle("materialIds", m.id, v)} label={m.name} />)}</div></div>
          <div><p className="text-sm font-medium">Applies to products</p><div className="mt-2 space-y-2">{w.records.filter((r) => !r.archived).map((r) => <Checkbox key={r.id} disabled={!w.canWrite} checked={edit.productIds.includes(r.id)} onChange={(v) => toggle("productIds", r.id, v)} label={r.name} />)}</div></div>
        </>}
      </Drawer>
      <Confirm open={arch} onClose={() => setArch(false)} title="Archive this claim?" confirmLabel="Archive" danger body={<p>It stops showing on public passports straight away.</p>} onConfirm={() => { if (edit) archive("claims", edit.id, "claim"); setEdit(null); }} />
    </>
  );
}
