import { useEffect, useState } from "react";
import { ArrowRight, Check, ChevronRight, Plus, X } from "lucide-react";
import { ProductVisual } from "@/components/ProductVisual";
import type { ProductRecord } from "@/lib/types";
import { useWs } from "./common";
import { navigate } from "@/lib/router";
import { Button, Card, Chip, cn } from "@/components/ui/ui";
import { approvalOf, canApprove, canPublish, checkRecord, claimStatus, evidenceStatus, isReady, needsReissue, readinessItems, recordStatus, daysFromNow, fmtDate, requestStatus } from "@/lib/rules";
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

/** Small progress ring per product. A finished product gets a solid tick. */
function Mini({ pct }: { pct: number }) {
  if (pct >= 100) return <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-foreground text-white" aria-hidden><Check className="size-4" strokeWidth={2.6} /></span>;
  const r = 12, c = 2 * Math.PI * r;
  return <svg viewBox="0 0 32 32" className="size-8 shrink-0 -rotate-90" aria-hidden><circle cx="16" cy="16" r={r} fill="none" stroke="#DDD2C4" strokeWidth="3.5" /><circle cx="16" cy="16" r={r} fill="none" stroke="#8A2338" strokeWidth="3.5" strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - pct / 100)} /></svg>;
}

type Step = { short?: string; label: string; done: boolean; to: string; why: string; cta: string };

/** The steps as a breadcrumb trail. The first unfinished step is marked as the current one. */
function StepsTrail({ steps, dark }: { steps: Step[]; dark?: boolean }) {
  const cur = steps.findIndex((s) => !s.done);
  return (
    <nav aria-label="Getting started steps">
      <ol className="flex flex-wrap items-center gap-y-2">
        {steps.map((s, i) => (
          <li key={s.label} className="flex items-center">
            <button onClick={() => navigate(s.to)} aria-current={i === cur ? "step" : undefined}
              className={cn("inline-flex min-h-9 items-center gap-2 rounded-full py-1 pl-1.5 pr-3 text-sm transition-colors",
                dark ? (i === cur ? "bg-white text-foreground" : "text-white/80 hover:bg-white/10") : (i === cur ? "bg-foreground text-white" : "text-muted-foreground hover:bg-muted hover:text-foreground"))}>
              <span aria-hidden className={cn("flex size-6 shrink-0 items-center justify-center rounded-full text-xs font-semibold",
                s.done ? (dark ? "bg-white/20 text-white" : "bg-success-soft text-success") : i === cur ? (dark ? "bg-foreground text-white" : "bg-white/20 text-white") : (dark ? "border border-white/40" : "border border-border"))}>
                {s.done ? <Check className="size-3.5" strokeWidth={3} /> : i + 1}</span>
              <span className={cn(s.done && "line-through decoration-1")}><span aria-hidden>{s.short ?? s.label}</span><span className="sr-only">{s.label}{s.done ? ", done" : i === cur ? ", current step" : ", to do"}</span></span>
            </button>
            {i < steps.length - 1 && <ChevronRight aria-hidden className={cn("mx-0.5 size-4 shrink-0", dark ? "text-white/40" : "text-muted-foreground/60")} />}
          </li>))}
      </ol>
    </nav>
  );
}

/** A tiny stand-in QR code for the preview. Decorative only. */
function MiniQr() {
  const rows = ["1110111", "1010101", "1110110", "0001011", "1101101", "0101110", "1011011"];
  return (
    <div aria-hidden className="grid size-[72px] grid-cols-7 gap-[2px] rounded-lg bg-white p-1.5">
      {rows.flatMap((r, y) => [...r].map((c, x) => <span key={`${y}${x}`} className={c === "1" ? "rounded-[1px] bg-foreground" : "bg-transparent"} />))}
    </div>
  );
}

/** A picture of the thing they are working towards. Shows the end result so the five steps have a point. */
function PassportPreview() {
  return (
    <div className="relative flex h-full min-h-[320px] items-center justify-center overflow-hidden rounded-3xl bg-navy p-8 text-white">
      <div aria-hidden className="absolute -right-16 -top-16 size-64 rounded-full bg-primary/40 blur-3xl" />
      <div aria-hidden className="absolute -bottom-20 -left-10 size-56 rounded-full bg-coral/30 blur-3xl" />
      <div role="img" aria-label="Preview of a public product passport: product name, where it was made, certified materials and a QR code" className="relative w-full max-w-[260px] rotate-[-2deg] rounded-[28px] bg-card p-4 text-foreground shadow-2xl">
        <div className="rounded-2xl bg-muted p-4">
          <p className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">Digital product passport</p>
          <p className="mt-1 text-lg font-semibold leading-tight">Alba dining chair</p>
          <p className="mt-0.5 text-xs text-muted-foreground">Made in Evora, Portugal</p>
        </div>
        <ul className="mt-3 space-y-2 text-xs">
          {[["Solid oak", "FSC 100%"], ["Water based finish", "Low emissions"], ["Steel legs", "Repairable"]].map(([a, b]) => (
            <li key={a} className="flex items-center justify-between rounded-xl border border-border px-3 py-2"><span className="font-medium">{a}</span><span className="inline-flex items-center gap-1 text-success"><Check className="size-3" strokeWidth={3} />{b}</span></li>
          ))}
        </ul>
        <div className="mt-3 flex items-center justify-between rounded-2xl bg-muted p-3"><span className="max-w-[120px] text-xs text-muted-foreground">Scan to open on any phone. No app needed.</span><MiniQr /></div>
      </div>
      <p className="absolute bottom-4 left-0 right-0 text-center text-xs font-medium text-white/60">What you will publish</p>
    </div>
  );
}

/** What a brand new workspace sees: the steps, the one thing to do next, and a picture of the result. Nothing else. */
function FirstSteps({ steps, canWrite }: { steps: Step[]; canWrite: boolean }) {
  const cur = Math.max(0, steps.findIndex((s) => !s.done)); const step = steps[cur];
  const bring = ["The factory name and country", "A list of what the product is made of", "A product name and code"];
  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_340px]">
      <Card className="flex flex-col p-6 sm:p-8">
        <p className="text-sm font-medium text-muted-foreground">Getting started. About 10 minutes.</p>
        <h2 className="mt-1 text-2xl font-semibold tracking-[-0.015em]">Publish your first passport</h2>
        <p className="mt-2 max-w-prose text-sm text-muted-foreground">A passport is a public page and QR code for one product. It shows where it was made, what it is made of and the proof behind it. Five steps get you there.</p>
        <div className="mt-6"><StepsTrail steps={steps} /></div>
        <div className="mt-6 rounded-2xl bg-muted p-5">
          <p className="text-sm text-muted-foreground">Step {cur + 1} of {steps.length}</p>
          <p className="mt-0.5 text-lg font-semibold">{step.label}</p>
          <p className="mt-1 text-sm text-muted-foreground">{step.why}</p>
          <Button className="mt-4" disabled={!canWrite && step.cta.startsWith("Add")} onClick={() => navigate(step.to)}>{step.cta.startsWith("Add") && <Plus className="size-4" />}{step.cta}<ArrowRight className="size-4" /></Button>
        </div>
        <div className="mt-6 border-t border-border pt-5">
          <p className="text-sm font-medium">Have these to hand</p>
          <ul className="mt-2 flex flex-wrap gap-2">{bring.map((b) => <li key={b} className="rounded-full border border-border px-3 py-1 text-xs text-muted-foreground">{b}</li>)}</ul>
        </div>
      </Card>
      <PassportPreview />
    </div>
  );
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
  const per = records.map((r) => { const it = readinessItems(r, { factoryCount: w.factories.length }).filter((i) => !i.optional); return { r, items: it, pct: pctOf(it.filter((i) => i.ok).length, it.length), st: recordStatus(db, r) }; });
  const areas = [
    { label: "Products", value: pctOf(per.reduce((a, x) => a + x.pct, 0), per.length * 100) },
    { label: "Materials", value: pctOf(mats.filter((m) => m.kind && m.origin).length, mats.length) },
    { label: "Evidence", value: pctOf(evidence.filter((e) => e.file && evidenceStatus(e) === "valid").length, evidence.length) },
    { label: "Claims", value: pctOf(claims.filter((c) => claimStatus(c, db) === "backed").length, claims.length) },
    { label: "Artisan consent", value: pctOf(arts.filter((a) => a.consent === "given").length, arts.length) },
  ];
  const overall = Math.round(areas.reduce((a, x) => a + x.value, 0) / areas.length);
  const waitDays = (iso: string) => Math.floor((Date.now() - new Date(iso).getTime()) / 86400000);
  // Evidence from a supplier's factory that is running out and nobody has asked them yet: tell the user to contact them.
  const askFor = (e: { factoryIds?: string[] }) => { const sp = w.suppliers.find((x) => !x.archived && x.factoryIds.some((f) => e.factoryIds?.includes(f))); return sp && !w.requests.some((q) => q.supplierId === sp.id && ["sent", "opened", "in_progress", "returned"].includes(q.status)) ? sp : undefined; };
  type Act = { label: string; cta: string; to: string; tone: "red" | "amber" | "grey" };
  const acts: Act[] = [
    ...records.filter((r) => checkRecord(db, r).some((i) => i.level === "blocking")).map((r) => ({ label: `${r.name} has a blocking check`, cta: "Fix", to: `/products/${r.id}`, tone: "red" as const })),
    ...lapsing.filter((e) => evidenceStatus(e) === "expired").map((e) => { const sp = askFor(e); return sp ? { label: `${e.name} has expired. Ask ${sp.name} for a new one`, cta: "Ask", to: `/suppliers?open=${sp.id}`, tone: "red" as const } : { label: `${e.name} has expired`, cta: "Renew", to: "/evidence", tone: "red" as const }; }),
    ...claims.filter((c) => claimStatus(c, db) === "expired").map((c) => ({ label: `"${c.statement}" has no valid evidence`, cta: "Fix", to: "/claims", tone: "red" as const })),
    ...records.filter((r) => { const a = approvalOf(db, r); return a.state === "pending" && !!a.approval && canApprove(db, me.user ? { id: me.user.id, role: me.role, wsId: me.wsId } : null, a.approval); }).map((r) => ({ label: `${r.name} is waiting for your approval`, cta: "Review", to: `/products/${r.id}`, tone: "amber" as const })),
    ...w.requests.filter((q) => requestStatus(q) === "submitted").map((q) => ({ label: `${q.supplierName} replied with ${q.items.length === 1 ? "1 item" : `${q.items.length} items`} to review`, cta: "Review", to: `/requests?open=${q.id}`, tone: "amber" as const })),
    ...reissue.map((p) => ({ label: `${db.records.find((r) => r.id === p.recordId)?.name} has changes to reissue`, cta: "Review", to: `/passports/${p.id}/compare`, tone: "amber" as const })),
    ...lapsing.filter((e) => evidenceStatus(e) === "expiring").map((e) => { const sp = askFor(e); const d = Math.max(0, daysFromNow(e.validUntil)); return sp ? { label: `${e.name} expires in ${d} days. Ask ${sp.name} for a new one`, cta: "Ask", to: `/suppliers?open=${sp.id}`, tone: "amber" as const } : { label: `${e.name} expires in ${d} days`, cta: "Renew", to: "/evidence", tone: "amber" as const }; }),
    ...w.requests.filter((q) => ["sent", "opened", "in_progress"].includes(requestStatus(q)) && waitDays(q.createdAt) >= 7).map((q) => ({ label: `${q.supplierName} has not replied after ${waitDays(q.createdAt)} days`, cta: "Remind", to: `/requests?open=${q.id}`, tone: "grey" as const })),
    ...per.filter((x) => x.st.status === "ready").map((x) => ({ label: `${x.r.name} is ready to publish`, cta: canPublish(me.role) ? "Publish" : "Send for approval", to: `/products/${x.r.id}`, tone: "grey" as const })),
  ];
  const urgent = acts.filter((a) => a.tone !== "grey").length;
  const steps: Step[] = [
    { short: "Factory", label: "Add a factory", done: w.factories.some((f) => !f.archived), to: "/factories", why: "Every passport names the factory that made the product.", cta: "Add a factory" },
    { short: "Material", label: "Add a material", done: w.materials.some((m) => !m.archived), to: "/materials", why: "List what your products are made of and where it comes from.", cta: "Add a material" },
    { short: "Product", label: "Add a product", done: w.records.length > 0, to: "/products?new=1", why: "Create the product, or the batch, that the passport is for.", cta: "Add a product" },
    { short: "Product ready", label: "Make a product ready", done: w.records.some((r) => isReady(r)), to: "/products", why: "Fill in the readiness checklist so nothing blocks publishing.", cta: "Open your products" },
    { short: "Publish", label: "Publish a passport", done: w.passports.length > 0, to: "/products", why: "Publish to get a public page and a QR code for the product.", cta: "Open your products" },
  ];
  // A brand new workspace has nothing to report on, so it sees only the steps.
  const firstTime = [w.factories, w.materials, w.artisans, w.evidence, w.claims, w.records, w.suppliers, w.requests, w.passports].every((l) => l.length === 0);
  const complete = steps.every((s) => s.done) || getSession().dismissedChecklist?.[me.wsId ?? ""];
  const first = (me.user?.name ?? "").split(/\s+/)[0];

  const cols: { key: string; title: string; rows: typeof per; to: (x: (typeof per)[number]) => string }[] = [
    { key: "draft", title: "Draft", rows: per.filter((x) => x.st.status === "draft"), to: (x) => `/products/${x.r.id}` },
    { key: "ready", title: "Ready to publish", rows: per.filter((x) => x.st.status === "ready"), to: (x) => `/products/${x.r.id}` },
    { key: "pub", title: "Live", rows: per.filter((x) => (x.st.status === "published" || x.st.status === "revoked") && !x.st.reissue), to: (x) => x.st.passport ? `/passports/${x.st.passport.id}` : `/products/${x.r.id}` },
    { key: "re", title: "Needs reissue", rows: per.filter((x) => x.st.reissue), to: (x) => `/passports/${x.st.passport!.id}/compare` },
  ];
  const Thumb = ({ r }: { r: ProductRecord }) => r.image ? <img src={r.image} alt="" className="size-10 shrink-0 rounded-lg object-cover" /> : <ProductVisual category={r.category} className="size-10 shrink-0 rounded-lg" iconClass="size-6" />;

  // Renewals: expired items first, then the next twelve months on a strip.
  const dated = evidence.filter((e) => e.validUntil).map((e) => ({ e, d: daysFromNow(e.validUntil) })).sort((a, b) => a.d - b.d);
  const expired = dated.filter((x) => x.d < 0), soon = dated.filter((x) => x.d >= 0 && x.d <= 365);
  const now = new Date(); const ticks = Array.from({ length: 13 }, (_, i) => { const d = new Date(now.getFullYear(), now.getMonth() + i, 1); return { label: MONTHS[d.getMonth()], left: Math.round((d.getTime() - now.getTime()) / 86400000) / 365 * 100 }; }).filter((t) => t.left >= 7 && t.left <= 96);
  const next = dated.find((x) => x.d >= 0);
  const live = published.length;
  const views = published.reduce((n, p) => n + p.views, 0);
  const topP = [...published].sort((a, b) => b.views - a.views)[0];
  const exp30 = dated.filter((x) => x.d >= 0 && x.d <= 30).length, exp90 = dated.filter((x) => x.d >= 0 && x.d <= 90).length;
  const atRisk = claims.filter((c) => claimStatus(c, db) !== "backed");
  const blocked = per.filter((x) => x.st.status === "draft" || x.st.status === "ready").map((x) => { const stop = checkRecord(db, x.r).find((i) => i.level === "blocking"); const miss = x.items.filter((i) => !i.ok); return { x, reason: stop ? stop.text : miss.length ? `Missing ${miss.slice(0, 2).map((m) => m.label.toLowerCase()).join(" and ")}${miss.length > 2 ? ` and ${miss.length - 2} more` : ""}` : "" }; }).filter((b) => b.reason);
  const ranked = [...areas].sort((a, b) => a.value - b.value);
  const ready = per.filter((x) => x.pct === 100 && x.st.status !== "revoked").length;
  const status = firstTime ? "Five short steps take you to your first live passport." : acts.length === 0 ? "Everything is up to date." : `${urgent === 0 ? "Nothing is urgent" : `${urgent} ${urgent === 1 ? "thing needs" : "things need"} you today`}${acts.length > urgent ? `${urgent === 0 ? "" : ","} ${acts.length - urgent} more ${acts.length - urgent === 1 ? "is" : "are"} ready to act on` : ""}.${next && next.d <= 60 ? ` Next expiry in ${next.d} days.` : ""}`;

  const Tile = ({ label, value, sub, to, tone }: { label: string; value: string; sub: string; to: string; tone?: "warn" }) => (
    <button onClick={() => navigate(to)} className="group flex flex-col rounded-2xl border border-border bg-card p-5 text-left transition-colors hover:border-foreground/40">
      <span className="text-sm text-muted-foreground">{label}</span>
      <span className={cn("tnum mt-2 text-3xl font-semibold tracking-[-0.02em]", tone === "warn" && "text-warning")}>{value}</span>
      <span className="mt-1 text-sm text-muted-foreground">{sub}</span>
    </button>);
  const head2 = (title: string, hint: string, link?: [string, string]) => (
    <div className="flex items-start justify-between gap-4 px-5 pb-3 pt-4"><div><h2 className="text-base font-semibold">{title}</h2><p className="mt-0.5 text-sm text-muted-foreground">{hint}</p></div>
      {link && <button onClick={() => navigate(link[1])} className="shrink-0 text-sm font-medium text-muted-foreground hover:text-foreground">{link[0]}</button>}</div>);
  return (
    <div>
      <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
        <div><h1 className="flex min-h-10 items-center text-xl font-semibold tracking-[-0.02em] sm:text-2xl">{greet()}{first ? `, ${first}` : ""}</h1><p className="text-sm text-muted-foreground">{status}</p></div>
        {!firstTime && <div className="flex gap-2"><Button variant="outline" onClick={() => navigate("/passports")}>View passports</Button><Button disabled={!w.canWrite} onClick={() => navigate("/products?new=1")}><Plus className="size-4" />Add product</Button></div>}
      </div>

      {firstTime && <FirstSteps steps={steps} canWrite={w.canWrite} />}
      {!firstTime && <>

      {!complete && (
        <Card className="mb-4 border-0 bg-navy p-5 text-white">
          <div className="flex items-start justify-between gap-4"><div><p className="text-sm text-white/60">Getting started</p><h2 className="mt-0.5 text-lg font-semibold">Publish your first passport in five steps</h2></div>
            {w.canWrite && <button aria-label="Dismiss checklist" onClick={dismissChecklist} className="rounded-lg p-1.5 text-white/60 hover:bg-white/10 hover:text-white"><X className="size-4" /></button>}</div>
          <div className="mt-4"><StepsTrail steps={steps} dark /></div>
        </Card>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Tile label="Live passports" value={`${live} of ${records.length}`} sub={records.length - live > 0 ? `${records.length - live} products not published yet` : "Every product has a passport"} to="/passports" />
        <Tile label="Passport views" value={String(views)} sub={topP ? `Most viewed: ${db.records.find((r) => r.id === topP.recordId)?.name} (${topP.views})` : "Counted each time a QR code is opened"} to="/passports" />
        <Tile label="Documents expiring" value={String(exp90)} sub={exp30 > 0 ? `${exp30} within 30 days. ${expired.length} already expired.` : `Within 90 days. ${expired.length} already expired.`} to="/evidence" tone={exp30 > 0 || expired.length > 0 ? "warn" : undefined} />
        <Tile label="Claims at risk" value={String(atRisk.length)} sub={atRisk.length ? "Claims with no valid document behind them" : "Every claim has a valid document"} to="/claims" tone={atRisk.length ? "warn" : undefined} />
      </div>

      <div className="mt-4 grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-[1.5fr_1fr]">
        <Card className="flex flex-col overflow-hidden">
          {head2("Needs your attention", "Things only a person can fix, most urgent first.")}
          <ul className="flex-1 divide-y divide-border border-t border-border">
            {acts.length === 0 && <li className="flex flex-col items-center gap-2 px-5 py-12 text-center"><span className="flex size-10 items-center justify-center rounded-full bg-success-soft text-success"><Check className="size-5" /></span><p className="font-medium">All clear</p><p className="text-sm text-muted-foreground">Nothing needs your attention right now.</p></li>}
            {acts.slice(0, 6).map((a, i) => (
              <li key={i}><button onClick={() => navigate(a.to)} className="group flex w-full items-center gap-3 px-5 py-3 text-left transition-colors hover:bg-muted">
                <span aria-hidden className={cn("size-2 shrink-0 rounded-full", a.tone === "red" ? "bg-destructive" : a.tone === "amber" ? "bg-warning" : "bg-muted-foreground/40")} />
                <span className="min-w-0 flex-1 truncate">{a.label}</span>
                <span className="inline-flex items-center gap-1 text-sm font-medium text-muted-foreground group-hover:text-foreground">{a.cta}<ArrowRight className="size-3.5 transition-transform group-hover:translate-x-0.5" /></span></button></li>))}
          </ul>
          {acts.length > 6 && <p className="mt-auto border-t border-border px-5 py-3 text-sm text-muted-foreground">{acts.length - 6} more in Products, Evidence, Requests and Passports.</p>}
        </Card>

        <Card>
          {head2("How complete your data is", "Share of records with every required field filled in. Lowest first.")}
          <ul className="divide-y divide-border border-t border-border">{ranked.map((a, i) => (
            <li key={a.label} className="flex items-center justify-between gap-3 px-5 py-3 text-sm"><span>{a.label}{i === 0 && a.value < 100 && <span className="ml-2 text-xs font-medium text-warning">Fix next</span>}</span><span className="tnum font-medium">{a.value}%</span></li>))}</ul>
        </Card>
      </div>

      <Card className="mt-4">
        {head2("Products", "Where each product is on the way to a public passport.", ["View all", "/products"])}
        {records.length === 0 ? <p className="px-5 pb-8 text-center text-sm text-muted-foreground">No products yet. Create one to start your first passport.</p> : (
          <div className="mx-5 mb-5 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {cols.map((c) => (
              <div key={c.key} className="min-w-0 rounded-xl bg-muted/60 p-2">
                <div className="flex h-8 items-center justify-between px-2 text-sm"><span className="font-medium">{c.title}</span><span className="tnum text-muted-foreground">{c.rows.length}</span></div>
                <ul className="space-y-2">
                  {c.rows.length === 0 && <li className="px-2 py-6 text-center text-sm text-muted-foreground">None</li>}
                  {c.rows.slice(0, 4).map((x) => (
                    <li key={x.r.id}><button onClick={() => navigate(c.to(x))} className="flex h-16 w-full items-center gap-3 rounded-lg border border-border bg-card px-2.5 text-left transition hover:border-foreground/40 hover:shadow-sm">
                      <Thumb r={x.r} /><span className="min-w-0 flex-1"><span className="block truncate text-sm font-medium">{x.r.name}</span><span className="block truncate text-xs text-muted-foreground">{x.st.status === "revoked" ? "Revoked" : x.pct === 100 ? "Complete" : `${x.items.filter((i) => !i.ok).length} to do`}</span></span>
                      <span className="flex size-8 shrink-0 items-center justify-center">{x.st.status !== "revoked" && <Mini pct={x.pct} />}</span></button></li>))}
                  {c.rows.length > 4 && <li><button onClick={() => navigate("/products")} className="h-8 w-full px-2 text-center text-sm text-muted-foreground hover:text-foreground">{c.rows.length - 4} more</button></li>}
                </ul>
              </div>))}
          </div>)}
      </Card>

      <div className="mt-4 grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-2">
        <Card>
          {head2("Blocked from publishing", "Products that cannot go live yet, and why.", ["View products", "/products"])}
          <ul className="divide-y divide-border border-t border-border">
            {blocked.length === 0 && <li className="px-5 py-8 text-center text-sm text-muted-foreground">Nothing is blocked.</li>}
            {blocked.slice(0, 5).map(({ x, reason }) => <li key={x.r.id}><button onClick={() => navigate(`/products/${x.r.id}`)} className="group flex w-full items-center gap-3 px-5 py-3 text-left hover:bg-muted"><span className="min-w-0 flex-1"><span className="block truncate text-sm font-medium">{x.r.name}</span><span className="block truncate text-xs text-muted-foreground">{reason}</span></span><ArrowRight className="size-3.5 text-muted-foreground group-hover:text-foreground" /></button></li>)}
          </ul>
        </Card>
        <Card>
          {head2("Ready for the EU furniture rules", "How many of your products already have all the data a passport needs.", undefined)}
          <div className="border-t border-border px-5 py-4">
            <p className="tnum text-3xl font-semibold tracking-[-0.02em]">{ready} of {records.length}</p>
            <p className="mt-1 text-sm text-muted-foreground">products have every required field and no blocking checks.</p>
            <p className="mt-4 rounded-xl bg-muted p-3 text-sm text-muted-foreground">The EU is expected to adopt the furniture requirements around 2028. That date comes from the Commission's working plan and is indicative. No binding deadline exists yet, so getting your data clean now is the safe head start.</p>
          </div>
        </Card>
      </div>

      <Card className="mt-4">
        {head2("Documents expiring soon", "Certificates and reports run out. Replace them before they do, or the claims they support stop being valid.", ["View evidence", "/evidence"])}
        <div className="px-5 pb-5">
        {dated.length === 0 ? <p className="py-8 text-center text-sm text-muted-foreground">No documents with an expiry date yet.</p> : (
          <>
            <div className="flex flex-wrap gap-2 text-sm"><Chip tone={expired.length ? "red" : "grey"}>{expired.length} expired</Chip><Chip tone={exp30 ? "amber" : "grey"}>{exp30} in 30 days</Chip><Chip>{exp90} in 90 days</Chip></div>
            {expired.length > 0 && <div className="mt-3 flex flex-wrap items-center gap-2"><span className="text-sm text-muted-foreground">Expired</span>{expired.map((x) => <button key={x.e.id} onClick={() => navigate("/evidence")}><Chip tone="red">{x.e.name}</Chip></button>)}</div>}
            <div className="relative mt-6 h-14">
              <div className="absolute inset-x-0 top-5 h-px bg-border" /><div className="absolute left-0 top-3 text-xs font-medium"><div className="mb-1 h-4 w-px bg-foreground" />Today</div>
              {ticks.map((t, i) => <div key={i} className="absolute top-3 -translate-x-1/2 text-xs text-muted-foreground" style={{ left: `${Math.min(97, Math.max(2, t.left))}%` }}><div className="mx-auto mb-1 h-4 w-px bg-border" /><span className="hidden sm:inline">{t.label}</span></div>)}
              {soon.map((x) => <button key={x.e.id} onClick={() => navigate("/evidence")} title={`${x.e.name}, ${fmtDate(x.e.validUntil)}`} aria-label={`${x.e.name} expires in ${x.d} days`} className="group absolute top-1.5 flex size-6 max-sm:hidden -translate-x-1/2 items-center justify-center rounded-full" style={{ left: `${Math.min(97, Math.max(2, (x.d / 365) * 100))}%` }}><span className={cn("size-3.5 rounded-full border-2 border-card ring-1 transition-transform group-hover:scale-125", x.d <= 30 ? "bg-warning ring-warning" : "bg-foreground ring-foreground")} /></button>)}
            </div>
            <ul className="mt-2 divide-y divide-border">{soon.slice(0, 3).map((x) => <li key={x.e.id} className="flex items-baseline justify-between gap-3 py-2 text-sm"><span className="truncate">{x.e.name}</span><span className="shrink-0 text-muted-foreground">{fmtDate(x.e.validUntil)} · {x.d === 0 ? "today" : `in ${x.d} days`}</span></li>)}{soon.length === 0 && <li className="text-sm text-muted-foreground">Nothing expires in the next 12 months.</li>}</ul>
          </>)}
        </div>
      </Card>
      </>}
      <p className="mt-6 text-center text-xs text-muted-foreground">Data is declared by you. AEhsas does not verify it.</p>
    </div>
  );
}
