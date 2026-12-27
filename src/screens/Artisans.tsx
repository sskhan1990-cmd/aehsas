import { openFile } from "@/lib/cloud";
import { useState } from "react";
import { Archive, IdCard, Plus, RotateCcw, ShieldAlert, Upload } from "lucide-react";
import { navigate } from "@/lib/router";
import { useWs } from "./common";
import { archive, artisanPassports, newId, removeArtisanMedia, restore, save, withdrawConsent } from "@/lib/store";
import { canManage, canPublish, fmtDate, hasConsent } from "@/lib/rules";
import type { Artisan } from "@/lib/types";
import { AttachedFile, Avatar, Button, Checkbox, Chip, Confirm, DataTable, Drawer, Empty, Field, FileDrop, Input, PageHeader, Segmented, Select, Textarea, useDirty, optionsOf } from "@/components/ui/ui";

type Kind = "artisan" | "designer";
const WORD: Record<Kind, { one: string; many: string; role: string; ph: string; story: string; prefix: string }> = {
  artisan: { one: "artisan", many: "Artisans", role: "Role or craft", ph: "Master woodworker", story: "How they work, what they are known for.", prefix: "ART" },
  designer: { one: "designer", many: "Designers", role: "Role", ph: "Head of design", story: "What they design and the thinking behind it.", prefix: "DES" },
};
export const consentState = (a: Artisan): { label: string; tone: "green" | "red" | "amber" | "grey" } => a.consent === "withdrawn" ? { label: "Withdrawn", tone: "red" } : hasConsent(a) ? { label: "Given", tone: "green" } : a.consent === "given" ? { label: "Form missing", tone: "amber" } : a.consentFile ? { label: "Waiting for approval", tone: "amber" } : { label: "Not recorded", tone: "grey" };

export function Artisans() {
  const w = useWs(); const [edit, setEdit] = useState<Artisan | null>(null); const dirty = useDirty(edit); const [arch, setArch] = useState(false); const [wd, setWd] = useState(false); const [mediaDel, setMediaDel] = useState<"photo" | "video" | null>(null); const [idDel, setIdDel] = useState(false);
  const [tab, setTab] = useState<Kind>("artisan");
  const saved = edit && w.artisans.find((a) => a.id === edit.id); const isNew = !!edit && !saved; const approver = canPublish(w.me.role) && w.canWrite; const manage = canManage(w.me.role);
  const of = (k: Kind) => w.artisans.filter((a) => (a.kind ?? "artisan") === k); const rows = of(tab); const T = WORD[tab]; const E = WORD[edit?.kind ?? "artisan"];
  const blank = (): Artisan => ({ id: newId("a"), wsId: w.me.wsId!, kind: tab, publicName: "", code: `${T.prefix}-${String(rows.length + 1).padStart(4, "0")}`, role: "", factoryId: "", story: "", consent: "none", visibility: "photo" });
  const err = edit && (!edit.publicName.trim() ? "Public name is required." : !edit.code.trim() ? "Internal code is required." : edit.years !== undefined && (edit.years < 0 || edit.years > 80) ? "Check the years of experience." : edit.consent === "given" && !edit.consentFile ? "Upload the signed consent form." : "");
  const affected = edit ? artisanPassports(edit) : []; const set = (p: Partial<Artisan>) => setEdit({ ...edit!, ...p }); const off = !w.canWrite;
  const add = <Button disabled={off} onClick={() => setEdit(blank())}><Plus className="size-4" />Add {T.one}</Button>;
  return (
    <>
      <PageHeader title="Artisans and designers" subtitle="The people who design and make your products. You add them here. They do not need an account." actions={<div className="flex gap-2">{tab === "artisan" && <Button variant="outline" disabled={off} onClick={() => navigate("/import")}><Upload className="size-4" />Import</Button>}{add}</div>} />
      <div className="mb-4"><Segmented label="Show" value={tab} onChange={setTab} options={[{ value: "artisan", label: "Artisans", count: of("artisan").filter((a) => !a.archived).length }, { value: "designer", label: "Designers", count: of("designer").filter((a) => !a.archived).length }]} /></div>
      <DataTable key={tab} ariaLabel={T.many} archived={(x) => !!x.archived} search={(x) => [x.publicName, x.code, x.role, x.expertise].filter(Boolean).join(" ")} searchPlaceholder={`Search ${T.many.toLowerCase()}`} filters={[{ key: "s", label: "Consent", options: optionsOf(rows, (x) => consentState(x).label), get: (x) => consentState(x).label }, { key: "r", label: "Role", options: optionsOf(rows, (x) => x.role), get: (x) => x.role }, { key: "f", label: "Factory", options: w.factories.map((f) => ({ value: f.id, label: f.name })), get: (x) => x.factoryId }]} rows={rows} onRowClick={setEdit} empty={<Empty title={`No ${T.many.toLowerCase()} yet`} body={tab === "artisan" ? "Add the people who make your products, so buyers can see whose hands and skill are behind them." : "Add the people who design your products, so buyers can see who drew them and how long they have done it."} action={w.canWrite ? add : undefined} />}
        cols={[{ key: "n", sort: (x) => x.publicName, header: "Name", render: (a) => <span className="flex items-center gap-4"><Avatar name={a.publicName} src={a.photo} /><span><b className="block font-medium">{a.publicName}</b><span className="mono text-xs text-muted-foreground">{a.code}</span></span></span> }, { key: "r", sort: (x) => x.role, header: "Role", render: (a) => a.role || "None" },
          { key: "y", hide: "xl", sort: (x) => x.years ?? -1, header: "Experience", render: (a) => a.years === undefined ? <span className="text-muted-foreground">Not given</span> : `${a.years} ${a.years === 1 ? "year" : "years"}` },
          { key: "f", hide: "wide", sort: (x) => w.factories.find((f) => f.id === x.factoryId)?.name, header: "Factory", render: (a) => w.factories.find((f) => f.id === a.factoryId)?.name ?? "None" },
          { key: "s", sort: (x) => consentState(x).label, header: "Consent", render: (a) => <Chip tone={consentState(a).tone}>{consentState(a).label}</Chip> },
          { key: "pp", hide: "wide", sort: (x) => artisanPassports(x).length, header: "Passports", render: (a) => artisanPassports(a).length }]} />
      <Drawer open={!!edit} dirty={dirty} onClose={() => setEdit(null)} title={isNew ? `Add ${E.one}` : edit?.publicName || "Person"}
        footer={edit && <><span role="status" className="mr-auto self-center text-sm text-muted-foreground">{err}</span>{!isNew && w.canWrite && (edit.archived ? <Button variant="outline" onClick={() => { restore("artisans", edit.id, E.one); setEdit(null); }}><RotateCcw className="size-4" />Restore</Button> : <Button variant="ghost" onClick={() => setArch(true)}><Archive className="size-4" />Archive</Button>)}<Button variant="outline" onClick={() => setEdit(null)}>Close</Button><Button disabled={off || !!err} onClick={() => save("artisans", edit, E.one) && setEdit(null)}>Save</Button></>}>
        {edit && <>
          <div className="grid grid-cols-[minmax(0,1fr)] gap-4 sm:grid-cols-2">
            <Field label="Public name" required>{(a) => <Input {...a} disabled={off} value={edit.publicName} onChange={(e) => set({ publicName: e.target.value })} />}</Field>
            <Field label="Internal code" required>{(a) => <Input {...a} className="mono" disabled={off} value={edit.code} onChange={(e) => set({ code: e.target.value })} />}</Field>
            <Field label={E.role}>{(a) => <Input {...a} disabled={off} placeholder={E.ph} value={edit.role} onChange={(e) => set({ role: e.target.value })} />}</Field>
            <Field label="Years of experience" hint="Their own years, not the company's.">{(a) => <Input {...a} type="number" min={0} max={80} inputMode="numeric" disabled={off} value={edit.years ?? ""} onChange={(e) => set({ years: e.target.value === "" ? undefined : Math.trunc(Number(e.target.value)) })} />}</Field>
            <Field label="Known for">{(a) => <Input {...a} maxLength={80} disabled={off} placeholder={edit.kind === "designer" ? "Chairs made to be repaired" : "Hand shaped oak frames"} value={edit.expertise ?? ""} onChange={(e) => set({ expertise: e.target.value })} />}</Field>
            <Field label="Factory">{(a) => <Select {...a} disabled={off} value={edit.factoryId} onChange={(e) => set({ factoryId: e.target.value })}><option value="">None</option>{w.factories.filter((f) => !f.archived).map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}</Select>}</Field>
          </div>
          <Field label="Short story" hint={`${E.story} ${edit.story.length} of 280 characters.`}>{(a) => <Textarea {...a} maxLength={280} disabled={off} value={edit.story} onChange={(e) => set({ story: e.target.value })} />}</Field>
          <FileDrop label="Photo" accept="image/*" value={edit.photo} onChange={(v) => (v ? set({ photo: v }) : isNew ? set({ photo: undefined }) : setMediaDel("photo"))} />
          <FileDrop label="Video" accept="video/mp4,video/webm,video/quicktime" value={edit.video} onChange={(v) => (v ? set({ video: v }) : isNew ? set({ video: undefined }) : setMediaDel("video"))} hint="Up to 4 MB. A short clip of them at work." />

          <section aria-label="Consent" className="space-y-4 rounded-2xl border border-border p-4">
            <div className="flex items-start justify-between gap-4"><div><h3 className="text-sm font-medium">Consent to be shown</h3><p className="mt-1 text-xs text-muted-foreground">Needs their signed form, then an Owner or Editor confirms it.</p></div><Chip tone={consentState(edit).tone}>{consentState(edit).label}</Chip></div>
            {edit.consent === "withdrawn" ? <><p className="text-xs font-medium text-destructive">Consent was withdrawn. They are removed from every passport. To show them again, start a new record with a new signed form.</p>
              {w.canWrite && <Button variant="outline" onClick={() => set({ consent: "none", consentFile: undefined })}>Start a new consent record</Button>}</> : <>
              {edit.consentFile && saved?.consent === "given" ? <AttachedFile label="Signed form" url={edit.consentFile} /> : <><FileDrop label="Signed form" accept=".pdf,image/*" value={edit.consentFile} onChange={(v) => set({ consentFile: v, consent: "none" })} hint="PDF or photo, up to 4 MB. Never public." />{edit.consentFile && <Button size="sm" variant="outline" onClick={() => void openFile(edit.consentFile, "Consent form")}>Open the form</Button>}</>}
              {saved?.consent === "given" && edit.consent === "given" ? <p className="text-xs text-muted-foreground">Confirmed{edit.consentBy ? ` by ${edit.consentBy}` : ""}{edit.consentAt ? ` on ${fmtDate(edit.consentAt)}` : ""}.</p>
                : approver ? <Checkbox checked={edit.consent === "given"} disabled={!edit.consentFile} onChange={(v) => set({ consent: v ? "given" : "none" })} label={<span>I checked the form and this person agreed to be shown{!edit.consentFile && <span className="block text-xs font-normal text-muted-foreground">Upload the form first.</span>}</span>} />
                : <p className="text-xs text-muted-foreground">You can upload the form. An Owner or Editor confirms it.</p>}
              {saved?.consent === "given" && w.canWrite && <Button variant="ghost" className="text-destructive" onClick={() => setWd(true)}><ShieldAlert className="size-4" />Withdraw consent</Button>}</>}
            <Field label="What the public sees">{(a) => <Select {...a} disabled={off} value={edit.visibility} onChange={(e) => set({ visibility: e.target.value as Artisan["visibility"] })}><option value="name">Name and story</option><option value="photo">Name, story and photo</option><option value="all">Name, story, photo and video</option></Select>}</Field>
          </section>

          <section aria-label="Age check" className="space-y-2 rounded-2xl border border-border p-4">
            <div className="flex items-start justify-between gap-4"><div><h3 className="flex items-center gap-2 text-sm font-medium"><IdCard className="size-4" />ID and age check</h3><p className="mt-1 text-xs text-muted-foreground">Shows you do not employ anyone under 18. Never public.</p></div><Chip tone={edit.idCard ? "green" : "grey"}>{edit.idCard ? "Checked" : "Not checked"}</Chip></div>
            {saved?.idCard ? <><p className="text-xs text-muted-foreground">Checked{edit.idBy ? ` by ${edit.idBy}` : ""}{edit.idAt ? ` on ${fmtDate(edit.idAt)}` : ""}. {edit.archived ? "This person has left, so an Owner or Editor can remove the record." : "The record stays while they work here. Archive them when they leave."}</p>{edit.archived && approver && <Button variant="outline" onClick={() => setIdDel(true)}>Remove ID record</Button>}</>
              : approver ? <Checkbox checked={!!edit.idCard} onChange={(v) => set({ idCard: v })} label="I saw their ID and they are 18 or over" /> : <p className="text-xs text-muted-foreground">An Owner or Editor records this.</p>}
          </section>
          {!isNew && <p className="text-xs text-muted-foreground">Changes to a person reach a live passport when you reissue it. Withdrawing consent takes effect straight away.</p>}
        </>}
      </Drawer>
      <Confirm open={arch} onClose={() => setArch(false)} title={`Archive ${edit?.publicName ?? "this person"}?`} confirmLabel="Archive" danger body={<p>Use this when they leave. Passports already published keep showing them unless they withdraw consent.</p>} onConfirm={() => { if (edit) archive("artisans", edit.id, E.one); setEdit(null); }} />
      <Confirm open={idDel} onClose={() => setIdDel(false)} title="Remove the ID record?" confirmLabel="Remove" danger body={<p>You will no longer have a record that this person's age was checked.</p>} onConfirm={() => { if (saved && save("artisans", { ...saved, idCard: false }, E.one)) setEdit(null); }} />
      <Confirm open={wd} onClose={() => setWd(false)} title="Withdraw consent?" confirmLabel="Withdraw consent" danger body={<p>This removes the name, story, photo and video from <b>every passport at once</b>{affected.length ? `, including ${affected.map((p) => p!.id).join(", ")}` : ""}. It cannot be undone from here.</p>} onConfirm={() => { if (edit) { withdrawConsent(edit.id); setEdit(null); } }} />
      <Confirm open={!!mediaDel} onClose={() => setMediaDel(null)} title={`Delete this ${mediaDel}?`} confirmLabel="Delete" danger
        body={<p>{manage ? <>This affects: {affected.length ? affected.map((p) => p!.id).join(", ") : "no passports"}. It cannot be undone.</> : "Only an Owner can delete photos or videos."}</p>}
        onConfirm={() => { if (edit && mediaDel) { removeArtisanMedia(edit.id, mediaDel); if (manage) setEdit({ ...edit, [mediaDel]: undefined }); } }} />
    </>
  );
}
