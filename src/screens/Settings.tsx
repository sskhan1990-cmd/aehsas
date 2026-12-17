import { useState } from "react";
import { Check, Search, Trash2 } from "lucide-react";
import { useWs } from "./common";
import { navigate, query, usePath } from "@/lib/router";
import { demoSetRole, demoSetState, inviteUser, removeMember, resetDemo, setMemberRole, updateWorkspace } from "@/lib/store";
import { canManage, daysFromNow, fmtDate, fmtDateTime, ROLE_LABEL, stateLabel } from "@/lib/rules";
import type { Role } from "@/lib/types";
import { Avatar, Button, Card, Chip, Empty, Field, Input, Modal, PageHeader, Select, Segmented, ListToolbar, UnderlineTabs } from "@/components/ui/ui";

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

function Company() {
  const w = useWs(); const ws = w.me.ws!; const [f, setF] = useState({ name: ws.name, country: ws.country, address: ws.address });
  const can = w.canWrite && canManage(w.me.role);
  return (
    <Card className="max-w-2xl space-y-4 p-6">
      <Field label="Company name" required>{(a) => <Input {...a} disabled={!can} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />}</Field>
      <Field label="Country">{(a) => <Input {...a} disabled={!can} value={f.country} onChange={(e) => setF({ ...f, country: e.target.value })} />}</Field>
      <Field label="Address">{(a) => <Input {...a} disabled={!can} value={f.address} onChange={(e) => setF({ ...f, address: e.target.value })} />}</Field>
      {can ? <Button disabled={!f.name.trim()} onClick={() => updateWorkspace(f)}>Save company</Button> : <p className="text-xs text-muted-foreground">Only an Owner or Admin can edit company details.</p>}
    </Card>
  );
}

function Team() {
  const w = useWs(); const [inv, setInv] = useState(false); const [email, setEmail] = useState(""); const [role, setRole] = useState<Role>("editor"); const [tq, setTq] = useState(""); const [tr, setTr] = useState("");
  const bad = !/^\S+@\S+\.\S+$/.test(email);
  return (
    <>
      <ListToolbar q={tq} onQ={setTq} placeholder="Search members" filters={[{ key: "r", label: "All roles", options: (Object.keys(ROLE_LABEL) as Role[]).map((r) => ({ value: r, label: ROLE_LABEL[r] })) }]} values={{ r: tr }} onValue={(_, v) => setTr(v)} count={w.users.filter((u) => (!tr || u.role === tr) && `${u.name} ${u.email}`.toLowerCase().includes(tq.toLowerCase())).length} total={w.users.length} extra={<Button disabled={!w.canWrite} onClick={() => { setEmail(""); setInv(true); }}>Invite member</Button>} />
      <Card className="divide-y divide-border">
        {w.users.filter((u) => (!tr || u.role === tr) && `${u.name} ${u.email}`.toLowerCase().includes(tq.toLowerCase())).sort((a, b) => a.name.localeCompare(b.name)).map((u) => (
          <div key={u.id} className="flex flex-wrap items-center gap-4 px-5 py-4">
            <Avatar name={u.name} /><div className="min-w-0 flex-1"><p className="font-bold">{u.name}{u.id === w.me.user?.id && <span className="ml-2 text-xs font-normal text-muted-foreground">You</span>}</p><p className="text-sm text-muted-foreground">{u.email}</p></div>
            <Select aria-label={`Role for ${u.name}`} className="w-36" disabled={!w.canWrite || u.id === w.me.user?.id} value={u.role} onChange={(e) => setMemberRole(u.id, e.target.value as Role)}>{(Object.keys(ROLE_LABEL) as Role[]).map((r) => <option key={r} value={r}>{ROLE_LABEL[r]}</option>)}</Select>
            <Button size="sm" variant="ghost" aria-label={`Remove ${u.name}`} disabled={!w.canWrite || u.id === w.me.user?.id} onClick={() => removeMember(u.id)}><Trash2 className="size-4" /></Button>
          </div>
        ))}
      </Card>
      <Modal open={inv} onClose={() => setInv(false)} title="Invite a member" footer={<><Button variant="secondary" onClick={() => setInv(false)}>Cancel</Button><Button disabled={bad} onClick={() => { inviteUser(email, role); setInv(false); }}>Send invite</Button></>}>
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
        <div><p className="text-xs font-bold uppercase tracking-wider text-white/70">Current plan</p><p className="mt-1 text-2xl font-semibold">{stateLabel[ws.state]}</p>
          <p className="mt-1 text-sm text-white/80">{ws.state === "trial" ? `${Math.max(0, daysFromNow(ws.trialEnds))} days left, ends ${fmtDate(ws.trialEnds)}` : ws.state === "lapsed" ? "Read only. Your QR codes and passports stay live." : ws.state === "cancelled" ? "Read only for 90 days, then export only." : "Thank you for being a customer."}</p></div>
        <Button variant="navy" onClick={() => setPick(true)}>Choose a plan</Button>
      </Card>
      <div className="grid gap-4 md:grid-cols-3">{plans.map((p) => (
        <Card key={p.n} className="p-5"><div className="flex items-center justify-between"><h3 className="text-lg font-semibold">{p.n}</h3><Chip>Draft pricing</Chip></div><p className="mt-1 text-sm text-muted-foreground">{p.d}</p>
          <ul className="mt-4 space-y-2 text-sm">{p.f.map((x) => <li key={x} className="flex items-center gap-2"><Check className="size-4 text-success" strokeWidth={3} />{x}</li>)}</ul><Button className="mt-5 w-full" variant="secondary" onClick={() => setPick(true)}>Choose {p.n}</Button></Card>))}</div>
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
      <div className="mb-4 flex flex-wrap items-center gap-3"><div className="relative min-w-[220px] flex-1"><Search aria-hidden className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" /><input type="search" aria-label="Search audit log" value={aq} onChange={(e) => setAq(e.target.value)} placeholder="Search the audit log" className="h-11 w-full rounded-2xl border border-border bg-white pl-10 pr-3 text-sm focus:border-foreground focus:outline-none focus:ring-4 focus:ring-foreground/10" /></div><Button variant="secondary" onClick={() => setAsc(!asc)}>{asc ? "Oldest first" : "Newest first"}</Button><Segmented label="Filter audit log" value={t} onChange={setT} options={[{ value: "all", label: "Everything" }, { value: "team", label: "Your team" }, { value: "support", label: "AEhsas support" }]} /></div>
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
      <Button variant="secondary" onClick={() => { resetDemo(); navigate("/login"); }}>Reset sample workspace</Button>
    </Card>
  );
}
