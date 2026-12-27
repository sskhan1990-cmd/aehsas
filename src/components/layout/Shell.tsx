import { cloud, syncStore } from "@/lib/cloud";
import { forgetOldRecords, moveOldRecords, oldRecords } from "@/lib/store";
import { useSyncExternalStore, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { Bell, Clock, Eye, MessageCircle, Menu, Search, ShieldCheck, X } from "lucide-react";
import { Sidebar } from "./Sidebar";
import { SetupGuide } from "./SetupGuide";
import { useSetup } from "@/lib/setup";
import { navigate, usePath } from "@/lib/router";
import { exitViewAs, logout, useDB, useMe, workspaceIsEmpty } from "@/lib/store";
import { canPublish, claimStatus, daysFromNow, evidenceStatus, needsReissue, requestStatus } from "@/lib/rules";
import { Banner, Button, Modal, cn } from "../ui/ui";
import { chatAvailable, chatConsented, onChatOpen, openChat, rememberChatConsent } from "@/lib/chat";
import { authEnabled } from "@/lib/supabase";

export function Logo({ light }: { light?: boolean }) {
  return (
    <div className="flex items-center gap-4">
      <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-coral"><ShieldCheck className="size-5 text-white" strokeWidth={2.4} /></div>
      <span className={cn("text-xl font-semibold tracking-tight", light && "text-white")}>AEhsas</span>
    </div>
  );
}

function GlobalSearch() {
  const db = useDB(); const me = useMe();
  const [q, setQ] = useState(""); const [open, setOpen] = useState(false); const ref = useRef<HTMLInputElement>(null);
  useEffect(() => {
    const h = (e: KeyboardEvent) => { if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") { e.preventDefault(); ref.current?.focus(); } };
    document.addEventListener("keydown", h); return () => document.removeEventListener("keydown", h);
  }, []);
  const results = useMemo(() => {
    const s = q.trim().toLowerCase(); if (s.length < 2 || !me.wsId) return [];
    const w = me.wsId;
    const r: { label: string; sub: string; to: string }[] = [];
    db.records.filter((x) => x.wsId === w && (x.name + x.code + (x.batchCode ?? "")).toLowerCase().includes(s)).forEach((x) => r.push({ label: x.name, sub: `${x.kind === "batch" ? "Batch" : "Product"} · ${x.code}${x.batchCode ? ` · ${x.batchCode}` : ""}`, to: `/products/${x.id}` }));
    db.passports.filter((x) => x.wsId === w && x.id.toLowerCase().includes(s)).forEach((x) => r.push({ label: x.id, sub: "Passport", to: `/passports/${x.id}` }));
    db.materials.filter((x) => x.wsId === w && x.name.toLowerCase().includes(s)).forEach((x) => r.push({ label: x.name, sub: x.type === "material" ? "Material" : "Component", to: "/materials" }));
    db.factories.filter((x) => x.wsId === w && x.name.toLowerCase().includes(s)).forEach((x) => r.push({ label: x.name, sub: "Factory", to: "/factories" }));
    db.artisans.filter((x) => x.wsId === w && (x.publicName + x.code).toLowerCase().includes(s)).forEach((x) => r.push({ label: x.publicName, sub: x.kind === "designer" ? "Designer" : "Artisan", to: "/artisans" }));
    db.evidence.filter((x) => x.wsId === w && x.name.toLowerCase().includes(s)).forEach((x) => r.push({ label: x.name, sub: "Evidence", to: "/evidence" }));
    db.claims.filter((x) => x.wsId === w && x.statement.toLowerCase().includes(s)).forEach((x) => r.push({ label: x.statement, sub: "Claim", to: "/claims" }));
    return r.slice(0, 8);
  }, [q, db, me.wsId]);
  return (
    <div className="relative min-w-0 flex-1 sm:max-w-md sm:basis-[28rem]">
      <Search className="pointer-events-none absolute left-4 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
      <input ref={ref} value={q} onChange={(e) => { setQ(e.target.value); setOpen(true); }} onFocus={() => setOpen(true)} onBlur={() => setTimeout(() => setOpen(false), 150)}
        aria-label="Search" placeholder="Search AEhsas" className="h-10 w-full rounded-xl border border-border bg-card pl-10 pr-14 text-sm  placeholder:text-muted-foreground/80 focus:border-primary focus:outline-none focus:ring-4 focus:ring-primary/15" />
      <kbd className="pointer-events-none absolute right-3 top-1/2 hidden -translate-y-1/2 rounded-md border border-border bg-muted px-2 py-1 text-xs font-medium text-muted-foreground sm:block">{typeof navigator !== "undefined" && /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent) ? "⌘K" : "Ctrl K"}</kbd>
      {open && q.trim().length >= 2 && (
        <div className="absolute left-0 right-0 top-12 z-40 overflow-hidden rounded-2xl border border-border bg-card shadow-2xl">
          {results.length ? results.map((r, i) => (
            <button key={i} onMouseDown={() => { navigate(r.to); setQ(""); }} className="flex w-full items-center justify-between gap-4 px-4 py-2 text-left text-sm hover:bg-primary-soft/60">
              <span className="truncate font-semibold">{r.label}</span><span className="shrink-0 text-xs text-muted-foreground">{r.sub}</span>
            </button>
          )) : <p className="px-4 py-4 text-sm text-muted-foreground">No results for "{q}"</p>}
        </div>
      )}
    </div>
  );
}

function Notifications() {
  const db = useDB(); const me = useMe(); const [open, setOpen] = useState(false);
  const items = useMemo(() => {
    if (!me.wsId) return [];
    const out: { label: string; to: string }[] = [];
    const uid = me.user?.id; const rname = (id: string) => db.records.find((r) => r.id === id)?.name ?? "A product";
    (db.approvals ?? []).filter((a) => a.wsId === me.wsId).forEach((a) => {
      if (a.status === "pending" && canPublish(me.role) && a.requestedBy !== uid) out.push({ label: `${a.requestedByName} sent ${rname(a.recordId)} for your approval`, to: `/products/${a.recordId}` });
      if (a.requestedBy === uid && a.status === "rejected") out.push({ label: `${a.decidedByName} asked for changes to ${rname(a.recordId)}`, to: `/products/${a.recordId}` });
      if (a.requestedBy === uid && a.status === "approved" && a.decidedAt && daysFromNow(a.decidedAt) > -7) out.push({ label: `${rname(a.recordId)} was approved and published`, to: "/passports" });
    });
    (db.requests ?? []).filter((q) => q.wsId === me.wsId && requestStatus(q) === "submitted").forEach((q) => out.push({ label: `${q.supplierName} replied to your request`, to: `/requests?open=${q.id}` }));
    db.passports.filter((p) => p.wsId === me.wsId && needsReissue(db, p)).forEach((p) => out.push({ label: `${db.records.find((r) => r.id === p.recordId)?.name} needs reissue`, to: `/passports/${p.id}/compare` }));
    db.evidence.filter((e) => e.wsId === me.wsId && !e.archived && evidenceStatus(e) !== "valid").forEach((e) => out.push({ label: `${e.name}${evidenceStatus(e) === "nofile" ? " has no file" : evidenceStatus(e) === "expired" ? " is expired" : " is expiring soon"}`, to: "/evidence" }));
    db.claims.filter((c) => c.wsId === me.wsId && !c.archived && claimStatus(c, db) === "expired").forEach((c) => out.push({ label: `Claim lost its evidence: ${c.statement}`, to: "/claims" }));
    return out;
  }, [db, me.wsId]);
  return (
    <div className="relative">
      <button aria-label={`Notifications, ${items.length} items`} aria-expanded={open} onClick={() => setOpen((o) => !o)} className="relative flex size-12 items-center justify-center rounded-2xl bg-card text-muted-foreground  hover:text-foreground">
        <Bell className="size-5" />{items.length > 0 && <span className="absolute -right-0.5 -top-0.5 flex size-5 items-center justify-center rounded-full bg-primary text-xs font-medium text-white">{items.length}</span>}
      </button>
      {open && (
        <div className="absolute right-0 top-13 z-40 w-80 overflow-hidden rounded-2xl border border-border bg-card shadow-2xl" onMouseLeave={() => setOpen(false)}>
          <p className="border-b border-border px-4 py-4 text-sm font-medium">Needs attention</p>
          {items.length ? items.map((it, i) => <button key={i} onClick={() => { navigate(it.to); setOpen(false); }} className="block w-full px-4 py-2 text-left text-sm hover:bg-primary-soft/60">{it.label}</button>) : <p className="px-4 py-4 text-sm text-muted-foreground">You are all caught up.</p>}
        </div>
      )}
    </div>
  );
}

/** Help chat. Opens a live chat that reaches the AEhsas team on their phone. Asks first, because the chat sets cookies. */
function HelpButton() {
  const me = useMe(); const [ask, setAsk] = useState(false); const [busy, setBusy] = useState(false); const [err, setErr] = useState(""); const [live, setLive] = useState(false);
  useEffect(() => onChatOpen(setLive), []);
  if (!chatAvailable) return null;
  const who = { name: me.user?.name, email: me.user?.email, company: me.ws?.name };
  const start = async () => { setBusy(true); setErr(""); try { await openChat(who); setAsk(false); } catch { setErr("Chat could not load. Check your connection and try again."); } finally { setBusy(false); } };
  const click = () => { if (chatConsented()) { void openChat(who).catch(() => setAsk(true)); } else setAsk(true); };
  return (
    <>
      {!live && <button type="button" onClick={click} aria-label="Help, chat with the AEhsas team" className="fixed bottom-4 right-4 z-30 flex size-14 items-center justify-center rounded-full bg-primary text-white shadow-lg transition-colors hover:bg-primary-hover sm:bottom-8 sm:right-8"><MessageCircle className="size-6" aria-hidden="true" /></button>}
      {createPortal(<Modal open={ask} onClose={() => setAsk(false)} title="Chat with the AEhsas team" description="Your messages go straight to the AEhsas team."
        footer={<><Button variant="ghost" onClick={() => setAsk(false)}>Not now</Button><Button onClick={() => { rememberChatConsent(); void start(); }} disabled={busy}>{busy ? "Opening chat" : "Start chat"}</Button></>}>
        <p className="text-sm text-muted-foreground">The chat is run by Crisp, a company based in the EU. Starting it sets cookies and shares your name, email and company name with us, so we know who is writing. Please do not send passwords.</p>
        {err && <p role="alert" className="mt-4 text-sm text-destructive">{err}</p>}
      </Modal>, document.body)}
    </>
  );
}

/** The free trial, always in view in the top bar so it never sits below the fold of the menu. */
function TrialChip() {
  const me = useMe(); const ws = me.ws; if (!ws || ws.state !== "trial") return null;
  const days = Math.max(0, daysFromNow(ws.trialEnds)); const soon = days <= 7; const left = `${days} ${days === 1 ? "day" : "days"} left`; const owner = me.role === "owner";
  const cls = cn("inline-flex h-10 shrink-0 items-center gap-2 rounded-2xl border px-4 text-sm font-medium", soon ? "border-transparent bg-warning-soft text-warning" : "border-border bg-card text-foreground");
  const inner = <><Clock className="size-4 shrink-0" aria-hidden="true" /><span className="hidden xl:inline">Free trial, </span><span>{left}</span></>;
  return owner
    ? <button type="button" onClick={() => navigate("/settings?tab=billing")} aria-label={`Free trial, ${left}. Choose a plan`} className={cn(cls, "transition-colors hover:bg-muted")}>{inner}</button>
    : <span className={cls}>{inner}</span>;
}

export function Shell({ children }: { children: ReactNode }) {
  const me = useMe(); const [sheet, setSheet] = useState(false); const path = usePath();
  const [collapsed, setCollapsed] = useState(() => { try { return localStorage.getItem("aehsas.sidebar") === "1"; } catch { return false; } });
  const sync = useSyncExternalStore(syncStore.subscribe, syncStore.get); const old = oldRecords();
  const setup = useSetup();
  const toggle = () => setCollapsed((c) => { const n = !c; try { localStorage.setItem("aehsas.sidebar", n ? "1" : "0"); } catch {} return n; });
  useEffect(() => setSheet(false), [path]);
  const ws = me.ws;
  return (
    <div className="flex min-h-screen">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[60] focus:rounded-xl focus:bg-card focus:px-4 focus:py-2 focus:font-semibold">Skip to content</a>
      <aside aria-label="Sidebar" className={cn("sticky top-0 z-40 bg-background hidden h-screen shrink-0 border-r border-border transition-[width] duration-200 lg:block", collapsed ? "w-20" : "w-64")}><Sidebar collapsed={collapsed} onToggle={toggle} /></aside>
      {sheet && (
        <div className="fixed inset-0 z-50 lg:hidden"><div className="absolute inset-0 bg-black/40" onClick={() => setSheet(false)} />
          <div className="relative h-full w-72 bg-card shadow-2xl animate-in slide-in-from-left"><button aria-label="Close menu" onClick={() => setSheet(false)} className="absolute right-3 top-4 rounded-lg p-2 hover:bg-muted"><X className="size-5" /></button><Sidebar onNavigate={() => setSheet(false)} /></div>
        </div>
      )}
      <div className="flex min-w-0 flex-1 flex-col">
        {me.viewAs && ws && (
          <div className="bg-warning-soft px-4 py-2 text-sm font-medium text-warning sm:px-8">
            <div className="mx-auto flex max-w-[1200px] flex-wrap items-center justify-between gap-2"><span className="flex items-center gap-2"><Eye className="size-4" />Viewing {ws.name} as platform admin, {me.viewAs.mode === "read" ? "read only" : "editing, every change is logged"}.</span>
              <button className="rounded-lg bg-card px-4 py-1 text-xs font-medium text-foreground" onClick={() => { exitViewAs(); navigate("/admin/workspaces"); }}>Exit</button></div>
          </div>
        )}
        <header className="sticky top-0 z-30 flex items-center gap-4 bg-background/85 px-4 py-4 backdrop-blur-md sm:px-8">
          <button aria-label="Open menu" onClick={() => setSheet(true)} className="flex size-12 shrink-0 items-center justify-center rounded-2xl border border-border bg-card lg:hidden"><Menu className="size-5" /></button>
          <GlobalSearch /><div className="hidden flex-1 sm:block" /><TrialChip /><Notifications />
        </header>
        <main id="main" className="mx-auto w-full max-w-[1200px] flex-1 px-4 pb-24 pt-2 sm:px-8">
          <div className="space-y-4">
            {ws?.state === "lapsed" && <Banner tone="amber">This workspace is lapsed and read only. Your QR codes and published passports stay live.{(me.role === "owner") && <button className="ml-1 underline" onClick={() => navigate("/settings?tab=billing")}>Choose a plan</button>}</Banner>}
            {ws?.state === "cancelled" && <Banner tone="red">This workspace is cancelled. It is read only for 90 days, then export only.</Banner>}
            {ws?.state === "suspended" && <Banner tone="red">This workspace is suspended by AEhsas support.</Banner>}
            {sync.state === "offline" && <Banner tone="amber">Your last changes are not saved yet. We keep trying. Leave this page open until this message goes.</Banner>}
            {cloud && old > 0 && me.role === "owner" && <Banner tone="amber" action={<span className="flex gap-2"><Button size="sm" onClick={() => void moveOldRecords()}>Move them</Button><Button size="sm" variant="ghost" onClick={forgetOldRecords}>Delete them</Button></span>}>This browser still holds {old} records from before your data moved to your account.</Banner>}
            {ws?.state === "trial" && daysFromNow(ws.trialEnds) <= 7 && <Banner tone="blue" action={<Button onClick={() => navigate("/settings?tab=billing")}>Choose a plan</Button>}>Your trial ends in {Math.max(0, daysFromNow(ws.trialEnds))} days.</Banner>}
          </div>
          <SetupGuide />
          <div className="mt-4">{children}</div>
        </main>
        <HelpButton />
      </div>
    </div>
  );
}
