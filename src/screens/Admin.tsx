import { useState } from "react";
import { ArrowLeft, Building2, Eye, LayoutDashboard, LogOut, Pencil, QrCode, ScrollText, Settings as Cog, Shield, Users as UsersIcon } from "lucide-react";
import { toast } from "sonner";
import { navigate, usePath, match } from "@/lib/router";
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
              className={cn("flex items-center gap-3 rounded-2xl px-3.5 py-2.5 text-sm font-semibold transition-all", on ? "bg-primary text-white shadow-[0_10px_22px_-8px_rgba(10,92,255,0.8)]" : "text-muted-foreground hover:bg-white hover:text-foreground")}><I className="size-[18px]" strokeWidth={2.1} />{l}</a>); })}
        </nav>
        <div className="space-y-1">
          <button onClick={() => { exitViewAs(); navigate("/"); }} className="flex w-full items-center gap-3 rounded-2xl px-3.5 py-2.5 text-sm font-semibold text-muted-foreground hover:bg-white hover:text-foreground"><Eye className="size-[18px]" />Open my app</button>
          <button onClick={() => { logout(); navigate("/login"); }} className="flex w-full items-center gap-3 rounded-2xl px-3.5 py-2.5 text-sm font-semibold text-muted-foreground hover:bg-white hover:text-foreground"><LogOut className="size-[18px]" />Sign out</button>
        </div>
      </aside>
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-3 bg-navy-deep px-4 py-3 text-white lg:hidden"><Logo light /><Chip className="bg-white text-primary">Admin</Chip><div className="flex-1" /><button onClick={() => { logout(); navigate("/login"); }} aria-label="Sign out"><LogOut className="size-5" /></button></div>
        <nav aria-label="Admin sections" className="flex gap-1 overflow-x-auto px-4 pt-4 lg:hidden">{TABS.map(([k, l]) => { const on = (seg[0] ?? "") === k; return <a key={k} href={link(k)} onClick={(e) => { e.preventDefault(); navigate(link(k)); }} className={cn("shrink-0 rounded-xl px-3.5 py-2 text-sm font-bold", on ? "bg-primary text-white" : "bg-white text-muted-foreground")}>{l}</a>; })}</nav>
        <main className="mx-auto max-w-[1200px] px-4 pb-16 pt-8 sm:px-8">{view}</main>
      </div>
    </div>
  );
}
export function NotFound() { return <div className="flex min-h-screen items-center justify-center p-6"><div className="max-w-sm rounded-3xl bg-white p-10 text-center shadow-card"><h1 className="text-xl font-extrabold">Page not found</h1><p className="mt-2 text-sm text-muted-foreground">This page does not exist or you do not have access.</p><Button className="mt-5" onClick={() => navigate("/")}>Go home</Button></div></div>; }

function Overview() {
  const db = useDB();
  const stats = [["Workspaces", db.workspaces.length], ["Active trials", db.workspaces.filter((w) => w.state === "trial").length], ["Lapsed", db.workspaces.filter((w) => w.state === "lapsed").length], ["Published passports", db.passports.filter((p) => p.status === "published").length], ["Evidence expiring", db.evidence.filter((e) => !e.archived && evidenceStatus(e) !== "valid").length], ["Users", db.users.length]] as const;
  return (<><PageHeader title="Platform overview" subtitle="Everything across every customer." />
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{stats.map(([l, v]) => <Card key={l} className="p-5"><p className="text-sm font-semibold text-muted-foreground">{l}</p><p className="mt-2 text-4xl font-extrabold">{v}</p></Card>)}</div></>);
}

function Workspaces() {
  const db = useDB();
  return (<><PageHeader title="Workspaces" /><DataTable ariaLabel="Workspaces" rows={db.workspaces} onRowClick={(w) => navigate(`/admin/workspaces/${w.id}`)} empty={<Empty title="No workspaces" />}
    cols={[{ key: "n", header: "Name", render: (w) => <b>{w.name}</b> }, { key: "c", header: "Country", render: (w) => w.country }, { key: "s", header: "Plan state", render: (w) => <Chip tone={tone(w.state)}>{stateLabel[w.state]}</Chip> }, { key: "t", header: "Trial end", render: (w) => fmtDate(w.trialEnds) },
      { key: "m", header: "Members", render: (w) => db.users.filter((u) => u.wsId === w.id).length }, { key: "p", header: "Passports", render: (w) => db.passports.filter((p) => p.wsId === w.id).length }, { key: "cr", header: "Created", render: (w) => fmtDate(w.createdAt) }, { key: "la", header: "Last active", render: (w) => fmtDate(w.lastActive) }]} /></>);
}

function WorkspaceDetail({ id }: { id: string }) {
  const db = useDB(); const ws = db.workspaces.find((w) => w.id === id);
  const [dlg, setDlg] = useState<null | "edit" | "suspend" | "extend" | "state">(null); const [days, setDays] = useState("14"); const [st, setSt] = useState<WsState>("active");
  if (!ws) return <Empty title="Workspace not found" />;
  const exportAll = () => { const data = { workspace: ws, records: db.records.filter((r) => r.wsId === id), passports: db.passports.filter((p) => p.wsId === id), evidence: db.evidence.filter((e) => e.wsId === id), claims: db.claims.filter((c) => c.wsId === id), factories: db.factories.filter((f) => f.wsId === id), artisans: db.artisans.filter((a) => a.wsId === id), materials: db.materials.filter((m) => m.wsId === id) }; const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: "application/json" })); a.download = `${ws.name}-export.json`; a.click(); };
  return (<>
    <button onClick={() => navigate("/admin/workspaces")} className="mb-3 inline-flex items-center gap-1.5 text-sm font-bold text-muted-foreground"><ArrowLeft className="size-4" />Workspaces</button>
    <PageHeader title={ws.name} subtitle={`${ws.country} · created ${fmtDate(ws.createdAt)}`} actions={<Chip tone={tone(ws.state)}>{stateLabel[ws.state]}</Chip>} />
    <div className="grid gap-5 lg:grid-cols-2">
      <Card className="space-y-3 p-6"><h2 className="font-extrabold">Open the workspace</h2>
        <Button className="w-full" onClick={() => { startViewAs(id, "read"); navigate("/"); }}><Eye className="size-4" />View as this workspace</Button>
        <Button className="w-full" variant="secondary" onClick={() => setDlg("edit")}><Pencil className="size-4" />Edit as this workspace</Button><p className="text-xs text-muted-foreground">Read only by default. Editing needs a typed reason and every change is logged as AEhsas support.</p></Card>
      <Card className="space-y-3 p-6"><h2 className="font-extrabold">Plan and access</h2>
        <p className="text-sm text-muted-foreground">{ws.state === "trial" ? `Trial ends ${fmtDate(ws.trialEnds)} (${Math.max(0, daysFromNow(ws.trialEnds))} days)` : "Not on a trial"}</p>
        <div className="flex flex-wrap gap-2"><Button variant="secondary" onClick={() => setDlg("extend")}>Extend trial</Button><Button variant="secondary" onClick={() => { setSt(ws.state); setDlg("state"); }}>Change state</Button>
          <Button variant="secondary" onClick={exportAll}>Export all data</Button><Button variant="ghost" className="text-destructive" onClick={() => setDlg("suspend")}>{ws.state === "suspended" ? "Unsuspend" : "Suspend"}</Button></div>
        {ws.note && <p className="rounded-xl bg-muted p-3 text-xs">Last note: {ws.note}</p>}</Card>
    </div>
    <h2 className="mb-3 mt-8 text-lg font-extrabold">Members</h2>
    <Card className="divide-y divide-border">{db.users.filter((u) => u.wsId === id).map((u) => <div key={u.id} className="flex items-center gap-3 px-5 py-3"><Avatar name={u.name} size={32} /><div className="flex-1"><p className="text-sm font-bold">{u.name}</p><p className="text-xs text-muted-foreground">{u.email}</p></div><Chip>{ROLE_LABEL[u.role]}</Chip></div>)}</Card>
    <Confirm open={dlg === "edit"} onClose={() => setDlg(null)} title="Edit as this workspace" confirmLabel="Start editing" reason="Reason (logged and shown to the workspace Owner)" body={<p>You will act as an Admin of {ws.name}. A banner stays visible until you exit.</p>} onConfirm={(r) => { startViewAs(id, "edit", r); navigate("/"); }} />
    <Confirm open={dlg === "suspend"} onClose={() => setDlg(null)} danger title={ws.state === "suspended" ? "Unsuspend workspace" : "Suspend workspace"} confirmLabel={ws.state === "suspended" ? "Unsuspend" : "Suspend"} reason="Reason" body={<p>{ws.state === "suspended" ? "Members can sign in again." : "Members cannot sign in. Published passports stay live."}</p>} onConfirm={(r) => setWsState(id, ws.state === "suspended" ? "active" : "suspended", r)} />
    <Confirm open={dlg === "extend"} onClose={() => setDlg(null)} title="Extend trial" confirmLabel="Extend" reason="Reason" body={<Field label="Days to add">{(a) => <Input {...a} type="number" min="1" max="90" value={days} onChange={(e) => setDays(e.target.value)} />}</Field>} onConfirm={(r) => { extendTrial(id, Math.max(1, Math.min(90, Number(days) || 14)), r); toast.success("Trial extended"); }} />
    <Confirm open={dlg === "state"} onClose={() => setDlg(null)} title="Change plan state" confirmLabel="Change" reason="Reason" body={<Field label="New state">{(a) => <Select {...a} value={st} onChange={(e) => setSt(e.target.value as WsState)}>{(["trial", "active", "lapsed", "cancelled"] as const).map((s) => <option key={s} value={s}>{stateLabel[s]}</option>)}</Select>}</Field>} onConfirm={(r) => setWsState(id, st, r)} />
  </>);
}

function Users() {
  const db = useDB(); const [dis, setDis] = useState<string | null>(null);
  return (<><PageHeader title="Users" /><DataTable ariaLabel="Users" rows={db.users} empty={<Empty title="No users" />}
    cols={[{ key: "n", header: "Name", render: (u) => <div className="flex items-center gap-3"><Avatar name={u.name} size={32} /><b>{u.name}</b></div> }, { key: "e", header: "Email", render: (u) => u.email }, { key: "w", header: "Workspace", render: (u) => db.workspaces.find((w) => w.id === u.wsId)?.name ?? "Platform" },
      { key: "r", header: "Role", render: (u) => u.platformAdmin ? <Chip tone="navy">Platform admin</Chip> : ROLE_LABEL[u.role] }, { key: "l", header: "Last sign in", render: (u) => u.lastSignIn ? fmtDate(u.lastSignIn) : "Never" }, { key: "s", header: "Status", render: (u) => <Chip tone={u.disabled ? "red" : "green"}>{u.disabled ? "Disabled" : "Active"}</Chip> },
      { key: "a", header: "", render: (u) => <div className="flex gap-2"><Button size="sm" variant="secondary" onClick={() => adminResetPassword(u.email)}>Reset password</Button>{!u.platformAdmin && <Button size="sm" variant="ghost" onClick={() => (u.disabled ? adminDisableUser(u.id, false) : setDis(u.id))}>{u.disabled ? "Enable" : "Disable"}</Button>}</div> }]} />
    <Confirm open={!!dis} onClose={() => setDis(null)} title="Disable this user?" danger confirmLabel="Disable" body={<p>They are signed out and cannot sign in until you enable them again.</p>} onConfirm={() => dis && adminDisableUser(dis, true)} /></>);
}

function AllPassports() {
  const db = useDB(); const [rev, setRev] = useState<string | null>(null);
  return (<><PageHeader title="All passports" /><DataTable ariaLabel="All passports" rows={db.passports} empty={<Empty title="No passports" />}
    cols={[{ key: "n", header: "Product", render: (p) => <b>{db.records.find((r) => r.id === p.recordId)?.name}</b> }, { key: "w", header: "Workspace", render: (p) => db.workspaces.find((w) => w.id === p.wsId)?.name }, { key: "id", header: "ID", render: (p) => <span className="mono text-[13px]">{p.id}</span> },
      { key: "s", header: "Status", render: (p) => <span className="flex gap-1.5"><Chip tone={p.status === "published" ? "green" : "red"}>{p.status}</Chip>{needsReissue(db, p) && <Chip tone="amber">Needs reissue</Chip>}</span> }, { key: "v", header: "Version", render: (p) => `v${latest(p).n}` },
      { key: "a", header: "", render: (p) => p.status === "published" ? <Button size="sm" variant="ghost" className="text-destructive" onClick={() => setRev(p.id)}>Revoke</Button> : null }]} />
    <Confirm open={!!rev} onClose={() => setRev(null)} danger title="Revoke passport" confirmLabel="Revoke" reason="Reason" body={<p>The public page will show it was withdrawn. The workspace Owner sees this as AEhsas support.</p>} onConfirm={(r) => rev && adminRevoke(rev, r)} /></>);
}

function AuditAll() {
  const db = useDB();
  return (<><PageHeader title="Audit log" subtitle="Every action, including platform admin actions." /><Card className="divide-y divide-border">{db.audit.map((a) => <div key={a.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3 text-sm"><p><b>{a.actor}</b> {a.action.toLowerCase()}{a.detail ? `, ${a.detail}` : ""} {a.wsId && <Chip className="ml-1">{db.workspaces.find((w) => w.id === a.wsId)?.name}</Chip>} {a.support && <Chip tone="navy" className="ml-1">Support</Chip>}</p><p className="text-xs text-muted-foreground">{fmtDateTime(a.at)}</p></div>)}</Card></>);
}

function PlatformSettings() {
  const db = useDB(); const [days, setDays] = useState(String(db.settings.trialDays)); const [decl, setDecl] = useState(db.settings.declaration);
  return (<><PageHeader title="Platform settings" /><Card className="max-w-2xl space-y-4 p-6">
    <Field label="Default trial length, days">{(a) => <Input {...a} type="number" min="1" value={days} onChange={(e) => setDays(e.target.value)} />}</Field>
    <Field label="Declaration text" hint="Shown to every signer. Existing versions keep the text they were signed with.">{(a) => <Textarea {...a} rows={6} value={decl} onChange={(e) => setDecl(e.target.value)} />}</Field>
    <Button disabled={!decl.trim() || !Number(days)} onClick={() => { setPlatformSettings({ trialDays: Number(days), declaration: decl }); toast.success("Saved"); }}>Save settings</Button></Card></>);
}
void Eye;
