import { useState } from "react";
import { PageHeader, Card, SampleNotice } from "../common/Bits";
import { Button } from "../ui/button";
import { useData } from "@/lib/data";
import { supabase } from "@/lib/supabase";
import { toast } from "sonner";
import { team } from "@/lib/sample";

const input = "h-10 w-full rounded-md border border-border bg-input-background px-3 text-sm outline-none focus:border-ring";

export function Settings() {
  const { org, role, reload, session } = useData();
  const [tab, setTab] = useState<"org" | "users" | "sso">("org");
  const [name, setName] = useState(org?.name ?? "");
  const [industry, setIndustry] = useState(org?.industry ?? "");
  const [country, setCountry] = useState(org?.country ?? "");
  const [busy, setBusy] = useState(false);
  const canEdit = role === "owner" || role === "admin";

  async function saveOrg(e: React.FormEvent) {
    e.preventDefault();
    if (!org) return;
    setBusy(true);
    const { error } = await supabase.from("organisations").update({ name: name.trim(), industry: industry || null, country: country || null }).eq("id", org.id);
    setBusy(false);
    if (error) return toast.error(error.message);
    toast.success("Organisation updated.");
    reload();
  }

  return (
    <div className="space-y-6">
      <PageHeader index="1.1 · Core setup" title="Settings" subtitle="Organisation profile, users and security." />
      <div className="flex gap-1 border-b border-border text-sm">
        {([["org", "Organisation"], ["users", "Users"], ["sso", "SSO"]] as const).map(([k, l]) => (
          <button key={k} onClick={() => setTab(k)} className={`-mb-px border-b-2 px-4 py-2 ${tab === k ? "border-primary text-foreground" : "border-transparent text-muted-foreground"}`}>{l}</button>
        ))}
      </div>
      {tab === "org" && (
        <Card className="max-w-xl p-6">
          <form onSubmit={saveOrg} className="space-y-4">
            <label className="flex flex-col gap-1.5 text-sm"><span>Organisation name</span><input className={input} value={name} onChange={(e) => setName(e.target.value)} disabled={!canEdit} required /></label>
            <label className="flex flex-col gap-1.5 text-sm"><span>Industry</span><input className={input} value={industry} onChange={(e) => setIndustry(e.target.value)} disabled={!canEdit} /></label>
            <label className="flex flex-col gap-1.5 text-sm"><span>Country</span><input className={input} value={country} onChange={(e) => setCountry(e.target.value)} disabled={!canEdit} /></label>
            <p className="text-xs text-muted-foreground">Signed in as {session.user.email} · role: {role}</p>
            {canEdit && <Button type="submit" disabled={busy}>{busy ? "Saving…" : "Save changes"}</Button>}
          </form>
        </Card>
      )}
      {tab === "users" && (
        <div className="space-y-4">
          <SampleNotice>Team management is not connected yet. Access is currently by invitation from the AEhsas team.</SampleNotice>
          <Card className="divide-y divide-border">
            {team.map((u) => (
              <div key={u.id} className="flex items-center justify-between px-5 py-3 text-sm"><div><div>{u.name}</div><div className="text-xs text-muted-foreground">{u.email}</div></div><span className="text-xs text-muted-foreground">{u.role}</span></div>
            ))}
          </Card>
        </div>
      )}
      {tab === "sso" && <Card className="p-6 text-sm text-muted-foreground">Single sign-on is coming soon.</Card>}
    </div>
  );
}
