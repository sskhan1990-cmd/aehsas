import { useEffect, useRef, useState, type ReactNode } from "react";
import { ChevronsUpDown, ClipboardList, CreditCard, LogOut, PanelLeftClose, PanelLeftOpen, Shield, Building2, UserCog, UserRound, Users as UsersIcon } from "lucide-react";
import { toast } from "sonner";
import { NAV, SETTINGS_ITEM } from "@/nav";
import { navigate, usePath } from "@/lib/router";
import { logout, updateProfile, useDB, useMe } from "@/lib/store";
import { daysFromNow, fmtDate, ROLE_LABEL, stateLabel } from "@/lib/rules";
import { Avatar, Button, Chip, Field, Input, Modal, cn } from "../ui/ui";
import { Logo } from "./Shell";

function useDensity() {
  const get = () => (window.innerHeight <= 650 ? 3 : window.innerHeight <= 780 ? 2 : window.innerHeight <= 860 ? 1 : 0);
  const [d, setD] = useState(get);
  useEffect(() => { const h = () => setD(get()); window.addEventListener("resize", h); return () => window.removeEventListener("resize", h); }, []);
  return d;
}

function Tip({ children, show }: { children: ReactNode; show: boolean }) {
  if (!show) return null;
  return <span role="tooltip" className="pointer-events-none absolute left-full z-50 ml-3 whitespace-nowrap rounded-lg bg-[#0a1230] px-2.5 py-1.5 text-xs font-bold text-white opacity-0 shadow-lg transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100">{children}</span>;
}

function ProfileModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const me = useMe(); const [name, setName] = useState(me.user?.name ?? "");
  useEffect(() => { if (open) setName(me.user?.name ?? ""); }, [open, me.user?.name]);
  if (!me.user) return null;
  const u = me.user; const rows: [string, string][] = [["Email", u.email], ["Role", u.platformAdmin ? "Platform admin" : ROLE_LABEL[u.role]], ["Workspace", me.ws?.name ?? "AEhsas platform"], ["Country", me.ws?.country ?? "Not set"], ["Last sign in", u.lastSignIn ? fmtDate(u.lastSignIn) : "Never"]];
  return (
    <Modal open={open} onClose={onClose} title="Profile details" description="Your own details. Your company details live in Company settings."
      footer={<><Button variant="ghost" onClick={onClose}>Close</Button><Button disabled={!name.trim() || name.trim() === u.name || !!me.viewAs} onClick={() => { if (updateProfile(name)) { toast.success("Profile updated"); onClose(); } }}>Save</Button></>}>
      <div className="flex items-center gap-4"><Avatar name={name || u.name} size={56} /><div><p className="font-semibold">{u.name}</p><p className="text-sm text-muted-foreground">{u.email}</p></div></div>
      <div className="mt-5"><Field label="Full name">{(a) => <Input {...a} value={name} onChange={(e) => setName(e.target.value)} />}</Field></div>
      <dl className="mt-5 divide-y divide-border rounded-2xl border border-border">{rows.map(([k, v]) => <div key={k} className="flex items-center justify-between gap-4 px-4 py-2.5 text-sm"><dt className="text-muted-foreground">{k}</dt><dd className="truncate font-semibold">{v}</dd></div>)}</dl>
      <button className="mt-4 text-sm font-bold text-primary hover:underline" onClick={() => toast.success(`Password reset link sent to ${u.email}`)}>Send me a password reset link</button>
    </Modal>
  );
}

function AccountMenu({ collapsed, onNavigate }: { collapsed: boolean; onNavigate?: () => void }) {
  const me = useMe(); const db = useDB(); const [open, setOpen] = useState(false); const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const down = (e: MouseEvent) => { if (box.current && !box.current.contains(e.target as Node)) setOpen(false); };
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("mousedown", down); document.addEventListener("keydown", key);
    return () => { document.removeEventListener("mousedown", down); document.removeEventListener("keydown", key); };
  }, [open]);
  if (!me.user) return null;
  const u = me.user, ws = me.ws; const mgr = me.role === "owner" || me.role === "admin";
  const go = (to: string) => { setOpen(false); navigate(to); onNavigate?.(); };
  const days = ws ? Math.max(0, daysFromNow(ws.trialEnds)) : 0;
  const item = (icon: ReactNode, label: string, onClick: () => void, extra?: string) => (
    <button role="menuitem" onClick={onClick} className={cn("flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold hover:bg-muted", extra)}>{icon}{label}</button>);
  const wsName = ws?.name ?? "AEhsas platform";
  return (
    <div ref={box} className="relative">
      <button onClick={() => setOpen((o) => !o)} aria-haspopup="menu" aria-expanded={open} aria-label={`Workspace menu, ${wsName}`}
        className={cn("group relative flex w-full items-center gap-3 rounded-2xl bg-white p-2 text-left  transition hover:bg-white", collapsed && "justify-center")}>
        <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-foreground text-base font-semibold text-white">{wsName[0]}</span>
        {!collapsed && <><span className="min-w-0 flex-1"><span className="block truncate text-sm font-semibold leading-tight">{wsName}</span><span className="block truncate text-xs text-muted-foreground">{ws ? `${stateLabel[ws.state]}${ws.state === "trial" ? `, ${days} days left` : ""}` : "Platform"}</span></span><ChevronsUpDown className="size-4 shrink-0 text-muted-foreground" /></>}
        {!open && <Tip show={collapsed}>{wsName}</Tip>}
      </button>
      {open && (
        <div role="menu" className={cn("absolute z-50 w-[min(300px,calc(100vw-2rem))] overflow-hidden rounded-2xl border border-border bg-white shadow-2xl", collapsed ? "left-full top-0 ml-3" : "left-0 top-full mt-2")}>
          {ws && <div className="border-b border-border bg-muted/50 px-4 py-3"><p className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">Workspace</p><p className="font-bold">{ws.name}</p><p className="text-xs text-muted-foreground">{ws.country} · {stateLabel[ws.state]}{ws.state === "trial" ? `, ${days} days left` : ""}</p></div>}
          <div className="p-1.5">
            {item(<Building2 className="size-4" />, "Company settings", () => go("/settings?tab=company"))}
            {mgr && item(<UsersIcon className="size-4" />, "Team and roles", () => go("/settings?tab=team"))}
            {mgr && item(<CreditCard className="size-4" />, "Plan and billing", () => go("/settings?tab=billing"))}
          </div>
        </div>
      )}
      {void db}{void UserCog}
    </div>
  );
}

/** Account menu at the top right, the usual place for profile, settings and sign out. */
export function UserMenu() {
  const me = useMe(); const [open, setOpen] = useState(false); const [profile, setProfile] = useState(false); const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const down = (e: MouseEvent) => { if (box.current && !box.current.contains(e.target as Node)) setOpen(false); };
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("mousedown", down); document.addEventListener("keydown", key);
    return () => { document.removeEventListener("mousedown", down); document.removeEventListener("keydown", key); };
  }, [open]);
  if (!me.user) return null;
  const u = me.user, ws = me.ws; const mgr = me.role === "owner" || me.role === "admin";
  const go = (to: string) => { setOpen(false); navigate(to); };
  const item = (icon: ReactNode, label: string, onClick: () => void, extra?: string) => (
    <button role="menuitem" onClick={onClick} className={cn("flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold hover:bg-muted", extra)}>{icon}{label}</button>);
  return (
    <div ref={box} className="relative">
      <button onClick={() => setOpen((o) => !o)} aria-haspopup="menu" aria-expanded={open} aria-label={`Your account, ${u.name}`} className="flex items-center gap-2 rounded-2xl bg-white p-1.5 pr-3  transition hover:bg-white">
        <Avatar name={u.name} size={36} /><span className="hidden min-w-0 text-left sm:block"><span className="block max-w-[140px] truncate text-sm font-bold leading-tight">{u.name}</span><span className="block text-[11px] text-muted-foreground">{u.platformAdmin && !me.viewAs ? "Platform admin" : ROLE_LABEL[me.role]}</span></span><ChevronsUpDown className="hidden size-4 text-muted-foreground sm:block" />
      </button>
      {open && (
        <div role="menu" className="absolute right-0 top-full z-50 mt-2 w-[min(300px,calc(100vw-2rem))] overflow-hidden rounded-2xl border border-border bg-white shadow-2xl">
          <div className="flex items-center gap-3 border-b border-border p-4"><Avatar name={u.name} size={44} /><div className="min-w-0"><p className="truncate font-semibold">{u.name}</p><p className="truncate text-xs text-muted-foreground">{u.email}</p><Chip className="mt-1.5">{u.platformAdmin ? "Platform admin" : ROLE_LABEL[u.role]}</Chip></div></div>
          <div className="p-1.5">
            {item(<UserRound className="size-4" />, "Profile details", () => { setOpen(false); setProfile(true); })}
            {ws && item(<Building2 className="size-4" />, "Settings", () => go("/settings?tab=company"))}
            {ws && mgr && item(<ClipboardList className="size-4" />, "Audit log", () => go("/settings?tab=audit"))}
            {u.platformAdmin && item(<Shield className="size-4" />, "Platform admin", () => go("/admin"), "text-primary hover:bg-primary-soft")}
            <div className="my-1 border-t border-border" />
            {item(<LogOut className="size-4" />, "Sign out", () => { setOpen(false); logout(); navigate("/login"); })}
          </div>
        </div>
      )}
      <ProfileModal open={profile} onClose={() => setProfile(false)} />
    </div>
  );
}

export function Sidebar({ onNavigate, collapsed = false, onToggle }: { onNavigate?: () => void; collapsed?: boolean; onToggle?: () => void }) {
  const path = usePath().split("?")[0]; const me = useMe(); const db = useDB();
  const active = (p: string) => (p === "/" ? path === "/" : path === p || path.startsWith(p + "/"));
  const ws = me.ws; const mgr = me.role === "owner" || me.role === "admin";
  const d = useDensity(); const days = ws ? Math.max(0, daysFromNow(ws.trialEnds)) : 0; const total = Math.max(1, db.settings.trialDays);
  const used = Math.min(100, Math.max(4, Math.round((1 - days / total) * 100)));
  const planLine = !ws ? "" : ws.state === "trial" ? `${days} ${days === 1 ? "day" : "days"} left` : ws.state === "active" ? "Active plan" : ws.state === "lapsed" ? "Lapsed, read only" : ws.state === "cancelled" ? "Cancelled" : "Suspended";
  return (
    <div className={cn("flex h-full flex-col", collapsed ? "px-3" : "px-4", d ? "py-3.5" : "py-5")}>
      <div className={cn("flex items-center", collapsed ? "flex-col gap-2" : "justify-between px-1")}>
        {collapsed ? <div className="flex size-9 items-center justify-center rounded-xl bg-coral"><svg viewBox="0 0 24 24" className="size-5 text-white" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="M12 3l7 3v5c0 4.5-3 8-7 10-4-2-7-5.5-7-10V6z" /><path d="M9 12l2 2 4-4" /></svg></div> : <Logo />}
        {onToggle && <button onClick={onToggle} aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"} className="group relative hidden size-8 items-center justify-center rounded-lg text-muted-foreground hover:bg-white hover:text-foreground lg:flex">{collapsed ? <PanelLeftOpen className="size-[18px]" /> : <PanelLeftClose className="size-[18px]" />}<Tip show={collapsed}>Expand</Tip></button>}
      </div>
      <div className={d >= 2 ? "mt-2" : d ? "mt-3" : "mt-5"}><AccountMenu collapsed={collapsed} onNavigate={onNavigate} /></div>
      <nav aria-label="Main" className={cn("-mx-2 min-h-0 flex-1 overflow-y-auto overflow-x-hidden px-2 py-1 [scrollbar-width:none]", d >= 2 ? "mt-2" : d ? "mt-3" : "mt-5")}>
        {NAV.map((g, i) => (
          <div key={i} className={cn("space-y-1", i > 0 && (d >= 2 ? "mt-1.5" : d ? "mt-2" : "mt-4"), collapsed && i > 0 && "border-t border-border/70 pt-3")}>
            {g.label && !collapsed && d < 2 && <p className={cn("px-3.5 mono text-[11.5px] font-normal text-muted-foreground", d ? "pb-0" : "pb-1")}>{g.label}</p>}
            {g.items.filter((it) => !it.roles || it.roles.includes(me.role)).map((it) => (
              <a key={it.path} href={it.path} aria-current={active(it.path) ? "page" : undefined} aria-label={collapsed ? it.label : undefined} onClick={(e) => { e.preventDefault(); navigate(it.path); onNavigate?.(); }}
                className={cn("group relative flex items-center rounded-2xl text-sm font-semibold transition-all", collapsed ? (d ? "size-10" : "size-12") + " mx-auto justify-center" : d >= 2 ? "gap-3 px-3.5 py-1.5" : d ? "gap-3 px-3.5 py-2" : "gap-3 px-3.5 py-2.5", active(it.path) ? "bg-muted text-foreground" : "text-muted-foreground hover:bg-muted/60 hover:text-foreground")}>
                <it.icon className={cn("size-[18px] shrink-0", active(it.path) && "text-coral")} strokeWidth={2.1} />{!collapsed && it.label}<Tip show={collapsed}>{it.label}</Tip>
              </a>
            ))}
          </div>
        ))}
      </nav>
      {ws && (() => { const it = SETTINGS_ITEM; const on = active(it.path); return (
        <a href={it.path} aria-current={on ? "page" : undefined} aria-label={collapsed ? it.label : undefined} onClick={(e) => { e.preventDefault(); navigate("/settings?tab=company"); onNavigate?.(); }}
          className={cn("group relative mt-2 flex items-center rounded-2xl text-sm font-semibold transition-all", collapsed ? "mx-auto size-11 justify-center" : d >= 2 ? "gap-3 px-3.5 py-1.5" : "gap-3 px-3.5 py-2.5", on ? "bg-muted text-foreground" : "text-muted-foreground hover:bg-muted/60 hover:text-foreground")}>
          <it.icon className={cn("size-[18px] shrink-0", on && "text-coral")} strokeWidth={2.1} />{!collapsed && it.label}<Tip show={collapsed}>{it.label}</Tip>
        </a>); })()}
      {ws && (collapsed ? (
        <button onClick={() => mgr && (navigate("/settings?tab=billing"), onNavigate?.())} aria-label={`Plan: ${planLine}`} className={cn("group relative mx-auto mt-3 flex flex-col items-center justify-center rounded-2xl bg-foreground text-white", d ? "size-10" : "size-12")}>
          <span className="text-base font-semibold leading-none">{ws.state === "trial" ? days : ws.state === "active" ? "OK" : "!"}</span><span className="text-[9px] font-bold uppercase text-white/70">{ws.state === "trial" ? "days" : "plan"}</span><Tip show>{planLine}</Tip>
        </button>
      ) : (
        <div {...(mgr && d >= 2 ? { role: "button", tabIndex: 0, onClick: () => { navigate("/settings?tab=billing"); onNavigate?.(); }, onKeyDown: (e: React.KeyboardEvent) => { if (e.key === "Enter") { navigate("/settings?tab=billing"); onNavigate?.(); } } } : {})} className={cn("mt-2 rounded-2xl border border-border bg-muted/60", d ? "p-3" : "p-4", mgr && d >= 2 && "cursor-pointer hover:bg-muted")}>
          {d < 2 && <p className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">{ws.state === "trial" ? "Free trial" : "Plan"}</p>}
          {ws.state === "trial" && <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-border"><div className="h-full rounded-full bg-coral" style={{ width: `${used}%` }} /></div>}
          <p className="mt-2 text-sm font-semibold">{ws.state === "trial" ? `Your trial ends in ${days} ${days === 1 ? "day" : "days"}` : planLine}</p>
          {mgr && d < 2 && <button onClick={() => { navigate("/settings?tab=billing"); onNavigate?.(); }} className="mt-2.5 w-full rounded-xl bg-foreground py-2 text-xs font-semibold text-white transition hover:bg-foreground/90">{ws.state === "active" ? "Manage plan" : "Choose a plan"}</button>}
        </div>
      ))}
    </div>
  );
}
