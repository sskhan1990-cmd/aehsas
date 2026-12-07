import { useEffect, useState } from "react";
import { toast } from "sonner";
import { PageHeader, Card, Mono } from "../common/Bits";
import { DataTable } from "../common/DataTable";
import { StatusBadge } from "../common/StatusBadge";
import { FormModal, Modal } from "../common/Modal";
import { Button } from "../ui/button";
import { X, ShieldCheck, ImagePlus, Trash2, UserX } from "lucide-react";
import { useData } from "@/lib/data";
import { currentConsent, fmtDate, shortId } from "@/lib/derive";
import { clean } from "@/lib/forms";
import { supabase } from "@/lib/supabase";
import type { Artisan, ArtisanMedia } from "@/lib/types";

const PHOTO_TYPES = ["image/png", "image/jpeg", "image/webp"];
const VIDEO_TYPES = ["video/mp4", "video/quicktime", "video/webm"];
const input = "h-10 w-full rounded-md border border-border bg-input-background px-3 text-sm outline-none focus:border-ring";

export function ArtisansScreen() {
  const data = useData();
  const { artisans, suppliers, media, batchArtisans, canEdit, save } = data;
  const [adding, setAdding] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null);
  const open = artisans.find((a) => a.id === openId) ?? null;

  return (
    <div className="space-y-6">
      <PageHeader index="3.7 · Evidence & claims" title="Artisans / Makers" subtitle="Consent-based attribution of the people behind the product." />
      <div className="rounded-lg border border-accent/30 bg-accent/8 px-5 py-4 text-sm">
        <span className="text-foreground">Consent first.</span>{" "}
        <span className="text-muted-foreground">An artisan appears on a public passport only if their latest consent is "granted". Photos and videos can only be added once consent for them is recorded. Consent can be withdrawn at any time.</span>
      </div>
      <DataTable
        rows={artisans}
        search={(a) => `${a.name} ${a.role} ${suppliers.find((s) => s.id === a.supplier_id)?.name}`}
        searchPlaceholder="Search artisans & makers…"
        createLabel="Add artisan"
        onCreate={canEdit ? () => setAdding(true) : undefined}
        onRowClick={(a) => setOpenId(a.id)}
        emptyTitle="No artisans yet."
        emptyHint="Add the people who make your products, then record their consent before attributing them."
        columns={[
          { header: "Artisan", cell: (a) => (<div className="flex items-center gap-3"><div className="flex size-8 items-center justify-center rounded-full bg-secondary font-mono text-xs">{a.name.slice(0, 2).toUpperCase()}</div><div><div>{a.name}</div><Mono>{shortId("ART", a.id)}{a.anonymous && " · anonymous"}</Mono></div></div>) },
          { header: "Role", cell: (a) => <span className="text-muted-foreground">{a.role ?? "—"}</span> },
          { header: "Facility", cell: (a) => suppliers.find((s) => s.id === a.supplier_id)?.name ?? "—" },
          { header: "Batches", cell: (a) => <Mono>{batchArtisans.filter((b) => b.artisan_id === a.id).length}</Mono> },
          { header: "Media", cell: (a) => <Mono>{media.filter((m) => m.artisan_id === a.id).length}</Mono> },
          { header: "Consent", cell: (a) => <StatusBadge status={currentConsent(a.id, data)?.status ?? "none"} /> },
        ]}
      />
      {adding && (
        <FormModal
          title="Add artisan" onClose={() => setAdding(false)} submitLabel="Add artisan"
          fields={[
            { name: "name", label: "Name or internal ID", required: true, placeholder: "Use an internal ID if they prefer" },
            { name: "role", label: "Role or skill" },
            { name: "supplier_id", label: "Facility", type: "select", options: [{ value: "", label: "None" }, ...suppliers.map((s) => ({ value: s.id, label: s.name }))] },
            { name: "certification", label: "Certification (optional)" },
          ]}
          onSubmit={async (v) => { const r = await save<Artisan>("artisans", clean(v)); if (r) setOpenId(r.id); return !!r; }}
        />
      )}
      {open && <ArtisanDrawer artisan={open} onClose={() => setOpenId(null)} />}
    </div>
  );
}

function ArtisanDrawer({ artisan, onClose }: { artisan: Artisan; onClose: () => void }) {
  const data = useData();
  const { org, consents, media, batches, batchArtisans, suppliers, products, canEdit, save, reload } = data;
  const [recording, setRecording] = useState(false);
  const [uploading, setUploading] = useState(false);
  const cur = currentConsent(artisan.id, data);
  const history = consents.filter((c) => c.artisan_id === artisan.id).sort((a, b) => b.recorded_at.localeCompare(a.recorded_at));
  const myMedia = media.filter((m) => m.artisan_id === artisan.id);
  const myBatches = batchArtisans.filter((b) => b.artisan_id === artisan.id).map((b) => batches.find((x) => x.id === b.batch_id)).filter(Boolean) as typeof batches;
  const granted = cur?.status === "granted";

  async function withdraw() {
    if (!org || !window.confirm(`Record that ${artisan.name} has withdrawn consent? Their photos and videos will be deleted, and they will no longer appear on passports you publish from now on.`)) return;
    const { error } = await supabase.from("artisan_consents").insert({ org_id: org.id, artisan_id: artisan.id, status: "withdrawn" });
    if (error) return toast.error(error.message);
    if (myMedia.length) {
      await supabase.storage.from("artisan-media").remove(myMedia.map((m) => m.file_path));
      await supabase.from("artisan_media").delete().eq("artisan_id", artisan.id);
    }
    await reload();
    toast.success(myBatches.length ? "Consent withdrawn. Publish a new version of the linked batch passports so the change goes live." : "Consent withdrawn.");
  }

  async function removeMedia(m: ArtisanMedia) {
    if (!window.confirm("Delete this file permanently?")) return;
    await supabase.storage.from("artisan-media").remove([m.file_path]);
    const { error } = await supabase.from("artisan_media").delete().eq("id", m.id);
    if (error) toast.error(error.message); else reload();
  }

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-foreground/20 backdrop-blur-sm" onClick={onClose}>
      <div className="h-full w-full max-w-lg overflow-y-auto bg-card shadow-xl" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between border-b border-border px-6 py-4">
          <h3 className="text-base">{artisan.name}</h3>
          <button onClick={onClose} aria-label="Close" className="text-muted-foreground hover:text-foreground"><X className="size-4" /></button>
        </div>
        <div className="space-y-6 p-6 text-sm">
          <div className="grid grid-cols-2 gap-4">
            <F l="Role" v={artisan.role ?? "—"} />
            <F l="Facility" v={suppliers.find((s) => s.id === artisan.supplier_id)?.name ?? "—"} />
            <F l="Certification" v={artisan.certification ?? "—"} />
            <F l="Anonymous mode" v={
              canEdit ? <label className="flex items-center gap-2"><input type="checkbox" checked={artisan.anonymous} onChange={(e) => save("artisans", { anonymous: e.target.checked }, artisan.id)} /> Hide name on passports</label> : artisan.anonymous ? "On" : "Off"
            } />
          </div>

          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <h4 className="flex items-center gap-1.5 text-sm font-medium"><ShieldCheck className="size-4" /> Consent</h4>
              <StatusBadge status={cur?.status ?? "none"} />
            </div>
            {cur && <p className="text-xs text-muted-foreground">Photo: {cur.allow_photo ? "allowed" : "not allowed"} · Video: {cur.allow_video ? "allowed" : "not allowed"}</p>}
            {canEdit && (
              <div className="flex flex-wrap gap-2">
                <Button size="sm" onClick={() => setRecording(true)}>{cur ? "Record new consent" : "Record consent"}</Button>
                {granted && <Button size="sm" variant="outline" className="gap-1.5" onClick={withdraw}><UserX className="size-3.5" /> Withdraw consent</Button>}
              </div>
            )}
            <div className="divide-y divide-border rounded-lg border border-border">
              {history.map((h) => (
                <div key={h.id} className="flex items-center justify-between px-3 py-2 text-xs">
                  <span><StatusBadge status={h.status} /> <span className="ml-1 text-muted-foreground">{h.method ?? ""}</span></span>
                  <span className="font-mono text-muted-foreground">{fmtDate(h.recorded_at)}</span>
                </div>
              ))}
              {history.length === 0 && <p className="px-3 py-3 text-xs text-muted-foreground">No consent recorded. This artisan will not appear on any passport.</p>}
            </div>
          </section>

          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <h4 className="text-sm font-medium">Photos and videos</h4>
              {canEdit && <Button size="sm" variant="outline" className="gap-1.5" disabled={!granted || (!cur?.allow_photo && !cur?.allow_video)} onClick={() => setUploading(true)}><ImagePlus className="size-3.5" /> Add</Button>}
            </div>
            {!granted && <p className="text-xs text-muted-foreground">Record consent that includes photos or videos before adding any.</p>}
            <p className="text-xs text-muted-foreground">Stored privately for your team. Showing media on public passports is not switched on yet.</p>
            <div className="grid grid-cols-3 gap-2">
              {myMedia.map((m) => <MediaTile key={m.id} m={m} onDelete={canEdit ? () => removeMedia(m) : undefined} />)}
            </div>
          </section>

          <section className="space-y-2">
            <h4 className="text-sm font-medium">Batches</h4>
            {myBatches.map((b) => <div key={b.id} className="flex justify-between rounded-md border border-border px-3 py-2 text-xs"><span className="font-mono">{b.batch_code}</span><span className="text-muted-foreground">{products.find((p) => p.id === b.product_id)?.name}</span></div>)}
            {myBatches.length === 0 && <p className="text-xs text-muted-foreground">Not tagged on any batch yet. Tag artisans from a batch's details.</p>}
          </section>
        </div>
      </div>
      {recording && <RecordConsent artisan={artisan} onClose={() => setRecording(false)} />}
      {uploading && cur && <UploadMedia artisan={artisan} allowPhoto={cur.allow_photo} allowVideo={cur.allow_video} onClose={() => setUploading(false)} />}
    </div>
  );
}

function F({ l, v }: { l: string; v: any }) { return <div><div className="mb-1 text-xs font-medium text-muted-foreground">{l}</div><div>{v}</div></div>; }

function MediaTile({ m, onDelete }: { m: ArtisanMedia; onDelete?: () => void }) {
  const [url, setUrl] = useState("");
  useEffect(() => { supabase.storage.from("artisan-media").createSignedUrl(m.file_path, 300).then(({ data }) => setUrl(data?.signedUrl ?? "")); }, [m.file_path]);
  return (
    <div className="group relative aspect-square overflow-hidden rounded-md border border-border bg-secondary">
      {url && (m.kind === "photo" ? <img src={url} alt={m.caption ?? m.file_name} className="size-full object-cover" /> : <video src={url} controls className="size-full object-cover" />)}
      {onDelete && <button onClick={onDelete} aria-label="Delete file" className="absolute right-1 top-1 hidden rounded bg-card/90 p-1 group-hover:block"><Trash2 className="size-3.5" /></button>}
    </div>
  );
}

function RecordConsent({ artisan, onClose }: { artisan: Artisan; onClose: () => void }) {
  const { org, reload } = useData();
  const [status, setStatus] = useState<"granted" | "declined">("granted");
  const [photo, setPhoto] = useState(false);
  const [video, setVideo] = useState(false);
  const [method, setMethod] = useState("Signed form");
  const [note, setNote] = useState("");
  const [form, setForm] = useState<File | null>(null);
  const [confirmed, setConfirmed] = useState(false);
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!org) return;
    setBusy(true);
    let form_path: string | null = null;
    if (form) {
      form_path = `${org.id}/forms/${crypto.randomUUID()}-${form.name.replace(/[^A-Za-z0-9._-]/g, "_")}`;
      const up = await supabase.storage.from("artisan-media").upload(form_path, form, { contentType: form.type });
      if (up.error) { toast.error(up.error.message); setBusy(false); return; }
    }
    const { error } = await supabase.from("artisan_consents").insert({
      org_id: org.id, artisan_id: artisan.id, status, allow_photo: status === "granted" && photo, allow_video: status === "granted" && video, method, note: note.trim() || null, form_path,
    });
    setBusy(false);
    if (error) return toast.error(error.message);
    await reload();
    toast.success("Consent recorded.");
    onClose();
  }

  return (
    <Modal title={`Record consent: ${artisan.name}`} onClose={onClose}>
      <form onSubmit={submit} className="space-y-4 text-sm">
        <p className="rounded-lg bg-secondary px-4 py-3 text-xs text-muted-foreground">Only record "granted" if the artisan has agreed freely, knowing their name or likeness will be shown on public product passports. Keep the signed form. Do not record consent on someone's behalf unless the law allows it.</p>
        <label className="flex flex-col gap-1.5"><span>Decision</span>
          <select className={`${input} pr-8`} value={status} onChange={(e) => setStatus(e.target.value as any)}><option value="granted">Consent granted</option><option value="declined">Consent declined</option></select>
        </label>
        {status === "granted" && (
          <div className="space-y-2">
            <div className="text-xs text-muted-foreground">Besides their name and role, they also agree to</div>
            <label className="flex items-center gap-2"><input type="checkbox" checked={photo} onChange={(e) => setPhoto(e.target.checked)} /> Photos of them</label>
            <label className="flex items-center gap-2"><input type="checkbox" checked={video} onChange={(e) => setVideo(e.target.checked)} /> Videos of them</label>
          </div>
        )}
        <label className="flex flex-col gap-1.5"><span>How was consent given?</span>
          <select className={`${input} pr-8`} value={method} onChange={(e) => setMethod(e.target.value)}>{["Signed form", "In person", "Digital"].map((m) => <option key={m}>{m}</option>)}</select>
        </label>
        <label className="flex flex-col gap-1.5"><span>Scan of signed form (optional, PDF or image)</span>
          <input type="file" accept=".pdf,.png,.jpg,.jpeg" onChange={(e) => setForm(e.target.files?.[0] ?? null)} />
        </label>
        <label className="flex flex-col gap-1.5"><span>Note (optional)</span><input className={input} value={note} onChange={(e) => setNote(e.target.value)} /></label>
        <label className="flex items-start gap-2 text-xs"><input type="checkbox" className="mt-0.5" checked={confirmed} onChange={(e) => setConfirmed(e.target.checked)} /> I confirm this decision comes from the artisan.</label>
        <div className="flex justify-end gap-2"><Button variant="ghost" onClick={onClose}>Cancel</Button><Button type="submit" disabled={busy || !confirmed}>{busy ? "Saving…" : "Record"}</Button></div>
      </form>
    </Modal>
  );
}

function UploadMedia({ artisan, allowPhoto, allowVideo, onClose }: { artisan: Artisan; allowPhoto: boolean; allowVideo: boolean; onClose: () => void }) {
  const { org, reload } = useData();
  const [file, setFile] = useState<File | null>(null);
  const [caption, setCaption] = useState("");
  const [busy, setBusy] = useState(false);
  const accept = [...(allowPhoto ? PHOTO_TYPES : []), ...(allowVideo ? VIDEO_TYPES : [])];

  function pick(f: File | null) {
    if (!f) return setFile(null);
    const isPhoto = PHOTO_TYPES.includes(f.type), isVideo = VIDEO_TYPES.includes(f.type);
    if (!accept.includes(f.type)) return toast.error(`This artisan has agreed to: ${[allowPhoto && "photos", allowVideo && "videos"].filter(Boolean).join(" and ")}. Use PNG, JPG or WebP for photos, MP4, MOV or WebM for videos.`);
    if (f.size > (isVideo ? 50 : 10) * 1024 * 1024) return toast.error(isVideo ? "Videos must be under 50 MB." : "Photos must be under 10 MB.");
    void isPhoto;
    setFile(f);
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!file || !org) return;
    setBusy(true);
    const path = `${org.id}/${artisan.id}/${crypto.randomUUID()}-${file.name.replace(/[^A-Za-z0-9._-]/g, "_")}`;
    const up = await supabase.storage.from("artisan-media").upload(path, file, { contentType: file.type });
    if (up.error) { toast.error(up.error.message); setBusy(false); return; }
    const { error } = await supabase.from("artisan_media").insert({ org_id: org.id, artisan_id: artisan.id, kind: PHOTO_TYPES.includes(file.type) ? "photo" : "video", file_name: file.name, file_path: path, caption: caption.trim() || null });
    setBusy(false);
    if (error) { await supabase.storage.from("artisan-media").remove([path]); return toast.error(error.message); }
    await reload();
    toast.success("Added.");
    onClose();
  }

  return (
    <Modal title="Add photo or video" onClose={onClose}>
      <form onSubmit={submit} className="space-y-4 text-sm">
        <input type="file" required accept={accept.join(",")} onChange={(e) => pick(e.target.files?.[0] ?? null)} />
        <label className="flex flex-col gap-1.5"><span>Caption (optional)</span><input className={input} value={caption} onChange={(e) => setCaption(e.target.value)} /></label>
        <div className="flex justify-end gap-2"><Button variant="ghost" onClick={onClose}>Cancel</Button><Button type="submit" disabled={busy || !file}>{busy ? "Uploading…" : "Upload"}</Button></div>
      </form>
    </Modal>
  );
}
