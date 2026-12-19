import { useState } from "react";
import { ArrowRight, ArrowLeft, Building2, Eye, LayoutDashboard, LogOut, Pencil, QrCode, ScrollText, Settings as Cog, Shield, Users as UsersIcon } from "lucide-react";
import { toast } from "sonner";
import { navigate, usePath, match, query } from "@/lib/router";
import { adminDisableUser, adminResetPassword, adminRevoke, exitViewAs, extendTrial, logout, setPlatformSettings, setWsState, startViewAs, useDB, useMe } from "@/lib/store";
import { daysFromNow, evidenceStatus, fmtDate, fmtDateTime, latest, needsReissue, ROLE_LABEL, stateLabel } from "@/lib/rules";
import type { WsState } from "@/lib/types";
import { Avatar, Button, Card, Chip, Confirm, DataTable, Empty, Field, Input, PageHeader, Select, Textarea, cn } from "@/components/ui/ui";
import { Logo } from "@/components/layout/Shell";

const TABS = [["", "Overview", LayoutDashboard], ["workspaces", "Workspaces", Building2], ["users", "Users", UsersIcon], ["passports", "Passports", QrCode], ["audit", "Audit log", ScrollText], ["settings", "Platform settings", Cog]] as const;
const tone = (s: WsState) => (s === "active" ? "green" : s === "trial" ? "blue" : s === "lapsed" ? "amber" : "red") as any;

export function Admin() {
  const me = useMe(); const path = usePath().split("?")[0];
  if (!me.user?.platformAdmin) return <NotFound />;
  const seg = path.replace(/^\/admin\/?/, "").split("/");
  const wsDetail = match(path, "/admin/workspaces/:id");
  const view = wsDetail ? <WorkspaceDetail id={wsDetail.id} /> : seg[0] === "workspaces" ? <Workspaces /> : seg[0] === "users" ? <Users /> : seg[0] === "passports" ? <AllPassports /> : seg[0] === "audit" ? <AuditAll /> : seg[0] === "settings" ? <PlatformSettings /> : <Overview />;
  const link = (k: string) => `/admin${k ? "/" + k : ""}`;
  return (
    <div className="flex min-h-screen">
      <aside className="glass sticky top-0 hidden h-screen w-[264px] shrink-0 flex-col border-r border-white/70 px-4 py-6 lg:flex">
        <div className="px-2"><Logo /></div>
        <div className="mt-4 px-2"><Chip tone="navy"><Shield className="size-3" />Platform admin</Chip></div>
        <nav aria-label="Admin" className="mt-8 flex-1 space-y-1">
          {TABS.map(([k, l, I]) => { const on = (seg[0] ?? "") === k; return (
            <a key={k} href={link(k)} aria-current={on ? "page" : undefined} onClick={(e) => { e.preventDefault(); navigate(link(k)); }}
              className={cn("flex items-center gap-3 rounded-2xl px-3.5 py-2.5 text-sm font-medium transition-all", on ? "bg-primary text-white shadow-[0_10px_22px_-8px_rgba(10,92,255,0.8)]" : "text-muted-foreground hover:bg-white hover:text-foreground")}><I className="size-[18px]" strokeWidth={2.1} />{l}</a>); })}
        </nav>
        <div className="space-y-1">
          <button onClick={() => { exitViewAs(); navigate("/"); }} className="flex w-full items-center gap-3 rounded-2xl px-3.5 py-2.5 text-sm font-medium text-muted-foreground hover:bg-white hover:text-foreground"><Eye className="size-[18px]" />Open my app</button>
          <button onClick={() => { logout(); navigate("/login"); }} className="flex w-full items-center gap-3 rounded-2xl px-3.5 py-2.5 text-sm font-medium text-muted-foreground hover:bg-white hover:text-foreground"><LogOut className="size-[18px]" />Sign out</button>
        </div>
      </aside>
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-3 bg-navy-deep px-4 py-3 text-white lg:hidden"><Logo light /><Chip className="bg-white text-primary">Admin</Chip><div className="flex-1" /><button onClick={() => { logout(); navigate("/login"); }} aria-label="Sign out"><LogOut className="size-5" /></button></div>
        <nav aria-label="Admin sections" className="flex gap-1 overflow-x-auto px-4 pt-4 lg:hidden">{TABS.map(([k, l]) => { const on = (seg[0] ?? "") === k; return <a key={k} href={link(k)} onClick={(e) => { e.preventDefault(); navigate(link(k)); }} className={cn("shrink-0 rounded-xl px-3.5 py-2 text-sm font-medium", on ? "bg-primary text-white" : "bg-white text-muted-foreground")}>{l}</a>; })}</nav>
        <main className="mx-auto max-w-[1200px] px-4 pb-16 pt-8 sm:px-8">{view}</main>
      </div>
    </div>
  );
}
export function NotFound() { return <div className="flex min-h-screen items-center justify-center p-6"><div className="max-w-sm rounded-3xl bg-white p-10 text-center shadow-card"><h1 className="text-xl font-semibold">Page not found</h1><p className="mt-2 text-sm text-muted-foreground">This page does not exist or you do not have access.</p><Button className="mt-5" onClick={() => navigate("/")}>Go home</Button></div></div>; }

function Kpi({ label, value, hint, to, tone: t }: { label: string; value: number; hint?: string; to: string; tone?: "red" | "amber" | "green" | "blue" }) {
  const c = t === "red" ? "text-destructive" : t === "amber" ? "text-amber-600" : t === "green" ? "text-emerald-600" : "text-foreground";
  return (<button onClick={() => navigate(to)} className="group rounded-2xl border border-border bg-white p-5 text-left shadow-card transition hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-lg focus-visible:outline-2 focus-visible:outline-primary">
    <div className="flex items-start justify-between"><p className="text-sm font-medium text-muted-foreground">{label}</p><ArrowRight className="size-4 text-muted-foreground opacity-0 transition group-hover:opacity-100" /></div>
    <p className={cn("mt-2 text-4xl font-semibold", c)}>{value}</p>{hint && <p className="mt-1 text-xs text-muted-foreground">{hint}</p>}</button>);
}
function Overview() {
  const db = useDB();
  const live = db.workspaces;
  const trials = live.filter((w) => w.state === "trial"), ending = trials.filter((w) => daysFromNow(w.trialEnds) <= 7);
  const pub = db.passports.filter((p) => p.status === "published"), reissue = pub.filter((p) => needsReissue(db, p));
  const expiring = db.evidence.filter((e) => !e.archived && evidenceStatus(e) !== "valid");
  const attention: { key: string; text: string; sub: string; to: string; tone: "red" | "amber" }[] = [
    ...ending.map((w) => ({ key: "t" + w.id, text: `${w.name} trial ends in ${Math.max(0, daysFromNow(w.trialEnds))} days`, sub: "Follow up before it lapses", to: `/admin/workspaces/${w.id}`, tone: "amber" as const })),
    ...live.filter((w) => w.state === "lapsed").map((w) => ({ key: "l" + w.id, text: `${w.name} has lapsed`, sub: "Read only, passports stay live", to: `/admin/workspaces/${w.id}`, tone: "red" as const })),
    ...live.filter((w) => w.state === "suspended").map((w) => ({ key: "s" + w.id, text: `${w.name} is suspended`, sub: "Members cannot sign in", to: `/admin/workspaces/${w.id}`, tone: "red" as const })),
    ...reissue.map((p) => ({ key: "r" + p.id, text: `${db.records.find((r) => r.id === p.recordId)?.name ?? p.id} needs reissue`, sub: db.workspaces.find((w) => w.id === p.wsId)?.name ?? "", to: "/admin/passports?f=reissue", tone: "amber" as const })),
    ...expiring.map((e) => ({ key: "e" + e.id, text: `Evidence ${evidenceStatus(e)}: ${e.name}`, sub: db.workspaces.find((w) => w.id === e.wsId)?.name ?? "", to: `/admin/workspaces/${e.wsId}`, tone: "amber" as const })),
  ];
  const recent = db.audit.slice(0, 6), people = [...db.users].filter((u) => !u.platformAdmin).sort((a, b) => (b.lastSignIn ?? "").localeCompare(a.lastSignIn ?? "")).slice(0, 5);
  const group = (t: string) => <h2 className="mb-3 mt-7 text-sm font-medium uppercase tracking-wider text-muted-foreground">{t}</h2>;
  const row = "flex w-full items-center gap-3 px-5 py-3 text-left text-sm transition hover:bg-muted/60";
  return (<><PageHeader title="Platform overview" subtitle="Everything across every customer. Click any card or row to open it." />
    {group("Customers")}
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      <Kpi label="Workspaces" value={live.length} hint="All customers" to="/admin/workspaces" />
      <Kpi label="Active trials" value={trials.length} hint="Within 30 day trial" to="/admin/workspaces?f=trial" tone="blue" />
      <Kpi label="Trials ending in 7 days" value={ending.length} hint="Needs a follow up" to="/admin/workspaces?f=ending" tone={ending.length ? "amber" : undefined} />
      <Kpi label="Paying" value={live.filter((w) => w.state === "active").length} hint="Active plans" to="/admin/workspaces?f=active" tone="green" />
      <Kpi label="Lapsed" value={live.filter((w) => w.state === "lapsed").length} hint="Read only" to="/admin/workspaces?f=lapsed" tone="amber" />
      <Kpi label="Suspended" value={live.filter((w) => w.state === "suspended").length} hint="Blocked by admin" to="/admin/workspaces?f=suspended" tone="red" />
      <Kpi label="Users" value={db.users.length} hint="Across all workspaces" to="/admin/users" />
      <Kpi label="Disabled users" value={db.users.filter((u) => u.disabled).length} hint="Cannot sign in" to="/admin/users?f=disabled" tone="red" />
    </div>
    {group("Product usage")}
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      <Kpi label="Product records" value={db.records.length} hint="Drafts and published" to="/admin/workspaces" />
      <Kpi label="Published passports" value={pub.length} hint="Live public pages" to="/admin/passports?f=published" tone="green" />
      <Kpi label="Need reissue" value={reissue.length} hint="Public data changed" to="/admin/passports?f=reissue" tone={reissue.length ? "amber" : undefined} />
      <Kpi label="Revoked passports" value={db.passports.filter((p) => p.status === "revoked").length} hint="Withdrawn" to="/admin/passports?f=revoked" tone="red" />
      <Kpi label="Evidence expiring" value={expiring.length} hint="Expiring or expired" to="/admin/workspaces" tone={expiring.length ? "amber" : undefined} />
      <Kpi label="Compliance packs" value={db.packs.length} hint="Built from passports" to="/admin/workspaces" />
      <Kpi label="Artisans" value={db.artisans.filter((a) => !a.archived).length} hint="Active profiles" to="/admin/workspaces" />
      <Kpi label="Audit events" value={db.audit.length} hint="All recorded actions" to="/admin/audit" />
    </div>
    <div className="mt-7 grid gap-5 lg:grid-cols-2 [&>*]:min-w-0">
      <Card className="overflow-hidden"><div className="flex items-center justify-between px-5 pt-5"><h2 className="font-semibold">Needs attention</h2><Chip tone={attention.length ? "amber" : "green"}>{attention.length}</Chip></div>
        <div className="mt-3 divide-y divide-border border-t border-border">{attention.length === 0 ? <p className="px-5 py-6 text-sm text-muted-foreground">Nothing needs attention.</p> : attention.slice(0, 8).map((a) => <button key={a.key} className={row} onClick={() => navigate(a.to)}><span className={cn("size-2 shrink-0 rounded-full", a.tone === "red" ? "bg-destructive" : "bg-amber-500")} /><span className="flex-1"><b className="block">{a.text}</b><span className="text-xs text-muted-foreground">{a.sub}</span></span><ArrowRight className="size-4 text-muted-foreground" /></button>)}</div></Card>
      <Card className="overflow-hidden"><div className="flex items-center justify-between px-5 pt-5"><h2 className="font-semibold">Workspaces</h2><button className="text-sm font-medium text-primary" onClick={() => navigate("/admin/workspaces")}>View all</button></div>
        <div className="mt-3 divide-y divide-border border-t border-border">{live.map((w) => <button key={w.id} className={row} onClick={() => navigate(`/admin/workspaces/${w.id}`)}><span className="flex-1"><b className="block">{w.name}</b><span className="text-xs text-muted-foreground">{(() => { const m = db.users.filter((u) => u.wsId === w.id).length, n = db.passports.filter((p) => p.wsId === w.id).length; return `${m} ${m === 1 ? "member" : "members"} · ${n} ${n === 1 ? "passport" : "passports"}`; })()}</span></span><Chip tone={tone(w.state)}>{stateLabel[w.state]}</Chip></button>)}</div></Card>
      <Card className="overflow-hidden"><div className="flex items-center justify-between px-5 pt-5"><h2 className="font-semibold">Recent activity</h2><button className="text-sm font-medium text-primary" onClick={() => navigate("/admin/audit")}>Audit log</button></div>
        <div className="mt-3 divide-y divide-border border-t border-border">{recent.map((a) => <button key={a.id} className={row} onClick={() => navigate("/admin/audit")}><span className="flex-1"><b>{a.actor}</b> {a.action.toLowerCase()}{a.detail ? `, ${a.detail}` : ""}</span><span className="text-xs text-muted-foreground">{fmtDate(a.at)}</span></button>)}</div></Card>
      <Card className="overflow-hidden"><div className="flex items-center justify-between px-5 pt-5"><h2 className="font-semibold">Recent sign ins</h2><button className="text-sm font-medium text-primary" onClick={() => navigate("/admin/users")}>All users</button></div>
        <div className="mt-3 divide-y divide-border border-t border-border">{people.map((u) => <button key={u.id} className={row} onClick={() => navigate(`/admin/workspaces/${u.wsId}`)}><Avatar name={u.name} size={32} /><span className="flex-1"><b className="block">{u.name}</b><span className="text-xs text-muted-foreground">{db.workspaces.find((w) => w.id === u.wsId)?.name} · {ROLE_LABEL[u.role]}</span></span><span className="text-xs text-muted-foreground">{u.lastSignIn ? fmtDate(u.lastSignIn) : "Never"}</span></button>)}</div></Card>
    </div></>);
}

function FilterNote({ label, base }: { label: string | null; base: string }) {
  if (!label) return null;
  return <div className="mb-4 flex items-center gap-3 rounded-xl bg-accent px-4 py-2.5 text-sm"><span>Showing: <b>{label}</b></span><button className="font-semibold text-primary" onClick={() => navigate(base)}>Show all</button></div>;
}

function Workspaces() {
  const db = useDB(); const f = query(usePath()).get("f");
  const rows = db.workspaces.filter((w) => !f || (f === "ending" ? w.state === "trial" && daysFromNow(w.trialEnds) <= 7 : w.state === f));
  const names: Record<string, string> = { trial: "Active trials", ending: "Trials ending in 7 days", active: "Paying", lapsed: "Lapsed", suspended: "Suspended", cancelled: "Cancelled" };
  return (<><PageHeader title="Workspaces" /><FilterNote label={f ? names[f] ?? f : null} base="/admin/workspaces" /><DataTable ariaLabel="Workspaces" search={(x) => `${x.name} ${x.country}`} searchPlaceholder="Search workspaces" rows={rows} onRowClick={(w) => navigate(`/admin/workspaces/${w.id}`)} empty={<Empty title="No workspaces" />}
    cols={[{ key: "n", sort: (x) => x.name, header: "Name", render: (w) => <b>{w.name}</b> }, { key: "c", sort: (x) => x.country, header: "Country", render: (w) => w.country }, { key: "s", sort: (x) => x.state, header: "Plan state", render: (w) => <Chip tone={tone(w.state)}>{stateLabel[w.state]}</Chip> }, { key: "t", sort: (x) => x.trialEnds, header: "Trial end", render: (w) => fmtDate(w.trialEnds) },
      { key: "m", sort: (x) => db.users.filter((u) => u.wsId === x.id).length, header: "Members", render: (w) => db.users.filter((u) => u.wsId === w.id).length }, { key: "p", sort: (x) => db.passports.filter((p) => p.wsId === x.id).length, header: "Passports", render: (w) => db.passports.filter((p) => p.wsId === w.id).length }, { key: "cr", sort: (x) => x.createdAt, header: "Created", render: (w) => fmtDate(w.createdAt) }, { key: "la", header: "Last active", render: (w) => fmtDate(w.lastActive) }]} /></>);
}

function WorkspaceDetail({ id }: { id: string }) {
  const db = useDB(); const ws = db.workspaces.find((w) => w.id === id);
  const [dlg, setDlg] = useState<null | "edit" | "suspend" | "extend" | "state">(null); const [days, setDays] = useState("14"); const [st, setSt] = useState<WsState>("active");
  if (!ws) return <Empty title="Workspace not found" />;
  const exportAll = () => { const data = { workspace: ws, records: db.records.filter((r) => r.wsId === id), passports: db.passports.filter((p) => p.wsId === id), evidence: db.evidence.filter((e) => e.wsId === id), claims: db.claims.filter((c) => c.wsId === id), factories: db.factories.filter((f) => f.wsId === id), artisans: db.artisans.filter((a) => a.wsId === id), materials: db.materials.filter((m) => m.wsId === id) }; const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: "application/json" })); a.download = `${ws.name}-export.json`; a.click(); };
  return (<>
    <button onClick={() => navigate("/admin/workspaces")} className="mb-3 inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground"><ArrowLeft className="size-4" />Workspaces</button>
    <PageHeader title={ws.name} subtitle={`${ws.country} · created ${fmtDate(ws.createdAt)}`} actions={<Chip tone={tone(ws.state)}>{stateLabel[ws.state]}</Chip>} />
    <div className="grid gap-5 lg:grid-cols-2 [&>*]:min-w-0">
      <Card className="space-y-3 p-6"><h2 className="font-semibold">Open the workspace</h2>
        <Button className="w-full" onClick={() => { startViewAs(id, "read"); navigate("/"); }}><Eye className="size-4" />View as this workspace</Button>
        <Button className="w-full" variant="outline" onClick={() => setDlg("edit")}><Pencil className="size-4" />Edit as this workspace</Button><p className="text-xs text-muted-foreground">Read only by default. Editing needs a typed reason and every change is logged as AEhsas support.</p></Card>
      <Card className="space-y-3 p-6"><h2 className="font-semibold">Plan and access</h2>
        <p className="text-sm text-muted-foreground">{ws.state === "trial" ? `Trial ends ${fmtDate(ws.trialEnds)} (${Math.max(0, daysFromNow(ws.trialEnds))} days)` : "Not on a trial"}</p>
        <div className="flex flex-wrap gap-2"><Button variant="outline" onClick={() => setDlg("extend")}>Extend trial</Button><Button variant="outline" onClick={() => { setSt(ws.state); setDlg("state"); }}>Change state</Button>
          <Button variant="outline" onClick={exportAll}>Export all data</Button><Button variant="ghost" className="text-destructive" onClick={() => setDlg("suspend")}>{ws.state === "suspended" ? "Unsuspend" : "Suspend"}</Button></div>
        {ws.note && <p className="rounded-xl bg-muted p-3 text-xs">Last note: {ws.note}</p>}</Card>
    </div>
    <h2 className="mb-3 mt-8 text-lg font-semibold">Members</h2>
    <Card className="divide-y divide-border">{db.users.filter((u) => u.wsId === id).map((u) => <div key={u.id} className="flex items-center gap-3 px-5 py-3"><Avatar name={u.name} size={32} /><div className="flex-1"><p className="text-sm font-medium">{u.name}</p><p className="text-xs text-muted-foreground">{u.email}</p></div><Chip>{ROLE_LABEL[u.role]}</Chip></div>)}</Card>
    <Confirm open={dlg === "edit"} onClose={() => setDlg(null)} title="Edit as this workspace" confirmLabel="Start editing" reason="Reason (logged and shown to the workspace Owner)" body={<p>You will act as an Admin of {ws.name}. A banner stays visible until you exit.</p>} onConfirm={(r) => { startViewAs(id, "edit", r); navigate("/"); }} />
    <Confirm open={dlg === "suspend"} onClose={() => setDlg(null)} danger title={ws.state === "suspended" ? "Unsuspend workspace" : "Suspend workspace"} confirmLabel={ws.state === "suspended" ? "Unsuspend" : "Suspend"} reason="Reason" body={<p>{ws.state === "suspended" ? "Members can sign in again." : "Members cannot sign in. Published passports stay live."}</p>} onConfirm={(r) => setWsState(id, ws.state === "suspended" ? "active" : "suspended", r)} />
    <Confirm open={dlg === "extend"} onClose={() => setDlg(null)} title="Extend trial" confirmLabel="Extend" reason="Reason" body={<Field label="Days to add">{(a) => <Input {...a} type="number" min="1" max="90" value={days} onChange={(e) => setDays(e.target.value)} />}</Field>} onConfirm={(r) => { extendTrial(id, Math.max(1, Math.min(90, Number(days) || 14)), r); toast.success("Trial extended"); }} />
    <Confirm open={dlg === "state"} onClose={() => setDlg(null)} title="Change plan state" confirmLabel="Change" reason="Reason" body={<Field label="New state">{(a) => <Select {...a} value={st} onChange={(e) => setSt(e.target.value as WsState)}>{(["trial", "active", "lapsed", "cancelled"] as const).map((s) => <option key={s} value={s}>{stateLabel[s]}</option>)}</Select>}</Field>} onConfirm={(r) => setWsState(id, st, r)} />
  </>);
}

function Users() {
  const db = useDB(); const [dis, setDis] = useState<string | null>(null); const f = query(usePath()).get("f");
  const rows = db.users.filter((u) => f !== "disabled" || u.disabled);
  return (<><PageHeader title="Users" /><FilterNote label={f === "disabled" ? "Disabled users" : null} base="/admin/users" /><DataTable ariaLabel="Users" search={(x) => `${x.name} ${x.email}`} searchPlaceholder="Search users" rows={rows} onRowClick={(u) => u.wsId && navigate(`/admin/workspaces/${u.wsId}`)} empty={<Empty title="No users" />}
    cols={[{ key: "n", sort: (x) => x.name, header: "Name", render: (u) => <div className="flex items-center gap-3"><Avatar name={u.name} size={32} /><b>{u.name}</b></div> }, { key: "e", sort: (x) => x.email, header: "Email", render: (u) => u.email }, { key: "w", sort: (x) => db.workspaces.find((w) => w.id === x.wsId)?.name ?? "Platform", header: "Workspace", render: (u) => db.workspaces.find((w) => w.id === u.wsId)?.name ?? "Platform" },
      { key: "r", sort: (x) => x.role, header: "Role", render: (u) => u.platformAdmin ? <Chip tone="navy">Platform admin</Chip> : ROLE_LABEL[u.role] }, { key: "l", sort: (x) => x.lastSignIn ?? "", header: "Last sign in", render: (u) => u.lastSignIn ? fmtDate(u.lastSignIn) : "Never" }, { key: "s", header: "Status", render: (u) => <Chip tone={u.disabled ? "red" : "green"}>{u.disabled ? "Disabled" : "Active"}</Chip> },
      { key: "a", header: "", render: (u) => <div className="flex gap-2"><Button variant="outline" onClick={() => adminResetPassword(u.email)}>Reset password</Button>{!u.platformAdmin && <Button variant="ghost" onClick={() => (u.disabled ? adminDisableUser(u.id, false) : setDis(u.id))}>{u.disabled ? "Enable" : "Disable"}</Button>}</div> }]} />
    <Confirm open={!!dis} onClose={() => setDis(null)} title="Disable this user?" danger confirmLabel="Disable" body={<p>They are signed out and cannot sign in until you enable them again.</p>} onConfirm={() => dis && adminDisableUser(dis, true)} /></>);
}

function AllPassports() {
  const db = useDB(); const [rev, setRev] = useState<string | null>(null); const f = query(usePath()).get("f");
  const rows = db.passports.filter((p) => !f || (f === "reissue" ? p.status === "published" && needsReissue(db, p) : p.status === f));
  const names: Record<string, string> = { published: "Published", reissue: "Need reissue", revoked: "Revoked" };
  return (<><PageHeader title="All passports" /><FilterNote label={f ? names[f] ?? f : null} base="/admin/passports" /><DataTable ariaLabel="All passports" search={(x) => `${x.id} ${db.records.find((r) => r.id === x.recordId)?.name ?? ""}`} searchPlaceholder="Search passports" rows={rows} empty={<Empty title="No passports" />}
    cols={[{ key: "n", sort: (x) => db.records.find((r) => r.id === x.recordId)?.name, header: "Product", render: (p) => <b>{db.records.find((r) => r.id === p.recordId)?.name}</b> }, { key: "w", sort: (x) => db.workspaces.find((w) => w.id === x.wsId)?.name, header: "Workspace", render: (p) => db.workspaces.find((w) => w.id === p.wsId)?.name }, { key: "id", sort: (x) => x.id, header: "ID", render: (p) => <span className="mono text-sm">{p.id}</span> },
      { key: "s", sort: (x) => x.status, header: "Status", render: (p) => <span className="flex gap-1.5"><Chip tone={p.status === "published" ? "green" : "red"}>{p.status}</Chip>{needsReissue(db, p) && <Chip tone="amber">Needs reissue</Chip>}</span> }, { key: "v", sort: (x) => latest(x).n, header: "Version", render: (p) => `v${latest(p).n}` },
      { key: "a", header: "", render: (p) => p.status === "published" ? <Button variant="ghost" className="text-destructive" onClick={() => setRev(p.id)}>Revoke</Button> : null }]} />
    <Confirm open={!!rev} onClose={() => setRev(null)} danger title="Revoke passport" confirmLabel="Revoke" reason="Reason" body={<p>The public page will show it was withdrawn. The workspace Owner sees this as AEhsas support.</p>} onConfirm={(r) => rev && adminRevoke(rev, r)} /></>);
}

function AuditAll() {
  const db = useDB();
  const wsName = (id?: string | null) => db.workspaces.find((w) => w.id === id)?.name ?? "";
  return (<><PageHeader title="Audit log" subtitle="Every action, including platform admin actions." />
    <DataTable ariaLabel="Platform audit log" rows={db.audit} empty={<Empty title="No entries" />} search={(a) => `${a.actor} ${a.action} ${a.detail} ${wsName(a.wsId)}`} searchPlaceholder="Search the audit log" initialSort={{ key: "at", dir: "desc" }}
      cols={[
        { key: "at", header: "When", sort: (a) => a.at, render: (a) => <span className="text-muted-foreground">{fmtDateTime(a.at)}</span> },
        { key: "who", header: "Actor", sort: (a) => a.actor, render: (a) => <b>{a.actor}</b> },
        { key: "act", header: "Action", sort: (a) => a.action, className: "whitespace-normal", render: (a) => <span>{a.action}{a.detail ? <span className="text-muted-foreground">{`, ${a.detail}`}</span> : null}{a.support && <Chip tone="navy" className="ml-2">Support</Chip>}</span> },
        { key: "ws", header: "Workspace", sort: (a) => wsName(a.wsId), render: (a) => wsName(a.wsId) || <span className="text-muted-foreground">Platform</span> },
      ]} /></>);
}

function PlatformSettings() {
  const db = useDB(); const [days, setDays] = useState(String(db.settings.trialDays)); const [decl, setDecl] = useState(db.settings.declaration);
  return (<><PageHeader title="Platform settings" /><Card className="max-w-2xl space-y-4 p-6">
    <Field label="Default trial length, days">{(a) => <Input {...a} type="number" min="1" value={days} onChange={(e) => setDays(e.target.value)} />}</Field>
    <Field label="Declaration text" hint="Shown to every signer. Existing versions keep the text they were signed with.">{(a) => <Textarea {...a} rows={6} value={decl} onChange={(e) => setDecl(e.target.value)} />}</Field>
    <Button disabled={!decl.trim() || !Number(days)} onClick={() => { setPlatformSettings({ trialDays: Number(days), declaration: decl }); toast.success("Saved"); }}>Save settings</Button></Card></>);
}
void Eye;
