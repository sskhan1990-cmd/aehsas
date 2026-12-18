import { useEffect, useState } from "react";
import { ArrowRight, Check, Plus, X } from "lucide-react";
import { ProductVisual } from "@/components/ProductVisual";
import type { ProductRecord } from "@/lib/types";
import { useWs } from "./common";
import { navigate } from "@/lib/router";
import { Button, Card, Chip, cn } from "@/components/ui/ui";
import { checkRecord, claimStatus, evidenceStatus, isReady, needsReissue, readinessItems, recordStatus, daysFromNow, fmtDate } from "@/lib/rules";
import { dismissChecklist, getSession } from "@/lib/store";

const pctOf = (n: number, d: number) => (d ? Math.round((n / d) * 100) : 100);
const ago = (iso: string) => {
  const m = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60000));
  if (m < 1) return "Just now"; if (m < 60) return `${m} min ago`; const h = Math.round(m / 60); if (h < 24) return `${h} ${h === 1 ? "hr" : "hrs"} ago`;
  const d = Math.round(h / 24); return d === 1 ? "Yesterday" : `${d} days ago`;
};


/** Counts up from zero once, so the page feels alive without being noisy. */
function useCount(target: number, ms = 700) {
  const [v, setV] = useState(0);
  useEffect(() => {
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) { setV(target); return; }
    let raf = 0; const t0 = performance.now();
    const tick = (t: number) => { const k = Math.min(1, (t - t0) / ms); setV(Math.round(target * (1 - Math.pow(1 - k, 3)))); if (k < 1) raf = requestAnimationFrame(tick); };
    raf = requestAnimationFrame(tick); return () => cancelAnimationFrame(raf);
  }, [target, ms]);
  return v;
}

function Ring({ value }: { value: number }) {
  const [on, setOn] = useState(false); useEffect(() => { const t = setTimeout(() => setOn(true), 60); return () => clearTimeout(t); }, []);
  const r = 52, c = 2 * Math.PI * r; const shown = useCount(value);
  return (
    <div className="relative mx-auto size-[132px]" role="img" aria-label={`${value} percent complete`}>
      <svg viewBox="0 0 120 120" className="size-full -rotate-90"><circle cx="60" cy="60" r={r} fill="none" stroke="var(--border)" strokeWidth="8" />
        <circle cx="60" cy="60" r={r} fill="none" stroke="#ff385c" strokeWidth="8" strokeLinecap="round" strokeDasharray={c} strokeDashoffset={on ? c * (1 - value / 100) : c} style={{ transition: "stroke-dashoffset 900ms cubic-bezier(.2,.8,.2,1)" }} /></svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center"><span className="tnum text-3xl font-semibold tracking-[-0.02em]">{shown}%</span><span className="text-xs text-muted-foreground">complete</span></div>
    </div>
  );
}

/** Small progress ring per product. A finished product gets a solid tick. */
function Mini({ pct }: { pct: number }) {
  if (pct >= 100) return <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-foreground text-white" aria-hidden><Check className="size-4" strokeWidth={2.6} /></span>;
  const r = 12, c = 2 * Math.PI * r;
  return <svg viewBox="0 0 32 32" className="size-8 shrink-0 -rotate-90" aria-hidden><circle cx="16" cy="16" r={r} fill="none" stroke="#e5e5e5" strokeWidth="3.5" /><circle cx="16" cy="16" r={r} fill="none" stroke="#ff385c" strokeWidth="3.5" strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - pct / 100)} /></svg>;
}

const greet = () => { const h = new Date().getHours(); return h < 5 ? "Working late" : h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening"; };
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export function Dashboard() {
  const w = useWs(); const { db, me } = w;
  const records = w.records.filter((r) => !r.archived);
  const evidence = w.evidence.filter((e) => !e.archived);
  const claims = w.claims.filter((c) => !c.archived);
  const mats = w.materials.filter((m) => !m.archived);
  const arts = w.artisans.filter((a) => !a.archived);
  const published = w.passports.filter((p) => p.status === "published");
  const reissue = published.filter((p) => needsReissue(db, p));
  const lapsing = evidence.filter((e) => evidenceStatus(e) !== "valid");
  const per = records.map((r) => { const it = readinessItems(r, { factoryCount: w.factories.length }); return { r, items: it, pct: pctOf(it.filter((i) => i.ok).length, it.length), st: recordStatus(db, r) }; });
  const areas = [
    { label: "Products", value: pctOf(per.reduce((a, x) => a + x.pct, 0), per.length * 100) },
    { label: "Materials", value: pctOf(mats.filter((m) => m.kind && m.origin).length, mats.length) },
    { label: "Evidence", value: pctOf(evidence.filter((e) => e.file && evidenceStatus(e) === "valid").length, evidence.length) },
    { label: "Claims", value: pctOf(claims.filter((c) => claimStatus(c, db) === "backed").length, claims.length) },
    { label: "Artisan consent", value: pctOf(arts.filter((a) => a.consent === "given").length, arts.length) },
  ];
  const overall = Math.round(areas.reduce((a, x) => a + x.value, 0) / areas.length);
  type Act = { label: string; cta: string; to: string; tone: "red" | "amber" | "grey" };
  const acts: Act[] = [
    ...records.filter((r) => checkRecord(db, r).some((i) => i.level === "blocking")).map((r) => ({ label: `${r.name} has a blocking check`, cta: "Fix", to: `/products/${r.id}`, tone: "red" as const })),
    ...lapsing.filter((e) => evidenceStatus(e) === "expired").map((e) => ({ label: `${e.name} has expired`, cta: "Renew", to: "/evidence", tone: "red" as const })),
    ...claims.filter((c) => claimStatus(c, db) === "expired").map((c) => ({ label: `"${c.statement}" has no valid evidence`, cta: "Fix", to: "/claims", tone: "red" as const })),
    ...reissue.map((p) => ({ label: `${db.records.find((r) => r.id === p.recordId)?.name} has changes to reissue`, cta: "Review", to: `/passports/${p.id}/compare`, tone: "amber" as const })),
    ...lapsing.filter((e) => evidenceStatus(e) === "expiring").map((e) => ({ label: `${e.name} expires in ${Math.max(0, daysFromNow(e.validUntil))} days`, cta: "Renew", to: "/evidence", tone: "amber" as const })),
    ...per.filter((x) => x.st.status === "ready").map((x) => ({ label: `${x.r.name} is ready to publish`, cta: "Publish", to: `/products/${x.r.id}`, tone: "grey" as const })),
  ];
  const urgent = acts.filter((a) => a.tone !== "grey").length;
  const steps = [
    { label: "Add a factory", done: w.factories.some((f) => !f.archived), to: "/factories" },
    { label: "Add a material", done: w.materials.some((m) => !m.archived), to: "/materials" },
    { label: "Add a product", done: w.records.length > 0, to: "/products" },
    { label: "Make a product ready", done: w.records.some((r) => isReady(r)), to: "/products" },
    { label: "Publish your first passport", done: w.passports.length > 0, to: "/passports" },
  ];
  const complete = steps.every((s) => s.done) || getSession().dismissedChecklist?.[me.wsId ?? ""];
  const first = (me.user?.name ?? "").split(/\s+/)[0];

  const cols: { key: string; title: string; rows: typeof per; to: (x: (typeof per)[number]) => string }[] = [
    { key: "draft", title: "Draft", rows: per.filter((x) => x.st.status === "draft"), to: (x) => `/products/${x.r.id}` },
    { key: "ready", title: "Ready to publish", rows: per.filter((x) => x.st.status === "ready"), to: (x) => `/products/${x.r.id}` },
    { key: "pub", title: "Published", rows: per.filter((x) => (x.st.status === "published" || x.st.status === "revoked") && !x.st.reissue), to: (x) => x.st.passport ? `/passports/${x.st.passport.id}` : `/products/${x.r.id}` },
    { key: "re", title: "Needs reissue", rows: per.filter((x) => x.st.reissue), to: (x) => `/passports/${x.st.passport!.id}/compare` },
  ];
  const Thumb = ({ r }: { r: ProductRecord }) => r.image ? <img src={r.image} alt="" className="size-10 shrink-0 rounded-lg object-cover" /> : <ProductVisual category={r.category} className="size-10 shrink-0 rounded-lg" iconClass="size-6" />;

  // Renewals: expired items first, then the next twelve months on a strip.
  const dated = evidence.filter((e) => e.validUntil).map((e) => ({ e, d: daysFromNow(e.validUntil) })).sort((a, b) => a.d - b.d);
  const expired = dated.filter((x) => x.d < 0), soon = dated.filter((x) => x.d >= 0 && x.d <= 365);
  const now = new Date(); const ticks = Array.from({ length: 13 }, (_, i) => { const d = new Date(now.getFullYear(), now.getMonth() + i, 1); return { label: MONTHS[d.getMonth()], left: Math.round((d.getTime() - now.getTime()) / 86400000) / 365 * 100 }; }).filter((t) => t.left >= 7 && t.left <= 96);
  const next = dated.find((x) => x.d >= 0);
  const status = urgent === 0 ? "Everything is up to date." : `${urgent} ${urgent === 1 ? "thing needs" : "things need"} you today.${next && next.d <= 60 ? ` Next expiry in ${next.d} days.` : ""}`;

  return (
    <div>
      <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
        <div><h1 className="flex min-h-12 items-center text-xl font-semibold tracking-[-0.02em] sm:text-2xl">{greet()}{first ? `, ${first}` : ""}</h1><p className="text-sm text-muted-foreground">{status}</p></div>
        <div className="flex gap-2"><Button variant="outline" onClick={() => navigate("/passports")}>View passports</Button><Button disabled={!w.canWrite} onClick={() => navigate("/products?new=1")}><Plus className="size-4" />Add product</Button></div>
      </div>

      {!complete && (
        <Card className="mb-4 border-0 bg-foreground p-5 text-white">
          <div className="flex items-start justify-between gap-4"><div><p className="text-sm text-white/60">Getting started</p><h2 className="mt-0.5 text-lg font-semibold">Publish your first passport in five steps</h2></div>
            {w.canWrite && <button aria-label="Dismiss checklist" onClick={dismissChecklist} className="rounded-lg p-1.5 text-white/60 hover:bg-white/10 hover:text-white"><X className="size-4" /></button>}</div>
          <ul className="mt-4 flex flex-wrap gap-2">{steps.map((s) => (
            <li key={s.label}><button onClick={() => navigate(s.to)} className="inline-flex items-center gap-2 rounded-full border border-white/20 px-3.5 py-1.5 text-sm hover:bg-white/10">
              {s.done ? <Check className="size-4" /> : <span className="size-4 rounded-full border border-white/40" />}<span className={s.done ? "text-white/60 line-through" : ""}>{s.label}</span></button></li>))}</ul>
        </Card>
      )}

      <div className="grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-[1.5fr_1fr]">
        <Card className="overflow-hidden">
          <div className="flex items-center justify-between px-5 py-4"><h2 className="text-base font-semibold">Today</h2>{urgent > 0 && <Chip tone={acts.some((a) => a.tone === "red") ? "red" : "amber"}>{urgent}</Chip>}</div>
          <ul className="divide-y divide-border border-t border-border">
            {acts.length === 0 && <li className="flex flex-col items-center gap-2 px-5 py-12 text-center"><span className="flex size-10 items-center justify-center rounded-full bg-success-soft text-success"><Check className="size-5" /></span><p className="font-medium">All clear</p><p className="text-sm text-muted-foreground">Nothing needs your attention right now.</p></li>}
            {acts.slice(0, 6).map((a, i) => (
              <li key={i}><button onClick={() => navigate(a.to)} className="group flex w-full items-center gap-3 px-5 py-3 text-left transition-colors hover:bg-muted">
                <span aria-hidden className={cn("size-2 shrink-0 rounded-full", a.tone === "red" ? "bg-destructive" : a.tone === "amber" ? "bg-warning" : "bg-muted-foreground/40")} />
                <span className="min-w-0 flex-1 truncate">{a.label}</span>
                <span className="inline-flex items-center gap-1 text-sm font-medium text-muted-foreground group-hover:text-foreground">{a.cta}<ArrowRight className="size-3.5 transition-transform group-hover:translate-x-0.5" /></span></button></li>))}
          </ul>
          {acts.length > 6 && <p className="border-t border-border px-5 py-3 text-sm text-muted-foreground">{acts.length - 6} more in Products, Evidence and Passports.</p>}
        </Card>

        <Card>
          <div className="flex h-14 items-center px-5"><h2 className="text-base font-semibold">Data completeness</h2></div>
          <div className="px-5 pb-5"><div className="pb-5 pt-1"><Ring value={overall} /></div>
          <div className="space-y-3">{areas.map((a) => (
            <div key={a.label}><div className="flex items-baseline justify-between text-sm"><span className="text-muted-foreground">{a.label}</span><span className="tnum font-medium">{a.value}%</span></div>
              <div className="mt-1.5 h-1 overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full bg-foreground transition-all duration-700" style={{ width: `${a.value}%` }} /></div></div>))}</div>
        </div>
        </Card>
      </div>

      <Card className="mt-4">
        <div className="flex h-14 items-center justify-between px-5"><h2 className="text-base font-semibold">Products</h2><button onClick={() => navigate("/products")} className="text-sm font-medium text-muted-foreground hover:text-foreground">View all</button></div>
        {records.length === 0 ? <p className="px-5 py-10 text-center text-sm text-muted-foreground">No products yet. Create one to start your first passport.</p> : (
          <div className="mx-5 mb-5 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {cols.map((c) => (
              <div key={c.key} className="min-w-0 rounded-xl bg-muted/60 p-2">
                <div className="flex h-8 items-center justify-between px-2 text-sm"><span className="font-medium">{c.title}</span><span className="tnum text-muted-foreground">{c.rows.length}</span></div>
                <ul className="space-y-2">
                  {c.rows.length === 0 && <li className="px-2 py-6 text-center text-sm text-muted-foreground">None</li>}
                  {c.rows.slice(0, 4).map((x) => (
                    <li key={x.r.id}><button onClick={() => navigate(c.to(x))} title={x.items.filter((i) => !i.ok).map((i) => i.label).join(", ") ? `Missing: ${x.items.filter((i) => !i.ok).map((i) => i.label).join(", ")}` : "Complete"} className="flex h-16 w-full items-center gap-3 rounded-lg border border-border bg-white px-2.5 text-left transition hover:border-foreground/40 hover:shadow-sm">
                      <Thumb r={x.r} /><span className="min-w-0 flex-1"><span className="block truncate text-sm font-medium">{x.r.name}</span><span className="block truncate text-xs text-muted-foreground">{x.st.status === "revoked" ? "Revoked" : x.pct === 100 ? "Complete" : `${x.items.filter((i) => !i.ok).length} to do`}</span></span>
                      <span className="flex size-8 shrink-0 items-center justify-center">{x.st.status !== "revoked" && <Mini pct={x.pct} />}</span></button></li>))}
                  {c.rows.length > 4 && <li><button onClick={() => navigate("/products")} className="h-8 w-full px-2 text-center text-sm text-muted-foreground hover:text-foreground">{c.rows.length - 4} more</button></li>}
                </ul>
              </div>))}
          </div>)}
      </Card>

      <Card className="mt-4">
        <div className="flex h-14 items-center justify-between px-5"><h2 className="text-base font-semibold">Evidence renewals</h2><button onClick={() => navigate("/evidence")} className="text-sm font-medium text-muted-foreground hover:text-foreground">View evidence</button></div>
<div className="px-5 pb-5">
        {dated.length === 0 ? <p className="py-8 text-center text-sm text-muted-foreground">No evidence with an expiry date yet.</p> : (
          <>
            {expired.length > 0 && <div className="mt-3 flex flex-wrap items-center gap-2"><span className="text-sm text-muted-foreground">Expired</span>{expired.map((x) => <button key={x.e.id} onClick={() => navigate("/evidence")}><Chip tone="red">{x.e.name}</Chip></button>)}</div>}
            <div className="relative mt-6 h-14">
              <div className="absolute inset-x-0 top-5 h-px bg-border" /><div className="absolute left-0 top-3 text-xs font-medium"><div className="mb-1 h-4 w-px bg-foreground" />Today</div>
              {ticks.map((t, i) => <div key={i} className="absolute top-3 -translate-x-1/2 text-xs text-muted-foreground" style={{ left: `${Math.min(97, Math.max(2, t.left))}%` }}><div className="mx-auto mb-1 h-4 w-px bg-border" /><span className="hidden sm:inline">{t.label}</span></div>)}
              {soon.map((x) => <button key={x.e.id} onClick={() => navigate("/evidence")} title={`${x.e.name}, ${fmtDate(x.e.validUntil)}`} aria-label={`${x.e.name} expires in ${x.d} days`} className={cn("absolute top-3.5 size-3.5 -translate-x-1/2 rounded-full border-2 border-white ring-1 transition-transform hover:scale-125", x.d <= 30 ? "bg-warning ring-warning" : "bg-foreground ring-foreground")} style={{ left: `${Math.min(97, Math.max(2, (x.d / 365) * 100))}%` }} />)}
            </div>
            <ul className="mt-2 divide-y divide-border">{soon.slice(0, 3).map((x) => <li key={x.e.id} className="flex items-baseline justify-between gap-3 py-2 text-sm"><span className="truncate">{x.e.name}</span><span className="shrink-0 text-muted-foreground">{fmtDate(x.e.validUntil)} · {x.d === 0 ? "today" : `in ${x.d} days`}</span></li>)}{soon.length === 0 && <li className="text-sm text-muted-foreground">Nothing expires in the next twelve months.</li>}</ul>
          </>)}
</div>
      </Card>
      <p className="mt-6 text-center text-xs text-muted-foreground">Data is declared by you. AEhsas does not verify it.</p>
    </div>
  );
}
