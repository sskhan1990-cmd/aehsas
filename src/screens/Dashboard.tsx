import { AlertTriangle, ArrowRight, CheckCircle2, Circle, Package, QrCode, RefreshCw, TimerReset, X } from "lucide-react";
import { useWs, RecordChip } from "./common";
import { navigate } from "@/lib/router";
import { Button, Card, Chip, Thumb, cn } from "@/components/ui/ui";
import { claimStatus, evidenceStatus, fmtDateTime, needsReissue, isReady, daysFromNow, recordStatus } from "@/lib/rules";
import { dismissChecklist, getSession } from "@/lib/store";

function Tile({ icon: Icon, tone, label, value, hint, to }: { icon: any; tone: string; label: string; value: number; hint: string; to: string }) {
  return (
    <button onClick={() => navigate(to)} className="group flex-1 rounded-2xl p-5 text-left transition-colors hover:bg-primary-soft/40">
      <div className="flex items-center gap-3"><span className={cn("flex size-10 items-center justify-center rounded-full", tone)}><Icon className="size-5" /></span><span className="text-sm font-semibold text-muted-foreground">{label}</span></div>
      <p className="mt-3 text-4xl font-extrabold tracking-tight">{value}</p><p className="mt-1 text-xs text-muted-foreground">{hint}</p>
    </button>
  );
}

export function Dashboard() {
  const w = useWs(); const { db, me } = w;
  const published = w.passports.filter((p) => p.status === "published");
  const reissue = published.filter((p) => needsReissue(db, p));
  const expiring = w.evidence.filter((e) => !e.archived && evidenceStatus(e) !== "valid");
  const ready = w.records.filter((r) => !r.archived && recordStatus(db, r).status === "ready");
  const attention: { label: string; to: string; tone: "amber" | "red" | "blue" }[] = [
    ...reissue.map((p) => ({ label: `${db.records.find((r) => r.id === p.recordId)?.name} has changes to reissue`, to: `/passports/${p.id}`, tone: "amber" as const })),
    ...expiring.map((e) => ({ label: `${e.name} is ${evidenceStatus(e) === "expired" ? "expired" : "expiring soon"}`, to: "/evidence", tone: (evidenceStatus(e) === "expired" ? "red" : "amber") as "red" | "amber" })),
    ...w.claims.filter((c) => !c.archived && claimStatus(c, db) === "expired").map((c) => ({ label: `Claim "${c.statement}" has no valid evidence`, to: "/claims", tone: "red" as const })),
    ...ready.map((r) => ({ label: `${r.name} is ready to publish`, to: `/products/${r.id}`, tone: "blue" as const })),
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
  const first = me.user?.name.split(" ")[0];

  return (
    <div className="space-y-5">
      <div><h1 className="text-[26px] font-extrabold tracking-tight">Good to see you, {first}</h1><p className="mt-1 text-sm text-muted-foreground">{me.ws?.name}. Here is where things stand.</p></div>
      <Card className="grid divide-y divide-border sm:grid-cols-2 sm:divide-y-0 lg:grid-cols-4 lg:divide-x">
        <Tile icon={Package} tone="bg-primary-soft text-primary" label="Products and batches" value={w.records.filter((r) => !r.archived).length} hint="All records" to="/products" />
        <Tile icon={QrCode} tone="bg-success-soft text-success" label="Published passports" value={published.length} hint="Live right now" to="/passports" />
        <Tile icon={RefreshCw} tone="bg-warning-soft text-warning" label="Needs reissue" value={reissue.length} hint="Changes not yet public" to="/passports" />
        <Tile icon={TimerReset} tone="bg-destructive-soft text-destructive" label="Evidence expiring" value={expiring.length} hint="Within 30 days or expired" to="/evidence" />
      </Card>

      <div className="grid grid-cols-[minmax(0,1fr)] gap-5 lg:grid-cols-[1.6fr_1fr]">
        <Card className="p-6">
          <div className="flex items-center justify-between"><h2 className="text-lg font-extrabold">Needs attention</h2><Chip tone={attention.length ? "amber" : "green"}>{attention.length ? `${attention.length} open` : "All clear"}</Chip></div>
          <div className="mt-4 divide-y divide-border">
            {attention.length === 0 && <p className="py-8 text-center text-sm text-muted-foreground">Nothing needs your attention. Nice work.</p>}
            {attention.slice(0, 7).map((a, i) => (
              <button key={i} onClick={() => navigate(a.to)} className="flex w-full items-center gap-3 py-3 text-left text-sm hover:text-primary">
                <span className={cn("flex size-8 shrink-0 items-center justify-center rounded-full", a.tone === "red" ? "bg-destructive-soft text-destructive" : a.tone === "amber" ? "bg-warning-soft text-warning" : "bg-primary-soft text-primary")}><AlertTriangle className="size-4" /></span>
                <span className="flex-1 font-semibold">{a.label}</span><ArrowRight className="size-4 text-muted-foreground" />
              </button>
            ))}
          </div>
        </Card>
        {!complete ? (
          <Card className="relative overflow-hidden border-0 bg-gradient-to-br from-navy to-primary p-6 text-white">
            <div className="absolute -bottom-16 -right-10 size-56 rounded-full bg-cyan/40 blur-2xl" />
            <div className="relative">
              <div className="flex items-start justify-between"><Chip className="bg-white text-primary">Getting started</Chip>{w.canWrite && <button aria-label="Dismiss checklist" onClick={dismissChecklist} className="rounded-lg p-1 text-white/70 hover:bg-white/15"><X className="size-4" /></button>}</div>
              <h2 className="mt-3 text-xl font-extrabold leading-tight">Publish your first passport in five steps</h2>
              <ul className="mt-4 space-y-2">
                {steps.map((s) => (
                  <li key={s.label}><button onClick={() => navigate(s.to)} className="flex w-full items-center gap-2.5 rounded-xl bg-white/10 px-3 py-2 text-left text-sm font-semibold hover:bg-white/20">
                    {s.done ? <CheckCircle2 className="size-4 text-cyan" /> : <Circle className="size-4 text-white/60" />}<span className={s.done ? "text-white/70 line-through" : ""}>{s.label}</span></button></li>
                ))}
              </ul>
            </div>
          </Card>
        ) : (
          <Card className="relative overflow-hidden border-0 bg-gradient-to-br from-navy to-primary p-6 text-white">
            <div className="absolute -bottom-16 -right-10 size-56 rounded-full bg-cyan/40 blur-2xl" />
            <div className="relative flex h-full min-h-[220px] flex-col justify-between gap-6"><div><Chip className="bg-white text-primary">Compliance</Chip><h2 className="mt-3 text-xl font-extrabold leading-tight">Hand buyers a Compliance pack</h2><p className="mt-2 text-sm text-white/80">Freeze named passport versions into one file for buyers, auditors and regulators.</p></div>
              <Button variant="navy" onClick={() => navigate("/packs")}>Build a pack</Button></div>
          </Card>
        )}
      </div>

      <div className="grid grid-cols-[minmax(0,1fr)] gap-5 lg:grid-cols-[1fr_1.6fr]">
        <Card className="p-6">
          <h2 className="text-lg font-extrabold">Recent activity</h2>
          <ol className="mt-4 space-y-4">
            {recent.length === 0 && <li className="text-sm text-muted-foreground">No activity yet.</li>}
            {recent.map((a) => (<li key={a.id} className="flex gap-3"><span className="mt-1.5 size-2 shrink-0 rounded-full bg-primary" /><div className="text-sm"><p><b>{a.actor}</b> {a.action.toLowerCase()}{a.detail ? `, ${a.detail}` : ""}</p><p className="text-xs text-muted-foreground">{fmtDateTime(a.at)}{a.support ? " · AEhsas support" : ""}</p></div></li>))}
          </ol>
        </Card>
        <Card className="p-6">
          <div className="flex items-center justify-between"><h2 className="text-lg font-extrabold">Recent products</h2><button className="-my-2 px-1 py-2 text-sm font-bold text-primary" onClick={() => navigate("/products")}>View all</button></div>
          <div className="mt-3 divide-y divide-border">
            {w.records.filter((r) => !r.archived).slice(0, 5).map((r) => (
              <button key={r.id} onClick={() => navigate(`/products/${r.id}`)} className="flex w-full items-center gap-3 py-3 text-left hover:text-primary">
                <Thumb src={r.image} name={r.name} /><div className="min-w-0 flex-1"><p className="truncate text-sm font-bold">{r.name}</p><p className="mono text-xs text-muted-foreground">{r.code}</p></div><RecordChip r={r} />
              </button>
            ))}
            {w.records.length === 0 && <p className="py-8 text-center text-sm text-muted-foreground">No products yet. Add your first one.</p>}
          </div>
        </Card>
      </div>
      <p className="text-center text-xs text-muted-foreground">Trial days left {me.ws?.state === "trial" ? Math.max(0, daysFromNow(me.ws.trialEnds)) : "not applicable"}. Data is declared by you. AEhsas does not verify it.</p>
    </div>
  );
}
