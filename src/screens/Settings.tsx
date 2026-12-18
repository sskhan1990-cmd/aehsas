import { useState } from "react";
import { Check, Download, Trash2, Upload, UserPlus } from "lucide-react";
import { toast } from "sonner";
import { useWs } from "./common";
import { navigate, query, usePath } from "@/lib/router";
import { demoSetRole, demoSetState, exportBackup, restoreBackup, inviteUser, removeMember, resetDemo, setMemberRole, updateWorkspace } from "@/lib/store";
import { canManage, daysFromNow, fmtDate, fmtDateTime, ROLE_LABEL, stateLabel } from "@/lib/rules";
import type { Role } from "@/lib/types";
import { Avatar, Button, Card, Chip, Empty, Field, Input, Modal, PageHeader, Select, Segmented, ListToolbar, UnderlineTabs, Confirm, cn } from "@/components/ui/ui";

type Tab = "company" | "team" | "billing" | "audit";

export function Settings() {
  const w = useWs(); const { me } = w; const path = usePath(); const q = query(path);
  const mgr = canManage(me.role);
  const tabs: { value: Tab; label: string }[] = [{ value: "company", label: "Company" }, ...(mgr ? [{ value: "team" as Tab, label: "Team" }, { value: "billing" as Tab, label: "Plan and billing" }, { value: "audit" as Tab, label: "Audit log" }] : [])];
  const tab = (tabs.find((t) => t.value === q.get("tab"))?.value ?? "company") as Tab;
  return (
    <>
      <PageHeader title="Settings" subtitle={me.ws?.name} />
      <div className="mb-8"><UnderlineTabs label="Settings sections" value={tab} onChange={(v) => navigate(`/settings?tab=${v}`)} options={tabs} /></div>
      {tab === "company" && <Company />}{tab === "team" && mgr && <Team />}{tab === "billing" && mgr && <Billing />}{tab === "audit" && mgr && <Audit />}
      {q.get("proto") === "1" && <Proto />}
    </>
  );
}

function BackupCard() {
  const w = useWs(); const can = w.canWrite && canManage(w.me.role);
  const [file, setFile] = useState<{ name: string; text: string } | null>(null);
  const download = () => { const b = exportBackup(); if (!b) return; const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([b.json], { type: "application/json" })); a.download = b.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 500); toast.success("Backup downloaded"); };
  const pick = (f?: File) => { if (!f) return; f.text().then((text) => setFile({ name: f.name, text })); };
  return (
    <Card className="max-w-2xl p-6">
      <h2 className="text-lg font-semibold">Backup</h2>
      <p className="mt-1 text-sm text-muted-foreground">Your data lives in this browser. Download a copy now and then, and before clearing browser data or changing computer. The file holds your products, materials, factories, artisans, evidence, claims, passports and packs.</p>
      <div className="mt-4 flex flex-wrap gap-2">
        <Button variant="outline" onClick={download}><Download className="size-4" />Download backup</Button>
        <label className={cn("inline-flex h-12 cursor-pointer items-center justify-center gap-2 rounded-lg border border-border bg-white px-6 text-base font-medium hover:bg-muted", !can && "pointer-events-none opacity-50")}><Upload className="size-4" />Restore from file<input type="file" accept="application/json,.json" className="sr-only" disabled={!can} onChange={(e) => { pick(e.target.files?.[0]); e.target.value = ""; }} /></label>
      </div>
      {!can && <p className="mt-3 text-xs text-muted-foreground">Only an Owner or Admin can restore a backup.</p>}
      <Confirm open={!!file} onClose={() => setFile(null)} title="Restore this backup?" confirmLabel="Restore backup" danger
        body={<p>This replaces your current products, passports and other data with the contents of <b>{file?.name}</b>. Anything added since that backup was made will be lost. Download a backup of the current data first if you are unsure.</p>}
        onConfirm={() => { const r = restoreBackup(file!.text); if (r.ok) toast.success("Backup restored"); else toast.error(r.error ?? "Could not restore"); }} />
    </Card>
  );
}

function Company() {
  const w = useWs(); const ws = w.me.ws!; const [f, setF] = useState({ name: ws.name, country: ws.country, address: ws.address });
  const can = w.canWrite && canManage(w.me.role);
  return (
    <div className="space-y-4">
    <Card className="max-w-2xl space-y-4 p-6">
      <Field label="Company name" required>{(a) => <Input {...a} disabled={!can} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />}</Field>
      <Field label="Country">{(a) => <Input {...a} disabled={!can} value={f.country} onChange={(e) => setF({ ...f, country: e.target.value })} />}</Field>
      <Field label="Address">{(a) => <Input {...a} disabled={!can} value={f.address} onChange={(e) => setF({ ...f, address: e.target.value })} />}</Field>
      {can ? <Button disabled={!f.name.trim()} onClick={() => updateWorkspace(f)}>Save company</Button> : <p className="text-xs text-muted-foreground">Only an Owner or Admin can edit company details.</p>}
    </Card>
    <BackupCard />
    </div>
  );
}

function Team() {
  const w = useWs(); const [inv, setInv] = useState(false); const [email, setEmail] = useState(""); const [role, setRole] = useState<Role>("editor"); const [tq, setTq] = useState(""); const [tr, setTr] = useState("");
  const bad = !/^\S+@\S+\.\S+$/.test(email);
  return (
    <>
      <ListToolbar q={tq} onQ={setTq} placeholder="Search members" filters={[{ key: "r", label: "Role", options: (Object.keys(ROLE_LABEL) as Role[]).map((r) => ({ value: r, label: ROLE_LABEL[r] })) }]} values={{ r: tr }} onValue={(_, v) => setTr(v)} count={w.users.filter((u) => (!tr || u.role === tr) && `${u.name} ${u.email}`.toLowerCase().includes(tq.toLowerCase())).length} total={w.users.length} extra={<Button size="sm" disabled={!w.canWrite} onClick={() => { setEmail(""); setInv(true); }}><UserPlus className="size-4" />Invite member</Button>} />
      <Card className="divide-y divide-border">
        {w.users.filter((u) => (!tr || u.role === tr) && `${u.name} ${u.email}`.toLowerCase().includes(tq.toLowerCase())).sort((a, b) => a.name.localeCompare(b.name)).map((u) => (
          <div key={u.id} className="flex flex-wrap items-center gap-4 px-5 py-4">
            <Avatar name={u.name} /><div className="min-w-0 flex-1"><p className="font-semibold">{u.name}{u.id === w.me.user?.id && <span className="ml-2 text-xs font-normal text-muted-foreground">You</span>}</p><p className="text-sm text-muted-foreground">{u.email}</p></div>
            <Select aria-label={`Role for ${u.name}`} className="h-10 w-36 text-sm" disabled={!w.canWrite || u.id === w.me.user?.id} value={u.role} onChange={(e) => setMemberRole(u.id, e.target.value as Role)}>{(Object.keys(ROLE_LABEL) as Role[]).map((r) => <option key={r} value={r}>{ROLE_LABEL[r]}</option>)}</Select>
            <Button size="sm" variant="ghost" aria-label={`Remove ${u.name}`} disabled={!w.canWrite || u.id === w.me.user?.id} onClick={() => removeMember(u.id)}><Trash2 className="size-4" /></Button>
          </div>
        ))}
      </Card>
      <Modal open={inv} onClose={() => setInv(false)} title="Invite a member" footer={<><Button variant="outline" onClick={() => setInv(false)}>Cancel</Button><Button disabled={bad} onClick={() => { inviteUser(email, role); setInv(false); }}>Send invite</Button></>}>
        <div className="space-y-4"><Field label="Email" required>{(a) => <Input {...a} type="email" value={email} onChange={(e) => setEmail(e.target.value)} />}</Field>
          <Field label="Role">{(a) => <Select {...a} value={role} onChange={(e) => setRole(e.target.value as Role)}>{(Object.keys(ROLE_LABEL) as Role[]).map((r) => <option key={r} value={r}>{ROLE_LABEL[r]}</option>)}</Select>}</Field></div>
      </Modal>
    </>
  );
}

function Billing() {
  const w = useWs(); const ws = w.me.ws!; const [pick, setPick] = useState(false);
  const plans = [{ n: "Starter", d: "For a first collection", f: ["Up to 25 passports", "2 team members", "Compliance packs"] }, { n: "Growth", d: "For growing brands", f: ["Up to 250 passports", "10 team members", "Compliance packs", "Priority support"] }, { n: "Scale", d: "For larger catalogues", f: ["Unlimited passports", "Unlimited members", "Compliance packs", "Dedicated support"] }];
  return (
    <div className="space-y-5">
      <Card className="flex flex-wrap items-center justify-between gap-4 bg-gradient-to-br from-navy to-primary p-6 text-white">
        <div><p className="text-xs font-medium uppercase tracking-wider text-white/70">Current plan</p><p className="mt-1 text-2xl font-semibold">{stateLabel[ws.state]}</p>
          <p className="mt-1 text-sm text-white/80">{ws.state === "trial" ? `${Math.max(0, daysFromNow(ws.trialEnds))} days left, ends ${fmtDate(ws.trialEnds)}` : ws.state === "lapsed" ? "Read only. Your QR codes and passports stay live." : ws.state === "cancelled" ? "Read only for 90 days, then export only." : "Thank you for being a customer."}</p></div>
        <Button variant="navy" onClick={() => setPick(true)}>Choose a plan</Button>
      </Card>
      <div className="grid gap-4 md:grid-cols-3">{plans.map((p) => (
        <Card key={p.n} className="p-5"><div className="flex items-center justify-between"><h3 className="text-lg font-semibold">{p.n}</h3><Chip>Draft pricing</Chip></div><p className="mt-1 text-sm text-muted-foreground">{p.d}</p>
          <ul className="mt-4 space-y-2 text-sm">{p.f.map((x) => <li key={x} className="flex items-center gap-2"><Check className="size-4 text-success" strokeWidth={3} />{x}</li>)}</ul><Button className="mt-5 w-full" variant="outline" onClick={() => setPick(true)}>Choose {p.n}</Button></Card>))}</div>
      <Card className="p-6"><h3 className="font-semibold">Payment method and invoices</h3><p className="mt-1 text-sm text-muted-foreground">No card is needed during the trial. Invoices will appear here.</p></Card>
      <Modal open={pick} onClose={() => setPick(false)} title="Billing opens soon" description="Plans, prices and payments are not live yet. We will email the account Owner before the trial ends." footer={<Button onClick={() => setPick(false)}>Got it</Button>}><p className="text-sm text-muted-foreground">Your passports and QR codes stay live whatever you decide.</p></Modal>
    </div>
  );
}

function Audit() {
  const w = useWs(); const [t, setT] = useState("all");
  const [aq, setAq] = useState(""); const [asc, setAsc] = useState(false);
  const rows = w.audit.filter((a) => (t === "all" || (t === "support" ? a.support : !a.support)) && `${a.actor} ${a.action} ${a.detail}`.toLowerCase().includes(aq.toLowerCase())).sort((a, b) => (asc ? 1 : -1) * a.at.localeCompare(b.at));
  return (
    <>
      <ListToolbar q={aq} onQ={setAq} placeholder="Search the audit log" filters={[{ key: "t", label: "Actor", options: [{ value: "team", label: "Your team" }, { value: "support", label: "AEhsas support" }] }]} values={{ t: t === "all" ? "" : t }} onValue={(_, v) => setT(v || "all")}
        count={rows.length} total={w.audit.length} sort={{ value: asc ? "asc" : "desc", onChange: (v) => setAsc(v === "asc"), options: [{ value: "desc", label: "Newest first" }, { value: "asc", label: "Oldest first" }] }} />
      <Card className="divide-y divide-border">
        {rows.length === 0 && <Empty title="No entries" />}
        {rows.map((a) => <div key={a.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 text-sm"><p><b>{a.support ? "AEhsas support" : a.actor}</b> {a.action.toLowerCase()}{a.detail ? `, ${a.detail}` : ""}</p><p className="text-xs text-muted-foreground">{fmtDateTime(a.at)}</p></div>)}
      </Card>
    </>
  );
}

function Proto() {
  const w = useWs();
  return (
    <Card className="mt-8 space-y-4 border-dashed border-primary/40 p-6">
      <h3 className="font-semibold">Prototype controls</h3>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Preview role">{(a) => <Select {...a} value={w.me.user?.role} onChange={(e) => demoSetRole(e.target.value as Role)}>{(Object.keys(ROLE_LABEL) as Role[]).map((r) => <option key={r} value={r}>{ROLE_LABEL[r]}</option>)}</Select>}</Field>
        <Field label="Workspace state">{(a) => <Select {...a} value={w.me.ws?.state} onChange={(e) => demoSetState(e.target.value as any)}>{["trial", "active", "lapsed", "cancelled"].map((s) => <option key={s} value={s}>{stateLabel[s]}</option>)}</Select>}</Field>
      </div>
      <Button variant="outline" onClick={() => { resetDemo(); navigate("/login"); }}>Reset sample workspace</Button>
    </Card>
  );
}
