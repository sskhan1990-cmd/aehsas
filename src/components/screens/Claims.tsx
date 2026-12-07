import { useState } from "react";
import { toast } from "sonner";
import { PageHeader, Card, Empty } from "../common/Bits";
import { StatusSelect } from "../common/StatusSelect";
import { Modal } from "../common/Modal";
import { Button } from "../ui/button";
import { Plus, Check, BadgeCheck, FileCheck2, ClipboardCheck, Link2, AlertTriangle } from "lucide-react";
import { useData } from "@/lib/data";
import { claimIsBacked, shortId } from "@/lib/derive";
import { supabase } from "@/lib/supabase";
import type { Claim } from "@/lib/types";

const input = "h-10 w-full rounded-md border border-border bg-input-background px-3 text-sm outline-none focus:border-ring";

export function Claims() {
  const data = useData();
  const { claims, claimEvidence, products, canEdit } = data;
  const [creating, setCreating] = useState(false);
  const [linking, setLinking] = useState<Claim | null>(null);

  return (
    <div className="space-y-6">
      <PageHeader
        index="3.6 · Evidence & claims"
        title="Claims"
        subtitle="Environmental and provenance statements, each substantiated by evidence."
        actions={canEdit && <Button className="gap-2" onClick={() => setCreating(true)}><Plus className="size-4" /> New claim</Button>}
      />

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {[
          { l: "Backed by evidence", v: claims.filter((c) => claimIsBacked(c, data)).length, c: "#008a05" },
          { l: "In review", v: claims.filter((c) => c.status === "review").length, c: "#b25e09" },
          { l: "Draft", v: claims.filter((c) => c.status === "draft").length, c: "#717171" },
          { l: "Total", v: claims.length, c: "#222222" },
        ].map((s) => (
          <Card key={s.l} className="p-4"><div className="text-xs font-medium text-muted-foreground">{s.l}</div><div className="mt-1 font-serif text-2xl" style={{ color: s.c }}>{s.v}</div></Card>
        ))}
      </div>

      <div className="space-y-3">
        {claims.map((c) => {
          const n = claimEvidence.filter((x) => x.claim_id === c.id).length;
          const warn = c.status === "verified" && !claimIsBacked(c, data);
          return (
            <Card key={c.id} className="flex flex-col gap-3 p-5 sm:flex-row sm:items-center">
              <div className="flex size-10 shrink-0 items-center justify-center rounded-md bg-secondary"><BadgeCheck className="size-5 text-primary" /></div>
              <div className="flex-1">
                <p className="text-sm leading-snug">{c.statement}</p>
                <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-xs text-muted-foreground">
                  <span>{shortId("CLM", c.id)}</span><span>· {c.type}</span>
                  <span>· applies to {products.find((p) => p.id === c.product_id)?.name ?? "all products"}</span>
                  <span className="flex items-center gap-1"><Link2 className="size-3" /> {n} evidence</span>
                </div>
                {warn && <p className="mt-2 flex items-center gap-1.5 text-xs text-[#b25e09]"><AlertTriangle className="size-3.5" /> Hidden from public passports until it has verified, in-date evidence.</p>}
              </div>
              {canEdit && <Button variant="outline" size="sm" onClick={() => setLinking(c)}>Link evidence</Button>}
              <StatusSelect table="claims" id={c.id} value={c.status} options={["draft", "review", "verified"]} />
            </Card>
          );
        })}
        {claims.length === 0 && <Card><Empty title="No claims yet." hint="A claim is a statement you make about a product, backed by evidence." /></Card>}
      </div>

      {creating && <CreateClaim onClose={() => setCreating(false)} />}
      {linking && <LinkEvidence claim={linking} onClose={() => setLinking(null)} />}
    </div>
  );
}

function EvidencePicker({ selected, toggle }: { selected: string[]; toggle: (id: string) => void }) {
  const { evidence } = useData();
  if (evidence.length === 0) return <p className="text-sm text-muted-foreground">No evidence uploaded yet. You can link evidence later.</p>;
  return (
    <div className="space-y-2">
      {evidence.map((e) => (
        <button type="button" key={e.id} onClick={() => toggle(e.id)} className={`flex w-full items-center gap-3 rounded-md border px-3 py-2.5 text-left transition-colors ${selected.includes(e.id) ? "border-primary bg-primary/5" : "border-border hover:bg-secondary/40"}`}>
          <span className={`flex size-4 items-center justify-center rounded border ${selected.includes(e.id) ? "border-primary bg-primary text-primary-foreground" : "border-border"}`}>{selected.includes(e.id) && <Check className="size-3" />}</span>
          <span className="flex-1 text-sm">{e.file_name}</span>
          <span className="font-mono text-xs text-muted-foreground">{e.type}</span>
        </button>
      ))}
    </div>
  );
}

function CreateClaim({ onClose }: { onClose: () => void }) {
  const { products, evidence, org, save, reload } = useData();
  const steps = [{ label: "Define claim", icon: BadgeCheck }, { label: "Link evidence", icon: FileCheck2 }, { label: "Review", icon: ClipboardCheck }];
  const [step, setStep] = useState(0);
  const [statement, setStatement] = useState("");
  const [type, setType] = useState("Provenance");
  const [productId, setProductId] = useState("");
  const [linked, setLinked] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const toggle = (id: string) => setLinked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));

  async function create() {
    if (!org) return;
    setBusy(true);
    const row = await save<{ id: string }>("claims", { statement: statement.trim(), type, product_id: productId || null, status: "draft" });
    if (row && linked.length) {
      const { error } = await supabase.from("claim_evidence").insert(linked.map((evidence_id) => ({ org_id: org.id, claim_id: row.id, evidence_id })));
      if (error) toast.error(error.message);
      await reload();
    }
    setBusy(false);
    if (row) onClose();
  }

  return (
    <Modal
      title="Create a claim"
      onClose={onClose}
      footer={
        <>
          <Button variant="ghost" onClick={() => (step > 0 ? setStep(step - 1) : onClose())}>{step > 0 ? "Back" : "Cancel"}</Button>
          <Button disabled={busy || (step === 0 && !statement.trim())} onClick={() => (step < 2 ? setStep(step + 1) : create())}>{step < 2 ? "Continue" : busy ? "Creating…" : "Create claim"}</Button>
        </>
      }
    >
      <div className="-mt-2 mb-5 flex items-center gap-2">
        {steps.map((s, i) => (
          <div key={s.label} className="flex items-center gap-2 text-xs">
            <span className={`flex size-5 items-center justify-center rounded-full ${i <= step ? "bg-primary text-primary-foreground" : "bg-secondary text-muted-foreground"}`}>{i < step ? <Check className="size-3" /> : i + 1}</span>
            <span className={i === step ? "text-foreground" : "text-muted-foreground"}>{s.label}</span>
            {i < steps.length - 1 && <span className="mx-1 text-border">—</span>}
          </div>
        ))}
      </div>
      {step === 0 && (
        <div className="space-y-4">
          <label className="flex flex-col gap-1.5 text-sm"><span>Claim statement</span>
            <textarea value={statement} onChange={(e) => setStatement(e.target.value)} rows={2} placeholder="e.g. Frame timber is FSC-certified" className="rounded-md border border-border bg-input-background px-3 py-2 text-sm outline-none focus:border-ring" />
          </label>
          <div className="grid grid-cols-2 gap-4">
            <label className="flex flex-col gap-1.5 text-sm"><span>Claim type</span>
              <select value={type} onChange={(e) => setType(e.target.value)} className={`${input} pr-8`}><option>Provenance</option><option>Environmental</option><option>Compliance</option></select>
            </label>
            <label className="flex flex-col gap-1.5 text-sm"><span>Applies to</span>
              <select value={productId} onChange={(e) => setProductId(e.target.value)} className={`${input} pr-8`}><option value="">All products</option>{products.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select>
            </label>
          </div>
        </div>
      )}
      {step === 1 && (<div className="space-y-2"><p className="text-sm text-muted-foreground">Select evidence that substantiates this claim.</p><EvidencePicker selected={linked} toggle={toggle} /></div>)}
      {step === 2 && (
        <div className="space-y-4 text-sm">
          <div className="rounded-lg border border-border bg-background p-4"><p>{statement}</p><div className="mt-2 font-mono text-xs text-muted-foreground">{type} · {products.find((p) => p.id === productId)?.name ?? "All products"}</div></div>
          <div><div className="mb-1.5 text-xs font-medium text-muted-foreground">{linked.length} evidence linked</div>
            <div className="space-y-1.5 font-mono text-xs text-muted-foreground">{linked.map((id) => <div key={id}>{evidence.find((e) => e.id === id)?.file_name}</div>)}</div></div>
          <p className="text-xs text-muted-foreground">The claim is created as a draft. Mark it verified once you are confident it is supported. It only appears on a public passport if it is verified and backed by verified, in-date evidence.</p>
        </div>
      )}
    </Modal>
  );
}

function LinkEvidence({ claim, onClose }: { claim: Claim; onClose: () => void }) {
  const { claimEvidence, org, reload } = useData();
  const initial = claimEvidence.filter((c) => c.claim_id === claim.id).map((c) => c.evidence_id);
  const [sel, setSel] = useState<string[]>(initial);
  const [busy, setBusy] = useState(false);
  const toggle = (id: string) => setSel((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));

  async function save() {
    if (!org) return;
    setBusy(true);
    const add = sel.filter((x) => !initial.includes(x)), remove = initial.filter((x) => !sel.includes(x));
    if (add.length) { const { error } = await supabase.from("claim_evidence").insert(add.map((evidence_id) => ({ org_id: org.id, claim_id: claim.id, evidence_id }))); if (error) toast.error(error.message); }
    if (remove.length) { const { error } = await supabase.from("claim_evidence").delete().eq("claim_id", claim.id).in("evidence_id", remove); if (error) toast.error(error.message); }
    await reload();
    setBusy(false);
    onClose();
  }

  return (
    <Modal title="Link evidence" onClose={onClose} footer={<><Button variant="ghost" onClick={onClose}>Cancel</Button><Button disabled={busy} onClick={save}>{busy ? "Saving…" : "Save links"}</Button></>}>
      <p className="mb-3 text-sm">{claim.statement}</p>
      <EvidencePicker selected={sel} toggle={toggle} />
    </Modal>
  );
}
