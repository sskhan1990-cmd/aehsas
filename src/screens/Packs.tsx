import { useEffect, useState } from "react";
import { Download, PackageCheck } from "lucide-react";
import { toast } from "sonner";
import { useWs } from "./common";
import { buildPack } from "@/lib/store";
import { query, usePath } from "@/lib/router";
import { fmtDate, isReady, latest, daysFromNow } from "@/lib/rules";
import { Button, Card, Checkbox, Chip, DataTable, Empty, PageHeader, optionsOf } from "@/components/ui/ui";

export function Packs() {
  const w = useWs(); const path = usePath();
  const published = w.passports.filter((p) => p.status === "published");
  const drafts = w.records.filter((r) => !r.archived && isReady(r) && !w.passports.some((x) => x.recordId === r.id && x.status === "published"));
  const [sel, setSel] = useState<string[]>([]); const [busy, setBusy] = useState(false); const [err, setErr] = useState("");
  useEffect(() => { const s = query(path).get("select"); if (s) setSel(s.split(",").filter((id) => published.some((p) => p.id === id))); }, [path]); // eslint-disable-line
  const build = async () => { setBusy(true); setErr(""); const r = await buildPack(sel); setBusy(false); if (r.ok) { toast.success("Compliance pack built"); setSel([]); } else setErr(r.error ?? "Build failed"); };
  const download = (file: string, name: string) => { const a = document.createElement("a"); a.href = file; a.download = `${name}.pdf`; a.click(); };
  return (
    <>
      <PageHeader title="Compliance packs" subtitle="A frozen file built from named passport versions, for buyers, auditors and regulators. Kept for 30 days." />
      <Card className="mb-6 p-6">
        <div className="flex items-center justify-between"><h2 className="text-lg font-semibold">Build a pack</h2><Chip tone="blue">{sel.length} selected</Chip></div>
        {published.length === 0 && drafts.length === 0 ? <Empty title="Nothing to include yet" body="Make a product ready or publish a passport, then include it in a pack." /> : (
          <div className="mt-4 space-y-2">
            {published.map((p) => (
              <div key={p.id} className="flex items-center justify-between rounded-xl border border-border px-4 py-3"><Checkbox checked={sel.includes(p.id)} disabled={!w.canWrite} onChange={(v) => setSel((s) => (v ? [...s, p.id] : s.filter((x) => x !== p.id)))} label={<span><b>{w.db.records.find((r) => r.id === p.recordId)?.name}</b> <span className="mono text-xs text-muted-foreground">{p.id}</span></span>} /><Chip>Version {latest(p).n}</Chip></div>
            ))}
            {drafts.length > 0 && <p className="pt-3 text-sm font-semibold">Ready drafts, not public <span className="font-normal text-muted-foreground">Marked as drafts in the file. Good for a tender or a retailer before you publish.</span></p>}
            {drafts.map((r) => <div key={r.id} className="flex items-center justify-between rounded-xl border border-border px-4 py-3"><Checkbox checked={sel.includes(`draft:${r.id}`)} disabled={!w.canWrite} onChange={(v) => setSel((s) => (v ? [...s, `draft:${r.id}`] : s.filter((x) => x !== `draft:${r.id}`)))} label={<span><b>{r.name}</b> <span className="mono text-xs text-muted-foreground">{r.code}{r.batchCode ? `, batch ${r.batchCode}` : ""}</span></span>} /><Chip tone="grey">Draft</Chip></div>)}
            {err && <div role="alert" className="flex items-center justify-between gap-3 rounded-xl bg-destructive-soft px-4 py-3 text-sm font-medium text-destructive"><span>{err}</span><Button variant="outline" onClick={build}>Retry</Button></div>}
            <div className="pt-2"><Button disabled={!sel.length || busy || !w.canWrite} onClick={build}><PackageCheck className="size-4" />{busy ? "Building" : "Build pack"}</Button></div>
          </div>
        )}
      </Card>
      <h2 className="mb-3 text-lg font-semibold">History</h2>
      <DataTable ariaLabel="Compliance pack history" search={(x) => x.name} searchPlaceholder="Search packs" rows={w.packs} empty={<Empty title="No packs yet" body="Packs you build appear here for 30 days." />}
        cols={[{ key: "n", sort: (x) => x.name, header: "Pack", render: (p) => <b>{p.name}</b> }, { key: "p", sort: (x) => x.passports.length, header: "Passports", render: (p) => `${p.passports.length}` }, { key: "b", sort: (x) => x.createdBy, header: "Created by", render: (p) => p.createdBy }, { key: "c", sort: (x) => x.createdAt, header: "Created", render: (p) => fmtDate(p.createdAt) },
          { key: "e", sort: (x) => x.expiresAt, header: "Expires", render: (p) => daysFromNow(p.expiresAt) > 0 ? `In ${daysFromNow(p.expiresAt)} days` : <Chip tone="red">Expired</Chip> },
          { key: "d", header: "", render: (p) => <Button variant="outline" disabled={daysFromNow(p.expiresAt) <= 0} onClick={() => download(p.file, p.name)}><Download className="size-4" />Download again</Button> }]} />
    </>
  );
}
