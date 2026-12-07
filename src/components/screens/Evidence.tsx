import { useState } from "react";
import { toast } from "sonner";
import { PageHeader, Card } from "../common/Bits";
import { DataTable } from "../common/DataTable";
import { StatusBadge } from "../common/StatusBadge";
import { StatusSelect } from "../common/StatusSelect";
import { Modal } from "../common/Modal";
import { Button } from "../ui/button";
import { Upload, FileText, Link2, X, Download } from "lucide-react";
import { useData } from "@/lib/data";
import { fmtDate, shortId } from "@/lib/derive";
import { supabase } from "@/lib/supabase";
import type { Evidence as Ev } from "@/lib/types";

const MAX_MB = 10;
const ALLOWED = ["application/pdf", "image/png", "image/jpeg"];
const input = "h-10 w-full rounded-md border border-border bg-input-background px-3 text-sm outline-none focus:border-ring";

function UploadModal({ onClose, initialFile }: { onClose: () => void; initialFile?: File }) {
  const { org, suppliers, save } = useData();
  const [file, setFile] = useState<File | null>(initialFile ?? null);
  const [type, setType] = useState("Certificate");
  const [supplier, setSupplier] = useState("");
  const [expiry, setExpiry] = useState("");
  const [busy, setBusy] = useState(false);

  function pick(f: File | null) {
    if (f && !ALLOWED.includes(f.type)) return toast.error("Please choose a PDF, PNG or JPG file.");
    if (f && f.size > MAX_MB * 1024 * 1024) return toast.error(`Files must be under ${MAX_MB} MB.`);
    setFile(f);
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!file || !org) return;
    setBusy(true);
    const safe = file.name.replace(/[^A-Za-z0-9._-]/g, "_");
    const path = `${org.id}/${crypto.randomUUID()}-${safe}`;
    const up = await supabase.storage.from("evidence").upload(path, file, { contentType: file.type });
    if (up.error) { toast.error(up.error.message); setBusy(false); return; }
    const row = await save("evidence", { file_name: file.name, file_path: path, type, supplier_id: supplier || null, expires_on: expiry || null });
    setBusy(false);
    if (row) { toast.success("Evidence uploaded."); onClose(); }
  }

  return (
    <Modal title="Upload evidence" onClose={onClose}>
      <form onSubmit={submit} className="space-y-4">
        <label className="flex flex-col gap-1.5 text-sm">
          <span>File (PDF, PNG or JPG, up to {MAX_MB} MB)</span>
          <input type="file" accept=".pdf,.png,.jpg,.jpeg" required={!file} onChange={(e) => pick(e.target.files?.[0] ?? null)} className="text-sm" />
          {file && <span className="text-xs text-muted-foreground">{file.name}</span>}
        </label>
        <label className="flex flex-col gap-1.5 text-sm"><span>Type</span>
          <select value={type} onChange={(e) => setType(e.target.value)} className={`${input} pr-8`}>{["Certificate", "Chain of Custody", "Test Report", "Transaction", "Other"].map((t) => <option key={t}>{t}</option>)}</select>
        </label>
        <label className="flex flex-col gap-1.5 text-sm"><span>Supplier</span>
          <select value={supplier} onChange={(e) => setSupplier(e.target.value)} className={`${input} pr-8`}><option value="">None</option>{suppliers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select>
        </label>
        <label className="flex flex-col gap-1.5 text-sm"><span>Expiry date</span><input type="date" value={expiry} onChange={(e) => setExpiry(e.target.value)} className={input} /></label>
        <p className="text-xs text-muted-foreground">Files are stored privately in the EU and only visible to your team.</p>
        <div className="flex justify-end gap-2"><Button variant="ghost" onClick={onClose}>Cancel</Button><Button type="submit" disabled={busy || !file}>{busy ? "Uploading…" : "Upload"}</Button></div>
      </form>
    </Modal>
  );
}

export function Evidence() {
  const { evidence, suppliers, claims, claimEvidence, canEdit } = useData();
  const [detail, setDetail] = useState<Ev | null>(null);
  const [uploading, setUploading] = useState(false);
  const [dropped, setDropped] = useState<File | undefined>();

  const isSample = (e: Ev) => e.file_path.includes("/sample/");
  async function download(e: Ev) {
    const { data, error } = await supabase.storage.from("evidence").createSignedUrl(e.file_path, 60);
    if (error || !data) return toast.error("Could not open this file.");
    window.open(data.signedUrl, "_blank", "noopener");
  }

  return (
    <div className="space-y-6">
      <PageHeader
        index="3.1 · Evidence & claims"
        title="Evidence Library"
        subtitle="Certificates, reports and transactions that back every claim."
        actions={canEdit && <Button className="gap-2" onClick={() => { setDropped(undefined); setUploading(true); }}><Upload className="size-4" /> Upload evidence</Button>}
      />

      {canEdit && (
        <Card className="flex flex-col items-center justify-center gap-2 border-dashed py-8 text-center">
          <div
            className="flex flex-col items-center gap-2"
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => { e.preventDefault(); const f = e.dataTransfer.files[0]; if (f) { setDropped(f); setUploading(true); } }}
          >
            <div className="flex size-11 items-center justify-center rounded-full bg-secondary"><Upload className="size-5 text-muted-foreground" /></div>
            <p className="text-sm">Drag & drop a file, or <button onClick={() => { setDropped(undefined); setUploading(true); }} className="text-primary underline-offset-4 hover:underline">browse</button></p>
            <p className="text-xs text-muted-foreground">PDF, PNG, JPG · certificates, test reports, invoices</p>
          </div>
        </Card>
      )}

      <DataTable
        rows={evidence}
        search={(e) => `${e.file_name} ${e.type} ${suppliers.find((s) => s.id === e.supplier_id)?.name}`}
        searchPlaceholder="Search evidence…"
        onRowClick={setDetail}
        emptyTitle="No evidence uploaded yet."
        emptyHint="Upload certificates and reports, then link them to claims."
        columns={[
          { header: "File", cell: (e) => (<div className="flex items-center gap-3"><div className="flex size-9 items-center justify-center rounded-md bg-secondary"><FileText className="size-4 text-muted-foreground" /></div><div><div>{e.file_name}</div><span className="font-mono text-xs text-muted-foreground">{shortId("EV", e.id)}</span></div></div>) },
          { header: "Type", cell: (e) => <span className="text-muted-foreground">{e.type}</span> },
          { header: "Supplier", cell: (e) => suppliers.find((s) => s.id === e.supplier_id)?.name ?? "—" },
          { header: "Uploaded", cell: (e) => <span className="font-mono text-xs text-muted-foreground">{fmtDate(e.created_at)}</span> },
          { header: "Expiry", cell: (e) => <span className="font-mono text-xs text-muted-foreground">{fmtDate(e.expires_on)}</span> },
          { header: "Linked claims", cell: (e) => <span className="font-mono text-xs">{claimEvidence.filter((c) => c.evidence_id === e.id).length}</span> },
          { header: "Status", cell: (e) => <StatusSelect table="evidence" id={e.id} value={e.status} options={["review", "verified", "expired"]} /> },
        ]}
      />

      {detail && (
        <div className="fixed inset-0 z-50 flex justify-end bg-foreground/20 backdrop-blur-sm" onClick={() => setDetail(null)}>
          <div className="h-full w-full max-w-md overflow-y-auto bg-card shadow-xl" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between border-b border-border px-6 py-4">
              <h3 className="text-base">Evidence detail</h3>
              <button onClick={() => setDetail(null)} aria-label="Close" className="text-muted-foreground hover:text-foreground"><X className="size-4" /></button>
            </div>
            <div className="space-y-5 p-6">
              <div className="flex items-center gap-3">
                <div className="flex size-11 items-center justify-center rounded-md bg-secondary"><FileText className="size-5 text-muted-foreground" /></div>
                <div><div className="text-sm">{detail.file_name}</div><span className="font-mono text-xs text-muted-foreground">{shortId("EV", detail.id)}</span></div>
              </div>
              <div className="grid grid-cols-2 gap-4 text-sm">
                <F l="Type" v={detail.type} /><F l="Status" v={<StatusBadge status={detail.status} />} />
                <F l="Supplier" v={suppliers.find((s) => s.id === detail.supplier_id)?.name ?? "—"} /><F l="Uploaded" v={fmtDate(detail.created_at)} />
                <F l="Expiry" v={fmtDate(detail.expires_on)} />
              </div>
              <div className="rounded-lg border border-border bg-background p-4">
                <div className="mb-2 flex items-center gap-1.5 text-xs font-medium"><Link2 className="size-3.5" /> Linked claims</div>
                {claimEvidence.filter((c) => c.evidence_id === detail.id).length ? (
                  <div className="space-y-1.5 text-xs text-muted-foreground">
                    {claimEvidence.filter((c) => c.evidence_id === detail.id).map((c) => <div key={c.claim_id}>{claims.find((x) => x.id === c.claim_id)?.statement}</div>)}
                  </div>
                ) : <p className="text-xs text-muted-foreground">Not yet linked to any claim. Link it from the Claims screen.</p>}
              </div>
              <Button variant="outline" className="w-full gap-2" disabled={isSample(detail)} onClick={() => download(detail)}>
                <Download className="size-4" /> {isSample(detail) ? "Sample record, no file" : "Download"}
              </Button>
            </div>
          </div>
        </div>
      )}
      {uploading && <UploadModal initialFile={dropped} onClose={() => setUploading(false)} />}
    </div>
  );
}

function F({ l, v }: { l: string; v: any }) {
  return <div><div className="mb-1 text-xs font-medium text-muted-foreground">{l}</div><div>{v}</div></div>;
}
