import { useState } from "react";
import { PageHeader, Card, Meter, Empty } from "../common/Bits";
import { StatusBadge } from "../common/StatusBadge";
import { Img } from "../common/Img";
import { Button } from "../ui/button";
import { FormModal } from "../common/Modal";
import { ViewKey } from "../../nav";
import { Plus, Search, LayoutGrid, List, ChevronRight, ArrowLeft, QrCode, FileCheck2, Component as CompIcon } from "lucide-react";
import { useData } from "@/lib/data";
import { claimIsBacked, productCompleteness, shortId } from "@/lib/derive";
import { clean } from "@/lib/forms";
import type { Product } from "@/lib/types";
import { ComponentForm } from "./EntityScreens";

const categories = ["Seating", "Tables", "Storage", "Lighting", "Beds", "Other"];

const declaredFields: { name: string; label: string; type?: "textarea" }[] = [
  { name: "c_marking", label: "Compliance marking (for example CE or UKCA)" },
  { name: "substances_of_concern", label: "Substances of concern", type: "textarea" },
  { name: "carbon_footprint", label: "Carbon footprint (with unit and method)" },
  { name: "energy_efficiency", label: "Energy efficiency" },
  { name: "resource_use", label: "Resource use" },
  { name: "usage", label: "Installation and usage instructions", type: "textarea" },
  { name: "repair", label: "Repair guidance", type: "textarea" },
  { name: "care", label: "Care instructions", type: "textarea" },
  { name: "end_of_life", label: "End of life: reuse, recycle or disposal", type: "textarea" },
  { name: "declaration", label: "Declaration by your organisation", type: "textarea" },
];

export function ProductForm({ product, onClose }: { product?: Product; onClose: () => void }) {
  const { products, save } = useData();
  const attrs = product?.attributes ?? {};
  return (
    <FormModal
      title={product ? "Edit product" : "New product"}
      onClose={onClose}
      submitLabel={product ? "Save changes" : "Create product"}
      initial={product ? { code: product.code, name: product.name, category: product.category ?? "", description: product.description ?? "", image_path: product.image_path ?? "", ...Object.fromEntries(declaredFields.map((f) => [f.name, attrs[f.name] ?? ""])) } : { code: `PRD-${String(products.length + 1).padStart(4, "0")}` }}
      fields={[
        { name: "code", label: "Product code", required: true },
        { name: "name", label: "Name", required: true },
        { name: "category", label: "Category", type: "select", options: categories.map((c) => ({ value: c, label: c })) },
        { name: "description", label: "Description", type: "textarea" },
        { name: "image_path", label: "Image URL (optional)", type: "url", placeholder: "https://…" },
        ...declaredFields.map((f) => ({ ...f, label: `${f.label} (optional, shown publicly)` })),
      ]}
      onSubmit={async (v) => {
        const { code, name, category, description, image_path } = clean(v);
        const attributes = Object.fromEntries(declaredFields.map((f) => [f.name, (v[f.name] ?? "").trim()]).filter(([, x]) => x));
        return !!(await save("products", { code, name, category, description, image_path, attributes: { ...(product?.attributes ?? {}), ...Object.fromEntries(declaredFields.map((f) => [f.name, ""])), ...attributes } }, product?.id));
      }}
    />
  );
}

export function Products({ onNavigate }: { onNavigate: (v: ViewKey) => void }) {
  const data = useData();
  const { products, canEdit } = data;
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [view, setView] = useState<"grid" | "list">("grid");
  const [query, setQuery] = useState("");
  const [creating, setCreating] = useState(false);

  const selected = products.find((p) => p.id === selectedId);
  if (selected) return <ProductDetail product={selected} onBack={() => setSelectedId(null)} onNavigate={onNavigate} />;

  const filtered = products.filter((p) => p.name.toLowerCase().includes(query.toLowerCase()));

  return (
    <div className="space-y-6">
      <PageHeader
        index="2.1 · Product data"
        title="Products"
        subtitle="Every product modelled as a node in the trust graph."
        actions={canEdit && <Button className="gap-2" onClick={() => setCreating(true)}><Plus className="size-4" /> New product</Button>}
      />

      <div className="flex flex-wrap items-center gap-3">
        <div className="relative min-w-56 flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search products…" className="h-9 w-full rounded-md border border-border bg-card pl-9 pr-3 text-sm outline-none focus:border-ring" />
        </div>
        <div className="flex rounded-md border border-border bg-card p-0.5">
          <button aria-label="Grid view" onClick={() => setView("grid")} className={`flex size-8 items-center justify-center rounded ${view === "grid" ? "bg-secondary" : "text-muted-foreground"}`}><LayoutGrid className="size-4" /></button>
          <button aria-label="List view" onClick={() => setView("list")} className={`flex size-8 items-center justify-center rounded ${view === "list" ? "bg-secondary" : "text-muted-foreground"}`}><List className="size-4" /></button>
        </div>
      </div>

      {products.length === 0 ? (
        <Card><Empty title="No products yet." hint="Add your first product to start building its passport.">{canEdit && <Button size="sm" onClick={() => setCreating(true)}>New product</Button>}</Empty></Card>
      ) : view === "grid" ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((p) => {
            const pct = productCompleteness(p, data);
            return (
              <button key={p.id} onClick={() => setSelectedId(p.id)} className="group overflow-hidden rounded-xl border border-border bg-card text-left transition-all hover:shadow-[0_6px_20px_rgba(0,0,0,0.08)]">
                <div className="aspect-[4/3] overflow-hidden bg-secondary">
                  <Img src={p.image_path} alt={p.name} className="size-full object-cover transition-transform duration-500 group-hover:scale-105" />
                </div>
                <div className="p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="text-base leading-tight">{p.name}</h3>
                      <p className="mt-0.5 font-mono text-xs text-muted-foreground">{p.code} · {p.category}</p>
                    </div>
                    <StatusBadge status={p.status} />
                  </div>
                  <div className="mt-4">
                    <div className="mb-1 flex justify-between text-xs"><span className="text-muted-foreground">Passport readiness</span><span className="font-mono">{pct}%</span></div>
                    <Meter value={pct} />
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      ) : (
        <Card className="overflow-hidden">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border text-left text-xs font-medium text-muted-foreground">
                <th className="px-5 py-3 font-medium">Product</th><th className="px-5 py-3 font-medium">Category</th><th className="px-5 py-3 font-medium">Components</th>
                <th className="px-5 py-3 font-medium">Readiness</th><th className="px-5 py-3 font-medium">Status</th><th className="px-5 py-3" />
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {filtered.map((p) => {
                const pct = productCompleteness(p, data);
                return (
                  <tr key={p.id} onClick={() => setSelectedId(p.id)} className="cursor-pointer transition-colors hover:bg-secondary/40">
                    <td className="px-5 py-3">
                      <div className="flex items-center gap-3">
                        <div className="size-9 shrink-0 overflow-hidden rounded-md bg-secondary"><Img src={p.image_path} alt={p.name} className="size-full object-cover" /></div>
                        <div><div>{p.name}</div><div className="font-mono text-xs text-muted-foreground">{p.code}</div></div>
                      </div>
                    </td>
                    <td className="px-5 py-3 text-muted-foreground">{p.category}</td>
                    <td className="px-5 py-3 font-mono text-xs">{data.components.filter((c) => c.product_id === p.id).length}</td>
                    <td className="px-5 py-3"><div className="flex items-center gap-2"><div className="w-20"><Meter value={pct} /></div><span className="font-mono text-xs">{pct}%</span></div></td>
                    <td className="px-5 py-3"><StatusBadge status={p.status} /></td>
                    <td className="px-5 py-3 text-right"><ChevronRight className="size-4 text-muted-foreground" /></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </Card>
      )}
      {creating && <ProductForm onClose={() => setCreating(false)} />}
    </div>
  );
}

function ProductDetail({ product, onBack, onNavigate }: { product: Product; onBack: () => void; onNavigate: (v: ViewKey) => void }) {
  const data = useData();
  const { components, materials, suppliers, claims, evidence, claimEvidence, batches, canEdit } = data;
  const bom = components.filter((c) => c.product_id === product.id);
  const productClaims = claims.filter((c) => c.product_id === product.id || c.product_id === null);
  const linkedEvidence = evidence.filter((e) => claimEvidence.some((ce) => ce.evidence_id === e.id && productClaims.some((c) => c.id === ce.claim_id)));
  const pct = productCompleteness(product, data);
  const tabs = ["Overview", "Bill of materials", "Claims", "Evidence", "Passport"];
  const [tab, setTab] = useState(tabs[0]);
  const [editing, setEditing] = useState(false);
  const [adding, setAdding] = useState(false);

  const actions: string[] = [];
  if (bom.length === 0) actions.push("Add components to the bill of materials");
  if (bom.some((c) => !c.material_id || !c.supplier_id)) actions.push("Link every component to a material and supplier");
  if (!productClaims.some((c) => claimIsBacked(c, data))) actions.push("Add a claim backed by verified, in-date evidence");
  if (!batches.some((b) => b.product_id === product.id)) actions.push("Create a batch to publish a passport");

  return (
    <div className="space-y-6">
      <button onClick={onBack} className="flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"><ArrowLeft className="size-4" /> Back to products</button>

      <div className="flex flex-col gap-5 sm:flex-row sm:items-start">
        <div className="size-28 shrink-0 overflow-hidden rounded-lg border border-border bg-secondary"><Img src={product.image_path} alt={product.name} className="size-full object-cover" /></div>
        <div className="flex-1">
          <div className="mb-1 font-mono text-xs uppercase tracking-[0.16em] text-muted-foreground">{product.code} · {product.category}</div>
          <h1 className="text-[1.75rem] leading-tight">{product.name}</h1>
          <p className="mt-1.5 max-w-xl text-sm text-muted-foreground">{product.description}</p>
          <div className="mt-3 flex items-center gap-3"><StatusBadge status={product.status} /></div>
        </div>
        <div className="flex gap-2">
          {canEdit && <Button variant="outline" onClick={() => setEditing(true)}>Edit</Button>}
          <Button className="gap-2" onClick={() => onNavigate("passports")}><QrCode className="size-4" /> Passport</Button>
        </div>
      </div>

      <Card className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center">
        <div className="flex-1">
          <div className="mb-1 flex items-center justify-between"><h3 className="text-base">Passport readiness</h3><span className="font-mono text-sm">{pct}%</span></div>
          <Meter value={pct} />
        </div>
        <div className="flex gap-6 text-sm">
          <Stat icon={CompIcon} label="Components" value={bom.length} />
          <Stat icon={FileCheck2} label="Claims" value={productClaims.length} />
          <Stat icon={QrCode} label="Batches" value={batches.filter((b) => b.product_id === product.id).length} />
        </div>
      </Card>

      <div className="flex gap-1 overflow-x-auto border-b border-border">
        {tabs.map((t) => (
          <button key={t} onClick={() => setTab(t)} className={`relative whitespace-nowrap px-3.5 py-2.5 text-sm transition-colors ${tab === t ? "text-foreground" : "text-muted-foreground hover:text-foreground"}`}>
            {t}{tab === t && <span className="absolute inset-x-2 -bottom-px h-0.5 rounded-full bg-primary" />}
          </button>
        ))}
      </div>

      {tab === "Bill of materials" && (
        <Card className="overflow-hidden">
          <div className="flex items-center justify-between border-b border-border px-5 py-3">
            <h3 className="text-base">Bill of materials</h3>
            {canEdit && <Button size="sm" className="gap-1.5" onClick={() => setAdding(true)}><Plus className="size-3.5" /> Add component</Button>}
          </div>
          <table className="w-full text-sm">
            <thead><tr className="border-b border-border text-left text-xs font-medium text-muted-foreground"><th className="px-5 py-3 font-medium">Component</th><th className="px-5 py-3 font-medium">Material</th><th className="px-5 py-3 font-medium">Supplier</th><th className="px-5 py-3 font-medium">Quantity</th></tr></thead>
            <tbody className="divide-y divide-border">
              {bom.map((c) => (
                <tr key={c.id} className="hover:bg-secondary/40">
                  <td className="px-5 py-3">{c.name}</td>
                  <td className="px-5 py-3 text-muted-foreground">{materials.find((m) => m.id === c.material_id)?.name ?? "—"}</td>
                  <td className="px-5 py-3 text-muted-foreground">{suppliers.find((s) => s.id === c.supplier_id)?.name ?? "—"}</td>
                  <td className="px-5 py-3 font-mono text-xs">{c.quantity ?? "—"} {c.unit}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {bom.length === 0 && <Empty title="No components yet." />}
        </Card>
      )}

      {tab === "Claims" && (
        <div className="space-y-3">
          {productClaims.map((c) => (
            <Card key={c.id} className="flex items-center gap-4 p-4">
              <div className="flex-1">
                <p className="text-sm">{c.statement}</p>
                <p className="mt-1 font-mono text-xs text-muted-foreground">{shortId("CLM", c.id)} · {c.type} · {claimEvidence.filter((x) => x.claim_id === c.id).length} evidence linked</p>
              </div>
              <StatusBadge status={claimIsBacked(c, data) ? "verified" : c.status === "verified" ? "pending" : c.status} />
            </Card>
          ))}
          {productClaims.length === 0 && <Card><Empty title="No claims for this product." /></Card>}
        </div>
      )}

      {tab === "Evidence" && (
        <div className="space-y-3">
          {linkedEvidence.map((e) => (
            <Card key={e.id} className="flex items-center gap-4 p-4">
              <div className="flex-1"><p className="text-sm">{e.file_name}</p><p className="mt-1 font-mono text-xs text-muted-foreground">{e.type} · expires {e.expires_on ?? "never"}</p></div>
              <StatusBadge status={e.status} />
            </Card>
          ))}
          {linkedEvidence.length === 0 && <Card><Empty title="No evidence linked to this product's claims." /></Card>}
        </div>
      )}

      {tab === "Passport" && (
        <Card className="p-5">
          <h3 className="text-base">Passports</h3>
          <p className="mt-1 text-sm text-muted-foreground">Passports are published per production batch.</p>
          <Button className="mt-4" variant="outline" onClick={() => onNavigate("passports")}>Go to passports</Button>
        </Card>
      )}

      {tab === "Overview" && (
        <div className="grid gap-4 lg:grid-cols-3">
          <Card className="p-5 lg:col-span-2">
            <h3 className="text-base">Product-data graph</h3>
            <p className="mt-1 text-sm text-muted-foreground">How this product connects across the governed record.</p>
            <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
              {[
                { l: "Components", v: bom.length },
                { l: "Materials", v: new Set(bom.map((b) => b.material_id).filter(Boolean)).size },
                { l: "Suppliers", v: new Set(bom.map((b) => b.supplier_id).filter(Boolean)).size },
                { l: "Claims", v: productClaims.length },
              ].map((x) => (
                <div key={x.l} className="rounded-lg border border-border bg-background p-4 text-center">
                  <div className="font-serif text-2xl">{x.v}</div><div className="mt-0.5 text-xs text-muted-foreground">{x.l}</div>
                </div>
              ))}
            </div>
          </Card>
          <Card className="p-5">
            <h3 className="text-base">Next actions</h3>
            <div className="mt-3 space-y-2.5 text-sm">
              {actions.map((a) => (<div key={a} className="flex items-start gap-2.5"><span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-accent" /><span>{a}</span></div>))}
              {actions.length === 0 && <p className="text-muted-foreground">Nothing outstanding.</p>}
            </div>
          </Card>
        </div>
      )}

      {editing && <ProductForm product={product} onClose={() => setEditing(false)} />}
      {adding && <ComponentForm productId={product.id} onClose={() => setAdding(false)} />}
    </div>
  );
}

function Stat({ icon: Icon, label, value }: { icon: any; label: string; value: number }) {
  return (
    <div className="flex items-center gap-2.5">
      <Icon className="size-5 text-muted-foreground" />
      <div><div className="font-serif text-lg leading-none">{value}</div><div className="text-xs text-muted-foreground">{label}</div></div>
    </div>
  );
}
