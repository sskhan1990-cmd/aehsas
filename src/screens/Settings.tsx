import { useState } from "react";
import { Check, Download, Trash2, Upload, UserPlus } from "lucide-react";
import { toast } from "sonner";
import { useWs } from "./common";
import { cloud } from "@/lib/cloud";
import { navigate, query, usePath } from "@/lib/router";
import { demoSetRole, demoSetState, demoSetPlan, exportBackup, restoreBackup, inviteUser, removeMember, resetDemo, setMemberRole, updateWorkspace, addExampleData, removeExampleData, deleteAllData, hasExampleData, workspaceIsEmpty, exampleDataAllowed } from "@/lib/store";
import { canManage, ROLE_HELP, daysFromNow, fmtDate, fmtDateTime, ROLE_LABEL, stateLabel } from "@/lib/rules";
import type { Role } from "@/lib/types";
import { Avatar, Button, Card, Chip, DataTable, Empty, Field, Input, Modal, PageHeader, Select, Segmented, ListToolbar, UnderlineTabs, Confirm, CountrySelect, SavedNote, cn } from "@/components/ui/ui";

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
      <p className="mt-1 text-sm text-muted-foreground">{cloud ? "Your records are saved in your AEhsas account and open on any device. A backup is an extra copy of the text of your records. Uploaded files stay in your account and are not inside it." : "Offline demo. Your data lives in this browser. The file holds your products, materials, factories, people, evidence, claims, passports, packs, suppliers, supplier requests, approvals and history."}</p>
      <div className="mt-4 flex flex-wrap gap-2">
        <Button variant="outline" onClick={download}><Download className="size-4" />Download backup</Button>
        <label className={cn("inline-flex h-10 cursor-pointer items-center justify-center gap-2 rounded-lg border border-border bg-card px-4 text-sm font-medium hover:bg-muted", !can && "pointer-events-none opacity-50")}><Upload className="size-4" />Restore from file<input type="file" accept="application/json,.json" className="sr-only" disabled={!can} onChange={(e) => { pick(e.target.files?.[0]); e.target.value = ""; }} /></label>
      </div>
      {!can && <p className="mt-4 text-xs text-muted-foreground">Only an Owner can restore a backup.</p>}
      <Confirm open={!!file} onClose={() => setFile(null)} title="Restore this backup?" confirmLabel="Restore backup" danger
        body={cloud ? <p>This adds back any records in <b>{file?.name}</b> that are missing from your account. Nothing you have now is changed or removed. Passports are not restored from a file, because published versions are kept in your account.</p> : <p>This replaces your current products, passports and other data with the contents of <b>{file?.name}</b>. Anything added since that backup was made will be lost. Download a backup of the current data first if you are unsure.</p>}
        onConfirm={() => { const r = restoreBackup(file!.text); if (r.ok) toast.success("Backup restored"); else toast.error(r.error ?? "Could not restore"); }} />
    </Card>
  );
}

function ExampleDataCard() {
  const w = useWs(); const has = hasExampleData(); const can = w.canWrite && canManage(w.me.role); const [wipe, setWipe] = useState(false);
  if (!exampleDataAllowed() || !can) return null;
  return (
    <Card className="max-w-2xl p-6">
      <h3 className="font-semibold">Placeholder data</h3>
      <p className="mt-1 text-sm text-muted-foreground">{has ? "Your company is showing placeholder factories, materials, products, proof, suppliers and passports. Remove them any time. Your own records are not touched." : "Fill every area with placeholder records so you can see each screen in detail. You can remove them again in one click."}</p>
      <div className="mt-4 flex flex-wrap gap-4">
        {has ? <Button variant="outline" onClick={() => void removeExampleData()}>Remove placeholder data</Button> : <Button onClick={() => addExampleData()}>Add placeholder data</Button>}
        <Button variant="danger" disabled={workspaceIsEmpty()} onClick={() => setWipe(true)}><Trash2 className="size-4" />Delete all data</Button>
      </div>
      <p className="mt-4 text-xs text-muted-foreground">Delete all data empties every area so you can check empty states and the setup guide from the start. It keeps your company details and team.</p>
      <Confirm open={wipe} onClose={() => setWipe(false)} title="Delete all data?" confirmLabel="Delete all data" danger
        body={<><p>This deletes every factory, artisan, material, product, batch, piece of evidence, claim, supplier, request, passport and compliance pack in {w.me.ws?.name ?? "your company"}. Your own records go too, not only the placeholders.</p><p>Published passports and their QR codes stop working. Your company details and team stay. This cannot be undone.</p></>}
        onConfirm={() => { deleteAllData(); }} />
    </Card>
  );
}

function Company() {
  const w = useWs(); const ws = w.me.ws!; const [f, setF] = useState({ name: ws.name, country: ws.country, address: ws.address, operatorId: ws.operatorId ?? "" });
  const can = w.canWrite && canManage(w.me.role); const [savedAt, setSavedAt] = useState<Date | null>(null);
  const set = (p: Partial<typeof f>) => { setF({ ...f, ...p }); setSavedAt(null); };
  return (
    <div className="space-y-4">
    <Card className="max-w-2xl space-y-4 p-6">
      <Field label="Company name" required>{(a) => <Input {...a} disabled={!can} value={f.name} onChange={(e) => set({ name: e.target.value })} />}</Field>
      <Field label="Country" required>{(a) => <CountrySelect {...a} disabled={!can} value={f.country} onChange={(v) => set({ country: v })} />}</Field>
      <Field label="Address" hint="Optional for now.">{(a) => <Input {...a} disabled={!can} value={f.address} onChange={(e) => set({ address: e.target.value })} />}</Field>
      <Field label="Company identifier" hint="Optional for now. The EU passport registry will ask for one, such as your EORI number.">{(a) => <Input {...a} disabled={!can} value={f.operatorId} onChange={(e) => set({ operatorId: e.target.value })} />}</Field>
      {can ? <div className="flex flex-wrap items-center gap-4"><Button disabled={!f.name.trim() || !f.country} onClick={() => { updateWorkspace(f); setSavedAt(new Date()); }}>Save company</Button><SavedNote at={savedAt} /></div> : <p className="text-xs text-muted-foreground">Only an Owner can edit company details.</p>}
    </Card>
    <ExampleDataCard />
    <BackupCard />
    </div>
  );
}

function RolesCard() {
  return (
    <Card className="mt-4 p-6">
      <h2 className="text-lg font-semibold">Who can do what</h2>
      <ul className="mt-4 divide-y divide-border text-sm">{(Object.keys(ROLE_LABEL) as Role[]).map((r) => <li key={r} className="flex gap-4 py-4"><b className="w-28 shrink-0 font-medium">{ROLE_LABEL[r]}</b><span className="text-muted-foreground">{ROLE_HELP[r]}</span></li>)}</ul>
    </Card>
  );
}

function Team() {
  const w = useWs(); const [inv, setInv] = useState(false); const [email, setEmail] = useState(""); const [role, setRole] = useState<Role>("editor");
  const bad = !/^\S+@\S+\.\S+$/.test(email);
  const roleOpts = (Object.keys(ROLE_LABEL) as Role[]).map((r) => ({ value: r, label: ROLE_LABEL[r] }));
  return (
    <>
      <DataTable ariaLabel="Team members" rows={w.users} empty={<Empty title="No members" />} search={(u) => `${u.name} ${u.email}`} searchPlaceholder="Search members" initialSort={{ key: "n", dir: "asc" }}
        filters={[{ key: "r", label: "Role", options: roleOpts, get: (u) => u.role }]}
        cols={[
          { key: "n", header: "Member", sort: (u) => u.name, render: (u) => <span className="flex items-center gap-4"><Avatar name={u.name} /><span className="min-w-0"><b className="block">{u.name}{u.id === w.me.user?.id && <span className="ml-2 text-xs font-normal text-muted-foreground">You</span>}</b><span className="block text-xs text-muted-foreground">{u.email}</span></span></span> },
          { key: "r", header: "Role", sort: (u) => ROLE_LABEL[u.role], render: (u) => <Select aria-label={`Role for ${u.name}`} className="h-8 w-36 text-sm" disabled={!w.canWrite || u.id === w.me.user?.id} value={u.role} onChange={(e) => setMemberRole(u.id, e.target.value as Role)}>{roleOpts.map((r) => <option key={r.value} value={r.value}>{r.label}</option>)}</Select> },
          { key: "x", header: "", className: "w-16 text-right", render: (u) => <Button size="icon-sm" variant="ghost" aria-label={`Remove ${u.name}`} disabled={!w.canWrite || u.id === w.me.user?.id} onClick={() => removeMember(u.id)}><Trash2 className="size-4" /></Button> },
        ]} />
      <RolesCard />
      <Modal open={inv} onClose={() => setInv(false)} title="Invite a member" footer={<><Button variant="outline" onClick={() => setInv(false)}>Cancel</Button><Button disabled={bad} onClick={() => { inviteUser(email, role); setInv(false); }}>Send invite</Button></>}>
        <div className="space-y-4"><Field label="Email" required>{(a) => <Input {...a} type="email" value={email} onChange={(e) => setEmail(e.target.value)} />}</Field>
          <Field label="Role">{(a) => <Select {...a} value={role} onChange={(e) => setRole(e.target.value as Role)}>{roleOpts.map((r) => <option key={r.value} value={r.value}>{r.label}</option>)}</Select>}</Field></div>
      </Modal>
    </>
  );
}

function Billing() {
  const w = useWs(); const ws = w.me.ws!; const [pick, setPick] = useState(false);
  const every = ["Artisans and designers on passports", "Claims with proof", "Compliance packs"];
  const plans = [{ n: "Starter", price: 249, d: "For a first collection", f: ["Up to 100 products", "2 team members", ...every] }, { n: "Growth", price: 599, d: "For growing brands", f: ["Up to 300 products", "10 team members", ...every, "Priority support"] }, { n: "Scale", price: 1399, d: "For larger catalogues", f: ["Up to 800 products", "Unlimited team members", ...every, "Dedicated support"] }];
  return (
    <div className="space-y-6">
      <Card className="flex flex-wrap items-center justify-between gap-4 bg-gradient-to-br from-navy to-primary p-6 text-white">
        <div><p className="text-sm font-medium text-white/70">Current plan</p><p className="mt-1 text-2xl font-semibold">{ws.state === "active" ? `${ws.plan ?? "Paid"} plan` : stateLabel[ws.state]}</p>
          <p className="mt-1 text-sm text-white/80">{ws.state === "trial" ? `${Math.max(0, daysFromNow(ws.trialEnds))} days left, ends ${fmtDate(ws.trialEnds)}` : ws.state === "lapsed" ? "Read only. Your QR codes and passports stay live." : ws.state === "cancelled" ? "Read only for 90 days, then export only." : "Thank you for being a customer."}</p></div>
        <Button variant="navy" onClick={() => setPick(true)}>{ws.state === "active" ? "Manage plan" : "Choose a plan"}</Button>
      </Card>
      <div className="grid grid-cols-[minmax(0,1fr)] gap-4 md:grid-cols-3">{plans.map((p) => (
        <Card key={p.n} className={cn("flex flex-col p-6", ws.state === "active" && ws.plan === p.n && "border-foreground ring-1 ring-foreground")}><div className="flex items-center justify-between"><h3 className="text-lg font-semibold">{p.n}</h3>{ws.state === "active" && ws.plan === p.n ? <Chip tone="green">Your plan</Chip> : <Chip>Draft price</Chip>}</div><p className="mt-1 text-sm text-muted-foreground">{p.d}</p><p className="mt-4"><span className="tnum text-3xl font-semibold tracking-[-0.02em]">£{p.price.toLocaleString("en-GB")}</span> <span className="text-sm text-muted-foreground">a month</span></p>
          <ul className="mt-4 flex-1 space-y-2 text-sm">{p.f.map((x) => <li key={x} className="flex items-center gap-2"><Check className="size-4 text-success" strokeWidth={3} />{x}</li>)}</ul>{ws.state === "active" && ws.plan === p.n ? <Button className="mt-6 w-full" variant="outline" disabled>Current plan</Button> : <Button className="mt-6 w-full" variant="outline" onClick={() => setPick(true)}>{ws.state === "active" ? "Switch to" : "Choose"} {p.n}</Button>}</Card>))}</div>
      <Card className="p-6"><h3 className="font-semibold">Payment method and invoices</h3><p className="mt-1 text-sm text-muted-foreground">{ws.state === "trial" ? "No card is needed during the trial. Invoices will appear here." : "Invoices will appear here."}</p></Card>
      <Modal open={pick} onClose={() => setPick(false)} title="Billing opens soon" description="Plans, prices and payments are not live yet. We will email the account Owner before the trial ends." footer={<Button onClick={() => setPick(false)}>Got it</Button>}><p className="text-sm text-muted-foreground">Your passports and QR codes stay live whatever you decide.</p></Modal>
    </div>
  );
}

function Audit() {
  const w = useWs();
  return (
    <DataTable ariaLabel="Audit log" rows={w.audit} empty={<Empty title="No entries" />} search={(a) => `${a.actor} ${a.action} ${a.detail}`} searchPlaceholder="Search the audit log" initialSort={{ key: "at", dir: "desc" }}
      filters={[{ key: "t", label: "Actor", options: [{ value: "team", label: "Your team" }, { value: "support", label: "AEhsas support" }], get: (a) => (a.support ? "support" : "team") }]}
      cols={[
        { key: "at", header: "When", sort: (a) => a.at, render: (a) => <span className="text-muted-foreground">{fmtDateTime(a.at)}</span> },
        { key: "who", header: "Actor", sort: (a) => (a.support ? "AEhsas support" : a.actor), render: (a) => <b>{a.support ? "AEhsas support" : a.actor}</b> },
        { key: "act", header: "Action", sort: (a) => a.action, className: "whitespace-normal", render: (a) => <span>{a.action}{a.detail ? <span className="text-muted-foreground">{`, ${a.detail}`}</span> : null}</span> },
      ]} />
  );
}

function Proto() {
  const w = useWs();
  return (
    <Card className="mt-8 space-y-4 border-dashed border-primary/40 p-6">
      <h3 className="font-semibold">Prototype controls</h3>
      <div className="grid grid-cols-[minmax(0,1fr)] gap-4 sm:grid-cols-2">
        <Field label="Preview role">{(a) => <Select {...a} value={w.me.user?.role} onChange={(e) => demoSetRole(e.target.value as Role)}>{(Object.keys(ROLE_LABEL) as Role[]).map((r) => <option key={r} value={r}>{ROLE_LABEL[r]}</option>)}</Select>}</Field>
        <Field label="Plan (when active)">{(a) => <Select {...a} value={w.me.ws?.plan ?? ""} onChange={(e) => demoSetPlan(e.target.value as any)}>{["Starter", "Growth", "Scale"].map((x) => <option key={x} value={x}>{x}</option>)}</Select>}</Field>
        <Field label="Workspace state">{(a) => <Select {...a} value={w.me.ws?.state} onChange={(e) => demoSetState(e.target.value as any)}>{["trial", "active", "lapsed", "cancelled"].map((s) => <option key={s} value={s}>{stateLabel[s]}</option>)}</Select>}</Field>
      </div>
      <Button variant="outline" onClick={() => { resetDemo(); navigate("/login"); }}>Reset sample workspace</Button>
    </Card>
  );
}
