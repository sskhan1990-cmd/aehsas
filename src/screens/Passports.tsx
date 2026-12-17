import { useEffect, useState } from "react";
import { ArrowLeft, Ban, Copy, Download, ExternalLink, FileText, PackageCheck, QrCode, RefreshCw } from "lucide-react";
import QRCode from "qrcode";
import { jsPDF } from "jspdf";
import { toast } from "sonner";
import { useWs, PassportChip } from "./common";
import { navigate } from "@/lib/router";
import { dismissReissue, publish, revoke } from "@/lib/store";
import { canManage, fmtDate, fmtDateTime, latest, needsReissue, passportDiff, ROLE_LABEL } from "@/lib/rules";
import { Banner, Button, Card, Chip, Confirm, DataTable, Empty, Field, Input, Modal, PageHeader, Segmented, Select, Textarea, Thumb } from "@/components/ui/ui";

/** One public address for every QR, label, PDF and copy button. Uses the canonical domain only when it is the live host. */
export const publicBase = () => (typeof location !== "undefined" && location.hostname === "passport.aehsas.io" ? "https://passport.aehsas.io" : typeof location !== "undefined" ? location.origin : "https://passport.aehsas.io");
export const publicLink = (id: string, version?: number) => `${publicBase()}/p/${id}${version ? `?version=${version}` : ""}`;
type F = "all" | "published" | "reissue" | "revoked";

export function Passports() {
  const w = useWs(); const { db } = w; const [f, setF] = useState<F>("all"); const [q, setQ] = useState(""); const [sel, setSel] = useState<string[]>([]);
  const rows = w.passports.filter((p) => {
    if (f === "published" && p.status !== "published") return false;
    if (f === "revoked" && p.status !== "revoked") return false;
    if (f === "reissue" && !needsReissue(db, p)) return false;
    const r = db.records.find((x) => x.id === p.recordId);
    return !q || (p.id + (r?.name ?? "")).toLowerCase().includes(q.toLowerCase());
  });
  const rec = (id: string) => db.records.find((r) => r.id === id);
  return (
    <>
      <PageHeader title="Passports" subtitle="One row per passport. Open one to manage versions, QR codes and revocation."
        actions={<Button variant="secondary" disabled={!sel.length || !w.canWrite} onClick={() => navigate(`/packs?select=${sel.join(",")}`)}><PackageCheck className="size-4" />Export selection{sel.length ? ` (${sel.length})` : ""}</Button>} />
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <Segmented label="Filter" value={f} onChange={setF} options={[{ value: "all", label: "All", count: w.passports.length }, { value: "published", label: "Published", count: w.passports.filter((p) => p.status === "published").length }, { value: "reissue", label: "Needs reissue", count: w.passports.filter((p) => needsReissue(db, p)).length }, { value: "revoked", label: "Revoked", count: w.passports.filter((p) => p.status === "revoked").length }]} />
        <Input aria-label="Search passports" className="w-60" placeholder="Search name or ID" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>
      <DataTable ariaLabel="Passports" rows={rows} selectable selected={sel} onSelect={setSel} onRowClick={(p) => navigate(`/passports/${p.id}`)}
        empty={<Empty icon={<QrCode className="size-6" />} title={w.passports.length ? "No passports match" : "No passports yet"} body={w.passports.length ? "Try another filter." : "Publish a ready product to create its first passport."} action={!w.passports.length ? <Button onClick={() => navigate("/products")}>Go to products</Button> : undefined} />}
        cols={[{ key: "n", header: "Product or batch", render: (p) => <div className="flex items-center gap-3"><Thumb src={rec(p.recordId)?.image} name={rec(p.recordId)?.name ?? "?"} /><b>{rec(p.recordId)?.name}</b></div> },
          { key: "id", header: "Passport ID", render: (p) => <span className="mono text-[13px]">{p.id}</span> }, { key: "s", header: "Status", render: (p) => <PassportChip p={p} /> },
          { key: "v", header: "Version", render: (p) => `v${latest(p).n}` }, { key: "l", header: "Last published", render: (p) => <span className="text-muted-foreground">{fmtDate(latest(p).publishedAt)}</span> }, { key: "vw", header: "Views", render: (p) => p.views }]} />
    </>
  );
}

export function PassportDetail({ id }: { id: string }) {
  const w = useWs(); const { db, me } = w;
  const p = db.passports.find((x) => x.id === id && x.wsId === me.wsId);
  const [qr, setQr] = useState(false); const [diff, setDiff] = useState(false); const [rev, setRev] = useState(false); const [dis, setDis] = useState(false);
  if (!p) return <Empty title="Passport not found" action={<Button onClick={() => navigate("/passports")}>Back to passports</Button>} />;
  const r = db.records.find((x) => x.id === p.recordId);
  const d = passportDiff(db, p); const reissue = needsReissue(db, p);
  const link = publicLink(p.id);
  const dl = (name: string, text: string) => { const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([text], { type: "text/plain" })); a.download = name; a.click(); URL.revokeObjectURL(a.href); };
  const doReissue = () => { if (!r) return; const x = publish(r.id, true); if (x.ok) { toast.success("New version published"); setDiff(false); } else toast.error(x.error ?? "Failed"); };
  return (
    <>
      <button onClick={() => navigate("/passports")} className="mb-3 inline-flex items-center gap-1.5 text-sm font-bold text-muted-foreground hover:text-foreground"><ArrowLeft className="size-4" />Passports</button>
      <PageHeader title={r?.name ?? p.id} subtitle={p.id} actions={<>
        <PassportChip p={p} /><Button variant="secondary" onClick={() => setQr(true)}><QrCode className="size-4" />QR and label</Button>
        <Button variant="secondary" onClick={() => dl(`${p.id}.json`, JSON.stringify({ id: p.id, status: p.status, version: latest(p).n, data: latest(p).snapshot }, null, 2))}><Download className="size-4" />Export passport</Button>
        {p.status === "published" && w.canWrite && canManage(me.role) && <Button variant="ghost" className="text-destructive" onClick={() => setRev(true)}><Ban className="size-4" />Revoke</Button>}</>} />
      <div className="space-y-4">
        {p.status === "revoked" && <Banner tone="red"><Ban className="size-4" />Revoked {fmtDate(p.revokedAt)}. Reason: {p.revokeReason}. The public page shows a withdrawn notice.</Banner>}
        {reissue && <Banner tone="amber" action={<div className="flex gap-2"><Button size="sm" onClick={() => setDiff(true)}>Review changes</Button></div>}><RefreshCw className="size-4" />This passport has {d.length} unpublished change{d.length > 1 ? "s" : ""}. The public page still shows version {latest(p).n}.</Banner>}
        <Card className="p-6">
          <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Public link</p>
          <div className="mt-2 flex flex-wrap items-center gap-3"><span className="mono break-all rounded-xl bg-muted px-3 py-2 text-sm">{link}</span>
            <Button size="sm" variant="secondary" onClick={() => { navigator.clipboard?.writeText(link); toast.success("Link copied"); }}><Copy className="size-4" />Copy</Button>
            <Button size="sm" variant="secondary" onClick={() => window.open(`/p/${p.id}`, "_blank")}><ExternalLink className="size-4" />Preview</Button></div>
          <p className="mt-3 text-xs text-muted-foreground">The link never changes between versions. {p.views} views so far.</p>
        </Card>
        <Card className="p-6">
          <h2 className="text-lg font-extrabold">Version history</h2>
          <div className="mt-3 divide-y divide-border">
            {[...p.versions].reverse().map((v) => (
              <div key={v.n} className="flex flex-wrap items-center gap-3 py-3">
                <span className="mono w-10 font-bold">v{v.n}</span>
                {v.n === latest(p).n ? <Chip tone={p.status === "revoked" ? "red" : "green"}>{p.status === "revoked" ? "Revoked" : "Current"}</Chip> : <Chip>Superseded</Chip>}
                <div className="min-w-0 flex-1 text-sm"><p className="font-semibold">{fmtDateTime(v.publishedAt)}</p><p className="text-xs text-muted-foreground">Signed by {v.signerName}, {ROLE_LABEL[v.signerRole as keyof typeof ROLE_LABEL] ?? v.signerRole}</p></div>
                <Button size="sm" variant="ghost" onClick={() => window.open(v.n === latest(p).n ? `/p/${p.id}` : `/p/${p.id}?version=${v.n}`, "_blank")}><ExternalLink className="size-4" />Preview</Button>
                <Button size="sm" variant="ghost" onClick={() => dl(`${p.id}-v${v.n}-declaration.txt`, `Passport ${p.id} version ${v.n}\nSigned by ${v.signerName}, ${v.signerRole}\n${v.publishedAt}\n\n${v.declaration}`)}><FileText className="size-4" />Declaration</Button>
              </div>
            ))}
          </div>
        </Card>
      </div>
      <QrDialog open={qr} onClose={() => setQr(false)} id={p.id} name={r?.name ?? ""} />
      <Modal open={diff} onClose={() => setDiff(false)} wide title="Review changes" description={`Changes since version ${latest(p).n}`}
        footer={<><Button variant="secondary" onClick={() => { setDiff(false); setDis(true); }} disabled={!w.canWrite}>Dismiss</Button><Button disabled={!w.canWrite} onClick={doReissue}>Reissue as version {latest(p).n + 1}</Button></>}>
        <div className="space-y-3">{d.map((x) => <div key={x.key} className="rounded-2xl border border-border p-3 text-sm"><p className="text-xs font-bold uppercase tracking-wider text-muted-foreground">{x.label}</p><p className="mt-1 text-muted-foreground line-through">{x.from}</p><p className="font-semibold text-success">{x.to}</p></div>)}</div>
      </Modal>
      <Confirm open={dis} onClose={() => setDis(false)} title="Dismiss these changes?" confirmLabel="Dismiss" reason="Reason" body={<p>The public passport stays at version {latest(p).n}. The flag returns if the data changes again.</p>} onConfirm={(reason) => { dismissReissue(p.id, reason); toast.success("Changes dismissed"); }} />
      <Confirm open={rev} onClose={() => setRev(false)} title="Revoke this passport?" confirmLabel="Revoke passport" danger reason="Reason for revoking" body={<p>The public page will show that the manufacturer withdrew this passport. This cannot be undone.</p>} onConfirm={(reason) => revoke(p.id, reason)} />
    </>
  );
}

function QrDialog({ open, onClose, id, name }: { open: boolean; onClose: () => void; id: string; name: string }) {
  const [size, setSize] = useState<"s" | "m" | "l">("m"); const [fmt, setFmt] = useState("png"); const [svg, setSvg] = useState("");
  const px = { s: 256, m: 512, l: 1024 }[size];
  useEffect(() => { if (open) QRCode.toString(publicLink(id), { type: "svg", margin: 1, color: { dark: "#121828", light: "#ffffff" } }).then(setSvg); }, [open, id]);
  const download = async () => {
    const link = publicLink(id);
    if (fmt === "svg") { save(new Blob([svg], { type: "image/svg+xml" }), `${id}.svg`); return; }
    const png = await QRCode.toDataURL(link, { width: px, margin: 1, color: { dark: "#121828", light: "#ffffff" } });
    if (fmt === "png") { const a = document.createElement("a"); a.href = png; a.download = `${id}.png`; a.click(); return; }
    const doc = new jsPDF({ unit: "mm", format: [80, 100] }); doc.addImage(png, "PNG", 10, 10, 60, 60); doc.setFont("helvetica", "bold"); doc.setFontSize(10); doc.text(name.slice(0, 32), 40, 78, { align: "center" });
    doc.setFont("courier", "normal"); doc.setFontSize(8); doc.text(id, 40, 85, { align: "center" }); doc.setFontSize(7); doc.text("Scan for the Digital Product Passport", 40, 92, { align: "center" }); doc.save(`${id}-label.pdf`);
  };
  const save = (b: Blob, n: string) => { const a = document.createElement("a"); a.href = URL.createObjectURL(b); a.download = n; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 500); };
  return (
    <Modal open={open} onClose={onClose} title="Download QR and label" description="Print it on the product, the label or the box." footer={<><Button variant="secondary" onClick={onClose}>Close</Button><Button onClick={download}><Download className="size-4" />Download</Button></>}>
      <div className="space-y-4"><div className="mx-auto size-44 rounded-2xl border border-border bg-white p-3 [&_svg]:size-full" dangerouslySetInnerHTML={{ __html: svg }} />
        <p className="mono break-all text-center text-xs text-muted-foreground">{publicLink(id)}</p>
        <div className="grid grid-cols-2 gap-3"><Field label="Format">{(a) => <Select {...a} value={fmt} onChange={(e) => setFmt(e.target.value)}><option value="png">PNG</option><option value="svg">SVG</option><option value="pdf">PDF label</option></Select>}</Field>
          <Field label="Size">{(a) => <Select {...a} disabled={fmt !== "png"} value={size} onChange={(e) => setSize(e.target.value as any)}><option value="s">Small, 256 px</option><option value="m">Medium, 512 px</option><option value="l">Large, 1024 px</option></Select>}</Field></div></div>
    </Modal>
  );
}
void Textarea;
