import { cloud } from "@/lib/cloud";
import { useEffect, useState } from "react";
import { query, usePath } from "@/lib/router";
import { Check, Copy, Download, ExternalLink, Plus, Send, Trash2 } from "lucide-react";
import { useWs } from "./common";
import { acceptRequest, cancelRequest, createRequest, newId, remindRequest, returnRequest, supplyLink } from "@/lib/store";
import { OPEN_REQ, REQ_DOC_TYPES, REQ_FIELDS, REQ_STATUS_LABEL, fmtDate, itemDone, requestStatus, type EffReqStatus } from "@/lib/rules";
import type { ReqLang, RequestItem, SupplierRequest } from "@/lib/types";
import { Banner, Button, Checkbox, Chip, Confirm, DataTable, Drawer, Empty, Field, Input, Modal, PageHeader, Select, Textarea, type Tone } from "@/components/ui/ui";

const TONE: Record<EffReqStatus, Tone> = { sent: "grey", opened: "grey", in_progress: "amber", submitted: "navy", returned: "amber", accepted: "green", cancelled: "grey", expired: "red" };
const RANK: Record<EffReqStatus, number> = { submitted: 0, returned: 1, in_progress: 2, opened: 3, sent: 4, expired: 5, accepted: 6, cancelled: 7 };
export const ReqChip = ({ s }: { s: EffReqStatus }) => <Chip tone={TONE[s]}>{REQ_STATUS_LABEL[s]}</Chip>;
export const LANGS: { value: ReqLang; label: string }[] = [{ value: "en", label: "English" }, { value: "de", label: "Deutsch" }, { value: "pt", label: "Português" }, { value: "it", label: "Italiano" }];
export const langFor = (country: string): ReqLang => (/portugal/i.test(country) ? "pt" : /germany|austria/i.test(country) ? "de" : /italy/i.test(country) ? "it" : "en");
export const ago = (iso?: string) => { if (!iso) return ""; const n = Math.floor((Date.now() - new Date(iso).getTime()) / 86400000); return n <= 0 ? "today" : n === 1 ? "yesterday" : `${n} days ago`; };
const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

export function RequestsPage() {
  const w = useWs(); const path = usePath(); const [adding, setAdding] = useState(false); const [openId, setOpenId] = useState<string | null>(null);
  useEffect(() => { // /requests?open=ID opens that request, used by the dashboard and the bell
    const o = query(path).get("open"); if (!o) return; history.replaceState(null, "", "/requests"); setOpenId(o);
  }, [path]);
  const rows = w.requests;
  const cur = rows.find((r) => r.id === openId) ?? null;
  const activity = (r: SupplierRequest) => { const s = requestStatus(r);
    return s === "submitted" ? `Replied ${ago(r.submittedAt)}` : s === "accepted" ? `Accepted ${ago(r.decidedAt)}` : s === "opened" || s === "in_progress" ? `Opened ${ago(r.openedAt)}` : s === "expired" ? `Expired ${fmtDate(r.expiresAt)}` : s === "cancelled" ? "Cancelled" : s === "returned" ? "Sent back" : `Sent ${ago(r.createdAt)}`; };
  return (
    <>
      <PageHeader title="Supplier requests" subtitle="Ask a supplier for a certificate or a missing detail. They answer by link, no account." actions={<Button disabled={!w.canWrite} onClick={() => setAdding(true)}><Plus className="size-4" />Add request</Button>} />
      <DataTable ariaLabel="Supplier requests" rows={rows} onRowClick={(r) => setOpenId(r.id)} initialSort={{ key: "st", dir: "asc" }}
        search={(r) => [r.supplierName, r.supplierEmail, ...r.items.map((i) => i.label)].join(" ")} searchPlaceholder="Search requests"
        filters={[{ key: "s", label: "Status", options: (Object.keys(REQ_STATUS_LABEL) as EffReqStatus[]).map((s) => ({ value: s, label: REQ_STATUS_LABEL[s] })), get: (r) => requestStatus(r) }]}
        empty={<Empty icon={<Send className="size-6" />} title="No supplier requests yet" body="Ask a supplier for a certificate or a missing detail. They get a link, no account needed." action={<Button disabled={!w.canWrite} onClick={() => setAdding(true)}><Plus className="size-4" />Add request</Button>} />}
        cols={[
          { key: "n", sort: (r) => r.supplierName, header: "Supplier", render: (r) => <span><b>{r.supplierName}</b><span className="block text-xs text-muted-foreground">{r.supplierEmail}</span></span> },
          { key: "i", hide: "xl", sort: (r) => r.items.length, header: "Asking for", className: "whitespace-normal", render: (r) => <span className="text-sm">{r.items.slice(0, 2).map((i) => i.label).join(", ")}{r.items.length > 2 ? ` +${r.items.length - 2}` : ""}</span> },
          { key: "st", sort: (r) => RANK[requestStatus(r)], header: "Status", render: (r) => <ReqChip s={requestStatus(r)} /> },
          { key: "a", sort: (r) => r.submittedAt ?? r.openedAt ?? r.createdAt, header: "Last activity", render: (r) => <span className="text-muted-foreground">{activity(r)}</span> },
          { key: "c", hide: "xxl", sort: (r) => r.createdAt, header: "Sent", render: (r) => <span className="text-muted-foreground">{fmtDate(r.createdAt)}</span> },
        ]} />
      <NewRequestModal open={adding} onClose={() => setAdding(false)} />
      <RequestDrawer request={cur} onClose={() => setOpenId(null)} />
    </>
  );
}

/* ---------- New request ---------- */
const blankItem = (): RequestItem => ({ id: newId("ri"), kind: "document", label: REQ_DOC_TYPES[0].label, docType: REQ_DOC_TYPES[0].label, targetKind: "material", targetId: "" });

export function NewRequestModal({ open, onClose, factoryId, supplierId: presetSupplier }: { open: boolean; onClose: () => void; factoryId?: string; supplierId?: string }) {
  const w = useWs(); const [supplierId, setSupplierId] = useState(""); const [country, setCountry] = useState(""); const [name, setName] = useState(""); const [email, setEmail] = useState(""); const [lang, setLang] = useState<ReqLang>("en"); const [msg, setMsg] = useState("");
  const [items, setItems] = useState<RequestItem[]>([blankItem()]); const [made, setMade] = useState<SupplierRequest | null>(null); const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!open) return; setMade(null); setCopied(false); setMsg(""); setItems([blankItem()]); setName(""); setEmail(""); setLang("en"); setSupplierId(""); setCountry("");
    const sp = w.suppliers.find((x) => x.id === presetSupplier); if (sp) { setSupplierId(sp.id); setName(sp.name); setEmail(sp.email); setLang(sp.lang); setCountry(sp.country); }
    const f = w.factories.find((x) => x.id === factoryId); if (f) { setName(f.name); setEmail(f.contact.includes("@") ? f.contact : ""); setLang(langFor(f.country)); setCountry(f.country); setItems([{ ...blankItem(), targetKind: "factory", targetId: f.id }]); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);
  const suppliers = w.suppliers.filter((x) => !x.archived); const materials = w.materials.filter((m) => !m.archived); const factories = w.factories.filter((f) => !f.archived);
  const upd = (id: string, p: Partial<RequestItem>) => setItems((xs) => xs.map((x) => (x.id === id ? { ...x, ...p } : x)));
  const setKind = (it: RequestItem, kind: "document" | "answer") => kind === "answer"
    ? upd(it.id, { kind, field: "origin", label: REQ_FIELDS.origin, docType: undefined, targetKind: "material", targetId: it.targetKind === "material" ? it.targetId : "" })
    : upd(it.id, { kind, field: undefined, docType: REQ_DOC_TYPES[0].label, label: REQ_DOC_TYPES[0].label });
  const setDoc = (it: RequestItem, docType: string) => upd(it.id, { docType, label: !it.label || it.label === it.docType ? docType : it.label });
  const setTarget = (it: RequestItem, v: string) => { const [k, id] = v.split(":"); const tk = (k || "material") as "material" | "factory"; const ok = REQ_DOC_TYPES.find((d) => d.label === it.docType); const bad = it.kind === "document" && ok && ok.for !== "both" && ok.for !== tk;
    upd(it.id, { targetKind: tk, targetId: id ?? "", ...(bad ? { docType: REQ_DOC_TYPES.find((d) => d.for === tk || d.for === "both")!.label, label: REQ_DOC_TYPES.find((d) => d.for === tk || d.for === "both")!.label } : {}) }); };
  const pickSupplier = (id: string) => { const sp = suppliers.find((x) => x.id === id); if (!sp) return; setSupplierId(sp.id); setName(sp.name); setEmail(sp.email); setLang(sp.lang); setCountry(sp.country); };
  const pickFactory = (id: string) => { const f = factories.find((x) => x.id === id); if (!f) return; setName(f.name); if (f.contact.includes("@")) setEmail(f.contact); setLang(langFor(f.country)); setCountry(f.country); setSupplierId(""); };
  const err = !name.trim() ? "Add the supplier's name." : !/^\S+@\S+\.\S+$/.test(email.trim()) ? "Add a valid email address." : items.some((i) => !i.targetId) ? "Choose what each item applies to." : items.some((i) => !i.label.trim()) ? "Every item needs a name." : "";
  const go = () => { if (err) return; const r = createRequest({ supplierId: supplierId || undefined, country, supplierName: name, supplierEmail: email, lang, message: msg, items: items.map((i) => ({ ...i, label: i.label.trim() })) }); if (r) setMade(r); };
  const targetName = (i: RequestItem) => (i.targetKind === "factory" ? factories : materials).find((x) => x.id === i.targetId)?.name ?? "";
  if (made) {
    const link = supplyLink(made.token);
    return (
      <Modal open={open} onClose={onClose} wide title="Request ready" description={`Send this link to ${made.supplierName}. They do not need an account.`}
        footer={<><Button variant="outline" onClick={() => window.open(link, "_blank")}><ExternalLink className="size-4" />Open supplier page</Button><Button onClick={onClose}>Done</Button></>}>
        <div className="space-y-4">
          <Banner tone="amber">{cloud ? "AEhsas does not send emails yet. Copy the link and send it to them yourself. It opens on any device." : "Offline demo. This link only opens in this browser."}</Banner>
          <div className="flex gap-2"><Input readOnly aria-label="Supplier link" value={link} onFocus={(e) => e.currentTarget.select()} />
            <Button variant="outline" onClick={() => { navigator.clipboard?.writeText(link).catch(() => {}); setCopied(true); }}>{copied ? <Check className="size-4" /> : <Copy className="size-4" />}{copied ? "Copied" : "Copy link"}</Button></div>
          <div className="rounded-2xl border border-border p-4 text-sm">
            <p className="text-sm font-medium text-muted-foreground">Email the supplier receives (sample text)</p>
            <p className="mt-4"><span className="text-muted-foreground">To </span>{made.supplierEmail}</p>
            <p><span className="text-muted-foreground">Subject </span><b>{w.me.ws?.name} needs {plural(made.items.length, "item", "items")} from you</b></p>
            <div className="mt-4 space-y-2 border-t border-border pt-4">
              <p>Hello {made.supplierName},</p>
              <p>{w.me.ws?.name} is preparing Digital Product Passports for its furniture and needs the following from you.</p>
              <ul className="list-disc pl-6">{made.items.map((i) => <li key={i.id}>{i.label}{targetName(i) ? `, for ${targetName(i)}` : ""}</li>)}</ul>
              {made.message && <p className="rounded-xl bg-muted p-4 text-muted-foreground">{made.message}</p>}
              <p>Open the form. No account is needed, and you can save your progress.</p>
              <p className="break-all text-primary underline">{link}</p>
              <p className="text-muted-foreground">The link works for 30 days. The form opens in {LANGS.find((l) => l.value === made.lang)?.label}.</p>
            </div>
          </div>
        </div>
      </Modal>
    );
  }
  return (
    <Modal open={open} onClose={onClose} wide dirty={!!name || !!email || !!msg} title="Add request" description="Choose what you need and who to ask. They get a link, with no account to create."
      footer={<><span role="status" className="mr-auto self-center text-sm text-muted-foreground">{err}</span><Button variant="outline" onClick={onClose}>Cancel</Button><Button disabled={!!err || !w.canWrite} onClick={go}><Send className="size-4" />Create link</Button></>}>
      <div className="space-y-6">
        <div className="space-y-4">
          <p className="text-sm font-semibold">Who are you asking</p>
          {suppliers.length > 0 && <Field label="Saved supplier" hint="Optional. Fills in the name, email and language.">{(a) => <Select {...a} value={supplierId} onChange={(e) => pickSupplier(e.target.value)}><option value="">Choose a supplier</option>{suppliers.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</Select>}</Field>}
          {factories.length > 0 && <Field label="Start from a factory" hint="Optional. Fills in the name and language.">{(a) => <Select {...a} value="" onChange={(e) => pickFactory(e.target.value)}><option value="">Choose a factory</option>{factories.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}</Select>}</Field>}
          <div className="grid grid-cols-[minmax(0,1fr)] gap-4 sm:grid-cols-2">
            <Field label="Supplier name" required>{(a) => <Input {...a} value={name} onChange={(e) => setName(e.target.value)} />}</Field>
            <Field label="Email address" required>{(a) => <Input {...a} type="email" value={email} onChange={(e) => { setEmail(e.target.value); if (supplierId && suppliers.find((x) => x.id === supplierId)?.email !== e.target.value) setSupplierId(""); }} />}</Field>
          </div>
          <Field label="Language of the form" hint="The supplier can switch it on their page.">{(a) => <Select {...a} value={lang} onChange={(e) => setLang(e.target.value as ReqLang)}>{LANGS.map((l) => <option key={l.value} value={l.value}>{l.label}</option>)}</Select>}</Field>
        </div>
        <div className="space-y-4">
          <p className="text-sm font-semibold">What do you need</p>
          {items.map((it, n) => (
            <div key={it.id} className="rounded-2xl border border-border p-4">
              <div className="grid grid-cols-[minmax(0,1fr)] gap-4 sm:grid-cols-2">
                <Field label="Ask for">{(a) => <Select {...a} value={it.kind} onChange={(e) => setKind(it, e.target.value as "document" | "answer")}><option value="document">A document</option><option value="answer">An answer</option></Select>}</Field>
                {it.kind === "document"
                  ? <Field label="Type of document">{(a) => <Select {...a} value={it.docType} onChange={(e) => setDoc(it, e.target.value)}>{REQ_DOC_TYPES.filter((d) => d.for === "both" || d.for === it.targetKind).map((d) => <option key={d.label}>{d.label}</option>)}</Select>}</Field>
                  : <Field label="Detail">{(a) => <Select {...a} value={it.field} onChange={(e) => upd(it.id, { field: e.target.value as "origin" | "composition", label: REQ_FIELDS[e.target.value as "origin" | "composition"] })}><option value="origin">{REQ_FIELDS.origin}</option><option value="composition">{REQ_FIELDS.composition}</option></Select>}</Field>}
              </div>
              <div className="mt-4 grid grid-cols-[minmax(0,1fr)] gap-4 sm:grid-cols-2">
                <Field label="Applies to">{(a) => <Select {...a} value={it.targetId ? `${it.targetKind}:${it.targetId}` : ""} onChange={(e) => setTarget(it, e.target.value)}><option value="">Choose</option>
                  <optgroup label="Materials and components">{materials.map((m) => <option key={m.id} value={`material:${m.id}`}>{m.name}</option>)}</optgroup>
                  {it.kind === "document" && <optgroup label="Factories">{factories.map((f) => <option key={f.id} value={`factory:${f.id}`}>{f.name}</option>)}</optgroup>}</Select>}</Field>
                <Field label="Wording shown to the supplier">{(a) => <Input {...a} value={it.label} onChange={(e) => upd(it.id, { label: e.target.value })} />}</Field>
              </div>
              {items.length > 1 && <Button className="mt-4" size="sm" variant="ghost" onClick={() => setItems((xs) => xs.filter((x) => x.id !== it.id))}><Trash2 className="size-4" />Remove item {n + 1}</Button>}
            </div>
          ))}
          <Button size="sm" variant="outline" onClick={() => setItems((xs) => [...xs, blankItem()])}><Plus className="size-4" />Add item</Button>
        </div>
        <Field label="Message" hint="Optional. Shown to the supplier as you write it. Automatic translation arrives with the live version.">{(a) => <Textarea {...a} value={msg} onChange={(e) => setMsg(e.target.value)} placeholder="Hi, we are updating our passports for the new season. Could you send these when you have a moment?" />}</Field>
      </div>
    </Modal>
  );
}

/* ---------- Review ---------- */
function RequestDrawer({ request: r, onClose }: { request: SupplierRequest | null; onClose: () => void }) {
  const w = useWs(); const [sel, setSel] = useState<string[]>([]); const [back, setBack] = useState(false); const [note, setNote] = useState(""); const [cancel, setCancel] = useState(false);
  const rid = r?.id; const status = r ? requestStatus(r) : "sent";
  useEffect(() => { setBack(false); setNote(""); setSel((r?.items ?? []).filter((i) => !i.accepted && !i.unavailable && itemDone(i)).map((i) => i.id)); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [rid, r?.submittedAt]);
  const where = (i: RequestItem) => (i.targetKind === "factory" ? w.factories : w.materials).find((x) => x.id === i.targetId)?.name ?? "Removed record";
  const current = (i: RequestItem) => (i.field ? (w.materials.find((m) => m.id === i.targetId)?.[i.field] ?? "") : "");
  const reviewable = status === "submitted";
  const done = r ? r.items.filter(itemDone).length : 0;
  return (
    <>
      <Drawer open={!!r} onClose={onClose} title={r?.supplierName ?? "Request"}
        footer={r && (reviewable ? (back
          ? <><Button variant="outline" onClick={() => setBack(false)}>Cancel</Button><Button disabled={!note.trim() || !w.canWrite} onClick={() => { returnRequest(r.id, note); setBack(false); onClose(); }}>Send back</Button></>
          : <><Button variant="outline" disabled={!w.canWrite} onClick={() => setBack(true)}>Ask for changes</Button><Button variant="accent" disabled={!sel.length || !w.canWrite} onClick={() => { if (acceptRequest(r.id, sel)) onClose(); }}><Check className="size-4" />Accept {sel.length ? plural(sel.length, "item", "items") : "selected"}</Button></>)
          : OPEN_REQ.includes(r.status) && status !== "expired" ? <><Button variant="ghost" className="mr-auto text-destructive hover:bg-destructive-soft" disabled={!w.canWrite} onClick={() => setCancel(true)}>Cancel request</Button><Button variant="outline" onClick={() => window.open(supplyLink(r.token), "_blank")}><ExternalLink className="size-4" />Open supplier page</Button><Button disabled={!w.canWrite} onClick={() => remindRequest(r.id)}><Send className="size-4" />Record a reminder</Button></>
          : <Button variant="outline" onClick={onClose}>Close</Button>)}>
        {r && <div className="space-y-6">
          <div className="flex flex-wrap items-center gap-2"><ReqChip s={status} /><span className="text-sm text-muted-foreground">{r.supplierEmail}</span></div>
          {status === "expired" && <Banner tone="red">This link has expired. Add a new request to ask again.</Banner>}
          {status === "returned" && r.returnNote && <Banner tone="amber">You asked for changes: {r.returnNote}</Banner>}
          <ol className="space-y-2 text-sm text-muted-foreground">
            <li>Sent {fmtDate(r.createdAt)} by {r.createdByName}. The link works until {fmtDate(r.expiresAt)}.</li>
            {r.openedAt && <li>Opened {fmtDate(r.openedAt)}.</li>}
            {!!r.reminders && <li>{plural(r.reminders, "reminder", "reminders")} sent, the last on {fmtDate(r.lastReminderAt)}.</li>}
            {r.submittedAt && <li>The supplier replied on {fmtDate(r.submittedAt)}.</li>}
            {r.decidedAt && <li>Accepted {fmtDate(r.decidedAt)} by {r.decidedByName}.</li>}
          </ol>
          {r.message && <p className="rounded-xl bg-muted p-4 text-sm text-muted-foreground">Your message: {r.message}</p>}
          <div>
            <p className="text-sm font-semibold">{plural(r.items.length, "item", "items")}{!reviewable && status !== "accepted" && ` · ${done} done`}</p>
            <ul className="mt-4 space-y-4">
              {r.items.map((i) => (
                <li key={i.id} className="rounded-2xl border border-border p-4">
                  <div className="flex items-start justify-between gap-4">
                    <div className="min-w-0"><p className="font-medium">{i.label}</p><p className="text-xs text-muted-foreground">{i.kind === "document" ? "Document" : "Answer"} for {where(i)}</p></div>
                    {i.accepted ? <Chip tone="green">Accepted</Chip> : i.unavailable ? <Chip tone="amber">Cannot provide</Chip> : itemDone(i) ? (reviewable ? <Checkbox checked={sel.includes(i.id)} onChange={(v) => setSel((s) => (v ? [...s, i.id] : s.filter((x) => x !== i.id)))} label="Accept" /> : <Chip tone="green">Received</Chip>) : <Chip>Waiting</Chip>}
                  </div>
                  {i.unavailable && <p className="mt-2 text-sm text-muted-foreground">{i.unavailableNote || "No reason given."}</p>}
                  {!i.unavailable && i.kind === "document" && i.file?.startsWith("data:") && <div className="mt-4 space-y-1 text-sm">
                    <a className="inline-flex items-center gap-2 font-medium text-primary underline" href={i.file} download={i.fileName || "document"}><Download className="size-4" />{i.fileName || "Download file"}</a>
                    <p className="text-muted-foreground">Issued by {i.issuer || "not given"} · Number {i.reportNo || "not given"} · Valid until {i.validUntil ? fmtDate(i.validUntil) : "no expiry"}</p>
                    {reviewable && !i.accepted && <p className="text-muted-foreground">Accepting adds it to Evidence, linked to {where(i)}.</p>}</div>}
                  {!i.unavailable && i.kind === "answer" && i.answer && <div className="mt-4 text-sm"><p className="font-medium">{i.answer}</p>
                    {reviewable && !i.accepted && <p className="text-muted-foreground">{current(i) ? `Replaces "${current(i)}" on ${where(i)}.` : `Fills in ${REQ_FIELDS[i.field!].toLowerCase()} on ${where(i)}.`}</p>}</div>}
                </li>
              ))}
            </ul>
          </div>
          {back && <Field label="What should they change" required hint="They see this at the top of the form. The same link keeps working.">{(a) => <Textarea {...a} autoFocus value={note} onChange={(e) => setNote(e.target.value)} />}</Field>}
        </div>}
      </Drawer>
      <Confirm open={cancel} onClose={() => setCancel(false)} title="Cancel this request?" confirmLabel="Cancel request" danger body={<p>The link stops working straight away. Anything the supplier already saved stays here.</p>} onConfirm={() => { if (r) cancelRequest(r.id); setCancel(false); onClose(); }} />
    </>
  );
}
