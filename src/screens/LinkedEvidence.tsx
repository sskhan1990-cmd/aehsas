import { useState } from "react";
import { Link2, Plus, X } from "lucide-react";
import { useWs } from "./common";
import { linkEvidence } from "@/lib/store";
import { evidenceFor, evidenceForRecord, evidenceStatus, fmtDate, type LinkKind } from "@/lib/rules";
import { navigate } from "@/lib/router";
import { Button, Card, Chip, Select } from "@/components/ui/ui";

const toneOf = (s: string) => (s === "valid" ? "green" : s === "expiring" ? "amber" : "red") as "green" | "amber" | "red";
const labelOf = (s: string) => (s === "valid" ? "Valid" : s === "expiring" ? "Expiring soon" : "Expired");

/** Documents linked to one factory, product or material. Link an existing one, or add a new one that arrives pre-linked. */
export function LinkedEvidence({ kind, id, bare }: { kind: LinkKind; id: string; bare?: boolean }) {
  const w = useWs(); const { db } = w; const [pick, setPick] = useState("");
  const direct = evidenceFor(db, kind, id);
  const inherited = kind === "record" ? evidenceForRecord(db, db.records.find((r) => r.id === id)!).filter((x) => !direct.some((d) => d.id === x.e.id)) : [];
  const free = w.evidence.filter((e) => !e.archived && !direct.some((d) => d.id === e.id));
  const noun = kind === "factory" ? "factory" : kind === "record" ? "product" : "material";
  const body = (
    <div className="space-y-3" data-testid={`evidence-${kind}`}>
      <div className="flex items-center justify-between gap-2"><h3 className="text-sm font-extrabold">Evidence and certificates</h3>
        <Button size="sm" variant="secondary" disabled={!w.canWrite} onClick={() => navigate(`/evidence?new=${kind}:${id}`)}><Plus className="size-4" />Add new</Button></div>
      {direct.length === 0 && inherited.length === 0 && <p className="text-sm text-muted-foreground">Nothing linked to this {noun} yet.</p>}
      <ul className="space-y-2">
        {direct.map((e) => <li key={e.id} className="flex items-center justify-between gap-2 rounded-xl bg-muted/60 px-3 py-2 text-sm">
          <span className="min-w-0"><b className="block truncate">{e.name}</b><span className="text-xs text-muted-foreground">{e.type}{e.validUntil ? `, until ${fmtDate(e.validUntil)}` : ""}</span></span>
          <span className="flex shrink-0 items-center gap-1"><Chip tone={toneOf(evidenceStatus(e))}>{labelOf(evidenceStatus(e))}</Chip>
            {w.canWrite && <button aria-label={`Unlink ${e.name}`} onClick={() => linkEvidence(e.id, kind, id, false)} className="rounded-lg p-1.5 text-muted-foreground hover:bg-white hover:text-destructive"><X className="size-4" /></button>}</span></li>)}
        {inherited.map(({ e, via }) => <li key={e.id} className="flex items-center justify-between gap-2 rounded-xl border border-dashed border-border px-3 py-2 text-sm">
          <span className="min-w-0"><b className="block truncate">{e.name}</b><span className="text-xs text-muted-foreground">Carried from {via.join(", ")}</span></span>
          <Chip tone={toneOf(evidenceStatus(e))}>{labelOf(evidenceStatus(e))}</Chip></li>)}
      </ul>
      {w.canWrite && free.length > 0 && <div className="flex gap-2"><Select aria-label={`Link existing evidence to this ${noun}`} value={pick} onChange={(e) => setPick(e.target.value)}><option value="">Link existing evidence</option>{free.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}</Select>
        <Button size="sm" disabled={!pick} onClick={() => { linkEvidence(pick, kind, id, true); setPick(""); }}><Link2 className="size-4" />Link</Button></div>}
    </div>
  );
  return bare ? <div className="rounded-2xl border border-border p-4">{body}</div> : <Card className="p-5">{body}</Card>;
}
