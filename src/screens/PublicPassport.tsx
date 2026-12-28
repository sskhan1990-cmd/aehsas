import { useEffect, useState } from "react";
import QRCode from "qrcode";
import { Ban, ChevronDown, Factory, FileCheck2, Heart, Image as ImageIcon, Layers, Link2, Package, PlayCircle, Recycle, ShieldCheck, Users, Wrench, X } from "lucide-react";
import { bumpView, useDB } from "@/lib/store";
import { call, cloud } from "@/lib/cloud";
import { mediaUrl, publicBase } from "@/lib/media";
import { frozenView, latest } from "@/lib/rules";
import { query } from "@/lib/router";
import { countryIn, dateIn, fill, PASS_LANGS, pickLang, plainFacts, saveLang, TEXT, type Lang, type T } from "@/lib/passportText";
import { Avatar, Select } from "@/components/ui/ui";
import type { Artisan, Claim, Snapshot } from "@/lib/types";

/** Only what the page shows about a person. */
export type Person = Pick<Artisan, "id" | "publicName" | "role" | "story" | "visibility" | "photo" | "video" | "kind" | "years" | "expertise">;
type ClaimLine = Pick<Claim, "id" | "statement">;

function Page({ children, lang, setLang }: { children: React.ReactNode; lang: Lang; setLang?: (l: Lang) => void }) {
  return <div lang={lang} className="min-h-screen bg-card"><header className="mx-auto flex max-w-3xl items-center gap-2 px-6 py-6"><div className="flex size-8 items-center justify-center rounded-lg bg-foreground"><ShieldCheck className="size-5 text-white" /></div><span className="font-semibold">AEhsas</span>
    {setLang && <div className="ml-auto w-36"><Select aria-label={TEXT[lang].lang} value={lang} onChange={(e) => setLang(e.target.value as Lang)}>{PASS_LANGS.map((l) => <option key={l.value} value={l.value}>{l.label}</option>)}</Select></div>}</header>{children}</div>;
}
const Notice = ({ title, body, icon, lang }: { title: string; body?: string; icon: React.ReactNode; lang: Lang }) => <Page lang={lang}><main id="main" className="mx-auto mt-16 max-w-md rounded-3xl border border-border bg-card p-10 text-center"><div className="mx-auto mb-4 flex size-14 items-center justify-center rounded-2xl bg-muted text-muted-foreground">{icon}</div><h1 className="text-xl font-semibold">{title}</h1>{body && <p className="mt-2 text-sm text-muted-foreground">{body}</p>}</main></Page>;

const Row = ({ k, val }: { k: string; val?: string }) => (val ? <div className="flex justify-between gap-6 border-b border-border/70 py-2 text-sm last:border-0"><dt className="text-muted-foreground">{k}</dt><dd className="text-right font-medium">{val}</dd></div> : null);
const Sec = ({ icon: I, title, children, changed }: { icon: any; title: string; children: React.ReactNode; changed?: boolean }) => <section className={"relative rounded-3xl border border-border bg-card p-6" + (changed ? " border-warning ring-2 ring-warning/40" : "")}>{changed && <span className="absolute right-4 top-4 rounded-full bg-warning-soft px-2 py-1 text-xs font-medium text-warning">Changed</span>}<h2 className="mb-4 flex items-center gap-2 text-lg font-medium"><I aria-hidden className="size-5 text-muted-foreground" />{title}</h2>{children}</section>;
/** The one "made by" mark: portrait, name and craft. */
function MadeBy({ label, people }: { label: string; people: Person[] }) {
  return <div className="mt-4 flex items-center gap-4 border-t border-border/70 pt-4"><span className="flex shrink-0 -space-x-2">{people.slice(0, 3).map((a) => <span key={a.id} className="inline-flex size-12 overflow-hidden rounded-full ring-2 ring-card">{a.visibility !== "name" && a.photo ? <img src={a.photo} alt="" className="size-full object-cover" /> : <Avatar name={a.publicName} size={48} />}</span>)}</span>
    <p className="min-w-0 text-sm"><span className="block text-muted-foreground">{label}</span><span className="block font-semibold">{people.map((a) => a.publicName).join(", ")}</span><span className="block text-muted-foreground">{[...new Set(people.map((a) => a.role).filter(Boolean))].join(", ")}</span></p></div>;
}
const linkFor = (id: string) => `${publicBase()}/p/${id}`;

function HeroQr({ id }: { id: string }) {
  const [svg, setSvg] = useState(""); const link = linkFor(id);
  useEffect(() => { QRCode.toString(link, { type: "svg", margin: 0, color: { dark: "#2A211B", light: "#ffffff" } }).then(setSvg); }, [link]);
  return <div role="img" aria-label={`QR code for passport ${id}`} className="hidden size-24 shrink-0 rounded-2xl border border-border p-2 sm:block [&_svg]:size-full" dangerouslySetInnerHTML={{ __html: svg }} />;
}
function MediaViewer({ m, onClose, t }: { m: { kind: "video" | "image"; src: string; title: string }; onClose: () => void; t: T }) {
  useEffect(() => { const h = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); }; window.addEventListener("keydown", h); return () => window.removeEventListener("keydown", h); }, [onClose]);
  return (
    <div role="dialog" aria-modal="true" aria-label={m.title} className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4" onClick={onClose}>
      <div className="relative w-full max-w-2xl" onClick={(e) => e.stopPropagation()}>
        <button autoFocus aria-label={t.close} onClick={onClose} className="absolute -top-12 right-0 flex size-10 items-center justify-center rounded-xl bg-white/10 text-white hover:bg-white/20"><X className="size-5" /></button>
        {m.kind === "video" ? <video src={m.src} controls autoPlay className="max-h-[80vh] w-full rounded-2xl bg-black" /> : <img src={m.src} alt={m.title} className="max-h-[80vh] w-full rounded-2xl bg-card object-contain" />}
        <p className="mt-2 text-center text-sm font-medium text-white">{m.title}</p>
      </div>
    </div>);
}

/** The passport itself. Used by the public page and by the preview inside the app, so both always match. People come first, because they are the point. */
export function PassportContent({ id, s, n, publishedAt, old, claims, arts, notice, embedded, changed, lang = "en" }: { id: string; s: Snapshot; n: number; publishedAt?: string; old?: boolean; claims: ClaimLine[]; arts: Person[]; notice?: React.ReactNode; embedded?: boolean; changed?: Set<string>; lang?: Lang }) {
  const Main = embedded ? "div" : "main"; const Hd = embedded ? "h2" : "h1"; const t = TEXT[lang];
  const [media, setMedia] = useState<{ kind: "video" | "image"; src: string; title: string } | null>(null); const [copied, setCopied] = useState(false);
  const ch = (...k: string[]) => !!changed && k.some((x) => changed.has(x)); const today = new Date().toISOString().slice(0, 10);
  const docs = (s.documents ?? []).filter((d) => !d.validUntil || d.validUntil >= today);
  const mats = s.materials.map((m) => ({ ...m, ...plainFacts(m.facts, t) })); const tech = mats.filter((m) => m.rest.length || m.kind);
  const craft = (a: Person) => [a.role, a.years ? (a.years === 1 ? t.yearOne : fill(t.years, { n: a.years })) : ""].filter(Boolean).join(" · ");
  const shows = (a: Person) => a.visibility !== "name" && !!a.photo;
  const open = (a: Person) => setMedia({ kind: "image", src: a.photo!, title: a.publicName });
  const chip = "inline-flex min-h-8 items-center gap-2 rounded-xl bg-white/10 px-4 text-xs font-medium text-white hover:bg-white/20";
  const person = (a: Person) => (
    <li key={a.id} className="flex gap-4">
      {shows(a) ? <button type="button" aria-label={`${t.photo}, ${a.publicName}`} onClick={() => open(a)} className="h-36 w-28 shrink-0 self-start overflow-hidden rounded-2xl"><img src={a.photo} alt="" className="size-full object-cover" /></button> : <span className="shrink-0"><Avatar name={a.publicName} size={112} /></span>}
      <div className="min-w-0"><p className="text-xl font-semibold leading-7 tracking-[-0.02em]">{a.publicName}</p><p className="text-sm text-[#C9BDAE]">{craft(a)}</p>
        {a.expertise && <p className="mt-2 text-sm font-medium text-[#E08C9C]">{a.expertise}</p>}{a.story && <p className="mt-1 text-sm leading-6">{a.story}</p>}
        {a.visibility === "all" && a.video && <button type="button" onClick={() => setMedia({ kind: "video", src: a.video!, title: a.publicName })} className={chip + " mt-2"}><PlayCircle className="size-4" />{t.video}</button>}</div></li>);
  const group = (title: string, list: Person[]) => list.length > 0 && <div><h3 className="mb-4 text-sm font-medium text-[#C9BDAE]">{title}</h3><ul className={"grid grid-cols-[minmax(0,1fr)] gap-6" + (list.length > 1 ? " sm:grid-cols-2" : "")}>{list.map(person)}</ul></div>;
  const designers = arts.filter((a) => a.kind === "designer"), makers = arts.filter((a) => a.kind !== "designer");
  const signed = makers.length ? makers : designers;
  const text = (v: string) => <p className="whitespace-pre-line text-sm leading-6">{v}</p>;
  return (
    <>
      <Main id={embedded ? undefined : "main"} className={embedded ? "mx-auto max-w-3xl space-y-4 px-6 py-6" : "mx-auto max-w-3xl space-y-4 px-6 pb-16"}>
        {notice}
        <div className="overflow-hidden rounded-3xl border border-border bg-card">
          {s.image ? <img src={mediaUrl(s.image)} alt={s.name} className={embedded ? "h-64 w-full object-cover" : "h-56 w-full object-cover sm:h-96"} /> : <div aria-hidden className="flex h-40 items-center justify-center bg-muted text-6xl font-light text-muted-foreground/50">{s.name[0]}</div>}
          <div className="flex items-end justify-between gap-4 p-6 sm:p-8"><div className="min-w-0"><p className="text-sm text-muted-foreground">{s.org}</p>{ch("name", "image", "category") && <span className="mt-2 inline-block rounded-full bg-warning-soft px-2 py-1 text-xs font-medium text-warning">Changed</span>}<Hd className="mt-1 text-3xl font-medium leading-10 tracking-[-0.035em] sm:text-4xl sm:leading-12">{s.name}</Hd><p className="mt-2 text-sm text-muted-foreground">{t.dpp}. {t.declared}.</p>
              {signed.length > 0 && <MadeBy label={makers.length ? t.madeBy : t.designedBy} people={signed} />}</div>
            {!old && !embedded && <HeroQr id={id} />}</div>
        </div>
        {arts.length > 0 && <section className={"relative rounded-3xl bg-[#131209] p-6 text-white sm:p-8" + (ch("people") ? " ring-2 ring-warning" : "")}>{ch("people") && <span className="absolute right-4 top-4 rounded-full bg-warning-soft px-2 py-1 text-xs font-medium text-warning">Changed</span>}<h2 className="mb-6 flex items-center gap-2 text-lg font-medium"><Users aria-hidden className="size-5 text-[#E08C9C]" />{t.people}</h2><div className="space-y-8">{group(t.madeBy, makers)}{group(t.designedBy, designers)}</div>{arts.some((a) => a.years) && <p className="mt-6 text-xs text-[#C9BDAE]">{fill(t.yearsNote, { org: s.org })}</p>}</section>}
        <Sec icon={Layers} title={t.madeOf} changed={ch("materials", "substances")}><ul className="divide-y divide-border/70">{mats.map((m, i) => <li key={i} className="py-4 text-sm first:pt-0 last:pb-0"><p className="font-semibold">{m.name}</p><p className="text-muted-foreground">{[m.composition, m.origin ? fill(t.from, { c: countryIn(m.origin, lang) }) : ""].filter(Boolean).join(" · ")}</p>{m.plain.length > 0 && <ul className="mt-1 list-disc space-y-1 pl-4">{m.plain.map((x) => <li key={x}>{x}</li>)}</ul>}</li>)}</ul>
          <p className="mt-4 border-t border-border/70 pt-4 text-sm"><span className="text-muted-foreground">{t.harmful}: </span><span className="font-medium">{s.substances === "No substances of concern" ? t.noHarmful : s.substances}</span></p></Sec>
        {(claims.length > 0 || docs.length > 0) && <Sec icon={FileCheck2} title={claims.length ? t.proof : t.docs} changed={ch("claims", "documents")}>
          {claims.length > 0 && <ul className="space-y-2">{claims.map((c) => <li key={c.id} className="rounded-xl bg-success-soft px-4 py-2 text-sm font-medium text-success">{c.statement}</li>)}</ul>}
          {docs.length > 0 && <>{claims.length > 0 && <h3 className="mb-2 mt-4 text-sm font-medium text-muted-foreground">{t.docs}</h3>}<ul className="space-y-2">{docs.map((d, i) => <li key={i} className="rounded-xl bg-muted/60 px-4 py-2 text-sm"><b className="font-medium">{d.name}</b><span className="block text-xs text-muted-foreground">{[d.issuer, d.validUntil ? fill(t.validTo, { d: dateIn(d.validUntil, lang) }) : ""].filter(Boolean).join(" · ")}</span></li>)}</ul></>}
          <p className="mt-4 text-xs text-muted-foreground">{t.proofNote}</p></Sec>}
        <Sec icon={Factory} title={t.madeIn} changed={ch("factory", "factoryCountry")}><p className="text-sm font-medium">{[s.factory && s.factory !== "Factory name not shared" ? s.factory : "", countryIn(s.factoryCountry, lang)].filter(Boolean).join(", ")}</p>{s.factory === "Factory name not shared" && <p className="mt-1 text-sm text-muted-foreground">{t.factoryHidden}</p>}</Sec>
        {s.care.trim() && <Sec icon={Heart} title={t.care} changed={ch("care")}>{text(s.care)}</Sec>}
        {(s.repair.trim() || s.disassembly.trim()) && <Sec icon={Wrench} title={s.repair.trim() ? t.repair : t.apart} changed={ch("repair", "disassembly")}>{s.repair.trim() && text(s.repair)}{s.disassembly.trim() && <>{s.repair.trim() && <h3 className="mb-1 mt-4 text-sm font-medium text-muted-foreground">{t.apart}</h3>}{text(s.disassembly)}</>}</Sec>}
        {s.recycling.trim() && <Sec icon={Recycle} title={t.recycle} changed={ch("recycling")}>{text(s.recycling)}</Sec>}
        <details open={!!changed || undefined} className={"group rounded-3xl border bg-card p-6 " + (ch("code", "gtin", "productionDate", "dimensions", "weight", "quantity", "batchCode") ? "border-warning ring-2 ring-warning/40" : "border-border")}>
          <summary className="flex cursor-pointer items-center gap-2 text-lg font-medium"><Package aria-hidden className="size-5 text-muted-foreground" />{t.details}<ChevronDown aria-hidden className="ml-auto size-5 text-muted-foreground transition-transform group-open:rotate-180" /></summary>
          <dl className="mt-4"><Row k={t.dpp} val={id} /><Row k={t.code} val={s.code} /><Row k={t.gtin} val={s.gtin} /><Row k={t.date} val={dateIn(s.productionDate, lang)} /><Row k={t.size} val={s.dimensions} /><Row k={t.weight} val={s.weight} />{s.kind === "batch" && <><Row k={t.batch} val={s.batchCode} /><Row k={t.qty} val={s.quantity} /></>}</dl>
          {tech.map((m, i) => <div key={i} className="mt-4"><h3 className="text-sm font-semibold">{m.name}</h3><dl>{m.kind && <Row k="Type" val={m.kind} />}{m.rest.map((f) => <Row key={f.label} k={f.label} val={f.value} />)}</dl></div>)}
        </details>
        <div className="space-y-2 pt-2 text-center text-xs text-muted-foreground"><p>{publishedAt ? fill(t.version, { n, d: dateIn(publishedAt, lang) }) : fill(t.draft, { n })} {t.own}</p>
          {!embedded && <button type="button" onClick={() => { navigator.clipboard?.writeText(linkFor(id)).then(() => setCopied(true)).catch(() => {}); }} className="inline-flex min-h-8 items-center gap-2 text-sm font-medium text-primary hover:underline"><Link2 className="size-4" /><span aria-live="polite">{copied ? t.copied : t.copy}</span></button>}</div>
      </Main>
      {media && <MediaViewer m={media} t={t} onClose={() => setMedia(null)} />}
    </>
  );
}

type Shown = { status: "published" | "revoked"; n: number; latest: number; publishedAt: string; snapshot: Snapshot; people: Person[]; claims: ClaimLine[] };
export function PublicPassport({ id, search }: { id: string; search: string }) {
  const db = useDB(); const q = query(search); const want = Number(q.get("version")) || undefined;
  const [lang, setL] = useState<Lang>(() => pickLang(q.get("lang"))); const setLang = (l: Lang) => { setL(l); saveLang(l); }; const t = TEXT[lang];
  const [remote, setRemote] = useState<Shown | null | "loading" | "error">("loading");
  useEffect(() => { if (!cloud) return; let on = true; void call("public_passport", { pid: id, version_n: want ?? null }).then((x) => { if (!on) return; if (x.error) return setRemote("error"); const d = x.data; if (!d) return setRemote(null);
    setRemote(d.status === "revoked" ? { status: "revoked" } as Shown : { status: d.status, n: d.n, latest: d.latest, publishedAt: d.publishedAt, snapshot: d.snapshot, claims: d.claims, people: d.people.map((p: any) => ({ id: p.id, publicName: p.name, role: p.role ?? "", story: p.story ?? "", kind: p.kind, years: p.years ?? undefined, expertise: p.expertise ?? undefined, visibility: p.video ? "all" : p.photo ? "photo" : "name", photo: mediaUrl(p.photo), video: mediaUrl(p.video) })) }); }); return () => { on = false; }; }, [id, want]);
  const p = cloud ? undefined : db.passports.find((x) => x.id === id); let d: Shown | null | "loading" | "error" = remote;
  if (!cloud) { const v = p && (p.versions.find((x) => x.n === want) ?? latest(p)); const f = v && frozenView(db, v.snapshot); d = p && v ? { status: p.status, n: v.n, latest: latest(p).n, publishedAt: v.publishedAt, snapshot: v.snapshot, people: f!.arts, claims: f!.claims } : null; }
  const live = !!d && typeof d === "object" && d.status === "published";
  useEffect(() => { if (live && !want) bumpView(id); }, [live, id]); // eslint-disable-line
  useEffect(() => { document.documentElement.lang = lang; return () => { document.documentElement.lang = "en"; }; }, [lang]);
  if (d === "loading") return <Page lang={lang}><p role="status" className="py-24 text-center text-sm text-muted-foreground">{t.loading}</p></Page>;
  if (d === "error") return <Notice lang={lang} title={t.failed} body={t.failedBody} icon={<Package className="size-6" />} />;
  if (!d) return <Notice lang={lang} title={t.missing} body={t.missingBody} icon={<Package className="size-6" />} />;
  if (d.status === "revoked") return <Notice lang={lang} title={t.withdrawn} body={t.withdrawnBody} icon={<Ban className="size-6" />} />;
  const old = d.n !== d.latest;
  return (
    <Page lang={lang} setLang={setLang}>
      <PassportContent id={id} s={d.snapshot} n={d.n} publishedAt={d.publishedAt} old={old} claims={d.claims} arts={d.people} lang={lang}
        notice={old ? <div className="rounded-2xl bg-warning-soft px-4 py-4 text-sm font-medium text-warning">{t.old} <a className="underline" href={`/p/${id}`}>{t.newest}</a></div> : null} />
    </Page>
  );
}
