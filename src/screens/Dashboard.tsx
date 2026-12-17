import { ArrowUpRight, Check, X } from "lucide-react";
import { useWs } from "./common";
import { navigate } from "@/lib/router";
import { Avatar, Button, Card, Chip, PageHeader, cn } from "@/components/ui/ui";
import { checkRecord, claimStatus, evidenceStatus, isReady, needsReissue, readinessItems, recordStatus, daysFromNow } from "@/lib/rules";
import { dismissChecklist, getSession } from "@/lib/store";

const pctOf = (n: number, d: number) => (d ? Math.round((n / d) * 100) : 100);
const ago = (iso: string) => {
  const m = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60000));
  if (m < 1) return "Just now"; if (m < 60) return `${m} min ago`; const h = Math.round(m / 60); if (h < 24) return `${h} ${h === 1 ? "hr" : "hrs"} ago`;
  const d = Math.round(h / 24); return d === 1 ? "Yesterday" : `${d} days ago`;
};

function Stat({ label, value, hint, to, tone }: { label: string; value: string | number; hint: string; to: string; tone?: "good" | "warn" | "bad" }) {
  return (
    <button onClick={() => navigate(to)} className="group rounded-2xl border border-border bg-white p-4 text-left sm:p-5 transition-colors hover:bg-muted/50">
      <p className="text-sm text-muted-foreground">{label}</p>
      <p className="tnum mt-2 text-3xl font-semibold tracking-[-0.02em]">{value}</p>
      <p className={cn("mt-1 text-sm", tone === "good" ? "text-success" : tone === "warn" ? "text-warning" : tone === "bad" ? "text-destructive" : "text-muted-foreground")}>{hint}</p>
    </button>
  );
}
const Bar = ({ label, value }: { label: string; value: number }) => (
  <div><div className="flex items-baseline justify-between text-sm"><span className="text-muted-foreground">{label}</span><span className="tnum font-medium">{value}%</span></div>
    <div className="mt-1.5 h-1 overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full bg-foreground transition-all" style={{ width: `${value}%` }} /></div></div>
);

export function Dashboard() {
  const w = useWs(); const { db, me } = w;
  const records = w.records.filter((r) => !r.archived);
  const published = w.passports.filter((p) => p.status === "published");
  const reissue = published.filter((p) => needsReissue(db, p));
  const evidence = w.evidence.filter((e) => !e.archived);
  const lapsing = evidence.filter((e) => evidenceStatus(e) !== "valid");
  const claims = w.claims.filter((c) => !c.archived);
  const mats = w.materials.filter((m) => !m.archived);
  const arts = w.artisans.filter((a) => !a.archived);
  const per = records.map((r) => { const it = readinessItems(r, { factoryCount: w.factories.length }); return { r, pct: pctOf(it.filter((i) => i.ok).length, it.length), st: recordStatus(db, r).status }; });
  const areas = [
    { label: "Products", value: pctOf(per.reduce((a, x) => a + x.pct, 0), per.length * 100) },
    { label: "Materials", value: pctOf(mats.filter((m) => m.kind && m.origin).length, mats.length) },
    { label: "Evidence", value: pctOf(evidence.filter((e) => e.file && evidenceStatus(e) === "valid").length, evidence.length) },
    { label: "Claims", value: pctOf(claims.filter((c) => claimStatus(c, db) === "backed").length, claims.length) },
    { label: "Artisan consent", value: pctOf(arts.filter((a) => a.consent === "given").length, arts.length) },
  ];
  const overall = Math.round(areas.reduce((a, x) => a + x.value, 0) / areas.length);
  const alerts: { label: string; to: string; tone: "red" | "amber" | "grey" }[] = [
    ...reissue.map((p) => ({ label: `${db.records.find((r) => r.id === p.recordId)?.name} has changes to reissue`, to: `/passports/${p.id}`, tone: "amber" as const })),
    ...records.filter((r) => checkRecord(db, r).some((i) => i.level === "blocking")).map((r) => ({ label: `${r.name} has a blocking check`, to: `/products/${r.id}`, tone: "red" as const })),
    ...lapsing.map((e) => ({ label: `${e.name} is ${evidenceStatus(e) === "expired" ? "expired" : "expiring soon"}`, to: "/evidence", tone: (evidenceStatus(e) === "expired" ? "red" : "amber") as "red" | "amber" })),
    ...claims.filter((c) => claimStatus(c, db) === "expired").map((c) => ({ label: `Claim "${c.statement}" has no valid evidence`, to: "/claims", tone: "red" as const })),
    ...per.filter((x) => x.st === "ready").map((x) => ({ label: `${x.r.name} is ready to publish`, to: `/products/${x.r.id}`, tone: "grey" as const })),
  ];
  const steps = [
    { label: "Add a factory", done: w.factories.some((f) => !f.archived), to: "/factories" },
    { label: "Add a material", done: w.materials.some((m) => !m.archived), to: "/materials" },
    { label: "Create a product", done: w.records.length > 0, to: "/products" },
    { label: "Make a product ready", done: w.records.some((r) => isReady(r)), to: "/products" },
    { label: "Publish your first passport", done: w.passports.length > 0, to: "/passports" },
  ];
  const complete = steps.every((s) => s.done) || getSession().dismissedChecklist?.[me.wsId ?? ""];
  const recent = [...w.audit].sort((a, b) => b.at.localeCompare(a.at)).slice(0, 6);
  const drafts = records.filter((r) => recordStatus(db, r).status === "draft").length;

  return (
    <div>
      <PageHeader title="Dashboard" subtitle={`${me.ws?.name}. The health of your product data at a glance.`}
        actions={<><Button variant="outline" onClick={() => navigate("/passports")}>View passports</Button><Button disabled={!w.canWrite} onClick={() => navigate("/products?new=1")}>New product</Button></>} />

      {!complete && (
        <Card className="mb-5 border-0 bg-foreground p-6 text-white">
          <div className="flex items-start justify-between gap-4"><div><p className="text-sm text-white/60">Getting started</p><h2 className="mt-1 text-xl font-semibold">Publish your first passport in five steps</h2></div>
            {w.canWrite && <button aria-label="Dismiss checklist" onClick={dismissChecklist} className="rounded-lg p-1.5 text-white/60 hover:bg-white/10 hover:text-white"><X className="size-4" /></button>}</div>
          <ul className="mt-4 flex flex-wrap gap-2">{steps.map((s) => (
            <li key={s.label}><button onClick={() => navigate(s.to)} className="inline-flex items-center gap-2 rounded-full border border-white/20 px-3.5 py-1.5 text-sm hover:bg-white/10">
              {s.done ? <Check className="size-4" /> : <span className="size-4 rounded-full border border-white/40" />}<span className={s.done ? "text-white/60 line-through" : ""}>{s.label}</span></button></li>))}</ul>
        </Card>
      )}

      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <Stat label="Products and batches" value={records.length} hint={drafts ? `${drafts} still in draft` : "All past draft"} to="/products" />
        <Stat label="Published passports" value={published.length} hint={reissue.length ? `${reissue.length} need reissue` : "All up to date"} to="/passports" tone={reissue.length ? "warn" : "good"} />
        <Stat label="Evidence documents" value={evidence.length} hint={lapsing.length ? `${lapsing.length} expiring or expired` : "All valid"} to="/evidence" tone={lapsing.length ? "bad" : "good"} />
        <Stat label="Data completeness" value={`${overall}%`} hint="Across all areas" to="/products" />
      </div>

      <div className="mt-4 grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-[1.6fr_1fr]">
        <Card className="p-6">
          <h2 className="text-base font-semibold">Passport readiness by product</h2><p className="mt-1 text-sm text-muted-foreground">Higher readiness unlocks publishing.</p>
          <div className="mt-5 space-y-4">
            {per.length === 0 && <p className="py-10 text-center text-sm text-muted-foreground">No products yet.</p>}
            {[...per].sort((a, b) => b.pct - a.pct).slice(0, 7).map(({ r, pct }) => (
              <button key={r.id} onClick={() => navigate(`/products/${r.id}`)} className="block w-full text-left"><div className="flex items-baseline justify-between text-sm"><span className="font-medium">{r.name} <span className="mono ml-1 text-xs text-muted-foreground">{r.code}</span></span><span className="tnum">{pct}%</span></div>
                <div className="mt-1.5 h-1 overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full bg-foreground" style={{ width: `${pct}%` }} /></div></button>))}
          </div>
        </Card>
        <Card className="p-6">
          <h2 className="text-base font-semibold">Overall completeness</h2>
          <div className="py-6 text-center"><p className="tnum text-3xl font-semibold tracking-[-0.02em]">{overall}%</p><p className="mt-1 text-sm text-muted-foreground">complete</p></div>
          <div className="space-y-4">{areas.map((a) => <Bar key={a.label} {...a} />)}</div>
        </Card>
      </div>

      <div className="mt-4 grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-[1.6fr_1fr]">
        <Card className="overflow-hidden">
          <div className="flex items-center justify-between px-6 py-5"><h2 className="text-base font-semibold">Recent activity</h2>{["owner", "admin"].includes(me.role) && <button onClick={() => navigate("/settings?tab=audit")} className="text-sm text-muted-foreground hover:text-foreground">View audit log</button>}</div>
          <ol className="divide-y divide-border border-t border-border">
            {recent.length === 0 && <li className="px-6 py-10 text-center text-sm text-muted-foreground">No activity yet.</li>}
            {recent.map((a) => (<li key={a.id} className="flex items-center gap-4 px-6 py-4"><Avatar name={a.actor} size={36} /><p className="min-w-0 flex-1 truncate text-sm"><span className="font-medium">{a.actor}</span> <span className="text-muted-foreground">{a.action.toLowerCase()}</span>{a.detail ? <span className="ml-1 font-medium">{a.detail}</span> : null}</p><span className="shrink-0 text-sm text-muted-foreground">{ago(a.at)}</span></li>))}
          </ol>
        </Card>
        <Card className="overflow-hidden">
          <div className="flex items-center justify-between px-6 py-5"><h2 className="text-base font-semibold">Alerts and gaps</h2><Chip tone={alerts.some((a) => a.tone === "red") ? "red" : alerts.length ? "amber" : "green"}>{alerts.length}</Chip></div>
          <ul className="divide-y divide-border border-t border-border">
            {alerts.length === 0 && <li className="px-6 py-10 text-center text-sm text-muted-foreground">Nothing needs your attention.</li>}
            {alerts.slice(0, 7).map((a, i) => (<li key={i}><button onClick={() => navigate(a.to)} className="flex w-full items-start gap-3 px-6 py-4 text-left text-sm hover:bg-muted/50"><span aria-hidden className={cn("mt-2 size-2 shrink-0 rounded-full", a.tone === "red" ? "bg-destructive" : a.tone === "amber" ? "bg-warning" : "bg-muted-foreground/50")} /><span className="flex-1">{a.label}</span><ArrowUpRight className="mt-0.5 size-4 shrink-0 text-muted-foreground" /></button></li>))}
          </ul>
        </Card>
      </div>
      <p className="mt-6 text-center text-xs text-muted-foreground">Trial days left {me.ws?.state === "trial" ? Math.max(0, daysFromNow(me.ws.trialEnds)) : "not applicable"}. Data is declared by you. AEhsas does not verify it.</p>
    </div>
  );
}
