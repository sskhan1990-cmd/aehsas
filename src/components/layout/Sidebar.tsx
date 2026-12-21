import { useEffect, useRef, useState, type ReactNode } from "react";
import { ChevronsUpDown, ClipboardList, CreditCard, LogOut, PanelLeftClose, PanelLeftOpen, Shield, Building2, UserCog, UserRound, Users as UsersIcon } from "lucide-react";
import { toast } from "sonner";
import { NAV, SETTINGS_ITEM } from "@/nav";
import { navigate, usePath } from "@/lib/router";
import { logout, updateProfile, useDB, useMe } from "@/lib/store";
import { daysFromNow, fmtDate, ROLE_LABEL, stateLabel } from "@/lib/rules";
import { Avatar, Button, Chip, Field, Input, Modal, SavedNote, cn } from "../ui/ui";
import { Logo } from "./Shell";

function useDensity() {
  const get = () => (window.innerHeight <= 735 ? 3 : window.innerHeight <= 830 ? 2 : window.innerHeight <= 980 ? 1 : 0);
  const [d, setD] = useState(get);
  useEffect(() => { const h = () => setD(get()); window.addEventListener("resize", h); return () => window.removeEventListener("resize", h); }, []);
  return d;
}

function Tip({ children, show }: { children: ReactNode; show: boolean }) {
  if (!show) return null;
  return <span role="tooltip" className="pointer-events-none absolute left-full z-50 ml-4 whitespace-nowrap rounded-lg bg-foreground px-2 py-2 text-xs font-medium text-white opacity-0 shadow-lg transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100">{children}</span>;
}

function ProfileModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const me = useMe(); const [name, setName] = useState(me.user?.name ?? ""); const [savedAt, setSavedAt] = useState<Date | null>(null);
  useEffect(() => { if (open) setName(me.user?.name ?? ""); }, [open, me.user?.name]);
  useEffect(() => { if (open) setSavedAt(null); }, [open]);
  if (!me.user) return null;
  const u = me.user; const rows: [string, string][] = [["Email", u.email], ["Role", u.platformAdmin ? "Platform admin" : ROLE_LABEL[u.role]], ["Workspace", me.ws?.name ?? "AEhsas platform"], ["Country", me.ws?.country ?? "Not set"], ["Last sign in", u.lastSignIn ? fmtDate(u.lastSignIn) : "Never"]];
  return (
    <Modal open={open} onClose={onClose} title="Profile details" description="Your own details. Your company details live in Company settings."
      footer={<><Button variant="ghost" onClick={onClose}>Close</Button><SavedNote at={savedAt} /><Button disabled={!name.trim() || name.trim() === u.name || !!me.viewAs} onClick={() => { if (updateProfile(name)) setSavedAt(new Date()); }}>Save</Button></>}>
      <div className="flex items-center gap-4"><Avatar name={name || u.name} size={56} /><div><p className="font-semibold">{u.name}</p><p className="text-sm text-muted-foreground">{u.email}</p></div></div>
      <div className="mt-6"><Field label="Full name">{(a) => <Input {...a} value={name} onChange={(e) => { setName(e.target.value); setSavedAt(null); }} />}</Field></div>
      <dl className="mt-6 divide-y divide-border rounded-2xl border border-border">{rows.map(([k, v]) => <div key={k} className="flex items-center justify-between gap-4 px-4 py-2 text-sm"><dt className="text-muted-foreground">{k}</dt><dd className="truncate font-semibold">{v}</dd></div>)}</dl>
      <button className="mt-4 text-sm font-medium text-primary hover:underline" onClick={() => toast.success(`Password reset link sent to ${u.email}`)}>Send me a password reset link</button>
    </Modal>
  );
}

function WorkspaceHeader({ collapsed }: { collapsed: boolean }) {
  const me = useMe(); const ws = me.ws; const wsName = ws?.name ?? "AEhsas platform";
  const days = ws ? Math.max(0, daysFromNow(ws.trialEnds)) : 0;
  return (
    <div role={collapsed ? "img" : undefined} aria-label={collapsed ? `Company: ${wsName}` : undefined} className={cn("flex w-full items-center gap-4 rounded-2xl bg-card p-2", collapsed && "justify-center")}>
      <span aria-hidden className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-foreground text-white"><Building2 className="size-5" /></span>
      {!collapsed && <span className="min-w-0 flex-1"><span className="block truncate text-sm font-medium leading-5"><span className="sr-only">Company: </span>{wsName}</span><span className="block truncate text-xs text-muted-foreground">{ws ? (ws.state === "active" ? `${ws.plan ?? "Paid"} plan` : `${stateLabel[ws.state]}${ws.state === "trial" ? `, ${days} ${days === 1 ? "day" : "days"} left` : ""}`) : "Platform admin"}</span></span>}
    </div>
  );
}

/** Account menu pinned at the bottom of the sidebar: who you are, profile, audit log and sign out. */
export function UserMenu({ collapsed = false, onNavigate }: { collapsed?: boolean; onNavigate?: () => void }) {
  const me = useMe(); const [open, setOpen] = useState(false); const [profile, setProfile] = useState(false); const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const down = (e: MouseEvent) => { if (box.current && !box.current.contains(e.target as Node)) setOpen(false); };
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("mousedown", down); document.addEventListener("keydown", key);
    return () => { document.removeEventListener("mousedown", down); document.removeEventListener("keydown", key); };
  }, [open]);
  if (!me.user) return null;
  const u = me.user, ws = me.ws; const mgr = me.role === "owner";
  const go = (to: string) => { setOpen(false); navigate(to); onNavigate?.(); };
  const roleText = u.platformAdmin ? "Platform admin" : ROLE_LABEL[u.role];
  const item = (icon: ReactNode, label: string, onClick: () => void, extra?: string) => (
    <button role="menuitem" onClick={onClick} className={cn("flex w-full items-center gap-4 rounded-xl px-4 py-2 text-sm font-medium hover:bg-muted", extra)}>{icon}{label}</button>);
  return (
    <div ref={box} className="relative">
      <button onClick={() => setOpen((o) => !o)} aria-haspopup="menu" aria-expanded={open} aria-label={collapsed ? `Signed in as ${u.name}, account menu` : undefined}
        className={cn("group relative flex w-full items-center gap-4 rounded-2xl p-2 text-left transition hover:bg-card", collapsed && "justify-center")}>
        <span aria-hidden><Avatar name={u.name} size={40} /></span>
        {!collapsed && <><span className="min-w-0 flex-1"><span className="block truncate text-sm font-medium leading-5"><span className="sr-only">Signed in as </span>{u.name}</span><span className="block truncate text-xs text-muted-foreground">{roleText}</span></span><ChevronsUpDown aria-hidden className="size-4 shrink-0 text-muted-foreground" /></>}
        {!open && <Tip show={collapsed}>{u.name}</Tip>}
      </button>
      {open && (
        <div role="menu" className={cn("absolute z-50 w-[min(280px,calc(100vw-2rem))] overflow-hidden rounded-2xl border border-border bg-card shadow-2xl", collapsed ? "bottom-0 left-full ml-4" : "bottom-full left-0 mb-2")}>
          <div className="border-b border-border px-4 py-4"><p className="text-xs font-medium text-muted-foreground">Signed in as</p><p className="mt-1 truncate font-semibold">{u.name}</p><p className="truncate text-xs text-muted-foreground">{u.email}</p><p className="mt-1 truncate text-xs text-muted-foreground">{roleText}{ws ? ` at ${ws.name}` : ""}</p></div>
          <div className="p-2">
            {item(<UserRound className="size-4" />, "Profile details", () => { setOpen(false); setProfile(true); })}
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
  const ws = me.ws;
  const d = useDensity();
  return (
    <div className={cn("flex h-full flex-col", collapsed ? "px-4" : "px-4", d >= 3 ? "py-2" : d ? "py-4" : "py-6")}>
      <div className={cn("flex items-center", collapsed ? "flex-col gap-2" : "justify-between px-2")}>
        {collapsed ? <div className="flex size-10 items-center justify-center rounded-xl bg-coral"><svg viewBox="0 0 24 24" className="size-5 text-white" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="M12 3l7 3v5c0 4.5-3 8-7 10-4-2-7-5.5-7-10V6z" /><path d="M9 12l2 2 4-4" /></svg></div> : <Logo />}
        {onToggle && <button onClick={onToggle} aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"} className="group relative hidden size-8 items-center justify-center rounded-lg text-muted-foreground hover:bg-card hover:text-foreground lg:flex">{collapsed ? <PanelLeftOpen className="size-5" /> : <PanelLeftClose className="size-5" />}<Tip show={collapsed}>Expand</Tip></button>}
      </div>
      <div className={d >= 2 ? "mt-2" : d ? "mt-4" : "mt-6"}><WorkspaceHeader collapsed={collapsed} /></div>
      <nav aria-label="Main" className={cn("-mx-2 min-h-0 flex-1 overflow-y-auto overflow-x-hidden px-2 py-1 [scrollbar-width:none]", d >= 2 ? "mt-2" : d ? "mt-4" : "mt-6")}>
        {NAV.map((g, i) => (
          <div key={i} className={cn(d >= 3 ? "space-y-0" : "space-y-1", i > 0 && "border-t border-border", i > 0 && (d >= 2 ? "mt-1 pt-1" : d ? "mt-2 pt-2" : "mt-2 pt-2"))}>
            {g.label && !collapsed && d < 3 && <p className={cn("px-4 text-xs font-medium text-muted-foreground")}>{g.label}</p>}
            {g.items.filter((it) => !it.roles || it.roles.includes(me.role)).map((it) => (
              <a key={it.path} href={it.path} aria-current={active(it.path) ? "page" : undefined} aria-label={collapsed ? it.label : undefined} onClick={(e) => { e.preventDefault(); navigate(it.path); onNavigate?.(); }}
                className={cn("group relative flex items-center rounded-2xl text-sm font-medium transition-all", collapsed ? "mx-auto size-10 justify-center" : cn("gap-4 px-4", d >= 3 ? "h-7" : d ? "h-8" : "h-10"), active(it.path) ? "bg-muted text-foreground" : "text-muted-foreground hover:bg-muted/60 hover:text-foreground")}>
                <it.icon className={cn("size-5 shrink-0", active(it.path) && "text-coral")} strokeWidth={2.1} />{!collapsed && it.label}<Tip show={collapsed}>{it.label}</Tip>
              </a>
            ))}
          </div>
        ))}
      </nav>
      <div className="mt-2">
      {ws && (() => { const it = SETTINGS_ITEM; const on = active(it.path); return (
        <a href={it.path} aria-current={on ? "page" : undefined} aria-label={collapsed ? it.label : undefined} onClick={(e) => { e.preventDefault(); navigate("/settings?tab=company"); onNavigate?.(); }}
          className={cn("group relative flex items-center rounded-2xl text-sm font-medium transition-all", collapsed ? "mx-auto size-10 justify-center" : cn("gap-4 px-4", d >= 3 ? "h-7" : d ? "h-8" : "h-10"), on ? "bg-muted text-foreground" : "text-muted-foreground hover:bg-muted/60 hover:text-foreground")}>
          <it.icon className={cn("size-5 shrink-0", on && "text-coral")} strokeWidth={2.1} />{!collapsed && it.label}<Tip show={collapsed}>{it.label}</Tip>
        </a>); })()}
        <div className={cn("border-t border-border", d >= 3 ? "mt-1 pt-1" : "mt-2 pt-2")}>
          <UserMenu collapsed={collapsed} onNavigate={onNavigate} />
        </div>
      </div>
    </div>
  );
}
