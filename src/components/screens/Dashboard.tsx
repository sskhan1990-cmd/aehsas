import { useState } from "react";
import { PageHeader, Card, Meter } from "../common/Bits";
import { ProductForm } from "./Products";
import { Package } from "lucide-react";
import { Button } from "../ui/button";
import { ViewKey } from "../../nav";
import { AreaSparkline } from "../common/AreaSparkline";
import { ArrowUpRight, AlertTriangle, Plus, CheckCircle2 } from "lucide-react";
import { useData } from "@/lib/data";
import { alerts as getAlerts, orgCompleteness, batchStatus, productCompleteness } from "@/lib/derive";
import { StatusBadge } from "../common/StatusBadge";
import { completenessTrend } from "@/lib/sample";

export function Dashboard({ onNavigate }: { onNavigate: (v: ViewKey) => void }) {
  const data = useData();
  const { org, products, batches, versions, audit, session } = data;
  const parts = orgCompleteness(data);
  const overall = Math.round(parts.reduce((s, p) => s + p.value, 0) / parts.length);
  const alerts = getAlerts(data);
  const published = new Set(versions.map((v) => v.batch_id)).size;

  const stats = [
    { label: "Products", value: products.length, sub: `${products.filter((p) => p.status === "published").length} published` },
    { label: "Batches", value: batches.length, sub: `${batches.filter((b) => b.visibility === "public").length} public` },
    { label: "Passports", value: published, sub: `${versions.length} versions` },
    { label: "Data completeness", value: `${overall}%`, sub: "across all record types" },
  ];

  const [adding, setAdding] = useState(false);

  if (products.length === 0) {
    return (
      <div className="space-y-6">
        <PageHeader index="5.1 · Operate & optimise" title="Dashboard" subtitle={`The health of ${org?.name}'s product-data graph at a glance.`} />
        <Card className="flex min-h-[420px] flex-col items-center justify-center gap-4 px-6 py-16 text-center">
          <div className="flex size-14 items-center justify-center rounded-full bg-secondary"><Package className="size-6 text-muted-foreground" /></div>
          <div>
            <h3 className="text-lg">No products yet</h3>
            <p className="mt-1 max-w-sm text-sm text-muted-foreground">Add your first product to start building its passport. Your stats, alerts and activity will appear here.</p>
          </div>
          <Button className="gap-2" onClick={() => setAdding(true)}><Plus className="size-4" /> Add product</Button>
        </Card>
        <Card className="p-6">
          <h3 className="text-base">Your path to a first passport</h3>
          <div className="mt-4 divide-y divide-border">
            {[
              { t: "Add your first product", to: null, done: false },
              { t: "Add suppliers and materials", to: "suppliers" as ViewKey, done: data.suppliers.length > 0 && data.materials.length > 0 },
              { t: "Upload supporting evidence", to: "evidence" as ViewKey, done: data.evidence.length > 0 },
              { t: "Create a claim", to: "claims" as ViewKey, done: data.claims.length > 0 },
              { t: "Publish a passport", to: "passports" as ViewKey, done: false },
            ].map((x) => (
              <div key={x.t} className="flex items-center gap-3 py-3 text-sm">
                <span className={`flex size-5 items-center justify-center rounded-full border ${x.done ? "border-primary bg-primary text-primary-foreground" : "border-border"}`}>{x.done && <CheckCircle2 className="size-3" />}</span>
                <span className={`flex-1 ${x.done ? "text-muted-foreground line-through" : ""}`}>{x.t}</span>
                {x.to && <button onClick={() => onNavigate(x.to!)} className="text-xs text-muted-foreground hover:text-foreground">Open</button>}
              </div>
            ))}
          </div>
        </Card>
        {adding && <ProductForm onClose={() => setAdding(false)} />}
      </div>
    );
  }

  const verb: Record<string, string> = { insert: "created", update: "updated", delete: "deleted" };
  const nameOf = (a: (typeof audit)[number]) => String((a.after as any)?.name ?? (a.after as any)?.file_name ?? (a.after as any)?.batch_code ?? (a.after as any)?.statement ?? a.entity);

  return (
    <div className="space-y-6">
      <PageHeader
        index="5.1 · Operate & optimise"
        title="Dashboard"
        subtitle={`The health of ${org?.name}'s product-data graph at a glance.`}
        actions={
          <>
            <Button variant="outline" onClick={() => onNavigate("reports")}>View reports</Button>
            <Button className="gap-2" onClick={() => onNavigate("products")}><Plus className="size-4" /> New product</Button>
          </>
        }
      />

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {stats.map((s) => (
          <Card key={s.label} className="p-5">
            <div className="text-sm text-muted-foreground">{s.label}</div>
            <div className="mt-2 font-serif text-3xl font-bold tracking-tight text-foreground">{s.value}</div>
            <div className="mt-1 text-xs text-muted-foreground">{s.sub}</div>
          </Card>
        ))}
      </div>

      <Card>
        <div className="flex items-center justify-between border-b border-border px-5 py-4">
          <h3 className="text-base">Product batches</h3>
          <div className="flex gap-2">
            <Button size="sm" variant="outline" onClick={() => onNavigate("batches")}>Add batch</Button>
            <Button size="sm" onClick={() => onNavigate("passports")}>Generate passport</Button>
          </div>
        </div>
        <div className="divide-y divide-border">
          {batches.slice(0, 6).map((b) => {
            const p = products.find((x) => x.id === b.product_id);
            const done = batchStatus(b, data) === "published";
            const ready = !done && !!p && productCompleteness(p, data) >= 75;
            return (
              <button key={b.id} onClick={() => onNavigate("batches")} className="flex w-full items-center gap-3 px-5 py-3 text-left hover:bg-secondary/40">
                <span className="font-mono text-xs">{b.batch_code}</span>
                <span className="flex-1 text-sm text-muted-foreground">{p?.name}</span>
                {done ? <StatusBadge status="published" /> : ready ? <span className="inline-flex items-center gap-1.5 rounded-full bg-[#008a05]/8 px-2.5 py-1 text-xs font-medium text-[#008a05]"><span className="size-1.5 rounded-full bg-current" />Ready</span> : <StatusBadge status="draft" />}
              </button>
            );
          })}
          {batches.length === 0 && <p className="px-5 py-8 text-center text-sm text-muted-foreground">No batches yet. Add a batch to generate its passport.</p>}
        </div>
      </Card>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="p-5 lg:col-span-2">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-base">Data completeness over time</h3>
              <p className="text-sm text-muted-foreground">Illustrative trend. History tracking is coming soon.</p>
            </div>
            <span className="rounded bg-secondary px-1.5 py-0.5 font-mono text-[10px] uppercase tracking-wider text-muted-foreground">Sample</span>
          </div>
          <div className="mt-6"><AreaSparkline data={completenessTrend} /></div>
        </Card>

        <Card className="flex flex-col p-5">
          <h3 className="text-base">Overall completeness</h3>
          <div className="relative my-4 flex flex-1 items-center justify-center">
            <div className="flex size-44 items-center justify-center rounded-full" style={{ background: `conic-gradient(#222222 0% ${overall}%, #ebebeb ${overall}% 100%)` }}>
              <div className="flex size-32 flex-col items-center justify-center rounded-full bg-card">
                <span className="font-serif text-3xl">{overall}%</span>
                <span className="text-xs text-muted-foreground">complete</span>
              </div>
            </div>
          </div>
          <div className="space-y-2.5">
            {parts.map((b) => (
              <div key={b.name}>
                <div className="mb-1 flex justify-between text-xs"><span className="text-muted-foreground">{b.name}</span><span className="font-mono">{b.value}%</span></div>
                <Meter value={b.value} />
              </div>
            ))}
          </div>
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <div className="flex items-center justify-between border-b border-border px-5 py-4">
            <h3 className="text-base">Recent activity</h3>
            <button onClick={() => onNavigate("reports")} className="text-sm text-muted-foreground hover:text-foreground">View audit log</button>
          </div>
          <div className="divide-y divide-border">
            {audit.slice(0, 5).map((a) => (
              <div key={a.id} className="flex items-center gap-3 px-5 py-3">
                <div className="flex size-8 items-center justify-center rounded-full bg-secondary font-mono text-xs">{a.user_id === session.user.id ? "You" : "···"}</div>
                <p className="flex-1 text-sm">
                  <span className="text-muted-foreground">{verb[a.action] ?? a.action}</span>{" "}
                  <span className="font-mono text-xs text-foreground">{a.entity.replace(/s$/, "")} · {nameOf(a)}</span>
                </p>
                <span className="text-xs text-muted-foreground">{new Date(a.at).toLocaleString("en-GB", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" })}</span>
              </div>
            ))}
            {audit.length === 0 && <p className="px-5 py-8 text-center text-sm text-muted-foreground">Activity appears here as your team works. The audit log is visible to owners and admins.</p>}
          </div>
        </Card>

        <Card>
          <div className="flex items-center justify-between border-b border-border px-5 py-4">
            <h3 className="text-base">Alerts & gaps</h3>
            <span className="rounded-full bg-secondary px-2 py-0.5 font-mono text-xs text-muted-foreground">{alerts.length}</span>
          </div>
          <div className="divide-y divide-border">
            {alerts.map((al) => (
              <button key={al.id} onClick={() => onNavigate(al.to)} className="flex w-full items-start gap-3 px-5 py-3.5 text-left transition-colors hover:bg-secondary/40">
                <AlertTriangle className={`mt-0.5 size-4 shrink-0 ${al.severity === "high" ? "text-destructive" : "text-accent"}`} />
                <span className="flex-1 text-sm">{al.label}</span>
                <ArrowUpRight className="size-4 shrink-0 text-muted-foreground" />
              </button>
            ))}
            {alerts.length === 0 && (
              <div className="flex items-center gap-2 px-5 py-8 text-sm text-muted-foreground"><CheckCircle2 className="size-4 text-[#008a05]" /> No gaps found.</div>
            )}
          </div>
        </Card>
      </div>
    </div>
  );
}
