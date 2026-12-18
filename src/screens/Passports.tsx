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
import { canManage, claimsFor, evidenceForRecord, readinessItems, fmtDate, fmtDateTime, buildSnapshot, latest, needsReissue, passportDiff, ROLE_LABEL } from "@/lib/rules";
import { FIELD_LABELS } from "@/lib/rules";
import type { Passport, Snapshot } from "@/lib/types";
import { Banner, Segmented, Button, Card, Chip, Confirm, Empty, Field, ListToolbar, filterSelect, Modal, PageHeader, Select, Textarea, cn, useListState } from "@/components/ui/ui";

/** One public address for every QR, label, PDF and copy button. Uses the canonical domain only when it is the live host. */
export const publicBase = () => (typeof location !== "undefined" && location.hostname === "passport.aehsas.io" ? "https://passport.aehsas.io" : typeof location !== "undefined" ? location.origin : "https://passport.aehsas.io");
export const publicLink = (id: string, version?: number) => `${publicBase()}/p/${id}${version ? `?version=${version}` : ""}`;
type F = "all" | "published" | "reissue" | "revoked";

export function Passports() {
  const w = useWs(); const { db } = w;
  const rec = (id: string) => db.records.find((r) => r.id === id);
  const L = useListState(w.passports, {
    search: (p) => `${p.id} ${rec(p.recordId)?.name ?? ""} ${rec(p.recordId)?.code ?? ""}`,
    filters: [{ key: "s", label: "Status", options: [{ value: "published", label: "Published" }, { value: "reissue", label: "Needs reissue" }, { value: "revoked", label: "Revoked" }], get: (p) => [p.status, needsReissue(db, p) ? "reissue" : ""] }],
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
      <PageHeader title="Passports" subtitle="Preview, share and manage the passport for each product and batch." />
      {w.passports.length === 0 ? <Card><Empty icon={<QrCode className="size-6" />} title="No passports yet" body="Publish a ready product to create its first passport." action={<Button onClick={() => navigate("/products")}>Go to products</Button>} /></Card> : (
        <div className="grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-[minmax(0,340px)_minmax(0,1fr)] lg:items-start">
          <div className="lg:sticky lg:top-4">
            <ListToolbar stacked q={L.q} onQ={L.setQ} placeholder="Search name or ID" filters={[{ key: "s", label: "Status", options: [{ value: "published", label: "Published" }, { value: "reissue", label: "Needs reissue" }, { value: "revoked", label: "Revoked" }] }]} values={L.values} onValue={L.setValue} count={shown.length} total={w.passports.length}
              sort={{ value: `${cur.key}:${cur.dir}`, onChange: (v) => { const [key, dir] = v.split(":"); L.setSort({ key, dir: dir as "asc" | "desc" }); }, options: [{ value: "updated:desc", label: "Newest" }, { value: "name:asc", label: "Name, A to Z" }, { value: "views:desc", label: "Most viewed" }] }} />
            <ul className="space-y-1.5 lg:max-h-[calc(100vh-17rem)] lg:overflow-y-auto" aria-label="Passports">
              {shown.length === 0 && <li className="rounded-xl border border-border px-6 py-10 text-center text-sm text-muted-foreground">No passports match.</li>}
              {shown.map((x) => { const rr = rec(x.recordId); const on = x.id === p?.id; const re = needsReissue(db, x); return (
                <li key={x.id}><button aria-current={on} onClick={() => setSelId(x.id)} className={cn("flex w-full items-center gap-3 rounded-xl border p-2.5 text-left transition-colors", on ? "border-foreground bg-muted/50" : "border-transparent hover:bg-muted/50")}>
                  {rr?.image ? <img src={rr.image} alt="" className="size-10 shrink-0 rounded-lg object-cover" /> : <ProductVisual category={rr?.category} className="size-10 shrink-0 rounded-lg" iconClass="size-6" />}
                  <span className="min-w-0 flex-1"><span className="block truncate font-medium">{rr?.name}</span><span className="block truncate text-xs text-muted-foreground">v{latest(x).n} · {fmtDate(latest(x).publishedAt)}</span></span>
                  {x.status === "revoked" ? <Chip tone="red">Revoked</Chip> : re ? <Chip tone="amber">Reissue</Chip> : <Chip tone="green">Live</Chip>}
                </button></li>); })}
            </ul>
          </div>
          {p && r && (
            <Card className="min-w-0 overflow-hidden">
              <div className="flex flex-wrap items-start justify-between gap-4 p-6">
                <div className="flex min-w-0 items-center gap-4">
                  {r.image ? <img src={r.image} alt="" className="size-14 shrink-0 rounded-xl object-cover" /> : <ProductVisual category={r.category} className="size-14 shrink-0 rounded-xl" iconClass="size-8" />}
                  <div className="min-w-0"><h2 className="truncate text-xl font-semibold tracking-[-0.02em]">{r.name}</h2><p className="mt-0.5 flex flex-wrap items-center gap-x-2 text-sm text-muted-foreground"><span className="mono">{p.id}</span><span aria-hidden>·</span><span>{r.kind === "batch" ? "Batch" : "Product"}</span></p></div>
                </div>
                <Button variant={needsReissue(db, p) ? "outline" : "primary"} onClick={() => navigate(`/passports/${p.id}`)}>Manage versions</Button>
              </div>
              {needsReissue(db, p) && <div className="flex flex-wrap items-center justify-between gap-3 border-y border-border bg-warning-soft px-6 py-3 text-sm text-warning"><span className="inline-flex items-center gap-2 font-medium"><RefreshCw className="size-4" />This passport has changes that are not public yet.</span><Button size="sm" onClick={() => navigate(`/passports/${p.id}`)}>Review changes</Button></div>}
              <div className="grid gap-6 border-t border-border p-6 md:grid-cols-[minmax(0,1fr)_176px]">
                <div className="min-w-0 space-y-5">
                  <div><p className="mb-1.5 text-sm font-medium">Public link</p>
                    <div className="flex items-center gap-2"><div className="mono min-w-0 flex-1 truncate rounded-xl border border-border bg-muted/50 px-3.5 py-2.5 text-sm">{publicLink(p.id)}</div>
                      <Button size="sm" variant="outline" onClick={() => { navigator.clipboard?.writeText(publicLink(p.id)); toast.success("Link copied"); }}><Copy className="size-4" />Copy</Button>
                      <Button variant="outline" size="icon-sm" aria-label="Open public page" onClick={() => window.open(`/p/${p.id}`, "_blank")}><ExternalLink className="size-4" /></Button></div>
                    <p className="mt-1.5 text-xs text-muted-foreground">Anyone with the link or QR sees the latest published version. The link never changes.</p></div>
                  <dl className="grid grid-cols-2 gap-x-6 gap-y-3 sm:grid-cols-4">
                    {[["Version", `v${latest(p).n}`], ["Last published", fmtDate(latest(p).publishedAt)], ["Readiness", `${pct(r)}%`], ["Public views", String(p.views)]].map(([k, v]) => <div key={k}><dt className="text-xs text-muted-foreground">{k}</dt><dd className="tnum mt-0.5 font-medium">{v}</dd></div>)}
                  </dl>
                  <div><p className="mb-2 text-sm font-medium">Included in this passport</p>
                    <ul className="flex flex-wrap gap-2">{sections.map(([k, ok]) => <li key={k} className={cn("inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-sm", ok ? "border-border" : "border-dashed border-border text-muted-foreground")}>{k}{ok ? <Check className="size-3.5" /> : <span className="text-xs">empty</span>}</li>)}</ul></div>
                </div>
                <div className="text-center">
                  <div role="img" aria-label="QR code for this passport" className="mx-auto aspect-square w-full max-w-[160px] rounded-xl border border-border p-3 [&_svg]:size-full" dangerouslySetInnerHTML={{ __html: qrSvg }} />
                  <Button variant="outline" size="sm" className="mt-3 w-full" onClick={() => setQr(true)}><Download className="size-4" />QR and label</Button>
                  <Button variant="outline" size="sm" className="mt-2 w-full" onClick={() => navigate(`/packs?select=${p.id}`)}><PackageCheck className="size-4" />Compliance pack</Button>
                </div>
              </div>
            </Card>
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
      <button onClick={() => navigate("/passports")} className="mb-3 inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-foreground"><ArrowLeft className="size-4" />Passports</button>
      <PageHeader title={r?.name ?? p.id} subtitle={p.id} actions={<>
        <PassportChip p={p} /><Button variant="outline" onClick={() => setQr(true)}><QrCode className="size-4" />QR and label</Button>
        <Button variant="outline" onClick={() => dl(`${p.id}.json`, JSON.stringify({ id: p.id, status: p.status, version: latest(p).n, data: latest(p).snapshot }, null, 2))}><Download className="size-4" />Export passport</Button>
        {p.status === "published" && w.canWrite && canManage(me.role) && <Button variant="ghost" className="text-destructive hover:bg-destructive-soft" onClick={() => setRev(true)}><Ban className="size-4" />Revoke</Button>}</>} />
      <div className="space-y-4">
        {p.status === "revoked" && <Banner tone="red"><Ban className="size-4" />Revoked {fmtDate(p.revokedAt)}. Reason: {p.revokeReason}. The public page shows a withdrawn notice.</Banner>}
        {reissue && <Banner tone="amber" action={<div className="flex gap-2"><Button size="sm" onClick={() => setDiff(true)}>Review changes</Button></div>}><RefreshCw className="size-4" />This passport has {d.length} unpublished change{d.length > 1 ? "s" : ""}. The public page still shows version {latest(p).n}.</Banner>}
        <Card className="p-6">
          <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Public link</p>
          <div className="mt-2 flex flex-wrap items-center gap-3"><span className="mono break-all rounded-xl bg-muted px-3 py-2 text-sm">{link}</span>
            <Button size="sm" variant="outline" onClick={() => { navigator.clipboard?.writeText(link); toast.success("Link copied"); }}><Copy className="size-4" />Copy</Button>
            <Button size="sm" variant="outline" onClick={() => window.open(`/p/${p.id}`, "_blank")}><ExternalLink className="size-4" />Preview</Button></div>
          <p className="mt-3 text-xs text-muted-foreground">The link never changes between versions. {p.views} views so far.</p>
        </Card>
        <Card className="p-6">
          <h2 className="text-lg font-semibold">Version history</h2>
          <div className="mt-4 overflow-x-auto"><div className="min-w-[640px]">
            <div className="grid grid-cols-[64px_128px_minmax(0,1fr)_minmax(0,1fr)_auto] items-center gap-x-4 border-b border-border pb-3 text-sm font-medium text-muted-foreground"><span>Version</span><span>Status</span><span>Published</span><span>Signed by</span><span className="w-[212px] text-right">Actions</span></div>
            {[...p.versions].reverse().map((v) => (
              <div key={v.n} className="grid h-16 grid-cols-[64px_128px_minmax(0,1fr)_minmax(0,1fr)_auto] items-center gap-x-4 border-b border-border/70 text-sm last:border-0">
                <span className="mono font-medium">v{v.n}</span>
                <span>{v.n === latest(p).n ? <Chip tone={p.status === "revoked" ? "red" : "green"}>{p.status === "revoked" ? "Revoked" : "Current"}</Chip> : <Chip>Superseded</Chip>}</span>
                <span className="font-medium">{fmtDateTime(v.publishedAt)}</span>
                <span className="truncate text-muted-foreground">{v.signerName}, {ROLE_LABEL[v.signerRole as keyof typeof ROLE_LABEL] ?? v.signerRole}</span>
                <span className="flex w-[212px] justify-end gap-1">
                  <Button size="xs" variant="outline" onClick={() => window.open(v.n === latest(p).n ? `/p/${p.id}` : `/p/${p.id}?version=${v.n}`, "_blank")}><ExternalLink className="size-4" />Preview</Button>
                  <Button size="xs" variant="outline" onClick={() => dl(`${p.id}-v${v.n}-declaration.txt`, `Passport ${p.id} version ${v.n}\nSigned by ${v.signerName}, ${v.signerRole}\n${v.publishedAt}\n\n${v.declaration}`)}><FileText className="size-4" />Declaration</Button>
                </span>
              </div>
            ))}
          </div></div>
        </Card>
      </div>
      <QrDialog open={qr} onClose={() => setQr(false)} id={p.id} name={r?.name ?? ""} />
      <ReviewChanges open={diff} onClose={() => setDiff(false)} p={p} d={d} canWrite={w.canWrite} onDismiss={() => { setDiff(false); setDis(true); }} onReissue={doReissue} />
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

const GROUPS: { title: string; keys: (keyof Snapshot)[] }[] = [
  { title: "Product", keys: ["name", "category", "code", "image", "productionDate", "dimensions", "weight", "quantity", "batchCode"] },
  { title: "Where and what it is made from", keys: ["factory", "factoryCountry", "materials"] },
  { title: "Safety, care and end of life", keys: ["substances", "care", "recycling", "repair", "disassembly"] },
];

function Val({ k, v, tone }: { k: keyof Snapshot; v: unknown; tone?: "old" | "new" }) {
  const cls = tone === "old" ? "text-muted-foreground line-through decoration-muted-foreground/60" : tone === "new" ? "font-medium text-success" : "text-foreground";
  if (k === "image") return v ? <img src={String(v)} alt="" className={cn("size-16 rounded-xl border border-border object-cover", tone === "old" && "opacity-50")} /> : <span className="text-muted-foreground">No image</span>;
  if (k === "materials") {
    const m = (v as Snapshot["materials"]) ?? [];
    if (!m.length) return <span className="text-muted-foreground">None</span>;
    return <ul className="space-y-1">{m.map((x, i) => <li key={i} className={cls}>{x.name}<span className="text-muted-foreground no-underline"> · {x.type}{x.origin ? ` · ${x.origin}` : ""}</span></li>)}</ul>;
  }
  const t = String(v ?? "").trim();
  return t ? <span className={cn("whitespace-pre-wrap", cls)}>{t}</span> : <span className="text-muted-foreground">None</span>;
}

function ReviewChanges({ open, onClose, p, d, canWrite, onDismiss, onReissue }: { open: boolean; onClose: () => void; p: Passport; d: { key: string }[]; canWrite: boolean; onDismiss: () => void; onReissue: () => void }) {
  const [view, setView] = useState<"changed" | "all">("changed");
  useEffect(() => { if (open) setView("changed"); }, [open]);
  const cur = latest(p).snapshot; const keys = new Set(d.map((x) => x.key));
  const next = useWsNext(p);
  const total = GROUPS.reduce((n, g) => n + g.keys.length, 0);
  const groups = GROUPS.map((g) => ({ ...g, keys: g.keys.filter((k) => view === "all" || keys.has(k)) })).filter((g) => g.keys.length);
  return (
    <Modal open={open} onClose={onClose} wide="full" title="Review changes" description={`Compare what is public now (version ${latest(p).n}) with what version ${latest(p).n + 1} will show.`}
      footer={<><Button variant="outline" onClick={onDismiss} disabled={!canWrite}>Dismiss changes</Button><Button variant="accent" disabled={!canWrite} onClick={onReissue}>Reissue as version {latest(p).n + 1}</Button></>}>
      <div className="sticky -top-5 z-10 -mx-6 -mt-5 mb-5 flex flex-wrap items-center justify-between gap-3 border-b border-border bg-white px-6 py-3">
        <Segmented label="What to show" value={view} onChange={setView} options={[{ value: "changed", label: "Changed information", count: keys.size }, { value: "all", label: "All information", count: total }]} />
        <p className="text-sm text-muted-foreground">{keys.size} of {total} fields changed</p>
      </div>
      <div className="hidden grid-cols-[180px_1fr_1fr] gap-6 px-1 pb-2 text-xs font-medium uppercase tracking-wider text-muted-foreground md:grid"><span />
        <span>Public now, version {latest(p).n}</span><span>Version {latest(p).n + 1}</span></div>
      <div className="space-y-6">
        {groups.map((g) => (
          <section key={g.title}>
            <h3 className="mb-2 text-sm font-semibold">{g.title}</h3>
            <div className="divide-y divide-border rounded-2xl border border-border">
              {g.keys.map((k) => {
                const ch = keys.has(k);
                return (
                  <div key={k} className={cn("grid gap-x-6 gap-y-2 px-4 py-3.5 text-sm md:grid-cols-[180px_1fr_1fr]", ch && "bg-warning-soft/50")}>
                    <div className="flex items-start gap-2"><span className="text-muted-foreground">{FIELD_LABELS[k]}</span>{ch && <Chip tone="amber">Changed</Chip>}</div>
                    {ch ? (<>
                      <div><p className="mb-1 text-xs text-muted-foreground md:hidden">Public now</p><Val k={k} v={cur[k]} tone="old" /></div>
                      <div><p className="mb-1 text-xs text-muted-foreground md:hidden">Version {latest(p).n + 1}</p><Val k={k} v={next?.[k]} tone="new" /></div>
                    </>) : <div className="md:col-span-2"><Val k={k} v={cur[k]} /></div>}
                  </div>
                );
              })}
            </div>
          </section>
        ))}
        {!groups.length && <p className="py-10 text-center text-sm text-muted-foreground">Nothing has changed.</p>}
      </div>
    </Modal>
  );
}
function useWsNext(p: Passport): Snapshot | undefined {
  const { db } = useWs(); const r = db.records.find((x) => x.id === p.recordId);
  return r ? buildSnapshot(db, r) : undefined;
}
