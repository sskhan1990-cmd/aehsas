import { LinkedEvidence, EvidenceDraftEditor, commitDraft, draftError, emptyDraft, type EvidenceDraft } from "./LinkedEvidence";
import { useEffect, useState } from "react";
import { Archive, Plus, RotateCcw, Upload } from "lucide-react";
import { useWs } from "./common";
import { navigate, query, usePath } from "@/lib/router";
import { archive, newId, restore, save } from "@/lib/store";
import { FACTORY_ROLES, canPublish, factoryRoles, fmtDate, nowIso } from "@/lib/rules";
import type { Factory, Material } from "@/lib/types";
import { MaterialClass, MaterialDetails, MaterialUse } from "./MaterialFields";
import { compositionError } from "@/lib/rules";
import { kindLabel } from "@/lib/materialKinds";
import { Button, Checkbox, Chip, Confirm, DataTable, CountrySelect, Drawer, Empty, Field, Input, PageHeader, Segmented, Select, Textarea, useDirty, optionsOf } from "@/components/ui/ui";

export function Materials() {
  const w = useWs(); const [edit, setEdit] = useState<Material | null>(null); const [draft, setDraft] = useState<EvidenceDraft>(emptyDraft()); useEffect(() => setDraft(emptyDraft()), [edit?.id]); const dirty = useDirty(edit, draft); const [arch, setArch] = useState(false);
  const path = usePath();
  useEffect(() => { if (query(path).get("new") === "1" && w.canWrite) { setEdit(blank()); history.replaceState(null, "", "/materials"); } }, [path]); // eslint-disable-line
  const usedIn = (m: Material) => w.records.filter((r) => r.materialIds.includes(m.id));
  const rows = w.materials;
  const isNew = edit && !w.materials.some((m) => m.id === edit.id);
  const err = edit && (!edit.name.trim() ? "Name is required." : compositionError(edit) || draftError(draft));
  const blank = (t?: "material" | "component"): Material => ({ id: newId("m"), wsId: w.me.wsId!, name: "", type: t ?? "material", origin: "", composition: "", updatedAt: nowIso() });
  return (
    <>
      <PageHeader title="Materials" subtitle="What your products are made from, plus the parts you buy in." actions={<div className="flex gap-2"><Button variant="outline" disabled={!w.canWrite} onClick={() => navigate("/import")}><Upload className="size-4" />Import</Button><Button disabled={!w.canWrite} onClick={() => setEdit(blank())}><Plus className="size-4" />Add material</Button></div>} />
      <DataTable ariaLabel="Materials and components" archived={(x) => !!x.archived} search={(x) => [x.name, x.origin, x.composition, kindLabel(x), x.facts?.supplier, x.facts?.partNo].filter(Boolean).join(" ")} searchPlaceholder="Search materials" filters={[{ key: "t", label: "Type", options: [{ value: "material", label: "Material" }, { value: "component", label: "Component" }], get: (x) => x.type }, { key: "k", label: "Class", options: optionsOf(rows, (x) => kindLabel(x)), get: (x) => kindLabel(x) ?? "" }, { key: "o", label: "Origin", options: optionsOf(rows, (x) => x.origin), get: (x) => x.origin }]} rows={rows} onRowClick={setEdit} empty={<Empty title="No materials yet" body="Add the materials and components your products are made of." action={w.canWrite ? <Button onClick={() => setEdit(blank())}><Plus className="size-4" />Add material</Button> : undefined} />}
        cols={[{ key: "n", sort: (x) => x.name, header: "Name", className: "whitespace-normal", render: (m) => <><b>{m.name}</b>{m.type === "component" && (m.facts?.partNo || m.facts?.supplier) && <span className="block text-xs text-muted-foreground">{[m.facts?.supplier, m.facts?.partNo].filter(Boolean).join(" · ")}</span>}</> }, { key: "t", hide: "xl", sort: (x) => x.type, header: "Type", render: (m) => <Chip tone={m.type === "material" ? "grey" : "blue"}>{m.type === "material" ? "Material" : "Component"}</Chip> }, { key: "k", sort: (x) => kindLabel(x), header: "Class", render: (m) => kindLabel(m) ?? "None" }, { key: "o", sort: (x) => x.origin, header: "Origin", render: (m) => m.origin || "None" }, { key: "co", hide: "wide", sort: (x) => x.composition, header: "Composition", render: (m) => <span className="block max-w-[240px] truncate" title={m.composition}>{m.composition || "None"}</span> },
          { key: "u", hide: "xl", sort: (x) => usedIn(x).length, header: "Used in", render: (m) => `${usedIn(m).length} ${usedIn(m).length === 1 ? "product" : "products"}` }, { key: "up", hide: "wide", sort: (x) => x.updatedAt, header: "Updated", render: (m) => <span className="text-muted-foreground">{fmtDate(m.updatedAt)}</span> }]} />
      <Drawer open={!!edit} dirty={dirty} onClose={() => setEdit(null)} title={isNew ? "Add material or component" : edit?.name || "Material"}
        footer={edit && <><span role="status" className="mr-auto self-center text-sm text-muted-foreground">{err}</span>{!isNew && w.canWrite && (edit.archived ? <Button variant="outline" onClick={() => { restore("materials", edit.id, "material"); setEdit(null); }}><RotateCcw className="size-4" />Restore</Button> : <Button variant="ghost" onClick={() => setArch(true)}><Archive className="size-4" />Archive</Button>)}<Button variant="outline" onClick={() => setEdit(null)}>Close</Button><Button disabled={!w.canWrite || !!err} onClick={() => save("materials", edit, edit.type) && (isNew && commitDraft("material", edit.id, edit.wsId, draft), setEdit(null))}>Save</Button></>}>
        {edit && <>
          <Segmented label="Type" value={edit.type} onChange={(v) => setEdit({ ...edit, type: v, kind: undefined, kindOther: "", facts: {} })} options={[{ value: "material", label: "Material" }, { value: "component", label: "Component" }]} />
          <MaterialClass type={edit.type} disabled={!w.canWrite} value={edit} onChange={(v) => setEdit({ ...edit, ...v })} />
          <Field label="Name" required>{(a) => <Input {...a} disabled={!w.canWrite} value={edit.name} onChange={(e) => setEdit({ ...edit, name: e.target.value })} />}</Field>
          <Field label="Origin">{(a) => <CountrySelect {...a} disabled={!w.canWrite} value={edit.origin} onChange={(v) => setEdit({ ...edit, origin: v })} empty="Choose where it comes from" />}</Field>
          <Field label={edit.type === "component" ? "Made of" : "Composition"} error={compositionError(edit) || undefined} hint={edit.type === "component" ? "The base material, for example brass, or stainless steel A2." : "What it is made of, for example 100% solid oak, or 80% wool and 20% polyamide."}>{(a) => <Textarea {...a} rows={3} disabled={!w.canWrite} value={edit.composition ?? ""} onChange={(e) => setEdit({ ...edit, composition: e.target.value })} placeholder={edit.type === "component" ? "Zinc plated steel" : "100% solid oak"} />}</Field>
          <MaterialDetails type={edit.type} disabled={!w.canWrite} value={edit} onChange={(v) => setEdit({ ...edit, ...v })} />
          <MaterialUse disabled={!w.canWrite} value={edit} onChange={(v) => setEdit({ ...edit, ...v })} />
          {!isNew && <div><p className="text-sm font-medium">Used in</p><div className="mt-2 flex flex-wrap gap-2">{usedIn(edit).length ? usedIn(edit).map((r) => <Chip key={r.id} tone="blue" className="normal-case tracking-normal">{r.name}</Chip>) : <p className="text-sm text-muted-foreground">Not used yet.</p>}</div></div>}
          {(edit.facts?.mill || edit.facts?.supplier || edit.type === "component") && <div className="rounded-2xl border border-border p-4"><Checkbox disabled={!w.canWrite || !canPublish(w.me.role)} checked={!!edit.shareSupplier} onChange={(v) => setEdit({ ...edit, shareSupplier: v })} label="Show the supplier or mill name on public passports" />
            <p className="mt-2 pl-8 text-xs text-muted-foreground">{canPublish(w.me.role) ? "Off by default. Material, composition and origin stay public either way." : "Only an Owner or Editor can approve this. Until then, the supplier name stays internal."}</p></div>}
          {isNew ? <EvidenceDraftEditor kind="material" value={draft} onChange={setDraft} /> : <LinkedEvidence kind="material" id={edit.id} bare />}
        </>}
      </Drawer>
      <Confirm open={arch} onClose={() => setArch(false)} title="Archive this item?" confirmLabel="Archive" danger body={<p>Products that use it keep it. It will not be offered for new products.</p>} onConfirm={() => { if (edit) archive("materials", edit.id, "material"); setEdit(null); }} />
    </>
  );
}

export function Factories() {
  const w = useWs(); const [edit, setEdit] = useState<Factory | null>(null); const [draft, setDraft] = useState<EvidenceDraft>(emptyDraft()); useEffect(() => setDraft(emptyDraft()), [edit?.id]); const dirty = useDirty(edit, draft); const [arch, setArch] = useState(false);
  const path = usePath();
  useEffect(() => { if (query(path).get("new") === "1" && w.canWrite) { setEdit(blank()); history.replaceState(null, "", "/factories"); } }, [path]); // eslint-disable-line
  const rows = w.factories;
  const isNew = edit && !w.factories.some((f) => f.id === edit.id);
  const err = edit && (!edit.name.trim() ? "Name is required." : !edit.country.trim() ? "Country is required." : draftError(draft));
  const prods = (f: Factory) => w.records.filter((r) => r.factoryId === f.id).length;
  const blank = (): Factory => ({ id: newId("f"), wsId: w.me.wsId!, name: "", country: "", address: "", contact: "", role: "" });
  return (
    <>
      <PageHeader title="Factories" subtitle="Where your products are made. A factory is required before a product can be ready." actions={<Button disabled={!w.canWrite} onClick={() => setEdit(blank())}><Plus className="size-4" />Add factory</Button>} />
            <DataTable ariaLabel="Factories" archived={(x) => !!x.archived} search={(x) => [x.name, x.country, x.address, x.contact, factoryRoles(x).join(" ")].filter(Boolean).join(" ")} searchPlaceholder="Search factories" filters={[{ key: "c", label: "Country", options: optionsOf(rows, (x) => x.country), get: (x) => x.country }, { key: "r", label: "Role", options: [...new Set(rows.flatMap(factoryRoles))].sort().map((v) => ({ value: v, label: v })), get: (x) => factoryRoles(x) }]} rows={rows} onRowClick={setEdit} empty={<Empty title="Add your first factory" body="Every passport names the factory that made the product." action={w.canWrite ? <Button onClick={() => setEdit(blank())}><Plus className="size-4" />Add factory</Button> : undefined} />}
        cols={[{ key: "n", sort: (x) => x.name, header: "Name", render: (f) => <b>{f.name}</b> }, { key: "c", sort: (x) => x.country, header: "Country", render: (f) => f.country }, { key: "r", sort: (x) => factoryRoles(x).join(", "), header: "Roles", className: "whitespace-normal", render: (f) => factoryRoles(f).length ? <span className="flex flex-wrap gap-1">{factoryRoles(f).map((r) => <Chip key={r} tone="grey" className="normal-case tracking-normal">{r}</Chip>)}</span> : "None" }, { key: "p", hide: "xl", sort: (x) => prods(x), header: "Products", render: (f) => prods(f) }, { key: "co", hide: "wide", sort: (x) => x.contact, header: "Contact", render: (f) => <span className="text-muted-foreground">{f.contact || "None"}</span> }]} />
      <Drawer open={!!edit} dirty={dirty} onClose={() => setEdit(null)} title={isNew ? "Add factory" : edit?.name || "Factory"}
        footer={edit && <><span role="status" className="mr-auto self-center text-sm text-muted-foreground">{err}</span>{!isNew && w.canWrite && (edit.archived ? <Button variant="outline" onClick={() => { restore("factories", edit.id, "factory"); setEdit(null); }}><RotateCcw className="size-4" />Restore</Button> : <Button variant="ghost" onClick={() => setArch(true)}><Archive className="size-4" />Archive</Button>)}<Button variant="outline" onClick={() => setEdit(null)}>Close</Button><Button disabled={!w.canWrite || !!err} onClick={() => save("factories", edit, "factory") && (isNew && commitDraft("factory", edit.id, edit.wsId, draft), setEdit(null))}>Save</Button></>}>
        {edit && <>
          <Field label="Name" required>{(a) => <Input {...a} disabled={!w.canWrite} value={edit.name} onChange={(e) => setEdit({ ...edit, name: e.target.value })} />}</Field>
          <Field label="Country" required>{(a) => <CountrySelect {...a} disabled={!w.canWrite} value={edit.country} onChange={(v) => setEdit({ ...edit, country: v })} />}</Field>
          <Field label="Address">{(a) => <Input {...a} disabled={!w.canWrite} value={edit.address} onChange={(e) => setEdit({ ...edit, address: e.target.value })} />}</Field>
          <Field label="Site identifier" hint="Optional for now. The EU passport registry will ask for one per factory.">{(a) => <Input {...a} disabled={!w.canWrite} value={edit.facilityId ?? ""} onChange={(e) => setEdit({ ...edit, facilityId: e.target.value })} />}</Field>
          <Field label="Contact">{(a) => <Input {...a} disabled={!w.canWrite} value={edit.contact} onChange={(e) => setEdit({ ...edit, contact: e.target.value })} />}</Field>
          <fieldset className="space-y-2"><legend className="text-sm font-medium">Roles <span className="font-normal text-muted-foreground">(tick every job this factory does)</span></legend>
            <div className="grid grid-cols-[minmax(0,1fr)] gap-2 sm:grid-cols-2">{[...FACTORY_ROLES, ...factoryRoles(edit).filter((r) => !FACTORY_ROLES.includes(r))].map((r) => <Checkbox key={r} disabled={!w.canWrite} checked={factoryRoles(edit).includes(r)} onChange={(v) => { const cur = factoryRoles(edit); const next = v ? [...cur, r] : cur.filter((x) => x !== r); setEdit({ ...edit, roles: next, role: next.join(", ") }); }} label={r} />)}</div></fieldset>
          <div className="rounded-2xl border border-border p-4"><Checkbox disabled={!w.canWrite || !canPublish(w.me.role)} checked={!!edit.shareName} onChange={(v) => setEdit({ ...edit, shareName: v })} label="Show this factory's name on public passports" />
            <p className="mt-2 pl-8 text-xs text-muted-foreground">{canPublish(w.me.role) ? "Off by default. Passports then say only that the factory name is not shared, and show its country." : "Only an Owner or Editor can approve this. Until then, passports show the country only."}</p></div>
          {isNew ? <EvidenceDraftEditor kind="factory" value={draft} onChange={setDraft} /> : <LinkedEvidence kind="factory" id={edit.id} bare />}
        </>}
      </Drawer>
      <Confirm open={arch} onClose={() => setArch(false)} title="Archive this factory?" confirmLabel="Archive" danger body={<p>Published passports keep the factory name. You cannot pick it for new products.</p>} onConfirm={() => { if (edit) archive("factories", edit.id, "factory"); setEdit(null); }} />
    </>
  );
}
