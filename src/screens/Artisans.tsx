import { useState } from "react";
import { Archive, Lock, Plus, RotateCcw, ShieldAlert, Upload } from "lucide-react";
import { navigate } from "@/lib/router";
import { useWs } from "./common";
import { archive, artisanPassports, newId, removeArtisanMedia, restore, save, withdrawConsent } from "@/lib/store";
import { canManage } from "@/lib/rules";
import type { Artisan } from "@/lib/types";
import { Avatar, Button, Checkbox, Chip, Confirm, DataTable, Drawer, Empty, Field, FileDrop, Input, PageHeader, Select, Textarea, useDirty, optionsOf } from "@/components/ui/ui";

export function Artisans() {
  const w = useWs(); const [edit, setEdit] = useState<Artisan | null>(null); const dirty = useDirty(edit); const [arch, setArch] = useState(false); const [wd, setWd] = useState(false); const [mediaDel, setMediaDel] = useState<"photo" | "video" | null>(null); const [showArch, setShowArch] = useState(false);
  const isNew = edit && !w.artisans.some((a) => a.id === edit.id);
  const err = edit && (!edit.publicName.trim() ? "Public name is required." : !edit.code.trim() ? "Internal code is required." : "");
  const blank = (): Artisan => ({ id: newId("a"), wsId: w.me.wsId!, publicName: "", code: `ART-${String(w.artisans.length + 1).padStart(4, "0")}`, role: "", factoryId: "", story: "", consent: "none", visibility: "name" });
  const rows = w.artisans.filter((a) => !!a.archived === showArch);
  const manage = canManage(w.me.role);
  const affected = edit ? artisanPassports(edit) : [];
  return (
    <>
      <PageHeader title="Artisans" subtitle="The people behind your products. Shown publicly only with recorded consent." actions={<div className="flex gap-2"><Button variant="secondary" disabled={!w.canWrite} onClick={() => navigate("/import")}><Upload className="size-4" />Import</Button><Button disabled={!w.canWrite} onClick={() => setEdit(blank())}><Plus className="size-4" />Add artisan</Button></div>} />
      <div className="mb-6 rounded-2xl border border-destructive/20 bg-destructive-soft px-5 py-4 text-sm"><b className="font-semibold">Consent-based attribution.</b> Makers appear on public passports only where they have explicitly granted consent. Attribution is always optional.</div>
      <div className="mb-4 flex justify-end"><Checkbox checked={showArch} onChange={setShowArch} label="Archived" /></div>
      <DataTable ariaLabel="Artisans" search={(x) => [x.publicName, x.code, x.role].filter(Boolean).join(" ")} searchPlaceholder="Search artisans" filters={[{ key: "s", label: "All consent", options: [{ value: "given", label: "Given" }, { value: "withdrawn", label: "Withdrawn" }, { value: "none", label: "Not recorded" }], get: (x) => x.consent }, { key: "r", label: "All roles", options: optionsOf(rows, (x) => x.role), get: (x) => x.role }, { key: "f", label: "All factories", options: w.factories.map((f) => ({ value: f.id, label: f.name })), get: (x) => x.factoryId }]} rows={rows} onRowClick={setEdit} empty={<Empty title="Artisans are optional" body="Add the makers behind your products to give every passport a human face." action={w.canWrite ? <Button onClick={() => setEdit(blank())}>Add artisan</Button> : undefined} />}
        cols={[{ key: "n", sort: (x) => x.publicName, header: "Maker", render: (a) => <span className="flex items-center gap-3"><Avatar name={a.publicName} src={a.photo} /><span><b className="block font-medium">{a.publicName}</b><span className="mono text-xs text-muted-foreground">{a.code}</span></span></span> }, { key: "r", sort: (x) => x.role, header: "Role", render: (a) => a.role || "None" },
          { key: "f", sort: (x) => w.factories.find((f) => f.id === x.factoryId)?.name, header: "Factory", render: (a) => w.factories.find((f) => f.id === a.factoryId)?.name ?? "None" },
          { key: "s", sort: (x) => x.consent, header: "Consent", render: (a) => <Chip tone={a.consent === "given" ? "green" : a.consent === "withdrawn" ? "red" : "grey"}>{a.consent === "given" ? "Given" : a.consent === "withdrawn" ? "Withdrawn" : "Not recorded"}</Chip> },
          { key: "pp", sort: (x) => artisanPassports(x).length, header: "Passports", render: (a) => artisanPassports(a).length }]} />
      <Drawer open={!!edit} dirty={dirty} onClose={() => setEdit(null)} title={isNew ? "Add artisan" : edit?.publicName || "Artisan"}
        footer={edit && <><span role="status" className="mr-auto self-center text-xs font-semibold text-destructive">{err}</span>{!isNew && w.canWrite && (edit.archived ? <Button variant="secondary" onClick={() => { restore("artisans", edit.id, "artisan"); setEdit(null); }}><RotateCcw className="size-4" />Restore</Button> : <Button variant="ghost" onClick={() => setArch(true)}><Archive className="size-4" />Archive</Button>)}<Button variant="secondary" onClick={() => setEdit(null)}>Close</Button><Button disabled={!w.canWrite || !!err} onClick={() => save("artisans", edit, "artisan") && setEdit(null)}>Save</Button></>}>
        {edit && <>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Public name" required>{(a) => <Input {...a} disabled={!w.canWrite} value={edit.publicName} onChange={(e) => setEdit({ ...edit, publicName: e.target.value })} />}</Field>
            <Field label="Internal code" required>{(a) => <Input {...a} className="mono" disabled={!w.canWrite} value={edit.code} onChange={(e) => setEdit({ ...edit, code: e.target.value })} />}</Field>
            <Field label="Role or craft">{(a) => <Input {...a} disabled={!w.canWrite} value={edit.role} onChange={(e) => setEdit({ ...edit, role: e.target.value })} />}</Field>
            <Field label="Factory">{(a) => <Select {...a} disabled={!w.canWrite} value={edit.factoryId} onChange={(e) => setEdit({ ...edit, factoryId: e.target.value })}><option value="">None</option>{w.factories.filter((f) => !f.archived).map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}</Select>}</Field>
          </div>
          <Field label="Short story" hint={`${edit.story.length} of 280 characters`}>{(a) => <Textarea {...a} maxLength={280} disabled={!w.canWrite} value={edit.story} onChange={(e) => setEdit({ ...edit, story: e.target.value })} />}</Field>
          <FileDrop label="Photo" accept="image/*" value={edit.photo} onChange={(v) => (v ? setEdit({ ...edit, photo: v }) : isNew ? setEdit({ ...edit, photo: undefined }) : setMediaDel("photo"))} />
          <FileDrop label="Video" accept="video/*" value={edit.video} onChange={(v) => (v ? setEdit({ ...edit, video: v }) : isNew ? setEdit({ ...edit, video: undefined }) : setMediaDel("video"))} hint="Up to 4 MB in this demo." />
          <div className="rounded-xl bg-muted/60 p-3"><p className="flex items-center gap-2 text-[13px] font-semibold"><Lock className="size-4" />ID card <Chip tone="grey">Restricted, never public</Chip></p>
            <label className="mt-2 block"><Checkbox checked={!!edit.idCard} disabled={!w.canWrite} onChange={(v) => setEdit({ ...edit, idCard: v })} label="ID card on file" /></label><p className="mt-1 text-xs text-muted-foreground">It cannot be deleted by hand. It is removed automatically 180 days after the artisan is archived.</p></div>
          <Checkbox checked={!!edit.consentForm} disabled={!w.canWrite} onChange={(v) => setEdit({ ...edit, consentForm: v })} label="Signed consent form uploaded" />
          <div className="rounded-xl border border-border p-4">
            <Checkbox checked={edit.consent === "given"} disabled={!w.canWrite || edit.consent === "withdrawn"} onChange={(v) => setEdit({ ...edit, consent: v ? "given" : "none" })} label={<b>This person agreed to be shown on passports</b>} />
            {edit.consent === "withdrawn" && <p className="mt-2 text-xs font-semibold text-destructive">Consent was withdrawn. They are removed from every passport. Record new written consent to show them again.</p>}
            {edit.consent === "withdrawn" && w.canWrite && <Button size="sm" variant="secondary" className="mt-2" onClick={() => setEdit({ ...edit, consent: "none" })}>Start a new consent record</Button>}
            {edit.consent === "given" && !isNew && w.canWrite && <Button size="sm" variant="ghost" className="mt-2 text-destructive" onClick={() => setWd(true)}><ShieldAlert className="size-4" />Withdraw consent</Button>}
          </div>
          <Field label="Visibility on public passports">{(a) => <Select {...a} disabled={!w.canWrite} value={edit.visibility} onChange={(e) => setEdit({ ...edit, visibility: e.target.value as any })}><option value="name">Name only</option><option value="photo">Name and photo</option><option value="all">Name, photo and video</option></Select>}</Field>
          {!isNew && <p className="text-xs text-muted-foreground">Archiving keeps the name, photo and video on passports already published. {manage ? "" : "Only an Owner or Admin can delete photos and videos."}</p>}
        </>}
      </Drawer>
      <Confirm open={arch} onClose={() => setArch(false)} title="Archive this artisan?" confirmLabel="Archive" danger body={<p>Name, photo and video stay on published passports. The ID card is removed automatically after 180 days.</p>} onConfirm={() => { if (edit) archive("artisans", edit.id, "artisan"); setEdit(null); }} />
      <Confirm open={wd} onClose={() => setWd(false)} title="Withdraw consent?" confirmLabel="Withdraw consent" danger body={<p>This removes the name, photo and video from <b>every passport at once</b>{affected.length ? `, including ${affected.map((p) => p!.id).join(", ")}` : ""}. It cannot be undone from here.</p>} onConfirm={() => { if (edit) { withdrawConsent(edit.id); setEdit(null); } }} />
      <Confirm open={!!mediaDel} onClose={() => setMediaDel(null)} title={`Delete this ${mediaDel}?`} confirmLabel="Delete" danger
        body={<p>{manage ? <>This affects: {affected.length ? affected.map((p) => p!.id).join(", ") : "no passports"}. It cannot be undone.</> : "Only an Owner or Admin can delete artisan photos or videos."}</p>}
        onConfirm={() => { if (edit && mediaDel) { removeArtisanMedia(edit.id, mediaDel); setEdit({ ...edit, [mediaDel]: undefined }); } }} />
    </>
  );
}
