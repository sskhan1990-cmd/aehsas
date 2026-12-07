import { useState } from "react";
import { PageHeader, Meter, SampleNotice } from "../common/Bits";
import { DataTable } from "../common/DataTable";
import { StatusBadge } from "../common/StatusBadge";
import { StatusSelect } from "../common/StatusSelect";
import { FormModal } from "../common/Modal";
import { viewMeta, ViewKey } from "../../nav";
import { useData } from "@/lib/data";
import { fmtDate, productCompleteness, shortId, batchStatus } from "@/lib/derive";
import { clean } from "@/lib/forms";
import { artisans, processes } from "@/lib/sample";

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
  const { batches, products, canEdit, save } = data;
  const [adding, setAdding] = useState(false);
  return (
    <div className="space-y-6">
      <Header view="batches" />
      <DataTable
        rows={batches}
        search={(b) => `${b.batch_code} ${products.find((p) => p.id === b.product_id)?.name}`}
        createLabel="New batch"
        onCreate={canEdit && products.length ? () => setAdding(true) : undefined}
        searchPlaceholder="Search batches…"
        onRowClick={() => onNavigate("passports")}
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
          ]}
          onSubmit={async (v) => !!(await save("batches", clean(v, ["quantity"])))}
        />
      )}
    </div>
  );
}

export function ArtisansScreen() {
  return (
    <div className="space-y-6">
      <Header view="artisans" />
      <SampleNotice>Maker attribution is part of the design but is not yet built. The names below are examples.</SampleNotice>
      <div className="rounded-lg border border-accent/30 bg-accent/8 px-5 py-4 text-sm">
        <span className="text-foreground">Consent-based attribution.</span>{" "}
        <span className="text-muted-foreground">Makers appear on public passports only where they have explicitly granted consent. Attribution is always optional.</span>
      </div>
      <DataTable
        rows={artisans}
        search={(a) => `${a.name} ${a.role} ${a.facility}`}
        searchPlaceholder="Search artisans & makers…"
        columns={[
          { header: "Maker", cell: (a) => (<div className="flex items-center gap-3"><div className="flex size-8 items-center justify-center rounded-full bg-secondary font-mono text-xs">{a.name.split(" ").map((n) => n[0]).join("")}</div><div><div>{a.name}</div><Mono>{a.id}</Mono></div></div>) },
          { header: "Role", cell: (a) => <span className="text-muted-foreground">{a.role}</span> },
          { header: "Facility", cell: (a) => a.facility },
          { header: "Products", cell: (a) => <Mono>{a.products}</Mono> },
          { header: "Consent", cell: (a) => <StatusBadge status={a.consent} /> },
        ]}
      />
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
