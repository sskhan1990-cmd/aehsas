import { useState } from "react";
import { toast } from "sonner";
import { jsPDF } from "jspdf";
import { PageHeader, Card, Empty, Mono } from "../common/Bits";
import { Button } from "../ui/button";
import { Download, PackageCheck } from "lucide-react";
import { useData } from "@/lib/data";
import { claimIsBacked, currentConsent, evidenceIsValid, fmtDate } from "@/lib/derive";
import { supabase } from "@/lib/supabase";

export function Compliance() {
  const data = useData();
  const { batches, products, exports: history, org, canEdit, reload } = data;
  const [sel, setSel] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const toggle = (id: string) => setSel((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));

  function build(batchIds: string[]) {
    const doc = new jsPDF({ unit: "pt", format: "a4" });
    const W = doc.internal.pageSize.getWidth(), M = 48;
    let y = M;
    const line = (t: string, size = 10, bold = false, gap = 4) => {
      doc.setFont("helvetica", bold ? "bold" : "normal"); doc.setFontSize(size);
      for (const l of doc.splitTextToSize(t, W - M * 2) as string[]) {
        if (y > 790) { doc.addPage(); y = M; }
        doc.text(l, M, y); y += size + gap;
      }
    };
    batchIds.forEach((id, idx) => {
      if (idx > 0) { doc.addPage(); y = M; }
      const b = batches.find((x) => x.id === id)!;
      const p = products.find((x) => x.id === b.product_id);
      const attrs = p?.attributes ?? {};
      line("Compliance Pack", 18, true, 8);
      line(`${org?.name} · generated ${new Date().toLocaleString("en-GB")}`, 9, false, 10);
      line(`${p?.name ?? "Product"} · batch ${b.batch_code}`, 13, true, 8);
      line(`Manufactured: ${fmtDate(b.manufactured_on)}   Quantity: ${b.quantity ?? "n/a"}`);
      line(`Factory: ${data.suppliers.find((s) => s.id === b.factory_id)?.name ?? "n/a"}   Country of production: ${b.country_of_production ?? "n/a"}`);
      line(`Raw material composition: ${b.composition ?? "n/a"}`, 10, false, 10);
      line("Components and materials", 12, true, 6);
      data.components.filter((c) => c.product_id === b.product_id).forEach((c) => {
        const m = data.materials.find((x) => x.id === c.material_id);
        line(`- ${c.name}: ${m ? `${m.name}${m.standard ? ` (${m.standard})` : ""}, origin ${m.origin ?? "n/a"}, ${m.status}` : "no material linked"}`);
      });
      y += 6;
      line("Claims and evidence", 12, true, 6);
      data.claims.filter((c) => c.product_id === b.product_id || c.product_id === null).forEach((c) => {
        const ev = data.claimEvidence.filter((x) => x.claim_id === c.id).map((x) => data.evidence.find((e) => e.id === x.evidence_id)).filter(Boolean);
        line(`- ${c.statement} [${c.status}${claimIsBacked(c, data) ? ", backed by verified in-date evidence" : ", NOT backed, hidden from public passport"}]`);
        ev.forEach((e) => line(`    evidence: ${e!.file_name}${e!.expires_on ? `, expires ${fmtDate(e!.expires_on)}` : ""}${evidenceIsValid(e) ? "" : " (not valid)"}`, 9));
      });
      y += 6;
      const rows: [string, string | undefined][] = [["Compliance marking", attrs.c_marking], ["Substances of concern", attrs.substances_of_concern], ["Carbon footprint", attrs.carbon_footprint], ["Energy efficiency", attrs.energy_efficiency], ["Resource use", attrs.resource_use], ["Usage", attrs.usage], ["Repair", attrs.repair], ["Care", attrs.care], ["End of life", attrs.end_of_life], ["Declaration", attrs.declaration]];
      line("Declared information", 12, true, 6);
      rows.forEach(([k, v]) => line(`${k}: ${v || "not provided"}`));
      y += 6;
      line("Artisans with granted consent", 12, true, 6);
      const as = data.batchArtisans.filter((x) => x.batch_id === b.id).map((x) => data.artisans.find((a) => a.id === x.artisan_id)).filter((a) => a && currentConsent(a.id, data)?.status === "granted");
      as.forEach((a) => line(`- ${a!.anonymous ? "Anonymous" : a!.name}${a!.role ? `, ${a!.role}` : ""}`));
      if (as.length === 0) line("None");
      y += 10;
      line(`Passport versions published: ${data.versions.filter((v) => v.batch_id === b.id).length}   Public link: ${window.location.origin}/p/${b.public_id}`, 9);
      line("All statuses and declarations are made by the organisation. AEhsas does not verify them and this document is not a certificate of compliance.", 8);
    });
    return doc.output("blob");
  }

  async function generate() {
    if (!org || sel.length === 0) return;
    setBusy(true);
    try {
      const blob = build(sel);
      const name = sel.length === 1 ? `compliance-pack-${batches.find((b) => b.id === sel[0])?.batch_code}.pdf` : `compliance-pack-${sel.length}-batches-${new Date().toISOString().slice(0, 10)}.pdf`;
      const path = `${org.id}/${crypto.randomUUID()}-${name}`;
      const up = await supabase.storage.from("exports").upload(path, blob, { contentType: "application/pdf" });
      if (up.error) throw up.error;
      const { error } = await supabase.from("compliance_exports").insert({ org_id: org.id, kind: sel.length === 1 ? "single" : "multi", batch_ids: sel, file_name: name, file_path: path });
      if (error) throw error;
      await reload();
      setSel([]);
      toast.success("Compliance pack created.");
    } catch (e: any) { toast.error(e.message ?? "Could not create the pack."); }
    setBusy(false);
  }

  async function download(path: string, name: string) {
    const { data: d, error } = await supabase.storage.from("exports").createSignedUrl(path, 60, { download: name });
    if (error || !d) return toast.error("Could not open this file.");
    window.open(d.signedUrl, "_blank", "noopener");
  }

  return (
    <div className="space-y-6">
      <PageHeader index="4.5 · Passport & publish" title="Compliance Pack" subtitle="Export batch documentation and keep a history of every export." />
      <Card className="p-6">
        <h3 className="text-base">Export</h3>
        <p className="mt-1 text-xs text-muted-foreground">Select one batch for a single export, or several for a multi-batch export.</p>
        <div className="mt-4 divide-y divide-border rounded-lg border border-border">
          {batches.map((b) => (
            <label key={b.id} className="flex items-center gap-3 px-4 py-3 text-sm">
              <input type="checkbox" checked={sel.includes(b.id)} onChange={() => toggle(b.id)} />
              <span className="font-mono text-xs">{b.batch_code}</span>
              <span className="flex-1 text-muted-foreground">{products.find((p) => p.id === b.product_id)?.name}</span>
            </label>
          ))}
          {batches.length === 0 && <Empty title="No batches to export yet." />}
        </div>
        {canEdit && <Button className="mt-4 gap-2" disabled={busy || sel.length === 0} onClick={generate}><PackageCheck className="size-4" /> {busy ? "Creating…" : sel.length > 1 ? `Export ${sel.length} batches` : "Export batch"}</Button>}
      </Card>
      <Card>
        <div className="border-b border-border px-5 py-4"><h3 className="text-base">History</h3></div>
        <div className="divide-y divide-border">
          {history.map((h) => (
            <div key={h.id} className="flex items-center gap-4 px-5 py-3 text-sm">
              <div className="flex-1"><div>{h.file_name}</div><Mono>{h.kind === "single" ? "Single batch" : `${h.batch_ids.length} batches`} · {new Date(h.created_at).toLocaleString("en-GB")}</Mono></div>
              <Button variant="outline" size="sm" className="gap-1.5" onClick={() => download(h.file_path, h.file_name)}><Download className="size-3.5" /> Download again</Button>
            </div>
          ))}
          {history.length === 0 && <Empty title="No exports yet." hint="Exports you create appear here." />}
        </div>
      </Card>
    </div>
  );
}
