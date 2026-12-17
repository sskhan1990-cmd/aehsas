import { ProductVisual } from "@/components/ProductVisual";
import { useEffect, useState } from "react";
import { ArrowLeft, Ban, Check, Copy, Download, ExternalLink, FileText, PackageCheck, QrCode, RefreshCw } from "lucide-react";
import QRCode from "qrcode";
import { jsPDF } from "jspdf";
import { toast } from "sonner";
import { useWs, PassportChip } from "./common";
import type { ProductRecord } from "@/lib/types";
import { navigate } from "@/lib/router";
import { dismissReissue, publish, revoke } from "@/lib/store";
import { canManage, claimsFor, evidenceForRecord, readinessItems, fmtDate, fmtDateTime, latest, needsReissue, passportDiff, ROLE_LABEL } from "@/lib/rules";
import { Banner, Button, Card, Chip, Confirm, Empty, Field, ListToolbar, Modal, PageHeader, Select, Textarea, cn, useListState } from "@/components/ui/ui";

/** One public address for every QR, label, PDF and copy button. Uses the canonical domain only when it is the live host. */
export const publicBase = () => (typeof location !== "undefined" && location.hostname === "passport.aehsas.io" ? "https://passport.aehsas.io" : typeof location !== "undefined" ? location.origin : "https://passport.aehsas.io");
export const publicLink = (id: string, version?: number) => `${publicBase()}/p/${id}${version ? `?version=${version}` : ""}`;
type F = "all" | "published" | "reissue" | "revoked";

export function Passports() {
  const w = useWs(); const { db } = w;
  const rec = (id: string) => db.records.find((r) => r.id === id);
  const L = useListState(w.passports, {
    search: (p) => `${p.id} ${rec(p.recordId)?.name ?? ""} ${rec(p.recordId)?.code ?? ""}`,
    filters: [{ key: "s", label: "All statuses", options: [{ value: "published", label: "Published" }, { value: "reissue", label: "Needs reissue" }, { value: "revoked", label: "Revoked" }], get: (p) => [p.status, needsReissue(db, p) ? "reissue" : ""] }],
    sorters: { updated: (p) => latest(p).publishedAt, name: (p) => rec(p.recordId)?.name ?? "", views: (p) => p.views },
    initialSort: { key: "updated", dir: "desc" },
  });
  const shown = L.out; const [selId, setSelId] = useState<string | null>(null); const [qr, setQr] = useState(false);
  const p = shown.find((x) => x.id === selId) ?? shown[0]; const r = p ? rec(p.recordId) : undefined;
  const [qrSvg, setQrSvg] = useState("");
  useEffect(() => { if (p) QRCode.toString(publicLink(p.id), { type: "svg", margin: 0, color: { dark: "#171717", light: "#ffffff" } }).then(setQrSvg); }, [p?.id]); // eslint-disable-line
  const cur = L.sort ?? { key: "updated", dir: "desc" as const };
  const pct = (x?: ProductRecord) => { if (!x) return 0; const it = readinessItems(x, { factoryCount: w.factories.length }); return Math.round((it.filter((i) => i.ok).length / it.length) * 100); };
  const sections = r ? [["Summary", !!r.name && !!r.category], ["Materials", r.materialIds.length > 0], ["Factory", !!r.factoryId], ["Artisans", r.artisanIds.length > 0], ["Evidence", evidenceForRecord(db, r).length > 0], ["Claims", claimsFor(db, r.id).length > 0]] as [string, boolean][] : [];
  return (
    <>
      <PageHeader title="Digital Product Passports" subtitle="Preview, publish and share a passport for every product and batch."
        actions={p && <Button variant="outline" onClick={() => window.open(`/p/${p.id}`, "_blank")}><ExternalLink className="size-4" />View public page</Button>} />
      {w.passports.length === 0 ? <Card><Empty icon={<QrCode className="size-6" />} title="No passports yet" body="Publish a ready product to create its first passport." action={<Button onClick={() => navigate("/products")}>Go to products</Button>} /></Card> : (
        <div className="grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-[minmax(0,380px)_minmax(0,1fr)]">
          <div>
            <ListToolbar q={L.q} onQ={L.setQ} placeholder="Search name or ID" filters={[{ key: "s", label: "All statuses", options: [{ value: "published", label: "Published" }, { value: "reissue", label: "Needs reissue" }, { value: "revoked", label: "Revoked" }] }]} values={L.values} onValue={L.setValue} count={shown.length} total={w.passports.length}
              extra={<select aria-label="Sort passports" value={`${cur.key}:${cur.dir}`} onChange={(e) => { const [key, dir] = e.target.value.split(":"); L.setSort({ key, dir: dir as "asc" | "desc" }); }} className="h-11 w-auto rounded-2xl border border-border bg-white px-3.5 text-sm"><option value="updated:desc">Recently published</option><option value="name:asc">Name A to Z</option><option value="views:desc">Most viewed</option></select>} />
            <p className="mb-2 px-1 text-sm text-muted-foreground">Passports</p>
            <ul className="space-y-3 lg:max-h-[calc(100vh-18rem)] lg:overflow-y-auto lg:pr-1" aria-label="Passports">
              {shown.length === 0 && <li className="rounded-2xl border border-border px-6 py-10 text-center text-sm text-muted-foreground">No passports match.</li>}
              {shown.map((x) => { const rr = rec(x.recordId); const on = x.id === p?.id; return (
                <li key={x.id}><button aria-current={on} onClick={() => setSelId(x.id)} className={cn("block w-full rounded-2xl border p-4 text-left transition-colors", on ? "border-foreground bg-muted/50" : "border-border hover:bg-muted/40")}>
                  <div className="flex items-center justify-between gap-2"><span className="mono truncate text-[13px] text-muted-foreground">{x.id}</span><Chip tone={x.status === "revoked" ? "red" : "navy"}>{x.status === "revoked" ? "Revoked" : "Published"}</Chip></div>
                  <div className="mt-2.5 flex items-center gap-3">{rr?.image ? <img src={rr.image} alt="" className="size-11 shrink-0 rounded-xl object-cover" /> : <ProductVisual category={rr?.category} className="size-11 shrink-0 rounded-xl" iconClass="size-6" />}<div className="min-w-0"><p className="truncate text-[17px] font-medium tracking-[-0.02em]">{rr?.name}</p>{needsReissue(db, x) && <p className="mt-0.5 flex items-center gap-1.5 text-sm text-warning"><RefreshCw className="size-3.5" />Needs reissue</p>}</div></div>
                  <div className="mt-3 flex items-center gap-3"><div className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full bg-foreground" style={{ width: `${pct(rr)}%` }} /></div><span className="tnum text-xs text-muted-foreground">{pct(rr)}%</span></div>
                </button></li>); })}
            </ul>
          </div>
          {p && r && (
            <div className="min-w-0 space-y-5">
              <Card className="overflow-hidden">
                <div className="flex items-center justify-between border-b border-border px-7 py-5"><h2 className="text-lg font-medium">Passport preview</h2><span className="mono text-[13px] text-muted-foreground">{p.id}</span></div>
                <div className="grid gap-6 p-7 md:grid-cols-[1fr_200px]">
                  <div>
                    <p className="text-sm text-muted-foreground">Product</p><h3 className="text-[28px] font-medium leading-tight tracking-[-0.03em]">{r.name}</h3>
                    <div className="mt-5 grid grid-cols-2 gap-3">
                      {[["Version", `v${latest(p).n}`], ["Last published", fmtDate(latest(p).publishedAt)], ["Readiness", `${pct(r)}%`], ["Public views", String(p.views)]].map(([k, v]) => <div key={k} className="rounded-2xl border border-border px-4 py-3"><p className="text-sm text-muted-foreground">{k}</p><p className="tnum mt-0.5 text-lg font-medium">{v}</p></div>)}
                    </div>
                    <ul className="mt-5 flex flex-wrap gap-2">{sections.map(([k, ok]) => <li key={k} className={cn("inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-sm", ok ? "border-border" : "border-dashed border-border text-muted-foreground")}>{k}{ok ? <Check className="size-3.5" /> : <span className="text-xs">empty</span>}</li>)}</ul>
                  </div>
                  <div className="rounded-2xl border border-border p-5 text-center"><div role="img" aria-label="QR code for this passport" className="mx-auto aspect-square w-full max-w-[150px] [&_svg]:size-full" dangerouslySetInnerHTML={{ __html: qrSvg }} /><p className="mono mt-3 text-xs text-muted-foreground">{r.kind === "batch" ? "Batch QR" : "Product QR"}</p></div>
                </div>
                {needsReissue(db, p) && <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border bg-warning-soft px-7 py-4 text-sm text-warning"><span className="inline-flex items-center gap-2 font-medium"><RefreshCw className="size-4" />This passport has changes that are not public yet.</span><Button size="sm" onClick={() => navigate(`/passports/${p.id}`)}>Review changes</Button></div>}
                <div className="flex flex-wrap gap-2 border-t border-border px-7 py-5">
                  <Button variant="outline" onClick={() => setQr(true)}><Download className="size-4" />QR and label</Button>
                  <Button variant="outline" onClick={() => { navigator.clipboard?.writeText(publicLink(p.id)); toast.success("Link copied"); }}><Copy className="size-4" />Copy link</Button>
                  <Button variant="outline" onClick={() => window.open(`/p/${p.id}`, "_blank")}><ExternalLink className="size-4" />Public page</Button>
                  <Button className="sm:ml-auto" onClick={() => navigate(`/passports/${p.id}`)}>Manage versions</Button>
                </div>
              </Card>
              <Card className="p-7">
                <h2 className="text-lg font-medium">Publishing</h2><p className="mt-1 text-sm text-muted-foreground">Anyone with the link or QR can view the current version. The link never changes between versions.</p>
                <div className="mt-5 grid gap-3 sm:grid-cols-3">
                  {[["Public link", "Live", p.status === "published"], ["Versions", `${p.versions.length} published`, true], ["Compliance pack", "Build from this passport", true]].map(([k, v, on], i) => (
                    <button key={String(k)} onClick={() => i === 2 ? navigate(`/packs?select=${p.id}`) : i === 1 ? navigate(`/passports/${p.id}`) : undefined} className={cn("rounded-2xl border p-4 text-left transition-colors hover:bg-muted/50", i === 0 && on ? "border-foreground bg-muted/40" : "border-border")}>
                      <p className="font-medium">{k}</p><p className="mt-1 text-sm text-muted-foreground">{v}</p></button>))}
                </div>
              </Card>
            </div>
          )}
        </div>
      )}
      {p && <QrDialog open={qr} onClose={() => setQr(false)} id={p.id} name={r?.name ?? ""} />}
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
        <PassportChip p={p} /><Button variant="outline" onClick={() => setQr(true)}><QrCode className="size-4" />QR and label</Button>
        <Button variant="outline" onClick={() => dl(`${p.id}.json`, JSON.stringify({ id: p.id, status: p.status, version: latest(p).n, data: latest(p).snapshot }, null, 2))}><Download className="size-4" />Export passport</Button>
        {p.status === "published" && w.canWrite && canManage(me.role) && <Button variant="ghost" className="text-destructive" onClick={() => setRev(true)}><Ban className="size-4" />Revoke</Button>}</>} />
      <div className="space-y-4">
        {p.status === "revoked" && <Banner tone="red"><Ban className="size-4" />Revoked {fmtDate(p.revokedAt)}. Reason: {p.revokeReason}. The public page shows a withdrawn notice.</Banner>}
        {reissue && <Banner tone="amber" action={<div className="flex gap-2"><Button size="sm" onClick={() => setDiff(true)}>Review changes</Button></div>}><RefreshCw className="size-4" />This passport has {d.length} unpublished change{d.length > 1 ? "s" : ""}. The public page still shows version {latest(p).n}.</Banner>}
        <Card className="p-6">
          <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Public link</p>
          <div className="mt-2 flex flex-wrap items-center gap-3"><span className="mono break-all rounded-xl bg-muted px-3 py-2 text-sm">{link}</span>
            <Button size="sm" variant="outline" onClick={() => { navigator.clipboard?.writeText(link); toast.success("Link copied"); }}><Copy className="size-4" />Copy</Button>
            <Button size="sm" variant="outline" onClick={() => window.open(`/p/${p.id}`, "_blank")}><ExternalLink className="size-4" />Preview</Button></div>
          <p className="mt-3 text-xs text-muted-foreground">The link never changes between versions. {p.views} views so far.</p>
        </Card>
        <Card className="p-6">
          <h2 className="text-lg font-semibold">Version history</h2>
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
        footer={<><Button variant="outline" onClick={() => { setDiff(false); setDis(true); }} disabled={!w.canWrite}>Dismiss</Button><Button disabled={!w.canWrite} onClick={doReissue}>Reissue as version {latest(p).n + 1}</Button></>}>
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
    <Modal open={open} onClose={onClose} title="Download QR and label" description="Print it on the product, the label or the box." footer={<><Button variant="outline" onClick={onClose}>Close</Button><Button onClick={download}><Download className="size-4" />Download</Button></>}>
      <div className="space-y-4"><div className="mx-auto size-44 rounded-2xl border border-border bg-white p-3 [&_svg]:size-full" dangerouslySetInnerHTML={{ __html: svg }} />
        <p className="mono break-all text-center text-xs text-muted-foreground">{publicLink(id)}</p>
        <div className="grid grid-cols-2 gap-3"><Field label="Format">{(a) => <Select {...a} value={fmt} onChange={(e) => setFmt(e.target.value)}><option value="png">PNG</option><option value="svg">SVG</option><option value="pdf">PDF label</option></Select>}</Field>
          <Field label="Size">{(a) => <Select {...a} disabled={fmt !== "png"} value={size} onChange={(e) => setSize(e.target.value as any)}><option value="s">Small, 256 px</option><option value="m">Medium, 512 px</option><option value="l">Large, 1024 px</option></Select>}</Field></div></div>
    </Modal>
  );
}
void Textarea;
