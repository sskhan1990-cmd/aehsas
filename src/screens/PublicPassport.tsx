import { useEffect, useState } from "react";
import QRCode from "qrcode";
import { Ban, ShieldCheck, Package, Factory, Recycle, Wrench, Heart, Layers, QrCode, PlayCircle, Image as ImageIcon, X } from "lucide-react";
import { bumpView, useDB } from "@/lib/store";
import { displayArtisans, fmtDate, latest, liveClaims } from "@/lib/rules";
import { query } from "@/lib/router";
import { Avatar } from "@/components/ui/ui";
import type { Artisan, Claim, Snapshot } from "@/lib/types";

function Page({ children }: { children: React.ReactNode }) {
  return <div className="min-h-screen bg-card"><header className="mx-auto flex max-w-3xl items-center gap-2 px-6 py-6"><div className="flex size-8 items-center justify-center rounded-lg bg-foreground"><ShieldCheck className="size-5 text-white" /></div><span className="font-semibold">AEhsas</span><span className="ml-auto text-xs font-medium text-muted-foreground">Digital Product Passport</span></header>{children}</div>;
}
const Notice = ({ title, body, icon }: { title: string; body: string; icon: React.ReactNode }) => <Page><div className="mx-auto mt-16 max-w-md rounded-3xl border border-border bg-card p-10 text-center"><div className="mx-auto mb-4 flex size-14 items-center justify-center rounded-2xl bg-muted text-muted-foreground">{icon}</div><h1 className="text-xl font-semibold">{title}</h1><p className="mt-2 text-sm text-muted-foreground">{body}</p></div></Page>;

const Row = ({ k, val }: { k: string; val?: string }) => (val ? <div className="flex justify-between gap-6 border-b border-border/70 py-4 text-sm last:border-0"><dt className="text-muted-foreground">{k}</dt><dd className="text-right font-semibold">{val}</dd></div> : null);
const Sec = ({ icon: I, title, children, wide, changed }: { icon: any; title: string; children: React.ReactNode; wide?: boolean; changed?: boolean }) => <section className={"relative rounded-3xl border border-border bg-card p-6" + (wide ? " md:col-span-2" : "") + (changed ? " border-warning ring-2 ring-warning/40" : "")}>{changed && <span className="absolute right-4 top-4 rounded-full bg-warning-soft px-2 py-1 text-xs font-medium text-warning">Changed</span>}<h2 className="mb-4 flex items-center gap-2 text-base font-medium"><I className="size-5 text-muted-foreground" />{title}</h2>{children}</section>;

function HeroQr({ id }: { id: string }) {
  const [svg, setSvg] = useState(""); const link = location.hostname === "passport.aehsas.io" ? `https://passport.aehsas.io/p/${id}` : `${location.origin}/p/${id}`;
  useEffect(() => { QRCode.toString(link, { type: "svg", margin: 0, color: { dark: "#2A211B", light: "#ffffff" } }).then(setSvg); }, [link]);
  return <div role="img" aria-label={`QR code for passport ${id}`} className="hidden size-24 shrink-0 rounded-2xl border border-border p-2 sm:block [&_svg]:size-full" dangerouslySetInnerHTML={{ __html: svg }} />;
}

/** Scannable code for this passport. Uses the live page address so a scan always opens the page the reader is on. */
function PassportQr({ id }: { id: string }) {
  const [svg, setSvg] = useState(""); const link = location.hostname === "passport.aehsas.io" ? `https://passport.aehsas.io/p/${id}` : `${location.origin}/p/${id}`;
  useEffect(() => { QRCode.toString(link, { type: "svg", margin: 1, color: { dark: "#2A211B", light: "#ffffff" } }).then(setSvg); }, [link]);
  return (
    <Sec icon={QrCode} title="Scan or share this passport">
      <div className="flex flex-col items-center gap-4 sm:flex-row">
        <div role="img" aria-label={`QR code for passport ${id}`} className="size-40 shrink-0 rounded-2xl border border-border bg-card p-2 [&_svg]:size-full" dangerouslySetInnerHTML={{ __html: svg }} />
        <div className="min-w-0 text-center sm:text-left"><p className="text-sm text-muted-foreground">Scan with a phone camera to open this passport. The code always opens the latest published version.</p><p className="mono mt-2 break-all text-xs font-medium">{link}</p>
          <button className="mt-4 rounded-xl border border-border px-4 py-2 text-sm font-medium hover:bg-muted" onClick={() => navigator.clipboard?.writeText(link).catch(() => {})}>Copy link</button></div>
      </div>
    </Sec>
  );
}

function MediaViewer({ m, onClose }: { m: { kind: "video" | "image"; src: string; title: string }; onClose: () => void }) {
  useEffect(() => { const k = (e: KeyboardEvent) => e.key === "Escape" && onClose(); document.addEventListener("keydown", k); return () => document.removeEventListener("keydown", k); }, [onClose]);
  return (
    <div role="dialog" aria-modal="true" aria-label={m.title} className="fixed inset-0 z-50 flex items-center justify-center bg-foreground/80 p-4" onClick={onClose}>
      <div className="relative max-h-full w-full max-w-2xl" onClick={(e) => e.stopPropagation()}>
        <button aria-label="Close" onClick={onClose} className="absolute -top-11 right-0 flex size-10 items-center justify-center rounded-full bg-card text-foreground"><X className="size-5" /></button>
        {m.kind === "video" ? <video src={m.src} controls autoPlay className="max-h-[80vh] w-full rounded-2xl bg-black" /> : <img src={m.src} alt={m.title} className="max-h-[80vh] w-full rounded-2xl bg-card object-contain" />}
        <p className="mt-2 text-center text-sm font-medium text-white">{m.title}</p>
      </div>
    </div>
  );
}

/** The passport itself. Used by the public page and by the preview inside the app, so both always match. */
export function PassportContent({ id, s, n, publishedAt, old, claims, arts, notice, embedded, changed }: { id: string; s: Snapshot; n: number; publishedAt?: string; old?: boolean; claims: Claim[]; arts: Artisan[]; notice?: React.ReactNode; embedded?: boolean; changed?: Set<string> }) {
  const Main = embedded ? "div" : "main"; const Hd = embedded ? "h2" : "h1";
  const [media, setMedia] = useState<{ kind: "video" | "image"; src: string; title: string } | null>(null);
  const live = claims; const ch = (...k: string[]) => !!changed && k.some((x) => changed.has(x));
  return (
    <>
      <Main className={embedded ? "mx-auto max-w-4xl space-y-4 px-6 py-6" : "mx-auto max-w-4xl space-y-4 px-6 pb-16"}>
        <div className="flex items-center justify-center gap-2 rounded-full border border-success/30 bg-success-soft px-4 py-2 text-sm text-success"><ShieldCheck className="size-4" />Digital Product Passport. Declared by the manufacturer.</div>
        {notice}
        <div className="overflow-hidden rounded-3xl border border-border bg-card">
          {s.image ? <img src={s.image} alt={s.name} className="h-72 w-full object-cover sm:h-96" /> : <div className="flex h-48 items-center justify-center bg-muted text-6xl font-light text-muted-foreground/50">{s.name[0]}</div>}
          <div className="flex items-end justify-between gap-4 p-8"><div className="min-w-0"><p className="mono text-sm text-muted-foreground">{s.org}</p>{ch("name","image","category") && <span className="mt-2 inline-block rounded-full bg-warning-soft px-2 py-1 text-xs font-medium text-warning">Changed</span>}<Hd className="mt-2 text-3xl font-medium leading-10 tracking-[-0.035em] sm:text-4xl sm:leading-12">{s.name}</Hd><p className="mono mt-2 text-sm text-muted-foreground">{s.kind === "batch" && s.batchCode ? `Batch ${s.batchCode} · ` : ""}{id}</p></div>
            {!old && !embedded && <HeroQr id={id} />}</div>
        </div>
        <div className="grid items-start gap-4 md:grid-cols-2 [&>*]:min-w-0">
        <Sec icon={Package} title="Key facts" changed={ch("code","gtin","productionDate","dimensions","weight","quantity","batchCode")}><dl><Row k="Product code" val={s.code} />{s.gtin && <Row k="GTIN" val={s.gtin} />}<Row k="Production date" val={fmtDate(s.productionDate)} /><Row k="Dimensions" val={s.dimensions} /><Row k="Weight" val={s.weight} />{s.kind === "batch" && <><Row k="Batch" val={s.batchCode} /><Row k="Quantity" val={s.quantity} /></>}<Row k="Substances of concern" val={s.substances} /></dl></Sec>
        {s.materials.some((m) => m.type === "material") && <Sec icon={Layers} title="Materials" changed={ch("materials")}><ul className="space-y-4">{s.materials.filter((m) => m.type === "material").map((m, i) => <li key={i} className="flex justify-between gap-4 text-sm"><span><span className="font-semibold">{m.name}</span>{m.composition && <span className="block text-muted-foreground">{m.composition}</span>}{m.facts && <span className="mt-1 block space-y-1 text-xs text-muted-foreground">{m.facts.map((f) => <span key={f.label} className="block"><span className="font-semibold text-foreground/80">{f.label}</span>{": "}{f.value}</span>)}</span>}</span><span className="shrink-0 text-muted-foreground">{m.origin}</span></li>)}</ul></Sec>}
        {s.materials.some((m) => m.type === "component") && <Sec icon={Layers} title="Components" changed={ch("materials")}><ul className="space-y-4">{s.materials.filter((m) => m.type === "component").map((m, i) => <li key={i} className="flex justify-between gap-4 text-sm"><span><span className="font-semibold">{m.name}</span>{m.composition && <span className="block text-muted-foreground">{m.composition}</span>}{m.facts && <span className="mt-1 block space-y-1 text-xs text-muted-foreground">{m.facts.map((f) => <span key={f.label} className="block"><span className="font-semibold text-foreground/80">{f.label}</span>{": "}{f.value}</span>)}</span>}</span><span className="shrink-0 text-muted-foreground">{m.origin}</span></li>)}</ul></Sec>}
        <Sec icon={Factory} title="Made at" changed={ch("factory","factoryCountry")}><p className="text-sm font-medium">{s.factory}</p><p className="text-sm text-muted-foreground">{s.factoryCountry}</p></Sec>
        {arts.length > 0 && <Sec wide icon={Heart} title="The people behind it"><div className="grid grid-cols-[minmax(0,1fr)] gap-4 sm:grid-cols-2">{arts.map((a) => <div key={a.id} className="flex gap-4 rounded-2xl bg-muted/60 p-4"><Avatar name={a.publicName} src={a.visibility !== "name" ? a.photo : undefined} size={52} /><div><p className="font-semibold">{a.publicName}</p><p className="text-xs text-muted-foreground">{a.role}</p>{a.story && <p className="mt-1 text-sm">{a.story}</p>}<div className="mt-2 flex flex-wrap gap-2">{a.visibility !== "name" && a.photo && <button onClick={() => setMedia({ kind: "image", src: a.photo!, title: `${a.publicName}, photo` })} className="inline-flex items-center gap-2 rounded-xl bg-card px-4 py-2 text-xs font-medium text-primary shadow-sm hover:bg-primary-soft"><ImageIcon className="size-4" />View photo</button>}{a.visibility === "all" && a.video && <button onClick={() => setMedia({ kind: "video", src: a.video!, title: `${a.publicName}, video` })} className="inline-flex items-center gap-2 rounded-xl bg-card px-4 py-2 text-xs font-medium text-primary shadow-sm hover:bg-primary-soft"><PlayCircle className="size-4" />Watch video</button>}</div></div></div>)}</div></Sec>}
        {(s.documents?.length ?? 0) > 0 && <Sec icon={ShieldCheck} title="Documents" changed={ch("documents")}><ul className="space-y-2">{s.documents!.map((d, i) => <li key={i} className="rounded-xl bg-muted/60 px-4 py-2 text-sm"><b className="font-medium">{d.name}</b><span className="block text-xs text-muted-foreground">{[d.type, d.issuer, d.assurance, d.validUntil ? `valid to ${fmtDate(d.validUntil)}` : ""].filter(Boolean).join(" · ")}</span></li>)}</ul></Sec>}
        {live.length > 0 && <Sec icon={ShieldCheck} title="Claims"><ul className="space-y-2">{live.map((c) => <li key={c.id} className="rounded-xl bg-success-soft px-4 py-2 text-sm font-medium text-success">{c.statement}</li>)}</ul><p className="mt-4 text-xs text-muted-foreground">Declared by the manufacturer and backed by current evidence. AEhsas does not verify evidence.</p></Sec>}
        {s.care.trim() && <Sec icon={Heart} title="Care" changed={ch("care")}><p className="whitespace-pre-line text-sm">{s.care}</p></Sec>}
        {s.repair && <Sec icon={Wrench} title="Repair" changed={ch("repair","disassembly")}><p className="whitespace-pre-line text-sm">{s.repair}</p>{s.disassembly && <p className="mt-2 whitespace-pre-line text-sm text-muted-foreground">{s.disassembly}</p>}</Sec>}
        {s.recycling.trim() && <Sec icon={Recycle} title="Recycling" changed={ch("recycling")}><p className="whitespace-pre-line text-sm">{s.recycling}</p></Sec>}
        </div>
        {!old && <PassportQr id={id} />}
        <p className="pt-2 text-center text-xs text-muted-foreground">{publishedAt ? `Version ${n}, published ${fmtDate(publishedAt)}. ` : `Draft preview of version ${n}. `}Information is declared by the manufacturer.</p>
      </Main>
      {media && <MediaViewer m={media} onClose={() => setMedia(null)} />}
    </>
  );
}

export function PublicPassport({ id, search }: { id: string; search: string }) {
  const db = useDB();
  const p = db.passports.find((x) => x.id === id);
  useEffect(() => { if (p && p.status === "published" && !query(search).get("version")) bumpView(p.id); }, [p?.id]); // eslint-disable-line
  if (!p) return <Notice title="Passport not available" body="We could not find a passport with this ID. Check the link or the QR code." icon={<Package className="size-6" />} />;
  if (p.status === "revoked") return <Notice title="This passport has been withdrawn" body="The manufacturer withdrew this passport." icon={<Ban className="size-6" />} />;
  const want = Number(query(search).get("version")) || latest(p).n;
  const v = p.versions.find((x) => x.n === want) ?? latest(p);
  const old = v.n !== latest(p).n;
  const live = old ? [] : liveClaims(db, p.recordId); const arts = old ? [] : displayArtisans(db, p.recordId);
  return (
    <Page>
      <PassportContent id={p.id} s={v.snapshot} n={v.n} publishedAt={v.publishedAt} old={old} claims={live} arts={arts}
        notice={old ? <div className="rounded-2xl bg-warning-soft px-4 py-4 text-sm font-medium text-warning">This version has been superseded. Claims and the people behind the product are not kept per version, so they are not shown here. <a className="underline" href={`/p/${p.id}`}>View the latest version</a></div> : null} />
    </Page>
  );
}
