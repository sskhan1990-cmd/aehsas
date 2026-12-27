import { useEffect, useMemo, useRef, useState } from "react";
import { Check, ExternalLink, LayoutGrid, List, Package, Plus, Rocket, AlertCircle, Circle, ArrowLeft, ArrowRight, Archive, Upload, Copy } from "lucide-react";
import { toast } from "sonner";
import { useWs, RecordChip } from "./common";
import { navigate, query, setLeaveGuard, usePath } from "@/lib/router";
import { archive, codeTaken, createRecord, createBatchFrom, duplicateRecord, newId, publish, save } from "@/lib/store";
import { claimStatus, claimsFor, canPublish, codeForKind, qtyValid, gtinError, checkRecord, CATEGORIES, DECLARATION, fmtDate, readinessItems, recordStatus, ROLE_LABEL, isReady } from "@/lib/rules";
import type { ProductRecord } from "@/lib/types";
import { LinkedEvidence } from "./LinkedEvidence";
import { ProductVisual } from "@/components/ProductVisual";
import { sortOptionsFor, type Col, Avatar, Button, Card, Checkbox, Chip, Confirm, DataTable, Empty, Field, FileDrop, Input, ListToolbar, ARCHIVED_KEY, archivedFilter, filterSelect, Modal, PageHeader, Segmented, Select, Textarea, cn, optionsOf, useListState } from "@/components/ui/ui";
import { ApprovalAction, ApprovalStatus } from "./Approval";
import { PersonPicker } from "./pickers";
import { consentState } from "./Artisans";
import { publicBase } from "@/lib/media";
import { ProductMaterials } from "./ProductMaterials";

type Filter = "all" | "draft" | "ready" | "published" | "reissue";

const pctReady = (r: ProductRecord, n: number) => { const it = readinessItems(r, { factoryCount: n }).filter((i) => !i.optional); return Math.round((it.filter((i) => i.ok).length / it.length) * 100); };
const STATUS_TONE = { draft: "grey", ready: "outlineGreen", published: "navy", revoked: "red" } as const;

export function Products() {
  const w = useWs(); const { db } = w; const path = usePath();
  const [add, setAdd] = useState(false);
  const [view, setView] = useState<"grid" | "list">(() => { try { return localStorage.getItem("aehsas.view2.products") === "grid" ? "grid" : "list"; } catch { return "list"; } });
  const pick = (v: "grid" | "list") => { setView(v); try { localStorage.setItem("aehsas.view2.products", v); } catch { /* ignore */ } };
  useEffect(() => { if (query(path).get("new") === "1" && w.canWrite) { setAdd(true); history.replaceState(null, "", "/products"); } }, [path]); // eslint-disable-line
  const base = w.records;
  const cols: Col<ProductRecord>[] = [
              { key: "n", sort: (x) => x.name, header: "Name", render: (r) => <div className="flex items-center gap-4"><Thumb src={r.image} category={r.category} /><span><span className="font-medium">{r.name}</span>{r.kind === "batch" && <span className="block text-xs text-muted-foreground">Batch{r.batchCode ? ` ${r.batchCode}` : ""}{r.quantity ? ` · ${r.quantity} units` : ""}</span>}</span></div> },
              { key: "c", sort: (x) => x.code, header: "Code", render: (r) => <span className="mono text-sm">{r.code}</span> },
              { key: "cat", hide: "xl", sort: (x) => x.category, header: "Category", render: (r) => r.category || "None" },
              { key: "rd", sort: (x) => pctReady(x, w.factories.length), header: "Readiness", render: (r) => <span className="tnum">{pctReady(r, w.factories.length)}%</span> },
              { key: "s", sort: (x) => recordStatus(db, x).status, header: "Passport status", render: (r) => <RecordChip r={r} /> },
              { key: "u", hide: "wide", sort: (x) => x.updatedAt, header: "Updated", render: (r) => <span className="text-muted-foreground">{fmtDate(r.updatedAt)}</span> },
              ];
  const L = useListState(base, {
    archived: (r) => !!r.archived,
    search: (r) => [r.name, r.code, r.category, r.batchCode].filter(Boolean).join(" "),
    filters: [
      { key: "s", label: "Status", options: [{ value: "draft", label: "Draft" }, { value: "ready", label: "Ready to publish" }, { value: "published", label: "Published" }, { value: "reissue", label: "Needs reissue" }], get: (r) => { const s = recordStatus(db, r); return [s.status, s.reissue ? "reissue" : ""]; } },
      { key: "c", label: "Category", options: optionsOf(base, (r) => r.category), get: (r) => r.category },
      { key: "k", label: "Kind", options: [{ value: "product", label: "Products" }, { value: "batch", label: "Batches" }], get: (r) => r.kind },
    ],
    sorters: Object.fromEntries(cols.filter((c) => c.sort).map((c) => [c.key, c.sort!])),
    initialSort: { key: "u", dir: "desc" },
  });
  const shown = L.out;
  const anyArchived = base.some((r) => r.archived);
  useEffect(() => { if (!anyArchived && L.values[ARCHIVED_KEY]) L.setValue(ARCHIVED_KEY, ""); }, [anyArchived]); // eslint-disable-line
  const sortProp = { value: L.sort ? `${L.sort.key}:${L.sort.dir}` : "", onChange: (v: string) => { if (!v) L.setSort(null); else { const [key, dir] = v.split(":"); L.setSort({ key, dir: dir as "asc" | "desc" }); } }, options: sortOptionsFor(cols), allLabel: "Default order" };
  const toggle = (
    <div role="group" aria-label="View" className="inline-flex h-10 items-center rounded-lg border border-border bg-card p-1">
      {([["grid", LayoutGrid, "Grid view"], ["list", List, "List view"]] as const).map(([v, Icon, label]) => <button key={v} aria-label={label} aria-pressed={view === v} onClick={() => pick(v)} className={cn("flex size-8 items-center justify-center rounded-md transition-colors", view === v ? "bg-muted text-foreground" : "text-muted-foreground hover:text-foreground")}><Icon className="size-5" /></button>)}
    </div>);
  return (
    <>
      <PageHeader title="Products" subtitle="Products and batches in one list. Each gets its own passport."
        actions={<div className="flex gap-2"><Button variant="outline" disabled={!w.canWrite} onClick={() => navigate("/import")}><Upload className="size-4" />Import</Button><Button disabled={!w.canWrite} onClick={() => setAdd(true)}><Plus className="size-4" />Add product</Button></div>} />
      {w.records.length > 0 && <ListToolbar q={L.q} onQ={L.setQ} placeholder="Search products" filters={[{ key: "s", label: "Status", options: [{ value: "draft", label: "Draft" }, { value: "ready", label: "Ready to publish" }, { value: "published", label: "Published" }, { value: "reissue", label: "Needs reissue" }] }, { key: "c", label: "Category", options: optionsOf(base, (r) => r.category) }, ...(base.some((r) => r.archived) ? [archivedFilter] : [])]}
        values={L.values} onValue={L.setValue} count={shown.length} total={L.total}
        sort={sortProp} extra={<>{toggle}</>} />}
      {w.records.length === 0 ? <Card><Empty title="Add your first product" body="Add a product or a batch, fill the readiness checklist, then publish a passport." action={w.canWrite ? <Button onClick={() => setAdd(true)}><Plus className="size-4" />Add product</Button> : undefined} /></Card>
        : shown.length === 0 ? <Card><div className="px-6 py-16 text-center"><p className="font-semibold">Nothing matches</p><p className="mt-1 text-sm text-muted-foreground">Try a different search or clear the filters.</p></div></Card>
        : view === "grid" ? (
          <ul className="grid grid-cols-1 gap-6 sm:grid-cols-2 xl:grid-cols-3" aria-label="Products and batches">
            {shown.map((r) => { const st = recordStatus(db, r); const pct = pctReady(r, w.factories.length); return (
              <li key={r.id}><button onClick={() => navigate(`/products/${r.id}`)} className="group block w-full overflow-hidden rounded-3xl border border-border bg-card text-left transition-shadow hover:shadow-[0_12px_32px_-16px_rgba(0,0,0,.25)]">
                <div className="relative aspect-[4/3] w-full overflow-hidden bg-muted">
                  {r.image ? <img src={r.image} alt="" className="size-full object-cover transition-transform duration-500 group-hover:scale-[1.03]" /> : <ProductVisual category={r.category} className="size-full" iconClass="size-20" />}
                  {st.reissue && <span className="absolute left-4 top-4"><Chip tone="amber">Needs reissue</Chip></span>}
                </div>
                <div className="p-6">
                  <div className="flex min-h-8 items-start justify-between gap-4"><h3 className="text-lg font-medium leading-6 tracking-[-0.01em]">{r.name}</h3><Chip tone={STATUS_TONE[st.status]} className="shrink-0">{st.status === "ready" ? "Ready" : st.status[0].toUpperCase() + st.status.slice(1)}</Chip></div>
                  <p className="mono mt-2 text-sm text-muted-foreground">{r.code}{r.category ? ` · ${r.category}` : ""}{r.kind === "batch" ? " · Batch" : ""}</p>
                  <div className="mt-6 flex items-baseline justify-between text-sm"><span className="text-muted-foreground">Passport readiness</span><span className="tnum font-medium">{pct}%</span></div>
                  <div className="mt-2 h-2 overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full bg-foreground" style={{ width: `${pct}%` }} /></div>
                </div></button></li>); })}
          </ul>
        ) : (
          <DataTable ariaLabel="Products and batches" sortCtl={{ sort: L.sort, toggle: L.toggle, setSort: L.setSort }} rows={shown} onRowClick={(r) => navigate(`/products/${r.id}`)} empty={<Empty title="No products" body="" />}
            cols={cols} />
        )}
      <AddRecord open={add} onClose={() => setAdd(false)} />
    </>
  );
}

function AddRecord({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [kind, setKind] = useState<"product" | "batch">("product"); const [name, setName] = useState(""); const [cat, setCat] = useState(""); const [err, setErr] = useState("");
  useEffect(() => { if (open) { setName(""); setCat(""); setKind("product"); setErr(""); } }, [open]);
  const go = () => { if (!name.trim()) return setErr("Give it a name."); const id = createRecord(kind, name.trim(), cat); if (id) { onClose(); navigate(`/products/${id}`); } };
  return (
    <Modal open={open} onClose={onClose} dirty={!!name.trim()} title="Add product or batch" description="You can change this until a passport exists."
      footer={<><Button variant="outline" onClick={onClose}>Cancel</Button><Button onClick={go}>Add and continue</Button></>}>
      <div className="space-y-6">
        <div className="grid grid-cols-2 gap-4">
          {(["product", "batch"] as const).map((k) => (
            <button key={k} onClick={() => setKind(k)} aria-pressed={kind === k} className={cn("rounded-2xl border-2 p-4 text-left transition-all", kind === k ? "border-primary bg-primary-soft/60" : "border-border hover:border-primary/40")}>
              <p className="font-semibold capitalize">{k}</p><p className="mt-1 text-xs text-muted-foreground">{k === "product" ? "A bespoke piece or a design you make." : "One production run with a quantity and batch code."}</p>
            </button>
          ))}
        </div>
        <Field label="Name" error={err} required>{(a) => <Input {...a} value={name} onChange={(e) => { setName(e.target.value); setErr(""); }} placeholder="Alba dining chair" onKeyDown={(e) => e.key === "Enter" && go()} />}</Field>
        <Field label="Category">{(a) => <Select {...a} value={cat} onChange={(e) => setCat(e.target.value)}><option value="">Choose later</option>{CATEGORIES.map((c) => <option key={c}>{c}</option>)}</Select>}</Field>
      </div>
    </Modal>
  );
}

// Must live at module scope. Defined inside the editor it became a new component type on every keystroke, remounting the inputs and dropping focus.
function Thumb({ src, category }: { src?: string; category?: string }) {
  return src ? <img src={src} alt="" className="size-10 shrink-0 rounded-lg object-cover" /> : <ProductVisual category={category} className="size-10 shrink-0 rounded-lg" iconClass="size-5" />;
}
const F = ({ f, children }: { f: string; children: React.ReactNode }) => <div data-f={f}>{children}</div>;

type SectionKey = "basics" | "materials" | "people" | "proof" | "care";
const SECTIONS: { key: SectionKey; label: string }[] = [{ key: "basics", label: "Basics" }, { key: "materials", label: "Made of" }, { key: "people", label: "Made by" }, { key: "proof", label: "Proof" }, { key: "care", label: "Care" }];
const sectionOf = (field: string): SectionKey => (["materialIds", "substances", "substancesNote"].includes(field) ? "materials" : ["factoryId", "artisanIds", "designerIds"].includes(field) ? "people" : field === "proof" ? "proof" : ["care", "recycling", "repair", "disassembly"].includes(field) ? "care" : "basics");

export function ProductEditor({ id }: { id: string }) {
  const w = useWs(); const { db, me } = w;
  const rec = db.records.find((r) => r.id === id && r.wsId === me.wsId);
  const draftKey = `aehsas.draft.${id}`;
  const [form, setForm] = useState<ProductRecord | null>(() => { // restore unsaved work if the page was reloaded or left by accident
    try { const d = sessionStorage.getItem(draftKey); if (d && rec) { const p = JSON.parse(d) as ProductRecord; if (p.id === rec.id) return p; } } catch { /* ignore */ }
    return rec ?? null; });
  const [pub, setPub] = useState(false); const [arch, setArch] = useState(false); const [people, setPeople] = useState<"artisan" | "designer" | null>(null); const [sec, setSec] = useState<SectionKey>("basics"); const [touched, setTouched] = useState(() => { try { return !!sessionStorage.getItem(draftKey); } catch { return false; } });
  const dirty = !!rec && !!form && JSON.stringify({ ...rec, updatedAt: "" }) !== JSON.stringify({ ...form, updatedAt: "" });
  useEffect(() => { if (rec && !touched) setForm(rec); }, [rec?.updatedAt]); // eslint-disable-line
  useEffect(() => { try { if (dirty && form) sessionStorage.setItem(draftKey, JSON.stringify(form)); else sessionStorage.removeItem(draftKey); } catch { /* ignore */ } }, [dirty, form]); // eslint-disable-line
  useEffect(() => { const h = (e: BeforeUnloadEvent) => { if (dirty) e.preventDefault(); }; window.addEventListener("beforeunload", h); return () => window.removeEventListener("beforeunload", h); }, [dirty]);
  const [leaveTo, setLeaveTo] = useState<string | null>(null); const saveRef = useRef<() => boolean>(() => false);
  const autoRef = useRef<() => void>(() => {}); const [savedAt, setSavedAt] = useState<number | null>(null); const [autoFail, setAutoFail] = useState("");
  useEffect(() => { // autosave: a quiet save 1.5 seconds after the last change, only when nothing is wrong with the form
    if (!dirty) return; const t = setTimeout(() => autoRef.current(), 1500); return () => clearTimeout(t);
  }, [form, dirty]);
  useEffect(() => { // block in-app navigation and the browser back button while there are unsaved changes
    if (!dirty) return; setLeaveGuard((to) => { setLeaveTo(to); return true; }); return () => setLeaveGuard(null);
  }, [dirty]);
  if (!rec || !form) return <Empty page title="Record not found" body="It may belong to another workspace or was removed." action={<Button onClick={() => navigate("/products")}>Back to products</Button>} />;
  const st = recordStatus(db, rec);
  const unchanged = !!st.passport && st.passport.status === "published" && !st.reissue;
  const contrib = !canPublish(me.role);
  const locked = st.status === "revoked" || !w.canWrite;
  const patchMaterials = (patch: Partial<ProductRecord>, filled: string[]) => { setTouched(true); setForm((f) => (f ? { ...f, ...patch } : f)); if (filled.length) { const L: Record<string, string> = { care: "care instructions", recycling: "recycling guidance", repair: "repair information", disassembly: "disassembly information", substances: "substances of concern" }; toast.success(`Filled ${filled.map((k) => L[k]).join(", ")} from the materials`, { id: "filled", description: "Edit them any time." }); } };
  const set = <K extends keyof ProductRecord>(k: K, v: ProductRecord[K]) => { setTouched(true); setForm((f) => (f ? { ...f, [k]: v } : f)); };
  const all = readinessItems(form, { factoryCount: w.factories.length }); const items = all.filter((i) => !i.optional); const extras = all.filter((i) => i.optional);
  const missing = items.filter((i) => !i.ok);
  const issues = checkRecord(db, form); const stops = issues.filter((i) => i.level === "blocking");
  const codeErr = !form.code.trim() ? "Product code is required." : codeTaken(form.code, form.id, form) ? "That code is already used. Every product and batch needs its own code." : "";
  const factories = w.factories.filter((f) => !f.archived || f.id === form.factoryId);
  const gtinDup0 = !gtinError(form.gtin) && !!form.gtin?.trim() && w.records.some((r) => r.id !== form.id && !r.archived && (r.gtin ?? "").replace(/[\s-]/g, "") === form.gtin!.replace(/[\s-]/g, ""));
  const gtinErr = gtinError(form.gtin) || (gtinDup0 ? "Another product already uses this GTIN." : "");
  autoRef.current = () => { const bad = codeErr || gtinErr; if (locked || bad) { setAutoFail(bad); return; } if (save("records", { ...form, gtin: form.gtin?.replace(/[\s-]/g, "") || undefined }, form.kind, { silent: true })) { setTouched(false); setAutoFail(""); setSavedAt(Date.now()); } };
  saveRef.current = () => doSave();
  const doSave = () => { if (codeErr || gtinErr) { toast.error(codeErr || gtinErr); return false; } if (save("records", form, form.kind)) { setTouched(false); toast.success("Saved"); return true; } return false; };
  const jump = (field: string) => { setSec(sectionOf(field)); setTimeout(() => { const el = document.querySelector<HTMLElement>(`[data-f="${field}"]`); el?.scrollIntoView({ behavior: "smooth", block: "center" }); (el?.querySelector("input,select,textarea,button") as HTMLElement | null)?.focus({ preventScroll: true }); }, 60); };
  const open = (k: SectionKey) => missing.filter((i) => sectionOf(i.field) === k).length + stops.filter((i) => sectionOf(i.field ?? "") === k).length;
  const next = SECTIONS[SECTIONS.findIndex((x) => x.key === sec) + 1]; const claims = claimsFor(db, form.id);
  const mats = form.materialIds.map((m) => db.materials.find((x) => x.id === m)).filter(Boolean);
  const arts = form.artisanIds.map((a) => db.artisans.find((x) => x.id === a)).filter(Boolean);

  return (
    <>
      <button onClick={() => navigate("/products")} className="-ml-2 mb-1 inline-flex min-h-10 items-center gap-2 px-2 text-sm font-medium text-muted-foreground hover:text-foreground"><ArrowLeft className="size-4" />Products</button>
      <PageHeader title={form.name || "Untitled"} subtitle={`${form.kind === "batch" ? "Batch" : "Product"} · ${form.code}${form.parentId && db.records.find((r) => r.id === form.parentId) ? ` · Based on ${db.records.find((r) => r.id === form.parentId)!.code}` : ""}`}
        actions={<><RecordChip r={rec} />{st.passport && <Button variant="outline" onClick={() => navigate(`/passports/${st.passport!.id}`)}><ExternalLink className="size-4" />View passport</Button>}
          {w.canWrite && rec.kind === "product" && <Button variant="outline" onClick={() => { if (dirty && !doSave()) return; const n = createBatchFrom(rec.id); if (n) { toast.success("Batch created. Add the batch code, quantity and date."); navigate(`/products/${n}`); } }}><Plus className="size-4" />Make a batch</Button>}
          {w.canWrite && <Button variant="outline" onClick={() => { if (dirty && !doSave()) return; const n = duplicateRecord(rec.id); if (n) { toast.success("Copy created. Give it a new name and GTIN."); navigate(`/products/${n}`); } }}><Copy className="size-4" />Duplicate</Button>}
          {w.canWrite && !st.passport && <Button variant="ghost" onClick={() => setArch(true)}><Archive className="size-4" />Archive</Button>}</>} />
      {st.status === "revoked" && <div className="mb-4 rounded-2xl bg-destructive-soft px-4 py-4 text-sm font-medium text-destructive">This passport was revoked. The record is read only.</div>}
      {!st.passport && !locked && w.canWrite && (() => {
        const verb: Record<string, string> = { name: "Give it a name", code: "Add a product code", factory: "Choose the factory", mat: "Choose its materials", sub: "Answer the substances question", bc: "Add a batch code", qty: "Add the quantity" };
        const m0 = missing[0]; const s0 = stops[0];
        const ready = !m0 && !s0 && !codeErr;
        return (
          <section aria-label="Next step" className={cn("mb-6 flex flex-wrap items-center gap-x-4 gap-y-4 rounded-2xl border px-4 py-4", ready ? "border-success/30 bg-success-soft" : "border-border bg-card")}>
            <div role="status" aria-live="polite" className="min-w-0 flex-1">
              <p className={cn("text-sm font-semibold", ready && "text-success")}>{ready ? "Everything required is done. This product is ready to publish." : `${items.length - missing.length} of ${items.length} required items done`}</p>
              <p className="mt-1 text-sm text-muted-foreground">{ready ? (contrib ? "Send it for approval from the panel on the right." : "Publish to get a public page and a QR code.") : m0 ? `Next: ${(verb[m0.key] ?? m0.label).toLowerCase()}.` : s0 ? `Fix this check before publishing: ${s0.text}` : "Fix the product code."}</p>
            </div>
            {ready && !contrib
              ? <Button variant="accent" onClick={() => { if (dirty && !doSave()) return; setPub(true); }}><Rocket className="size-4" />Publish</Button>
              : !ready && <Button onClick={() => jump(m0 ? m0.field : s0?.field ?? "code")}>{m0 ? verb[m0.key] ?? m0.label : "Show me"}<ArrowRight className="size-4" /></Button>}
          </section>
        );
      })()}
      <div className="grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="space-y-6">
          <div role="tablist" aria-label="Product sections" className="flex max-w-full gap-1 overflow-x-auto border-b border-border [scrollbar-width:none]">
            {SECTIONS.map((x) => { const left = open(x.key); return <button key={x.key} role="tab" id={`tab-${x.key}`} aria-controls="product-section" aria-selected={sec === x.key} tabIndex={sec === x.key ? 0 : -1} onClick={() => setSec(x.key)}
              onKeyDown={(e) => { const i = SECTIONS.findIndex((y) => y.key === sec); const n = e.key === "ArrowRight" ? i + 1 : e.key === "ArrowLeft" ? i - 1 : -1; if (n < 0 || n >= SECTIONS.length) return; e.preventDefault(); setSec(SECTIONS[n].key); document.getElementById(`tab-${SECTIONS[n].key}`)?.focus(); }}
              className={cn("-mb-px flex h-12 shrink-0 items-center gap-2 whitespace-nowrap border-b-2 px-4 text-sm font-medium transition-colors", sec === x.key ? "border-foreground text-foreground" : "border-transparent text-muted-foreground hover:text-foreground")}>{x.label}{left > 0 && <span className="flex size-5 items-center justify-center rounded-full bg-warning-soft text-xs text-warning"><span aria-hidden>{left}</span><span className="sr-only">{left} to do</span></span>}</button>; })}
          </div>
          <div role="tabpanel" id="product-section" aria-labelledby={`tab-${sec}`} className="space-y-6">
          {sec === "basics" && <>
          <Card className="space-y-4 p-6">
            <h2 className="font-semibold">Basics</h2>
            <div className="grid grid-cols-[minmax(0,1fr)] gap-4 sm:grid-cols-2">
              <F f="name"><Field label="Name" required>{(a) => <Input {...a} disabled={locked} value={form.name} onChange={(e) => set("name", e.target.value)} />}</Field></F>
              <F f="category"><Field label="Category">{(a) => <Select {...a} disabled={locked} value={form.category} onChange={(e) => set("category", e.target.value)}><option value="">Choose</option>{CATEGORIES.map((c) => <option key={c}>{c}</option>)}</Select>}</Field></F>
              <F f="kind"><Field label="Type">{(a) => <Select {...a} disabled={locked || !!st.passport} value={form.kind} onChange={(e) => { const k = e.target.value as "product" | "batch"; setTouched(true); setForm((f) => (f ? { ...f, kind: k, code: codeForKind(f.code, k, db.records.filter((r) => r.id !== f.id).map((r) => r.code)) } : f)); }}><option value="product">Product</option><option value="batch">Batch</option></Select>}</Field></F>
              <F f="code"><Field label="Product code" required error={codeErr} hint={st.passport ? "Locked because a passport exists." : "Public and unique."}>{(a) => <Input {...a} className="mono" disabled={locked || !!st.passport} value={form.code} onChange={(e) => set("code", e.target.value.toUpperCase())} />}</Field></F>
              <F f="gtin"><Field label="GTIN" error={gtinErr} hint="Optional. The barcode number, 8, 12, 13 or 14 digits.">{(a) => <Input {...a} className="mono" inputMode="numeric" disabled={locked} value={form.gtin ?? ""} onChange={(e) => set("gtin", e.target.value)} />}</Field></F>
              <F f="productionDate"><Field label="Production date">{(a) => <Input {...a} type="date" disabled={locked} value={form.productionDate} onChange={(e) => set("productionDate", e.target.value)} />}</Field></F>
              <F f="dimensions"><Field label="Dimensions">{(a) => <Input {...a} disabled={locked} placeholder="46 x 52 x 84 cm" value={form.dimensions} onChange={(e) => set("dimensions", e.target.value)} />}</Field></F>
              <Field label="Weight">{(a) => <Input {...a} disabled={locked} placeholder="5.2 kg" value={form.weight} onChange={(e) => set("weight", e.target.value)} />}</Field>
              <FileDrop label="Image" accept="image/*" value={form.image} onChange={(v) => !locked && set("image", v)} hint="Shown on the public passport." />
            </div>
            {form.kind === "batch" && (
              <div className="grid grid-cols-[minmax(0,1fr)] gap-4 border-t border-border pt-4 sm:grid-cols-2">
                <F f="quantity"><Field label="Quantity" required error={form.quantity.trim() && !qtyValid(form.quantity) ? "Use a whole number above zero." : undefined}>{(a) => <Input {...a} type="number" min="1" step="1" inputMode="numeric" disabled={locked} value={form.quantity} onChange={(e) => set("quantity", e.target.value)} />}</Field></F>
                <F f="batchCode"><Field label="Batch code" required>{(a) => <Input {...a} className="mono" disabled={locked} value={form.batchCode} onChange={(e) => set("batchCode", e.target.value)} />}</Field></F>
              </div>
            )}
                      <Field label="Internal notes" hint="Never public.">{(a) => <Textarea {...a} disabled={locked} value={form.notes} onChange={(e) => set("notes", e.target.value)} />}</Field>
          </Card>
          </>}
          {sec === "materials" && <Card className="space-y-6 p-6">
            <h2 className="font-semibold">Made of</h2>
            <F f="materialIds"><ProductMaterials form={form} locked={locked} onPatch={patchMaterials} /></F>
            <F f="substances"><Field label="Substances of concern" required>{(a) => <Select {...a} disabled={locked} value={form.substances} onChange={(e) => set("substances", e.target.value as any)}><option value="">Choose an answer</option><option value="none">None present</option><option value="present">Present, describe below</option></Select>}</Field></F>
            {form.substances === "present" && <Field label="Which substances and where" required>{(a) => <Textarea {...a} disabled={locked} value={form.substancesNote} onChange={(e) => set("substancesNote", e.target.value)} />}</Field>}
          </Card>}
          {sec === "people" && <Card className="space-y-6 p-6">
            <h2 className="font-semibold">Made by</h2>
            <div className="grid grid-cols-[minmax(0,1fr)] gap-4 sm:grid-cols-2">
              <F f="factoryId"><Field label="Factory" required hint={w.factories.length ? undefined : "Add a factory first."}>{(a) => <Select {...a} disabled={locked} value={form.factoryId} onChange={(e) => set("factoryId", e.target.value)}><option value="">Choose a factory</option>{factories.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}</Select>}</Field></F>
            </div>
            {(["designer", "artisan"] as const).map((k) => { const list = arts.filter((a) => (a!.kind ?? "artisan") === k); return (
              <F f={k === "artisan" ? "artisanIds" : "designerIds"} key={k}><div className="space-y-2">
                <div className="flex items-center justify-between gap-4"><h3 className="text-sm font-medium">{k === "designer" ? "Designed by" : "Made by hand by"}</h3><Button variant="outline" disabled={locked} onClick={() => setPeople(k)}>Choose {k}s</Button></div>
                {list.length ? <ul className="divide-y divide-border rounded-xl border border-border">{list.map((a) => { const c = consentState(a!); return <li key={a!.id} className="flex items-center gap-4 px-4 py-2 text-sm"><Avatar name={a!.publicName} src={a!.photo} /><span className="min-w-0 flex-1"><b className="block truncate font-medium">{a!.publicName}</b><span className="block text-xs text-muted-foreground">{[a!.role, a!.years ? `${a!.years} years` : ""].filter(Boolean).join(" · ")}</span></span><Chip tone={c.tone}>{c.label === "Given" ? "Shown publicly" : c.label}</Chip></li>; })}</ul>
                  : <p className="text-sm text-muted-foreground">{k === "designer" ? "Nobody yet. Add who drew it, so buyers know whose idea it was." : "Nobody yet. Add who made it, so buyers know whose skill they are paying for."}</p>}
              </div></F>); })}
            <p className="text-xs text-muted-foreground">Optional. Only people with a signed consent form appear on the passport.</p>
          </Card>}
          {sec === "proof" && <>
            <F f="proof"><Card className="space-y-4 p-6">
              <div className="flex items-center justify-between gap-4"><h2 className="font-semibold">Claims on this product</h2><Button variant="outline" onClick={() => navigate("/claims")}>Manage claims</Button></div>
              {claims.length ? <ul className="space-y-2">{claims.map((c) => { const st2 = claimStatus(c, db); return <li key={c.id} className="flex items-center justify-between gap-4 rounded-xl bg-muted/60 px-4 py-2 text-sm"><b className="font-medium">{c.statement}</b><Chip tone={st2 === "backed" ? "green" : st2 === "expired" ? "red" : "amber"}>{st2 === "backed" ? "Backed" : st2 === "expired" ? "Proof expired" : "Needs proof"}</Chip></li>; })}</ul> : <p className="text-sm text-muted-foreground">No claims. They are optional.</p>}
              <p className="text-xs text-muted-foreground">Only backed claims go on the passport.</p>
            </Card></F>
            <LinkedEvidence kind="record" id={rec!.id} form={form} />
          </>}
          {sec === "care" && <Card className="space-y-4 p-6">
            <h2 className="font-semibold">Care and end of life</h2>
            <F f="care"><Field label="Care instructions">{(a) => <Textarea {...a} disabled={locked} value={form.care} onChange={(e) => set("care", e.target.value)} />}</Field></F>
            <F f="recycling"><Field label="Recycling guidance">{(a) => <Textarea {...a} disabled={locked} value={form.recycling} onChange={(e) => set("recycling", e.target.value)} />}</Field></F>
            <Field label="Repair information">{(a) => <Textarea {...a} disabled={locked} value={form.repair} onChange={(e) => set("repair", e.target.value)} />}</Field>
            <Field label="Disassembly information">{(a) => <Textarea {...a} disabled={locked} value={form.disassembly} onChange={(e) => set("disassembly", e.target.value)} />}</Field>
          </Card>}
          {next && <div className="flex justify-end"><Button variant="outline" onClick={() => { setSec(next.key); window.scrollTo({ top: 0, behavior: "smooth" }); }}>Next, {next.label.toLowerCase()}<ArrowRight className="size-4" /></Button></div>}
          </div>
        </div>
        <aside aria-label="Readiness and publishing" className="lg:sticky lg:top-24 lg:self-start">
          <Card className="p-6">
            <div className="flex items-center justify-between"><h2 className="font-semibold">Readiness</h2><Chip tone={missing.length ? "amber" : "green"}>{items.length - missing.length} of {items.length}</Chip></div>
            <div className="mt-4 h-2 overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full bg-gradient-to-r from-primary to-cyan transition-all" style={{ width: `${((items.length - missing.length) / items.length) * 100}%` }} /></div>
            <ul className="mt-4 space-y-1">
              {items.map((i) => (
                <li key={i.key}><button onClick={() => jump(i.field)} className={cn("flex w-full items-center gap-2 rounded-lg px-2 py-2 text-left text-sm hover:bg-muted", i.ok ? "text-muted-foreground" : "font-semibold")}>
                  {i.ok ? <Check className="size-4 text-success" strokeWidth={3} /> : <Circle className="size-4 text-warning" />}{i.label}</button></li>
              ))}
            </ul>
            <p className="mt-4 text-sm font-medium text-muted-foreground">Optional, but recommended</p>
            <ul className="mt-1 space-y-1">{extras.map((i) => (<li key={i.key}><button onClick={() => jump(i.field)} className="flex w-full items-center gap-2 rounded-lg px-2 py-2 text-left text-sm text-muted-foreground hover:bg-muted">{i.ok ? <Check className="size-4 text-success" strokeWidth={3} /> : <Circle className="size-4 text-muted-foreground" />}{i.label}</button></li>))}</ul>
            {issues.length > 0 && <div className="mt-4 rounded-2xl border border-border p-4" data-testid="checks">
              <p className="text-sm font-medium text-muted-foreground">Checks</p>
              <ul className="mt-2 space-y-2">{issues.map((i, k) => (
                <li key={k}><button onClick={() => i.field && jump(i.field)} className={cn("flex w-full gap-2 rounded-lg px-2 py-1 text-left text-sm leading-5 hover:bg-muted", i.level === "blocking" ? "text-destructive" : "text-warning")}><AlertCircle className="size-5 shrink-0" /><span><b>{i.level === "blocking" ? "Fix before publishing. " : "Review. "}</b><span className="text-foreground/80">{i.text}</span></span></button></li>
              ))}</ul></div>}
            <div className="mt-6 space-y-2">
              {dirty ? <div className="space-y-2"><p role="status" className="flex items-center justify-center gap-2 text-sm text-muted-foreground">{autoFail ? `Not saved yet. ${autoFail}` : "Saving…"}</p><Button className="w-full" variant="outline" disabled={locked} onClick={doSave}>Save now</Button></div> : <p role="status" className="flex h-12 items-center justify-center gap-2 text-sm text-muted-foreground"><Check className="size-4" />{savedAt ? "Saved automatically" : "All changes saved"}</p>}
              <ApprovalStatus recordId={rec.id} />
              <ApprovalAction recordId={rec.id} hidden={unchanged} disabled={locked || missing.length > 0 || stops.length > 0 || !!codeErr || dirty} />
              {!contrib && <Button variant="accent" className="w-full" disabled={locked || missing.length > 0 || stops.length > 0 || !!codeErr || (st.passport && st.passport.status === "published" && !st.reissue && !dirty)} title={missing.length ? `Missing: ${missing.map((m) => m.label).join(", ")}` : undefined}
                onClick={() => { if (dirty && !doSave()) return; setPub(true); }}><Rocket className="size-4" />{st.passport ? "Reissue passport" : "Publish"}</Button>}
              {missing.length > 0 && <p className="flex gap-2 text-xs text-muted-foreground"><AlertCircle className="size-5 shrink-0" />{stops.length > 0 ? "Publish is blocked until the checks above are fixed." : "Publish unlocks when every required item is done."}</p>}
              {st.reissue && <p className="text-xs font-medium text-warning">Public fields changed since the last version.</p>}
            </div>
          </Card>
        </aside>
      </div>
      <Modal open={leaveTo !== null} onClose={() => setLeaveTo(null)} title="Leave without saving?" description="You changed this product and have not saved yet."
        footer={<><Button variant="outline" onClick={() => setLeaveTo(null)}>Keep editing</Button><Button variant="danger" onClick={() => { const to = leaveTo!; setLeaveGuard(null); setLeaveTo(null); setTouched(false); try { sessionStorage.removeItem(draftKey); } catch { /* ignore */ } navigate(to); }}>Discard and leave</Button><Button onClick={() => { const to = leaveTo!; if (saveRef.current()) { setLeaveGuard(null); setLeaveTo(null); navigate(to); } }}>Save and leave</Button></>}><p className="text-sm text-muted-foreground">Save keeps everything you entered, including materials, artisans and the factory.</p></Modal>
      {(["designer", "artisan"] as const).map((k) => { const mine = (id: string) => (db.artisans.find((x) => x.id === id)?.kind ?? "artisan") === k; return <PersonPicker key={k} kind={k} open={people === k} onClose={() => setPeople(null)} selected={form.artisanIds.filter(mine)} onDone={(ids) => set("artisanIds", [...form.artisanIds.filter((x) => !mine(x)), ...ids])} factoryId={form.factoryId} />; })}
      <PublishDialog open={pub} onClose={() => setPub(false)} recordId={form.id} name={form.name} reissue={!!st.passport} />
      <Confirm open={arch} onClose={() => setArch(false)} title="Archive this record?" confirmLabel="Archive" danger body={<p>It disappears from the main list. Nothing is deleted and you can restore it later.</p>} onConfirm={() => { archive("records", rec.id, form.kind); navigate("/products"); }} />
    </>
  );
}

function PublishDialog({ open, onClose, recordId, name, reissue }: { open: boolean; onClose: () => void; recordId: string; name: string; reissue: boolean }) {
  const { me, db } = useWs();
  const [ack, setAck] = useState(false); const [busy, setBusy] = useState(false); const [done, setDone] = useState<string | null>(null); const [err, setErr] = useState("");
  useEffect(() => { if (open) { setAck(false); setDone(null); setErr(""); } }, [open]);
  const go = () => { setBusy(true); setErr(""); setTimeout(async () => { const r = await publish(recordId, ack); setBusy(false); if (r.ok) setDone(r.passportId!); else { setErr(r.error ?? "Publishing failed. Your live passport is unchanged."); toast.error("Publishing failed"); } }, 350); };
  return (
    <Modal open={open} onClose={onClose} title={done ? "Passport is live" : reissue ? "Reissue passport" : "Publish passport"} description={done ? undefined : name}
      footer={done ? <><Button variant="outline" onClick={() => { onClose(); navigate(`/passports/${done}`); }}>Open passport</Button><Button onClick={onClose}>Done</Button></> : <><Button variant="outline" onClick={onClose}>Cancel</Button><Button variant="accent" disabled={!ack || busy} onClick={go}>{busy ? "Publishing" : reissue ? "Reissue" : "Publish"}</Button></>}>
      {done ? (
        <div className="space-y-4 text-sm"><div className="flex items-center gap-4 rounded-2xl bg-success-soft p-4 text-success"><Check className="size-5" strokeWidth={3} /><b>Version published</b></div>
          <p className="text-muted-foreground">Public link</p><p className="mono break-all rounded-xl bg-muted px-4 py-2">{publicBase().replace(/^https?:\/\//, "")}/p/{done}</p></div>
      ) : (
        <div className="space-y-4 text-sm">
          <p className="rounded-xl bg-muted p-4 leading-6 text-muted-foreground">{db.settings.declaration || DECLARATION}</p>
          <Checkbox checked={ack} onChange={setAck} label="I have read and agree to this declaration." />
          <div className="grid grid-cols-2 gap-4"><div><p className="text-xs text-muted-foreground">Signer</p><p className="font-semibold">{me.user?.name}</p></div><div><p className="text-xs text-muted-foreground">Role</p><p className="font-semibold">{ROLE_LABEL[me.role]}</p></div></div>
          {err && <p role="alert" className="rounded-xl bg-destructive-soft px-4 py-2 font-semibold text-destructive">{err}</p>}
        </div>
      )}
    </Modal>
  );
}
void newId; void isReady;
