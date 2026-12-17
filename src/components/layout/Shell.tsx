import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Bell, ChevronDown, Eye, LogOut, Menu, Search, Shield, ShieldCheck, X } from "lucide-react";
import { NAV, SETTINGS_ITEM } from "@/nav";
import { navigate, usePath } from "@/lib/router";
import { exitViewAs, logout, useDB, useMe } from "@/lib/store";
import { claimStatus, daysFromNow, evidenceStatus, needsReissue, ROLE_LABEL } from "@/lib/rules";
import { Avatar, Banner, Button, cn } from "../ui/ui";

export function Logo({ light }: { light?: boolean }) {
  return (
    <div className="flex items-center gap-2.5">
      <div className="flex size-9 items-center justify-center rounded-xl bg-gradient-to-br from-primary to-cyan shadow-[0_8px_18px_-6px_rgba(10,92,255,0.8)]"><ShieldCheck className="size-5 text-white" strokeWidth={2.4} /></div>
      <span className={cn("text-xl font-extrabold tracking-tight", light && "text-white")}>AEhsas</span>
    </div>
  );
}

function Sidebar({ onNavigate }: { onNavigate?: () => void }) {
  const path = usePath().split("?")[0];
  const me = useMe();
  const active = (p: string) => (p === "/" ? path === "/" : path === p || path.startsWith(p + "/"));
  const ws = me.ws;
  const trialDays = ws ? Math.max(0, daysFromNow(ws.trialEnds)) : 0;
  const Item = ({ p, label, Icon }: { p: string; label: string; Icon: any }) => (
    <a href={p} aria-current={active(p) ? "page" : undefined} onClick={(e) => { e.preventDefault(); navigate(p); onNavigate?.(); }}
      className={cn("flex items-center gap-3 rounded-2xl px-3.5 py-2.5 text-sm font-semibold transition-all", active(p) ? "bg-primary text-white shadow-[0_10px_22px_-8px_rgba(10,92,255,0.8)]" : "text-muted-foreground hover:bg-white hover:text-foreground")}>
      <Icon className="size-[18px]" strokeWidth={2.1} />{label}
    </a>
  );
  return (
    <div className="flex h-full flex-col px-4 py-6">
      <div className="px-2"><Logo /></div>
      <nav aria-label="Main" className="mt-8 flex-1 space-y-5 overflow-y-auto">
        {NAV.map((g, i) => (
          <div key={i} className="space-y-1">
            {g.label && <p className="px-3.5 pb-1 text-[11px] font-bold uppercase tracking-[0.12em] text-muted-foreground/70">{g.label}</p>}
            {g.items.filter((it) => !it.roles || it.roles.includes(me.role)).map((it) => <Item key={it.path} p={it.path} label={it.label} Icon={it.icon} />)}
          </div>
        ))}
      </nav>
      <div className="mt-4 space-y-3">
        {ws && (
          <div className="rounded-2xl bg-gradient-to-br from-navy to-primary p-4 text-white">
            <p className="text-[11px] font-bold uppercase tracking-wider text-white/70">Plan</p>
            <p className="mt-1 text-sm font-extrabold">{ws.state === "trial" ? `Trial, ${trialDays} days left` : ws.state === "active" ? "Active" : ws.state === "lapsed" ? "Lapsed, read only" : ws.state === "cancelled" ? "Cancelled" : "Suspended"}</p>
            {(me.role === "owner" || me.role === "admin") && <button onClick={() => { navigate("/settings?tab=billing"); onNavigate?.(); }} className="mt-2 text-xs font-bold text-white/90 underline-offset-2 hover:underline">{ws.state === "active" ? "Manage plan" : "Choose a plan"}</button>}
          </div>
        )}
        <Item p={SETTINGS_ITEM.path} label={SETTINGS_ITEM.label} Icon={SETTINGS_ITEM.icon} />
      </div>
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
    db.records.filter((x) => x.wsId === w && (x.name + x.code).toLowerCase().includes(s)).forEach((x) => r.push({ label: x.name, sub: `${x.kind === "batch" ? "Batch" : "Product"} · ${x.code}`, to: `/products/${x.id}` }));
    db.passports.filter((x) => x.wsId === w && x.id.toLowerCase().includes(s)).forEach((x) => r.push({ label: x.id, sub: "Passport", to: `/passports/${x.id}` }));
    db.materials.filter((x) => x.wsId === w && x.name.toLowerCase().includes(s)).forEach((x) => r.push({ label: x.name, sub: x.type === "material" ? "Material" : "Component", to: "/materials" }));
    db.factories.filter((x) => x.wsId === w && x.name.toLowerCase().includes(s)).forEach((x) => r.push({ label: x.name, sub: "Factory", to: "/factories" }));
    db.artisans.filter((x) => x.wsId === w && (x.publicName + x.code).toLowerCase().includes(s)).forEach((x) => r.push({ label: x.publicName, sub: "Artisan", to: "/artisans" }));
    db.evidence.filter((x) => x.wsId === w && x.name.toLowerCase().includes(s)).forEach((x) => r.push({ label: x.name, sub: "Evidence", to: "/evidence" }));
    db.claims.filter((x) => x.wsId === w && x.statement.toLowerCase().includes(s)).forEach((x) => r.push({ label: x.statement, sub: "Claim", to: "/claims" }));
    return r.slice(0, 8);
  }, [q, db, me.wsId]);
  return (
    <div className="relative min-w-0 flex-1 sm:max-w-md sm:flex-none sm:basis-full">
      <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
      <input ref={ref} value={q} onChange={(e) => { setQ(e.target.value); setOpen(true); }} onFocus={() => setOpen(true)} onBlur={() => setTimeout(() => setOpen(false), 150)}
        aria-label="Search" placeholder="Search products, passports, evidence" className="h-11 w-full rounded-2xl border border-transparent bg-white/80 pl-10 pr-14 text-sm shadow-sm placeholder:text-muted-foreground/80 focus:border-primary focus:outline-none focus:ring-4 focus:ring-primary/15" />
      <kbd className="pointer-events-none absolute right-3 top-1/2 hidden -translate-y-1/2 rounded-md border border-border bg-muted px-1.5 py-0.5 text-[10px] font-bold text-muted-foreground sm:block">Ctrl K</kbd>
      {open && q.trim().length >= 2 && (
        <div className="absolute left-0 right-0 top-12 z-40 overflow-hidden rounded-2xl border border-border bg-white shadow-2xl">
          {results.length ? results.map((r, i) => (
            <button key={i} onMouseDown={() => { navigate(r.to); setQ(""); }} className="flex w-full items-center justify-between gap-3 px-4 py-2.5 text-left text-sm hover:bg-primary-soft/60">
              <span className="truncate font-semibold">{r.label}</span><span className="shrink-0 text-xs text-muted-foreground">{r.sub}</span>
            </button>
          )) : <p className="px-4 py-3 text-sm text-muted-foreground">No results for "{q}"</p>}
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
    db.passports.filter((p) => p.wsId === me.wsId && needsReissue(db, p)).forEach((p) => out.push({ label: `${db.records.find((r) => r.id === p.recordId)?.name} needs reissue`, to: `/passports/${p.id}` }));
    db.evidence.filter((e) => e.wsId === me.wsId && !e.archived && evidenceStatus(e) !== "valid").forEach((e) => out.push({ label: `${e.name} is ${evidenceStatus(e) === "expired" ? "expired" : "expiring soon"}`, to: "/evidence" }));
    db.claims.filter((c) => c.wsId === me.wsId && !c.archived && claimStatus(c, db) === "expired").forEach((c) => out.push({ label: `Claim lost its evidence: ${c.statement}`, to: "/claims" }));
    return out;
  }, [db, me.wsId]);
  return (
    <div className="relative">
      <button aria-label={`Notifications, ${items.length} items`} aria-expanded={open} onClick={() => setOpen((o) => !o)} className="relative flex size-11 items-center justify-center rounded-2xl bg-white/80 text-muted-foreground shadow-sm hover:text-foreground">
        <Bell className="size-5" />{items.length > 0 && <span className="absolute -right-0.5 -top-0.5 flex size-5 items-center justify-center rounded-full bg-primary text-[10px] font-bold text-white">{items.length}</span>}
      </button>
      {open && (
        <div className="absolute right-0 top-13 z-40 w-80 overflow-hidden rounded-2xl border border-border bg-white shadow-2xl" onMouseLeave={() => setOpen(false)}>
          <p className="border-b border-border px-4 py-3 text-sm font-extrabold">Needs attention</p>
          {items.length ? items.map((it, i) => <button key={i} onClick={() => { navigate(it.to); setOpen(false); }} className="block w-full px-4 py-2.5 text-left text-sm hover:bg-primary-soft/60">{it.label}</button>) : <p className="px-4 py-4 text-sm text-muted-foreground">You are all caught up.</p>}
        </div>
      )}
    </div>
  );
}

function UserMenu() {
  const me = useMe(); const [open, setOpen] = useState(false);
  if (!me.user) return null;
  return (
    <div className="relative">
      <button onClick={() => setOpen((o) => !o)} aria-expanded={open} className="flex items-center gap-3 rounded-2xl bg-white/80 py-1.5 pl-1.5 pr-3 shadow-sm hover:bg-white">
        <Avatar name={me.user.name} size={36} />
        <span className="hidden text-left sm:block"><span className="block text-sm font-bold leading-tight">{me.user.name}</span><span className="block text-xs text-muted-foreground">{me.user.platformAdmin ? "Platform admin" : ROLE_LABEL[me.user.role]}</span></span>
        <ChevronDown className="size-4 text-muted-foreground" />
      </button>
      {open && (
        <div className="absolute right-0 top-14 z-40 w-60 overflow-hidden rounded-2xl border border-border bg-white p-1.5 shadow-2xl" onMouseLeave={() => setOpen(false)}>
          <p className="px-3 py-2 text-xs text-muted-foreground">{me.user.email}</p>
          {me.user.platformAdmin && <button onClick={() => { navigate("/admin"); setOpen(false); }} className="flex w-full items-center gap-2 rounded-xl px-3 py-2.5 text-sm font-bold text-primary hover:bg-primary-soft"><Shield className="size-4" />Platform admin</button>}
          <button onClick={() => { logout(); navigate("/login"); }} className="flex w-full items-center gap-2 rounded-xl px-3 py-2.5 text-sm font-semibold hover:bg-muted"><LogOut className="size-4" />Sign out</button>
        </div>
      )}
    </div>
  );
}

export function Shell({ children }: { children: ReactNode }) {
  const me = useMe(); const [sheet, setSheet] = useState(false); const path = usePath();
  useEffect(() => setSheet(false), [path]);
  const ws = me.ws;
  return (
    <div className="flex min-h-screen">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[60] focus:rounded-xl focus:bg-white focus:px-4 focus:py-2 focus:font-bold">Skip to content</a>
      <aside className="glass sticky top-0 hidden h-screen w-[264px] shrink-0 border-r border-white/70 lg:block"><Sidebar /></aside>
      {sheet && (
        <div className="fixed inset-0 z-50 lg:hidden"><div className="absolute inset-0 bg-[#0a1230]/45 backdrop-blur-sm" onClick={() => setSheet(false)} />
          <div className="relative h-full w-[280px] bg-white shadow-2xl animate-in slide-in-from-left"><button aria-label="Close menu" onClick={() => setSheet(false)} className="absolute right-3 top-4 rounded-lg p-1.5 hover:bg-muted"><X className="size-5" /></button><Sidebar onNavigate={() => setSheet(false)} /></div>
        </div>
      )}
      <div className="flex min-w-0 flex-1 flex-col">
        {me.viewAs && ws && (
          <div className="bg-warning-soft px-4 py-2.5 text-sm font-bold text-warning sm:px-8">
            <div className="mx-auto flex max-w-[1200px] flex-wrap items-center justify-between gap-2"><span className="flex items-center gap-2"><Eye className="size-4" />Viewing {ws.name} as platform admin, {me.viewAs.mode === "read" ? "read only" : "editing, every change is logged"}.</span>
              <button className="rounded-lg bg-white px-3 py-1 text-xs font-bold text-foreground" onClick={() => { exitViewAs(); navigate("/admin/workspaces"); }}>Exit</button></div>
          </div>
        )}
        <header className="sticky top-0 z-30 flex items-center gap-3 bg-background/70 px-4 py-4 backdrop-blur-xl sm:px-8">
          <button aria-label="Open menu" onClick={() => setSheet(true)} className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-white/80 shadow-sm lg:hidden"><Menu className="size-5" /></button>
          <GlobalSearch /><div className="hidden flex-1 sm:block" /><Notifications /><UserMenu />
        </header>
        <main id="main" className="mx-auto w-full max-w-[1200px] flex-1 px-4 pb-16 pt-2 sm:px-8">
          <div className="space-y-4">
            {ws?.state === "lapsed" && <Banner tone="amber">This workspace is lapsed and read only. Your QR codes and published passports stay live.{(me.role === "owner" || me.role === "admin") && <button className="ml-1 underline" onClick={() => navigate("/settings?tab=billing")}>Choose a plan</button>}</Banner>}
            {ws?.state === "cancelled" && <Banner tone="red">This workspace is cancelled. It is read only for 90 days, then export only.</Banner>}
            {ws?.state === "suspended" && <Banner tone="red">This workspace is suspended by AEhsas support.</Banner>}
            {ws?.state === "trial" && daysFromNow(ws.trialEnds) <= 7 && <Banner tone="blue" action={<Button size="sm" onClick={() => navigate("/settings?tab=billing")}>Choose a plan</Button>}>Your trial ends in {Math.max(0, daysFromNow(ws.trialEnds))} days.</Banner>}
          </div>
          <div className="mt-4">{children}</div>
        </main>
      </div>
    </div>
  );
}
