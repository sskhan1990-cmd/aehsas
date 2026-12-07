import { useState } from "react";
import { PageHeader, Meter, SampleNotice } from "../common/Bits";
import { DataTable } from "../common/DataTable";
import { StatusBadge } from "../common/StatusBadge";
import { StatusSelect } from "../common/StatusSelect";
import { FormModal } from "../common/Modal";
import { viewMeta, ViewKey } from "../../nav";
import { useData } from "@/lib/data";
import { toast } from "sonner";
import { X } from "lucide-react";
import { Button } from "../ui/button";
import { supabase } from "@/lib/supabase";
import { currentConsent, fmtDate, productCompleteness, shortId, batchStatus } from "@/lib/derive";
import { clean } from "@/lib/forms";
import { processes } from "@/lib/sample";

const Mono = ({ children }: { children: any }) => <span className="font-mono text-xs text-muted-foreground">{children}</span>;

function Header({ view }: { view: ViewKey }) {
  const m = viewMeta[view];
  return <PageHeader index={m.index} title={m.title} subtitle={m.subtitle} />;
}

const statusOpts = ["pending", "review", "verified", "expired"];

export function ComponentForm({ productId, onClose }: { productId?: string; onClose: () => void }) {
  const { products, materials, suppliers, save } = useData();
  const none = [{ value: "", label: "None yet" }];
  return (
    <FormModal
      title="Add component"
      onClose={onClose}
      submitLabel="Add component"
      initial={productId ? { product_id: productId } : {}}
      fields={[
        { name: "product_id", label: "Product", type: "select", required: true, options: products.map((p) => ({ value: p.id, label: p.name })) },
        { name: "name", label: "Component name", required: true, placeholder: "e.g. Seat frame" },
        { name: "material_id", label: "Material", type: "select", options: [...none, ...materials.map((m) => ({ value: m.id, label: m.name }))] },
        { name: "supplier_id", label: "Supplier", type: "select", options: [...none, ...suppliers.map((s) => ({ value: s.id, label: s.name }))] },
        { name: "quantity", label: "Quantity", type: "number" },
        { name: "unit", label: "Unit", placeholder: "units, m², kg…" },
      ]}
      onSubmit={async (v) => !!(await save("components", clean(v, ["quantity"])))}
    />
  );
}

export function ComponentsScreen() {
  const { components, products, materials, suppliers, canEdit } = useData();
  const [adding, setAdding] = useState(false);
  return (
    <div className="space-y-6">
      <Header view="components" />
      <DataTable
        rows={components}
        search={(c) => `${c.name} ${products.find((p) => p.id === c.product_id)?.name} ${materials.find((m) => m.id === c.material_id)?.name} ${suppliers.find((s) => s.id === c.supplier_id)?.name}`}
        createLabel="Add component"
        onCreate={canEdit && products.length ? () => setAdding(true) : undefined}
        searchPlaceholder="Search components…"
        emptyTitle="No components yet."
        emptyHint={products.length ? "Add the parts each product is made from." : "Create a product first."}
        columns={[
          { header: "Component", cell: (c) => <div><div>{c.name}</div><Mono>{shortId("CMP", c.id)}</Mono></div> },
          { header: "Product", cell: (c) => <span className="text-muted-foreground">{products.find((p) => p.id === c.product_id)?.name}</span> },
          { header: "Material", cell: (c) => materials.find((m) => m.id === c.material_id)?.name ?? "—" },
          { header: "Supplier", cell: (c) => <span className="text-muted-foreground">{suppliers.find((s) => s.id === c.supplier_id)?.name ?? "—"}</span> },
          { header: "Qty", cell: (c) => <Mono>{c.quantity ?? "—"} {c.unit}</Mono> },
        ]}
      />
      {adding && <ComponentForm onClose={() => setAdding(false)} />}
    </div>
  );
}

export function MaterialsScreen() {
  const { materials, canEdit, save } = useData();
  const [adding, setAdding] = useState(false);
  return (
    <div className="space-y-6">
      <Header view="materials" />
      <DataTable
        rows={materials}
        search={(m) => `${m.name} ${m.type} ${m.origin} ${m.standard}`}
        createLabel="Add material"
        onCreate={canEdit ? () => setAdding(true) : undefined}
        searchPlaceholder="Search materials…"
        emptyTitle="No materials yet."
        columns={[
          { header: "Material", cell: (m) => <div><div>{m.name}</div><Mono>{shortId("MAT", m.id)}</Mono></div> },
          { header: "Type", cell: (m) => <span className="text-muted-foreground">{m.type}</span> },
          { header: "Standard", cell: (m) => <Mono>{m.standard ?? "—"}</Mono> },
          { header: "Origin", cell: (m) => m.origin ?? "—" },
          { header: "Status", cell: (m) => <StatusSelect table="materials" id={m.id} value={m.status} options={statusOpts} /> },
        ]}
      />
      {adding && (
        <FormModal
          title="Add material" onClose={() => setAdding(false)} submitLabel="Add material"
          fields={[
            { name: "name", label: "Name", required: true },
            { name: "type", label: "Type", type: "select", options: ["Timber", "Textile", "Foam", "Metal", "Leather", "Glass", "Other"].map((x) => ({ value: x, label: x })) },
            { name: "standard", label: "Standard or certificate", placeholder: "e.g. FSC-C012345" },
            { name: "origin", label: "Country of origin" },
          ]}
          onSubmit={async (v) => !!(await save("materials", clean(v)))}
        />
      )}
    </div>
  );
}

export function SuppliersScreen() {
  const { suppliers, evidence, canEdit, save } = useData();
  const [adding, setAdding] = useState(false);
  return (
    <div className="space-y-6">
      <Header view="suppliers" />
      <DataTable
        rows={suppliers}
        search={(s) => `${s.name} ${s.country} ${s.type} ${s.tier}`}
        createLabel="Add supplier"
        onCreate={canEdit ? () => setAdding(true) : undefined}
        searchPlaceholder="Search suppliers & facilities…"
        emptyTitle="No suppliers yet."
        columns={[
          { header: "Supplier / facility", cell: (s) => <div><div>{s.name}</div><Mono>{shortId("SUP", s.id)} · {s.tier}</Mono></div> },
          { header: "Type", cell: (s) => <span className="text-muted-foreground">{s.type}</span> },
          { header: "Country", cell: (s) => s.country ?? "—" },
          { header: "Documents", cell: (s) => <Mono>{evidence.filter((e) => e.supplier_id === s.id).length} files</Mono> },
          { header: "Status", cell: (s) => <StatusSelect table="suppliers" id={s.id} value={s.status} options={statusOpts.filter((x) => x !== "expired")} /> },
        ]}
      />
      {adding && (
        <FormModal
          title="Add supplier or facility" onClose={() => setAdding(false)} submitLabel="Add supplier"
          fields={[
            { name: "name", label: "Name", required: true },
            { name: "type", label: "Type", type: "select", options: ["Raw material", "Textile", "Foam", "Components", "Facility", "Other"].map((x) => ({ value: x, label: x })) },
            { name: "tier", label: "Tier", type: "select", options: ["Own", "Tier 1", "Tier 2", "Tier 3"].map((x) => ({ value: x, label: x })) },
            { name: "country", label: "Country" },
          ]}
          onSubmit={async (v) => !!(await save("suppliers", clean(v)))}
        />
      )}
    </div>
  );
}

export function BatchesScreen({ onNavigate }: { onNavigate: (v: ViewKey) => void }) {
  const data = useData();
  const { batches, products, suppliers, canEdit, save } = data;
  const [adding, setAdding] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null);
  return (
    <div className="space-y-6">
      <Header view="batches" />
      <DataTable
        rows={batches}
        search={(b) => `${b.batch_code} ${products.find((p) => p.id === b.product_id)?.name}`}
        createLabel="New batch"
        onCreate={canEdit && products.length ? () => setAdding(true) : undefined}
        searchPlaceholder="Search batches…"
        onRowClick={(b) => setOpenId(b.id)}
        emptyTitle="No batches yet."
        emptyHint={products.length ? "A batch is one production run. Each batch gets its own passport and QR code." : "Create a product first."}
        columns={[
          { header: "Batch ID", cell: (b) => <span className="font-mono text-xs">{b.batch_code}</span> },
          { header: "Product", cell: (b) => products.find((p) => p.id === b.product_id)?.name },
          { header: "Qty", cell: (b) => <Mono>{b.quantity ?? "—"}</Mono> },
          { header: "Mfg date", cell: (b) => <span className="text-muted-foreground">{fmtDate(b.manufactured_on)}</span> },
          {
            header: "Completeness",
            cell: (b) => {
              const p = products.find((x) => x.id === b.product_id);
              const pct = p ? productCompleteness(p, data) : 0;
              return <div className="flex items-center gap-2"><div className="w-20"><Meter value={pct} /></div><span className="font-mono text-xs">{pct}%</span></div>;
            },
          },
          { header: "Visibility", cell: (b) => <Mono>{b.visibility[0].toUpperCase() + b.visibility.slice(1)}</Mono> },
          { header: "Status", cell: (b) => <StatusBadge status={batchStatus(b, data)} /> },
        ]}
      />
      {adding && (
        <FormModal
          title="New batch" onClose={() => setAdding(false)} submitLabel="Create batch"
          initial={{ batch_code: `AHS-${new Date().getFullYear()}-${String(batches.length + 1).padStart(5, "0")}` }}
          fields={[
            { name: "product_id", label: "Product", type: "select", required: true, options: products.map((p) => ({ value: p.id, label: p.name })) },
            { name: "batch_code", label: "Batch ID", required: true },
            { name: "quantity", label: "Quantity", type: "number", required: true },
            { name: "manufactured_on", label: "Manufacture date", type: "date" },
            { name: "factory_id", label: "Factory", type: "select", options: [{ value: "", label: "None yet" }, ...suppliers.map((s) => ({ value: s.id, label: s.name }))] },
            { name: "country_of_production", label: "Country of production" },
            { name: "composition", label: "Raw material composition", type: "textarea", placeholder: "For example 70% solid ash, 30% recycled steel" },
          ]}
          onSubmit={async (v) => !!(await save("batches", clean(v, ["quantity"])))}
        />
      )}
      {openId && batches.find((b) => b.id === openId) && <BatchDrawer batchId={openId} onClose={() => setOpenId(null)} onNavigate={onNavigate} />}
    </div>
  );
}

export function ProcessesScreen() {
  return (
    <div className="space-y-6">
      <Header view="processes" />
      <SampleNotice>Process records are not yet built. The rows below are examples.</SampleNotice>
      <DataTable
        rows={processes}
        search={(p) => `${p.name} ${p.type} ${p.facility}`}
        searchPlaceholder="Search processes…"
        columns={[
          { header: "Process", cell: (p) => <div><div>{p.name}</div><Mono>{p.id}</Mono></div> },
          { header: "Type", cell: (p) => <span className="text-muted-foreground">{p.type}</span> },
          { header: "Facility", cell: (p) => p.facility },
          { header: "Used in", cell: (p) => <Mono>{p.usedIn} products</Mono> },
        ]}
      />
    </div>
  );
}

function BatchDrawer({ batchId, onClose, onNavigate }: { batchId: string; onClose: () => void; onNavigate: (v: ViewKey) => void }) {
  const data = useData();
  const { batches, products, suppliers, artisans, batchArtisans, versions, org, canEdit, reload, save } = data;
  const b = batches.find((x) => x.id === batchId)!;
  const product = products.find((p) => p.id === b.product_id);
  const tagged = new Set(batchArtisans.filter((x) => x.batch_id === b.id).map((x) => x.artisan_id));
  const published = versions.filter((v) => v.batch_id === b.id).length;

  async function toggle(artisanId: string) {
    if (!org) return;
    const { error } = tagged.has(artisanId)
      ? await supabase.from("batch_artisans").delete().eq("batch_id", b.id).eq("artisan_id", artisanId)
      : await supabase.from("batch_artisans").insert({ org_id: org.id, batch_id: b.id, artisan_id: artisanId });
    if (error) toast.error(error.message); else reload();
  }

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-foreground/20 backdrop-blur-sm" onClick={onClose}>
      <div className="h-full w-full max-w-md overflow-y-auto bg-card shadow-xl" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between border-b border-border px-6 py-4">
          <h3 className="font-mono text-sm">{b.batch_code}</h3>
          <button onClick={onClose} aria-label="Close" className="text-muted-foreground hover:text-foreground"><X className="size-4" /></button>
        </div>
        <div className="space-y-6 p-6 text-sm">
          <div className="grid grid-cols-2 gap-4">
            <D l="Product" v={product?.name} /><D l="Status" v={<StatusBadge status={batchStatus(b, data)} />} />
            <D l="Quantity" v={b.quantity ?? "—"} /><D l="Manufactured" v={fmtDate(b.manufactured_on)} />
            <D l="Factory" v={suppliers.find((s) => s.id === b.factory_id)?.name ?? "—"} /><D l="Country of production" v={b.country_of_production ?? "—"} />
          </div>
          <D l="Raw material composition" v={b.composition ?? "—"} />
          <section className="space-y-2">
            <h4 className="text-sm font-medium">Artisans on this batch</h4>
            <p className="text-xs text-muted-foreground">Only those with granted consent appear on the public passport.</p>
            {artisans.map((a) => {
              const c = currentConsent(a.id, data);
              return (
                <label key={a.id} className="flex items-center gap-3 rounded-md border border-border px-3 py-2">
                  <input type="checkbox" disabled={!canEdit} checked={tagged.has(a.id)} onChange={() => toggle(a.id)} />
                  <span className="flex-1">{a.name}<span className="ml-2 text-xs text-muted-foreground">{a.role}</span></span>
                  <StatusBadge status={c?.status ?? "none"} />
                </label>
              );
            })}
            {artisans.length === 0 && <p className="text-xs text-muted-foreground">No artisans yet. Add them under Artisans / Makers.</p>}
          </section>
          <div className="flex items-center justify-between rounded-lg border border-border px-4 py-3">
            <span>{published ? `Passport published (${published} version${published > 1 ? "s" : ""})` : "Passport not published yet"}</span>
            <Button size="sm" onClick={() => onNavigate("passports")}>Open passport</Button>
          </div>
          {canEdit && <Button variant="outline" size="sm" onClick={() => save("batches", { visibility: b.visibility === "public" ? "private" : "public" }, b.id)}>Make {b.visibility === "public" ? "private" : "public"}</Button>}
        </div>
      </div>
    </div>
  );
}
const D = ({ l, v }: { l: string; v: any }) => <div><div className="mb-1 text-xs font-medium text-muted-foreground">{l}</div><div>{v}</div></div>;
