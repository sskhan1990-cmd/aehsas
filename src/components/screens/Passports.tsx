import { useState } from "react";
import { toast } from "sonner";
import { PageHeader, Card, Mono, Empty } from "../common/Bits";
import { StatusBadge } from "../common/StatusBadge";
import { Img } from "../common/Img";
import { QR, passportUrl, downloadQr } from "../common/QR";
import { Button } from "../ui/button";
import { Download, ExternalLink, Send, Copy } from "lucide-react";
import { useData } from "@/lib/data";
import { batchStatus, fmtDate, productCompleteness } from "@/lib/derive";
import { supabase } from "@/lib/supabase";
import type { Visibility } from "@/lib/types";

export function Passports() {
  const data = useData();
  const { batches, products, versions, canEdit, save, reload } = data;
  const [selId, setSelId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const batch = batches.find((b) => b.id === selId) ?? batches[0];
  const product = batch && products.find((p) => p.id === batch.product_id);
  const latest = batch ? Math.max(0, ...versions.filter((v) => v.batch_id === batch.id).map((v) => v.version)) : 0;

  async function publish() {
    if (!batch) return;
    setBusy(true);
    const { error } = await supabase.rpc("publish_passport", { p_batch: batch.id });
    if (error) toast.error(error.message);
    else { toast.success(`Passport version ${latest + 1} published.`); await reload(); }
    setBusy(false);
  }

  if (batches.length === 0) {
    return (
      <div className="space-y-6">
        <PageHeader index="4.3 · Passport & publish" title="Digital Product Passports" subtitle="Preview, publish and share passports for every batch." />
        <Card><Empty title="No batches yet." hint="Create a product, add components, then create a batch to generate its passport." /></Card>
      </div>
    );
  }

  const url = passportUrl(batch.public_id);
  const live = batch.visibility === "public" && latest > 0;

  return (
    <div className="space-y-6">
      <PageHeader index="4.3 · Passport & publish" title="Digital Product Passports" subtitle="Preview, publish and share passports for every batch." />
      <div className="grid gap-6 lg:grid-cols-[320px_1fr]">
        <Card className="h-fit overflow-hidden">
          <div className="border-b border-border px-5 py-3 text-xs font-medium text-muted-foreground">Batches</div>
          {batches.map((b) => {
            const p = products.find((x) => x.id === b.product_id);
            return (
              <button key={b.id} onClick={() => setSelId(b.id)} className={`flex w-full items-center gap-3 border-b border-border px-5 py-3 text-left last:border-0 hover:bg-secondary/40 ${b.id === batch.id ? "bg-secondary/60" : ""}`}>
                <div className="size-10 shrink-0 overflow-hidden rounded-md bg-secondary"><Img src={p?.image_path} alt={p?.name ?? ""} className="size-full object-cover" /></div>
                <div className="min-w-0 flex-1"><div className="truncate text-sm">{p?.name}</div><Mono>{b.batch_code}</Mono></div>
                <StatusBadge status={batchStatus(b, data)} />
              </button>
            );
          })}
        </Card>

        <div className="space-y-4">
          <Card className="p-6">
            <div className="flex flex-col gap-5 sm:flex-row">
              <div className="shrink-0 self-start rounded-lg border border-border p-2"><QR text={url} size={132} /></div>
              <div className="min-w-0 flex-1 space-y-3">
                <div>
                  <h2 className="font-serif text-2xl">{product?.name}</h2>
                  <Mono>Batch {batch.batch_code} · {fmtDate(batch.manufactured_on)} · data readiness {product ? productCompleteness(product, data) : 0}%</Mono>
                </div>
                <div className="flex items-center gap-2 text-sm">
                  <span className="text-muted-foreground">Latest version</span>
                  <span className="font-mono">{latest ? `v${latest}` : "not published"}</span>
                  <StatusBadge status={latest ? "published" : "draft"} />
                </div>
                <div className="break-all rounded-md border border-border bg-background px-3 py-2 font-mono text-xs text-muted-foreground">{url}</div>
                <div className="flex flex-wrap gap-2">
                  <Button variant="outline" size="sm" className="gap-1.5" onClick={() => { navigator.clipboard.writeText(url); toast.success("Link copied."); }}><Copy className="size-3.5" /> Copy link</Button>
                  <Button variant="outline" size="sm" className="gap-1.5" onClick={() => downloadQr(url, `passport-${batch.batch_code}`)}><Download className="size-3.5" /> Download QR</Button>
                  <Button variant="outline" size="sm" className="gap-1.5" disabled={!live} onClick={() => window.open(url, "_blank", "noopener")}><ExternalLink className="size-3.5" /> Open public page</Button>
                  <Button variant="outline" size="sm" disabled title="Coming soon">Label PDF (coming soon)</Button>
                </div>
              </div>
            </div>
          </Card>

          <Card className="space-y-4 p-6">
            <div>
              <h3 className="text-base">Visibility</h3>
              <p className="mt-1 text-xs text-muted-foreground">Only a Public passport can be opened from the QR code.</p>
            </div>
            <div className="grid gap-2 sm:grid-cols-3">
              {([
                ["public", "Public", "Anyone with the link or QR code"],
                ["limited", "Limited", "Coming soon"],
                ["private", "Private", "Only your team"],
              ] as [Visibility, string, string][]).map(([v, l, d]) => (
                <button key={v} disabled={!canEdit || v === "limited"} onClick={() => save("batches", { visibility: v }, batch.id)}
                  className={`rounded-lg border p-3 text-left text-sm transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${batch.visibility === v ? "border-primary bg-primary/5" : "border-border hover:bg-secondary/40"}`}>
                  <div>{l}</div><div className="mt-0.5 text-xs text-muted-foreground">{d}</div>
                </button>
              ))}
            </div>
            <div className="rounded-lg border border-border bg-background p-4 text-xs text-muted-foreground">
              Publishing freezes a snapshot of the product, materials and claims. Only claims that are verified and backed by verified, in-date evidence are included. Edits afterwards do not change a published version until you publish again.
            </div>
            {canEdit && (
              <Button className="gap-2" disabled={busy} onClick={publish}>
                <Send className="size-4" /> {busy ? "Publishing…" : latest ? `Publish new version (v${latest + 1})` : "Publish passport"}
              </Button>
            )}
            {latest > 0 && batch.visibility !== "public" && <p className="text-xs text-[#b25e09]">Published, but visibility is not Public, so the QR link shows "not available".</p>}
          </Card>
        </div>
      </div>
    </div>
  );
}
