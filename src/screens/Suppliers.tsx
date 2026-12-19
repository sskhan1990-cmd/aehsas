import { useEffect, useState } from "react";
import { query, usePath, navigate } from "@/lib/router";
import { Plus, Send, Truck } from "lucide-react";
import { useWs } from "./common";
import { archiveSupplier, newId, saveSupplier, supplierEmailTaken } from "@/lib/store";
import { OPEN_REQ, fmtDate, requestStatus } from "@/lib/rules";
import type { ReqLang, Supplier, SupplierRequest } from "@/lib/types";
import { Button, Checkbox, Chip, Confirm, DataTable, Drawer, Empty, Field, Input, PageHeader, Select, Textarea } from "@/components/ui/ui";
import { LANGS, NewRequestModal, ReqChip, ago, langFor } from "./Requests";

const openN = (rs: SupplierRequest[]) => rs.filter((r) => OPEN_REQ.includes(r.status) && requestStatus(r) !== "expired").length;
const lastReply = (rs: SupplierRequest[]) => rs.map((r) => r.submittedAt).filter(Boolean).sort().pop();

export function SuppliersPage() {
  const w = useWs(); const path = usePath(); const [edit, setEdit] = useState<Supplier | null>(null); const [orig, setOrig] = useState<string>(""); const [showArch, setShowArch] = useState(false);
  const [ask, setAsk] = useState<string | null>(null); const [arch, setArch] = useState(false);
  useEffect(() => { // /suppliers?open=ID opens that supplier
    const o = query(path).get("open"); if (!o) return; const s = w.suppliers.find((x) => x.id === o); history.replaceState(null, "", "/suppliers"); if (s) { setEdit(s); setOrig(JSON.stringify(s)); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [path]);
  const rows = w.suppliers.filter((s) => !!s.archived === showArch);
  const reqs = (id: string) => w.requests.filter((r) => r.supplierId === id).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const isNew = !!edit && !w.suppliers.some((x) => x.id === edit.id);
  const dirty = !!edit && JSON.stringify(edit) !== orig;
  const err = !edit ? "" : !edit.name.trim() ? "Name is required." : !/^\S+@\S+\.\S+$/.test(edit.email.trim()) ? "Add a valid email address." : supplierEmailTaken(edit.wsId, edit.email, edit.id) ? "A supplier with that email already exists." : "";
  const open = (s: Supplier) => { setEdit(s); setOrig(JSON.stringify(s)); };
  const blank = (): Supplier => ({ id: newId("s"), wsId: w.me.wsId!, name: "", email: "", country: "", lang: "en", supplies: "", factoryIds: [], createdAt: new Date().toISOString() });
  const mine = edit ? reqs(edit.id) : [];
  return (
    <>
      <PageHeader title="Suppliers" subtitle="The people who send you certificates and answers. Save them once, ask them again in two clicks."
        actions={<Button disabled={!w.canWrite} onClick={() => { const b = blank(); setEdit(b); setOrig(JSON.stringify(b)); }}><Plus className="size-4" />Add supplier</Button>} />
      <DataTable ariaLabel="Suppliers" rows={rows} onRowClick={open} toolbarExtra={<Checkbox checked={showArch} onChange={setShowArch} label="Archived" />}
        search={(s) => [s.name, s.email, s.contactPerson, s.country, s.supplies].filter(Boolean).join(" ")} searchPlaceholder="Search suppliers"
        filters={[{ key: "c", label: "Country", options: [...new Set(w.suppliers.map((s) => s.country).filter(Boolean))].sort().map((c) => ({ value: c, label: c })), get: (s) => s.country }]}
        empty={<Empty icon={<Truck className="size-6" />} title={showArch ? "No archived suppliers" : "No suppliers yet"} body="Add the people who send you certificates, test reports and material details. Then ask them for documents in two clicks." action={!showArch && <Button disabled={!w.canWrite} onClick={() => { const b = blank(); setEdit(b); setOrig(JSON.stringify(b)); }}><Plus className="size-4" />Add supplier</Button>} />}
        cols={[
          { key: "n", sort: (s) => s.name, header: "Name", render: (s) => <span><b>{s.name}</b><span className="block text-xs text-muted-foreground">{s.email}</span></span> },
          { key: "c", hide: "xl", sort: (s) => s.country, header: "Country", render: (s) => s.country || <span className="text-muted-foreground">Not set</span> },
          { key: "p", hide: "xl", sort: (s) => s.supplies, header: "Supplies", className: "whitespace-normal", render: (s) => <span className="text-sm">{s.supplies || <span className="text-muted-foreground">Not set</span>}</span> },
          { key: "o", sort: (s) => openN(reqs(s.id)), header: "Open requests", render: (s) => { const n = openN(reqs(s.id)); return n ? <Chip tone="amber">{n}</Chip> : <span className="text-muted-foreground">None</span>; } },
          { key: "l", hide: "xxl", sort: (s) => lastReply(reqs(s.id)) ?? "", header: "Last reply", render: (s) => { const d = lastReply(reqs(s.id)); return <span className="text-muted-foreground">{d ? ago(d) : "No reply yet"}</span>; } },
        ]} />
      <Drawer open={!!edit} dirty={dirty} onClose={() => setEdit(null)} title={isNew ? "Add supplier" : edit?.name || "Supplier"}
        footer={edit && <><span role="status" className="mr-auto self-center text-sm text-muted-foreground">{err}</span>
          {!isNew && w.canWrite && (edit.archived ? <Button variant="outline" onClick={() => { archiveSupplier(edit.id, false); setEdit(null); }}>Restore</Button> : <Button variant="ghost" onClick={() => setArch(true)}>Archive</Button>)}
          <Button variant="outline" onClick={() => setEdit(null)}>Cancel</Button>
          <Button disabled={!!err || !w.canWrite || !dirty} onClick={() => { if (saveSupplier({ ...edit, name: edit.name.trim(), email: edit.email.trim() })) setEdit(null); }}>{isNew ? "Add supplier" : "Save"}</Button></>}>
        {edit && <div className="space-y-4">
          {!isNew && !edit.archived && <Button variant="outline" disabled={!w.canWrite} onClick={() => setAsk(edit.id)}><Send className="size-4" />Add request</Button>}
          <Field label="Name" required>{(a) => <Input {...a} disabled={!w.canWrite} value={edit.name} onChange={(e) => setEdit({ ...edit, name: e.target.value })} />}</Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Email address" required>{(a) => <Input {...a} type="email" disabled={!w.canWrite} value={edit.email} onChange={(e) => setEdit({ ...edit, email: e.target.value })} />}</Field>
            <Field label="Contact person">{(a) => <Input {...a} disabled={!w.canWrite} value={edit.contactPerson ?? ""} onChange={(e) => setEdit({ ...edit, contactPerson: e.target.value })} />}</Field>
            <Field label="Country">{(a) => <Input {...a} disabled={!w.canWrite} value={edit.country} onChange={(e) => setEdit({ ...edit, country: e.target.value, lang: edit.lang === "en" || edit.lang === langFor(edit.country) ? langFor(e.target.value) : edit.lang })} />}</Field>
            <Field label="Language of the form" hint="The supplier can switch it on their page.">{(a) => <Select {...a} disabled={!w.canWrite} value={edit.lang} onChange={(e) => setEdit({ ...edit, lang: e.target.value as ReqLang })}>{LANGS.map((l) => <option key={l.value} value={l.value}>{l.label}</option>)}</Select>}</Field>
          </div>
          <Field label="What they supply">{(a) => <Input {...a} disabled={!w.canWrite} value={edit.supplies} placeholder="Solid oak and timber milling" onChange={(e) => setEdit({ ...edit, supplies: e.target.value })} />}</Field>
          {w.factories.some((f) => !f.archived) && <fieldset className="space-y-2"><legend className="text-sm font-medium">Also a factory <span className="font-normal text-muted-foreground">(tick any that apply)</span></legend>
            <div className="grid gap-1.5 sm:grid-cols-2">{w.factories.filter((f) => !f.archived || edit.factoryIds.includes(f.id)).map((f) => <Checkbox key={f.id} disabled={!w.canWrite} checked={edit.factoryIds.includes(f.id)} onChange={(v) => setEdit({ ...edit, factoryIds: v ? [...edit.factoryIds, f.id] : edit.factoryIds.filter((x) => x !== f.id) })} label={f.name} />)}</div></fieldset>}
          <Field label="Notes" hint="Only your team sees this.">{(a) => <Textarea {...a} disabled={!w.canWrite} value={edit.notes ?? ""} onChange={(e) => setEdit({ ...edit, notes: e.target.value })} />}</Field>
          {!isNew && <div className="space-y-2 border-t border-border pt-4"><p className="text-sm font-semibold">Requests</p>
            {mine.length === 0 ? <p className="text-sm text-muted-foreground">Nothing asked yet.</p> : <ul className="space-y-2">{mine.map((r) => (
              <li key={r.id}><button onClick={() => navigate(`/requests?open=${r.id}`)} className="flex min-h-12 w-full items-center justify-between gap-3 rounded-xl border border-border px-3.5 py-2 text-left text-sm hover:bg-muted">
                <span className="min-w-0"><span className="block truncate font-medium">{r.items.map((i) => i.label).join(", ")}</span><span className="text-xs text-muted-foreground">Sent {fmtDate(r.createdAt)}</span></span><ReqChip s={requestStatus(r)} /></button></li>))}</ul>}
          </div>}
        </div>}
      </Drawer>
      <Confirm open={arch} onClose={() => setArch(false)} title="Archive this supplier?" confirmLabel="Archive" danger body={<p>Past requests and the evidence they produced stay. You cannot pick this supplier for new requests until you restore it.</p>} onConfirm={() => { if (edit) archiveSupplier(edit.id, true); setEdit(null); }} />
      <NewRequestModal open={!!ask} onClose={() => setAsk(null)} supplierId={ask ?? undefined} />
    </>
  );
}
