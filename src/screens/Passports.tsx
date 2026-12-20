import { ProductVisual } from "@/components/ProductVisual";
import { useEffect, useState } from "react";
import { ArrowLeft, Ban, GitCompare, Copy, Download, ExternalLink, FileText, PackageCheck, QrCode, RefreshCw } from "lucide-react";
import QRCode from "qrcode";
import { jsPDF } from "jspdf";
import { toast } from "sonner";
import { useWs, PassportChip } from "./common";
import { ApprovalAction, ApprovalStatus } from "./Approval";
import { PassportContent } from "./PublicPassport";
import { navigate, query, usePath } from "@/lib/router";
import { dismissReissue, publish, revoke } from "@/lib/store";
import { canManage, canPublish, displayArtisans, liveClaims, fmtDate, fmtDateTime, buildSnapshot, diffSnapshots, latest, needsReissue, passportDiff, ROLE_LABEL, FIELD_LABELS } from "@/lib/rules";
import type { Passport, Snapshot } from "@/lib/types";
import { Banner, Button, Card, Checkbox, Chip, Confirm, DataTable, Empty, Field, Menu, Modal, PageHeader, Select, Toggle, cn } from "@/components/ui/ui";

export const publicBase = () => (typeof location !== "undefined" && location.hostname === "passport.aehsas.io" ? "https://passport.aehsas.io" : typeof location !== "undefined" ? location.origin : "https://passport.aehsas.io");
export const publicLink = (id: string, version?: number) => `${publicBase()}/p/${id}${version ? `?version=${version}` : ""}`;

const Thumb = ({ r, cls = "size-10 rounded-lg" }: { r?: { image?: string; category?: string }; cls?: string }) => r?.image ? <img src={r.image} alt="" className={cn("shrink-0 object-cover", cls)} /> : <ProductVisual category={r?.category as any} className={cn("shrink-0", cls)} iconClass="size-5" />;

export function Passports() {
  const w = useWs(); const { db } = w;
  const rec = (id: string) => db.records.find((r) => r.id === id);
  const state = (p: Passport) => (p.status === "revoked" ? "revoked" : needsReissue(db, p) ? "reissue" : "live");
  return (
    <>
      <PageHeader title="Passports" subtitle="Every published passport, its version and whether it is up to date." />
      <DataTable ariaLabel="Passports" rows={w.passports} onRowClick={(p) => navigate(`/passports/${p.id}`)}
        search={(p) => `${p.id} ${rec(p.recordId)?.name ?? ""} ${rec(p.recordId)?.code ?? ""}`} searchPlaceholder="Search passports"
        filters={[{ key: "s", label: "Status", options: [{ value: "live", label: "Live" }, { value: "reissue", label: "Needs reissue" }, { value: "revoked", label: "Revoked" }], get: (p) => state(p) }]}
        initialSort={{ key: "pub", dir: "desc" }}
        empty={<Empty icon={<QrCode className="size-6" />} title="No passports yet" body="Publish a ready product to create its first passport." action={<Button onClick={() => navigate("/products")}>Go to products</Button>} />}
        cols={[
          { key: "n", header: "Product", sort: (p) => rec(p.recordId)?.name ?? "", render: (p) => { const r = rec(p.recordId); return <span className="flex items-center gap-4"><Thumb r={r} /><span className="min-w-0"><b className="block truncate font-medium">{r?.name}</b><span className="mono block truncate text-xs text-muted-foreground">{p.id}</span></span></span>; } },
          { key: "st", header: "Status", sort: (p) => state(p), render: (p) => { const s = state(p); return s === "revoked" ? <Chip tone="red">Revoked</Chip> : s === "reissue" ? <Chip tone="amber"><RefreshCw className="size-4" />Needs reissue</Chip> : <Chip tone="green">Live</Chip>; } },
          { key: "v", header: "Version", hide: "lg", sort: (p) => latest(p).n, render: (p) => <span className="mono">v{latest(p).n}</span> },
          { key: "pub", header: "Last published", hide: "lg", sort: (p) => latest(p).publishedAt, render: (p) => fmtDate(latest(p).publishedAt) },
          { key: "vw", header: "Public views", hide: "xl", sort: (p) => p.views, render: (p) => <span className="tnum">{p.views}</span> },
        ]} />
    </>
  );
}

const dl = (name: string, text: string) => { const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([text], { type: "text/plain" })); a.download = name; a.click(); URL.revokeObjectURL(a.href); };

export function PassportDetail({ id, search, compare }: { id: string; search: string; compare?: boolean }) {
  const w = useWs(); const { db, me } = w;
  const p = db.passports.find((x) => x.id === id && x.wsId === me.wsId);
  const [qr, setQr] = useState(false); const [rev, setRev] = useState(false);
  const sp0 = query(search);
  const [pick, setPick] = useState<string>(sp0.get("v") ?? (compare ? (p && needsReissue(db, p) ? "draft" : "live") : "live"));
  const [against, setAgainst] = useState<string>(sp0.get("c") ?? (compare ? (p && needsReissue(db, p) ? "live" : p && p.versions.length > 1 ? String(p.versions[p.versions.length - 2].n) : "none") : "none"));
  const [only, setOnly] = useState(false);
  const next = useWsNext(p);
  if (!p) return <Empty page title="Passport not found" action={<Button onClick={() => navigate("/passports")}>Back to passports</Button>} />;
  const r = db.records.find((x) => x.id === p.recordId);
  const d = passportDiff(db, p); const reissue = needsReissue(db, p); const cur = latest(p);
  const link = publicLink(p.id);
  const keyOf = (n: number) => (n === cur.n ? "live" : String(n));
  const known = (k: string) => (k === "draft" ? reissue && !!next : k === "live" || p.versions.some((x) => String(x.n) === k));
  const viewKey = known(pick) ? (pick === String(cur.n) ? "live" : pick) : "live"; const againstKey = against !== "none" && known(against) && against !== viewKey ? against : "none";
  const comparing = againstKey !== "none";
  const draft = viewKey === "draft";
  const ver = draft ? undefined : p.versions.find((x) => keyOf(x.n) === viewKey) ?? cur;
  const isLive = !draft && ver!.n === cur.n;
  const snap = draft ? next! : ver!.snapshot;
  const claims = isLive || draft ? liveClaims(db, p.recordId) : [];
  const arts = isLive || draft ? displayArtisans(db, p.recordId) : [];
  const versionOpts = <>{reissue && <option value="draft">Draft, not published yet</option>}{[...p.versions].reverse().map((v) => <option key={v.n} value={keyOf(v.n)}>{v.n === cur.n ? `Live, version ${v.n}` : `Version ${v.n}, ${fmtDate(v.publishedAt)}`}</option>)}</>;
  const older = p.versions.filter((x) => x.n < (ver?.n ?? 0)).map((x) => x.n).pop();
  const defaultAgainst = viewKey === "draft" ? "live" : older !== undefined ? keyOf(older) : reissue ? "draft" : "";
  const againstOpts = <>{reissue && viewKey !== "draft" && <option value="draft">Draft, not published yet</option>}{[...p.versions].reverse().filter((v) => keyOf(v.n) !== viewKey).map((v) => <option key={v.n} value={keyOf(v.n)}>{v.n === cur.n ? `Live, version ${v.n}` : `Version ${v.n}, ${fmtDate(v.publishedAt)}`}</option>)}</>;
  const startReissue = () => { setPick("draft"); setAgainst("live"); setTimeout(() => document.getElementById("reissue-bar")?.scrollIntoView({ behavior: "smooth", block: "end" }), 60); };
  const canReissue = w.canWrite && reissue && p.status === "published";
  return (
    <>
      <button onClick={() => navigate("/passports")} className="mb-4 inline-flex items-center gap-2 text-sm font-medium text-muted-foreground hover:text-foreground"><ArrowLeft className="size-4" />Passports</button>
      <PageHeader title={r?.name ?? p.id} subtitle={<span className="flex flex-wrap items-center gap-x-4 gap-y-2"><PassportChip p={p} /><span><span className="mono">{p.id}</span>  ·  Version {cur.n}, published {fmtDate(cur.publishedAt)}</span></span>} actions={<>
        <Button variant="outline" onClick={() => window.open(`/p/${p.id}`, "_blank")}><ExternalLink className="size-4" />View public page</Button>
        <Button variant="outline" onClick={() => { navigator.clipboard?.writeText(link); toast.success("Link copied"); }}><Copy className="size-4" />Copy link</Button>
        {canReissue && <Button variant="accent" onClick={startReissue}><RefreshCw className="size-4" />Reissue as version {cur.n + 1}</Button>}
        <Menu label="More actions" items={[
          { label: "QR and label", icon: <QrCode className="size-4" />, onClick: () => setQr(true) },
          { label: "Export passport", icon: <Download className="size-4" />, onClick: () => dl(`${p.id}.json`, JSON.stringify({ id: p.id, status: p.status, version: cur.n, data: cur.snapshot }, null, 2)) },
          { label: "Compliance pack", icon: <PackageCheck className="size-4" />, onClick: () => navigate(`/packs?select=${p.id}`) },
          ...(p.status === "published" && w.canWrite && canManage(me.role) ? [{ label: "Revoke passport", icon: <Ban className="size-4" />, danger: true, onClick: () => setRev(true) }] : []),
        ]} />
      </>} />
      <div className="space-y-4">
        {p.status === "revoked" && <Banner tone="red"><Ban className="size-4" />Revoked {fmtDate(p.revokedAt)}. Reason: {p.revokeReason}. The public page shows a withdrawn notice.</Banner>}
        {reissue && <Banner tone="amber"><RefreshCw className="size-4" />This passport has {d.length} unpublished change{d.length > 1 ? "s" : ""}. The public page still shows version {cur.n}.</Banner>}
        <div className="flex flex-wrap items-center gap-4" data-testid="version-controls">
          <label className="sr-only" htmlFor="pp-version">Version</label>
          <div className="w-full sm:w-64"><Select id="pp-version" aria-label="Version" value={viewKey} onChange={(e) => { setPick(e.target.value); if (e.target.value === againstKey) setAgainst("none"); }}>{versionOpts}</Select></div>
          <Button variant={comparing ? "primary" : "outline"} aria-pressed={comparing} disabled={!comparing && !defaultAgainst} onClick={() => setAgainst(comparing ? "none" : defaultAgainst)}><GitCompare className="size-4" />Compare</Button>
          {comparing && <><span className="text-sm text-muted-foreground">with</span><div className="w-full sm:w-64"><Select aria-label="Compare with" value={againstKey} onChange={(e) => setAgainst(e.target.value)}>{againstOpts}</Select></div>
            <div className="flex h-10 items-center sm:ml-auto"><Checkbox checked={only} onChange={setOnly} label="Hide common specs" /></div></>}
        </div>
        {comparing ? <CompareBody p={p} view={viewKey} against={againstKey} only={only} /> : <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-4 lg:grid-cols-[minmax(0,1fr)_336px]">
          <div className="min-w-0 overflow-hidden rounded-2xl border border-border bg-muted/40">
            <div className="flex items-center justify-between gap-4 border-b border-border bg-card px-6 py-4 text-sm">
              <span className="font-medium">{draft ? "Draft preview" : isLive ? "What the public sees now" : `Version ${ver!.n} as it was published`}</span>
              {draft ? <Chip tone="amber">Not public</Chip> : isLive ? <Chip tone="green">Live</Chip> : <Chip>Superseded</Chip>}
            </div>
            <div className="max-h-[784px] overflow-y-auto bg-card" tabIndex={0} aria-label="Passport preview">
              <PassportContent embedded changed={draft ? new Set(d.map((x) => x.key)) : undefined} notice={!isLive && !draft ? <div className="rounded-2xl bg-muted px-4 py-4 text-sm text-muted-foreground">Claims and the people behind the product are not kept per version, so they are not shown for older versions.</div> : null} id={p.id} s={snap} n={draft ? cur.n + 1 : ver!.n} publishedAt={draft ? undefined : ver!.publishedAt} old={!isLive && !draft} claims={claims} arts={arts} />
            </div>
          </div>
          <div className="space-y-4">
            <Card className="p-6">
              <h2 className="text-base font-semibold">Public link</h2>
              <div className="mt-4 flex items-center gap-4">
                <PassportQrSmall id={p.id} />
                <div className="min-w-0"><p className="mono break-all text-xs">{link}</p><p className="mt-2 text-xs text-muted-foreground">Never changes between versions. {p.views} public {p.views === 1 ? "view" : "views"}.</p></div>
              </div>
            </Card>
            <Card className="p-6">
              <h2 className="text-base font-semibold">Version history</h2>
              <ul className="mt-4 divide-y divide-border/70">
                {[...p.versions].reverse().map((v) => (
                  <li key={v.n} className="py-4">
                    <div className="flex items-center justify-between gap-2"><span className="flex items-center gap-2"><span className="mono font-medium">v{v.n}</span>{v.n === cur.n ? <Chip tone={p.status === "revoked" ? "red" : "green"}>{p.status === "revoked" ? "Revoked" : "Current"}</Chip> : <Chip>Superseded</Chip>}</span>
                      <span className="flex gap-1"><Button size="sm" variant="outline" onClick={() => { setPick(keyOf(v.n)); if (against === keyOf(v.n)) setAgainst("none"); }}>View</Button>
                        <Button size="sm" variant="outline" aria-label={`Download declaration for version ${v.n}`} title="Download declaration" onClick={() => dl(`${p.id}-v${v.n}-declaration.txt`, `Passport ${p.id} version ${v.n}\nSigned by ${v.signerName}, ${v.signerRole}\n${v.publishedAt}\n\n${v.declaration}`)}><FileText className="size-4" /></Button></span></div>
                    <p className="mt-1 text-xs text-muted-foreground">{fmtDateTime(v.publishedAt)}</p>
                    <p className="truncate text-xs text-muted-foreground">Signed by {v.signerName}, {ROLE_LABEL[v.signerRole as keyof typeof ROLE_LABEL] ?? v.signerRole}</p>
                  </li>
                ))}
              </ul>
            </Card>
          </div>
        </div>}
      </div>
      <QrDialog open={qr} onClose={() => setQr(false)} id={p.id} name={r?.name ?? ""} />
      <Confirm open={rev} onClose={() => setRev(false)} title="Revoke this passport?" confirmLabel="Revoke passport" danger reason="Reason for revoking" body={<p>The public page will show that the manufacturer withdrew this passport. This cannot be undone.</p>} onConfirm={(reason) => revoke(p.id, reason)} />
    </>
  );
}

function PassportQrSmall({ id }: { id: string }) {
  const [svg, setSvg] = useState("");
  useEffect(() => { QRCode.toString(publicLink(id), { type: "svg", margin: 0, color: { dark: "#2A211B", light: "#ffffff" } }).then(setSvg); }, [id]);
  return <div role="img" aria-label="QR code for this passport" className="size-24 shrink-0 rounded-xl border border-border p-2 [&_svg]:size-full" dangerouslySetInnerHTML={{ __html: svg }} />;
}

type Side = "draft" | string;

function CompareBody({ p, view, against, only }: { p: Passport; view: string; against: string; only: boolean }) {
  const w = useWs(); const { db, me } = w;
  const next = useWsNext(p);
  const reissue = !!p && needsReissue(db, p);
  const a = against; const b = view;
  const [ack, setAck] = useState(false); const [dis, setDis] = useState(false);
  const r = db.records.find((x) => x.id === p.recordId); const cur = latest(p);
  const resolve = (s: Side): { snap: Snapshot; label: string; n?: number } | null => {
    if (s === "draft") return next && reissue ? { snap: next, label: `Draft, version ${cur.n + 1}` } : null;
    if (s === "live") return { snap: cur.snapshot, label: `Live, version ${cur.n}`, n: cur.n };
    const v = p.versions.find((x) => String(x.n) === s); return v ? { snap: v.snapshot, label: `Version ${v.n}`, n: v.n } : null;
  };
  const A = resolve(a) ?? resolve("live")!; const B = resolve(b) ?? resolve("live")!;
  const keys = new Set(diffSnapshots(A.snap, B.snap).map((x) => x.key));
  const total = GROUPS.reduce((n, g) => n + g.keys.length, 0);
  const groups = GROUPS.map((g) => ({ ...g, keys: g.keys.filter((k) => !only || keys.has(k)) })).filter((g) => g.keys.length);
  const needsAp = !canPublish(me.role);
  const signing = a === "live" && b === "draft" && reissue && p.status === "published";
  const doReissue = () => { if (!r) return; const x = publish(r.id, true); if (x.ok) { toast.success(`Version ${cur.n + 1} published`); navigate(`/passports/${p.id}`); } else toast.error(x.error ?? "Could not publish. Try again."); };
  return (
    <>
      <div className="space-y-4">
        <div className="overflow-hidden rounded-2xl border border-border bg-card">
          <div className="hidden gap-x-6 border-b border-border bg-muted/50 px-6 py-2 text-sm font-medium text-muted-foreground md:grid md:grid-cols-[200px_1fr_1fr]"><span>Field</span><span>{A.label}</span><span>{B.label}</span></div>
          <p className="px-6 py-2 text-sm text-muted-foreground" role="status">{keys.size === 0 ? "These two are identical." : `${keys.size} of ${total} fields differ.`}{only && keys.size < total ? " Showing only what differs." : ""}</p>
        </div>
        {groups.length === 0 && <Card><Empty title={only ? "No differences" : "Nothing to show"} body={only ? "Turn off Hide common specs to see every field." : undefined} /></Card>}
        {groups.map((g) => (
          <section key={g.title}>
            <h2 className="mb-2 text-base font-semibold">{g.title}</h2>
            <div className="divide-y divide-border overflow-hidden rounded-2xl border border-border bg-card">
              {g.keys.map((k) => { const ch = keys.has(k); return (
                <div key={k} className={cn("grid gap-x-6 gap-y-2 px-6 py-4 text-sm md:grid-cols-[200px_1fr_1fr]", ch && "bg-warning-soft/50")}>
                  <div className="flex items-start gap-2"><span className="text-muted-foreground">{FIELD_LABELS[k]}</span>{ch && <Chip tone="amber">Changed</Chip>}</div>
                  <div><p className="mb-1 text-xs text-muted-foreground md:hidden">{A.label}</p><Val k={k} v={A.snap[k]} tone={ch ? "old" : undefined} /></div>
                  <div><p className="mb-1 text-xs text-muted-foreground md:hidden">{B.label}</p><Val k={k} v={B.snap[k]} tone={ch ? "new" : undefined} /></div>
                </div>); })}
            </div>
          </section>
        ))}
      </div>
      {signing && (
        <div id="reissue-bar" className="sticky bottom-0 z-20 -mx-4 mt-6 border-t border-border bg-background/95 backdrop-blur sm:-mx-8">
          <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-6 gap-y-4 px-6 py-4">
            <div className="min-w-0 flex-1 basis-full md:basis-80"><div className="mb-4 max-w-md space-y-2"><ApprovalStatus recordId={r!.id} /><ApprovalAction recordId={r!.id} /></div><Checkbox checked={ack} onChange={setAck} disabled={!w.canWrite} label={<span className="text-sm">{db.settings.declaration}<span className="mt-1 block text-xs text-muted-foreground">Signed by {me.user?.name}, {ROLE_LABEL[me.role as keyof typeof ROLE_LABEL] ?? me.role}</span></span>} /></div>
            <div className="flex w-full flex-col-reverse gap-2 sm:w-auto sm:flex-row"><Button className="w-full sm:w-auto" variant="outline" disabled={!w.canWrite} onClick={() => setDis(true)}>Dismiss changes</Button>
              <Button className="w-full sm:w-auto" variant="accent" disabled={!w.canWrite || !ack || needsAp} onClick={doReissue}>Sign and reissue</Button></div>
          </div>
        </div>
      )}
      <Confirm open={dis} onClose={() => setDis(false)} title="Dismiss these changes?" confirmLabel="Dismiss" reason="Reason" body={<p>The public passport stays at version {cur.n}. The flag returns if the data changes again.</p>} onConfirm={(reason) => { dismissReissue(p.id, reason); toast.success("Changes dismissed"); navigate(`/passports/${p.id}`); }} />
    </>
  );
}

function QrDialog({ open, onClose, id, name }: { open: boolean; onClose: () => void; id: string; name: string }) {
  const [size, setSize] = useState<"s" | "m" | "l">("m"); const [fmt, setFmt] = useState("png"); const [svg, setSvg] = useState("");
  const px = { s: 256, m: 512, l: 1024 }[size];
  useEffect(() => { if (open) QRCode.toString(publicLink(id), { type: "svg", margin: 1, color: { dark: "#2A211B", light: "#ffffff" } }).then(setSvg); }, [open, id]);
  const download = async () => {
    const link = publicLink(id);
    if (fmt === "svg") { save(new Blob([svg], { type: "image/svg+xml" }), `${id}.svg`); return; }
    const png = await QRCode.toDataURL(link, { width: px, margin: 1, color: { dark: "#2A211B", light: "#ffffff" } });
    if (fmt === "png") { const a = document.createElement("a"); a.href = png; a.download = `${id}.png`; a.click(); return; }
    const doc = new jsPDF({ unit: "mm", format: [80, 100] }); doc.addImage(png, "PNG", 10, 10, 60, 60); doc.setFont("helvetica", "bold"); doc.setFontSize(10); doc.text(name.slice(0, 32), 40, 78, { align: "center" });
    doc.setFont("courier", "normal"); doc.setFontSize(8); doc.text(id, 40, 85, { align: "center" }); doc.setFontSize(7); doc.text("Scan for the Digital Product Passport", 40, 92, { align: "center" }); doc.save(`${id}-label.pdf`);
  };
  const save = (b: Blob, n: string) => { const a = document.createElement("a"); a.href = URL.createObjectURL(b); a.download = n; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 500); };
  return (
    <Modal open={open} onClose={onClose} title="Download QR and label" description="Print it on the product, the label or the box." footer={<><Button variant="outline" onClick={onClose}>Close</Button><Button onClick={download}><Download className="size-4" />Download</Button></>}>
      <div className="space-y-4"><div className="mx-auto size-44 rounded-2xl border border-border bg-card p-4 [&_svg]:size-full" dangerouslySetInnerHTML={{ __html: svg }} />
        <p className="mono break-all text-center text-xs text-muted-foreground">{publicLink(id)}</p>
        <div className="grid grid-cols-2 gap-4"><Field label="Format">{(a) => <Select {...a} value={fmt} onChange={(e) => setFmt(e.target.value)}><option value="png">PNG</option><option value="svg">SVG</option><option value="pdf">PDF label</option></Select>}</Field>
          <Field label="Size">{(a) => <Select {...a} disabled={fmt !== "png"} value={size} onChange={(e) => setSize(e.target.value as any)}><option value="s">Small, 256 px</option><option value="m">Medium, 512 px</option><option value="l">Large, 1024 px</option></Select>}</Field></div></div>
    </Modal>
  );
}
const GROUPS: { title: string; keys: (keyof Snapshot)[] }[] = [
  { title: "Product", keys: ["name", "category", "code", "gtin", "image", "productionDate", "dimensions", "weight", "quantity", "batchCode"] },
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
  const t = k === "productionDate" && v ? fmtDate(String(v)) : String(v ?? "").trim();
  return t ? <span className={cn("whitespace-pre-wrap", cls)}>{t}</span> : <span className="text-muted-foreground">None</span>;
}

function useWsNext(p?: Passport): Snapshot | undefined {
  const { db } = useWs(); const r = p ? db.records.find((x) => x.id === p.recordId) : undefined;
  return r ? buildSnapshot(db, r) : undefined;
}

