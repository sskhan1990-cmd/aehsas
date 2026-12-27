import { supabase, authEnabled } from "./supabase";
import { isPrivate, mediaRef, mediaUrl, nameFromPath } from "./media";
import type { Approval, Artisan, AuditEntry, Claim, DB, Evidence, Factory, Material, Pack, Passport, ProductRecord, Supplier, SupplierRequest, Workspace } from "./types";

/* The database is the record of truth. The screens read a copy in memory, and every change is sent here, one row at a time.
   Rules are checked again on the server. If it says no, the change is undone on screen and the reason is shown. */
export const cloud = authEnabled;
const sb = () => supabase!;
type Any = any;
type Key = "factories" | "artisans" | "materials" | "evidence" | "claims" | "records" | "suppliers" | "requests" | "approvals" | "packs" | "audit";
const ORDER: Key[] = ["factories", "artisans", "materials", "evidence", "claims", "records", "suppliers", "requests", "approvals", "packs", "audit"];
const TABLE: Record<Key, string> = { factories: "factories", artisans: "artisans", materials: "materials", evidence: "evidence", claims: "claims", records: "records", suppliers: "suppliers", requests: "supplier_requests", approvals: "approvals", packs: "packs", audit: "audit_log" };
/** Files on each row, and the folder they go to. */
const FILES: Partial<Record<Key, [field: string, bucket: "public-media" | "private-files"][]>> = {
  artisans: [["photo", "public-media"], ["video", "public-media"], ["consentFile", "private-files"]], records: [["image", "public-media"]], evidence: [["file", "private-files"]], packs: [["file", "private-files"]],
};
const nn = (v?: string | null) => (v ? v : null); const un = (v: Any) => (v === null || v === "" ? undefined : v); const priv = (p?: string | null) => (p ? `private:${p}` : undefined); const path = (v?: string) => (!v ? null : isPrivate(v) ? v.slice(8) : mediaRef(v) ?? null);
const sha = async (t: string) => [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(t)))].map((b) => b.toString(16).padStart(2, "0")).join("");

const MAP: Record<Key, { to: (x: Any) => Any; from: (r: Any) => Any }> = {
  factories: { to: (x: Factory) => ({ name: x.name, country: x.country, address: x.address, contact: x.contact, roles: x.roles?.length ? x.roles : x.role ? x.role.split(/,|\band\b/i).map((s) => s.trim()).filter(Boolean) : [], share_name: !!x.shareName, facility_id: x.facilityId ?? "", archived: !!x.archived }),
    from: (r): Factory => ({ id: r.id, wsId: r.workspace_id, name: r.name, country: r.country, address: r.address, contact: r.contact, role: r.roles.join(", "), roles: r.roles, shareName: r.share_name, facilityId: un(r.facility_id), archived: r.archived }) },
  artisans: { to: (x: Artisan) => ({ person_kind: x.kind ?? "artisan", public_name: x.publicName, code: x.code, role: x.role, factory_id: nn(x.factoryId), story: x.story, years: x.years ?? null, expertise: x.expertise ?? "", photo_path: path(x.photo), video_path: path(x.video), consent_path: path(x.consentFile), consent: x.consent, visibility: x.visibility, id_card: !!x.idCard, archived: !!x.archived, archived_at: nn(x.archivedAt) }),
    from: (r): Artisan => ({ id: r.id, wsId: r.workspace_id, kind: r.person_kind, publicName: r.public_name, code: r.code, role: r.role, factoryId: r.factory_id ?? "", story: r.story, years: r.years ?? undefined, expertise: un(r.expertise), photo: mediaUrl(r.photo_path), video: mediaUrl(r.video_path), consentFile: priv(r.consent_path), consentBy: un(r.consent_by), consentAt: un(r.consent_at), consent: r.consent, visibility: r.visibility, idCard: r.id_card, idBy: un(r.id_by), idAt: un(r.id_at), archived: r.archived, archivedAt: un(r.archived_at) }) },
  materials: { to: (x: Material) => ({ name: x.name, type: x.type, origin: x.origin, composition: nn(x.composition), kind: nn(x.kind), kind_other: nn(x.kindOther), facts: x.facts ?? {}, care: nn(x.care), recycling: nn(x.recycling), repair: nn(x.repair), disassembly: nn(x.disassembly), share_supplier: !!x.shareSupplier, archived: !!x.archived, updated_at: x.updatedAt }),
    from: (r): Material => ({ id: r.id, wsId: r.workspace_id, name: r.name, type: r.type, origin: r.origin, composition: un(r.composition), kind: un(r.kind), kindOther: un(r.kind_other), facts: r.facts, care: un(r.care), recycling: un(r.recycling), repair: un(r.repair), disassembly: un(r.disassembly), shareSupplier: r.share_supplier, archived: r.archived, updatedAt: r.updated_at }) },
  evidence: { to: (x: Evidence) => ({ name: x.name, type: x.type, assurance: x.assurance, issuer: x.issuer, report_no: x.reportNo, valid_until: nn(x.validUntil), visibility: x.visibility ?? "internal", factory_ids: x.factoryIds ?? [], record_ids: x.recordIds ?? [], material_ids: x.materialIds ?? [], file_path: path(x.file), file_name: nn(x.fileName), reviewed_by: nn(x.reviewedBy), reviewed_role: nn(x.reviewedRole), reviewed_at: nn(x.reviewedAt), archived: !!x.archived, updated_at: x.updatedAt }),
    from: (r): Evidence => ({ id: r.id, wsId: r.workspace_id, name: r.name, type: r.type, assurance: r.assurance, issuer: r.issuer, reportNo: r.report_no, validUntil: r.valid_until ?? "", visibility: r.visibility, factoryIds: r.factory_ids, recordIds: r.record_ids, materialIds: r.material_ids, file: priv(r.file_path), fileName: un(r.file_name), reviewedBy: un(r.reviewed_by), reviewedRole: un(r.reviewed_role), reviewedAt: un(r.reviewed_at), archived: r.archived, updatedAt: r.updated_at }) },
  claims: { to: (x: Claim) => ({ statement: x.statement, product_ids: x.productIds, material_ids: x.materialIds ?? [], evidence_ids: x.evidenceIds, archived: !!x.archived, updated_at: x.updatedAt }),
    from: (r): Claim => ({ id: r.id, wsId: r.workspace_id, statement: r.statement, productIds: r.product_ids, materialIds: r.material_ids, evidenceIds: r.evidence_ids, archived: r.archived, updatedAt: r.updated_at }) },
  records: { to: (x: ProductRecord) => ({ kind: x.kind, name: x.name, category: x.category, code: x.code, gtin: nn(x.gtin), parent_id: nn(x.parentId), production_date: nn(x.productionDate), dimensions: x.dimensions, weight: x.weight, factory_id: nn(x.factoryId), material_ids: x.materialIds, artisan_ids: x.artisanIds, substances: x.substances, substances_note: x.substancesNote, care: x.care, recycling: x.recycling, repair: x.repair, disassembly: x.disassembly, quantity: x.quantity, batch_code: x.batchCode, notes: x.notes, image_path: path(x.image), archived: !!x.archived }),
    from: (r): ProductRecord => ({ id: r.id, wsId: r.workspace_id, kind: r.kind, name: r.name, category: r.category, code: r.code, gtin: un(r.gtin), parentId: un(r.parent_id), productionDate: r.production_date ?? "", dimensions: r.dimensions, weight: r.weight, factoryId: r.factory_id ?? "", materialIds: r.material_ids, artisanIds: r.artisan_ids, substances: r.substances, substancesNote: r.substances_note, care: r.care, recycling: r.recycling, repair: r.repair, disassembly: r.disassembly, quantity: r.quantity, batchCode: r.batch_code, notes: r.notes, image: mediaUrl(r.image_path), archived: r.archived, updatedAt: r.updated_at }) },
  suppliers: { to: (x: Supplier) => ({ name: x.name, email: x.email, contact_person: nn(x.contactPerson), country: x.country, lang: x.lang, supplies: x.supplies, factory_ids: x.factoryIds, notes: nn(x.notes), archived: !!x.archived }),
    from: (r): Supplier => ({ id: r.id, wsId: r.workspace_id, name: r.name, email: r.email, contactPerson: un(r.contact_person), country: r.country, lang: r.lang, supplies: r.supplies, factoryIds: r.factory_ids, notes: un(r.notes), archived: r.archived, createdAt: r.created_at }) },
  requests: { to: (x: SupplierRequest) => ({ supplier_id: nn(x.supplierId), token: x.token, supplier_name: x.supplierName, supplier_email: x.supplierEmail, lang: x.lang, message: nn(x.message), items: x.items, status: x.status, expires_at: x.expiresAt, decided_at: nn(x.decidedAt), decided_by_name: nn(x.decidedByName), return_note: nn(x.returnNote), last_reminder_at: nn(x.lastReminderAt), reminders: x.reminders ?? 0 }),
    from: (r): SupplierRequest => ({ id: r.id, wsId: r.workspace_id, supplierId: un(r.supplier_id), token: r.token ?? "", supplierName: r.supplier_name, supplierEmail: r.supplier_email, lang: r.lang, message: un(r.message), items: r.items, status: r.status, createdBy: r.created_by, createdByName: r.created_by_name, createdAt: r.created_at, expiresAt: r.expires_at, openedAt: un(r.opened_at), submittedAt: un(r.submitted_at), decidedAt: un(r.decided_at), decidedByName: un(r.decided_by_name), returnNote: un(r.return_note), lastReminderAt: un(r.last_reminder_at), reminders: r.reminders }) },
  approvals: { to: (x: Approval) => ({ status: x.status, decided_by: nn(x.decidedBy), decided_by_name: nn(x.decidedByName), decided_at: nn(x.decidedAt), decision_note: nn(x.decisionNote), reviewed: x.reviewed ?? [] }),
    from: (r): Approval => ({ id: r.id, wsId: r.workspace_id, recordId: r.record_id, hash: r.hash, requestedBy: r.requested_by, requestedByName: r.requested_by_name, requestedAt: r.created_at, note: un(r.note), status: r.status, decidedBy: un(r.decided_by), decidedByName: un(r.decided_by_name), decidedAt: un(r.decided_at), decisionNote: un(r.decision_note), reviewed: r.reviewed }) },
  packs: { to: (x: Pack) => ({ name: x.name, passports: x.passports, expires_at: x.expiresAt, file_path: path(x.file) }),
    from: (r): Pack => ({ id: r.id, wsId: r.workspace_id, name: r.name, passports: r.passports, createdBy: r.created_by_name, createdAt: r.created_at, expiresAt: r.expires_at, file: priv(r.file_path)! }) },
  audit: { to: (x: AuditEntry) => ({ actor: x.actor, action: x.action, detail: x.detail, support: !!x.support }),
    from: (r): AuditEntry => ({ id: String(r.id), wsId: r.workspace_id, actor: r.actor, action: r.action, detail: r.detail, at: r.at, support: r.support }) },
};
/** Extra columns that are set once, when the row is first made. */
const onInsert: Partial<Record<Key, (x: Any, uid: string) => Promise<Any> | Any>> = {
  requests: async (x: SupplierRequest, uid) => ({ created_by: uid, created_by_name: x.createdByName, token_hash: await sha(x.token) }),
  approvals: (x: Approval, uid) => ({ record_id: x.recordId, hash: x.hash, requested_by: uid, requested_by_name: x.requestedByName, note: nn(x.note) }),
  packs: (x: Pack, uid) => ({ created_by: uid, created_by_name: x.createdBy }), audit: (_x, uid) => ({ actor_id: uid }),
};

/* ---------- Status shown to the person ---------- */
export type SyncState = { state: "idle" | "saving" | "offline"; loaded: boolean };
let sync: SyncState = { state: "idle", loaded: false }; const subs = new Set<() => void>();
const setSync = (p: Partial<SyncState>) => { sync = { ...sync, ...p }; subs.forEach((f) => f()); };
export const syncStore = { subscribe: (f: () => void) => { subs.add(f); return () => { subs.delete(f); }; }, get: () => sync };

/* ---------- Reading ---------- */
let ws = "", uid = ""; let onServer = new Map<string, Any>(); const queue = new Map<string, { t: Key; id: string }>();
let host: { get: () => DB; set: (p: Partial<DB>) => void; toast: (m: string) => void } = null!;
export const connectStore = (h: typeof host) => { host = h; };
const must = <T,>(r: { data: T | null; error: { message: string } | null }): T => { if (r.error) throw new Error(r.error.message); return r.data as T; };
export const fromPassport = (r: Any): Passport => ({ id: r.id, wsId: r.workspace_id, recordId: r.record_id, status: r.status, views: r.views, revokedAt: un(r.revoked_at), revokeReason: un(r.revoke_reason), dismissedHash: un(r.dismissed_hash), dismissReason: un(r.dismiss_reason),
  versions: [...(r.passport_versions ?? [])].sort((a, b) => a.n - b.n).map((v) => ({ n: v.n, publishedAt: v.published_at, signerName: v.signer_name, signerRole: v.signer_role, declaration: v.declaration, snapshot: v.snapshot, approval: un(v.approval) })) });

export async function loadAll(workspace: string, user: string): Promise<void> {
  ws = workspace; uid = user; const c = sb();
  const rows = await Promise.all(ORDER.map((t) => { const q = c.from(TABLE[t]).select("*").eq("workspace_id", ws); return t === "audit" ? q.order("at", { ascending: false }).limit(500) : t === "factories" || t === "artisans" || t === "claims" ? q.order(t === "claims" ? "statement" : t === "artisans" ? "code" : "name") : q.order(t === "suppliers" || t === "requests" || t === "approvals" || t === "packs" ? "created_at" : "updated_at", { ascending: false }); }));
  const [pass, mem, w] = await Promise.all([c.from("passports").select("*, passport_versions(*)").eq("workspace_id", ws).order("created_at"), c.from("members").select("*").eq("workspace_id", ws), c.from("workspaces").select("*").eq("id", ws).single()]);
  const next: Any = {}; const seen = new Map<string, Any>();
  ORDER.forEach((t, i) => { next[t] = (must(rows[i] as Any) as Any[]).map(MAP[t].from); next[t].forEach((x: Any) => seen.set(`${t}:${x.id}`, x)); });
  next.passports = (must(pass as Any) as Any[]).map(fromPassport);
  next.users = (must(mem as Any) as Any[]).map((m) => ({ id: m.user_id, name: m.name, email: m.email, role: m.role, wsId: ws, disabled: m.disabled, lastSignIn: m.last_sign_in ?? "" }));
  const wr = must(w as Any) as Any; const me = host.get().users.find((u) => u.id === uid);
  next.users = next.users.map((u: Any) => (u.id === uid ? { ...me, ...u } : u)); if (me && !next.users.some((u: Any) => u.id === uid)) next.users.push(me);
  next.workspaces = [{ id: ws, name: wr.name, country: wr.country, address: wr.address, operatorId: un(wr.operator_id), state: wr.state, plan: un(wr.plan), trialEnds: wr.trial_ends, createdAt: wr.created_at, lastActive: new Date().toISOString(), customKinds: wr.custom_kinds, hiddenKinds: wr.hidden_kinds, requireApproval: wr.require_approval } as Workspace];
  onServer = seen; queue.clear(); host.set(next); setSync({ loaded: true, state: "idle" });
}
export function unload() { ws = ""; uid = ""; onServer = new Map(); queue.clear(); setSync({ loaded: false, state: "idle" }); }
/** Brings in what other people changed. Skipped while something here is still being saved. */
let last = 0;
export async function refreshIfQuiet() { if (!ws || !sync.loaded || queue.size || running || Date.now() - last < 15000) return; last = Date.now(); try { await loadAll(ws, uid); } catch { /* next time */ } }

/* ---------- Writing ---------- */
/** Called after every change in the store. Rows that are new or different are queued. */
export function track(db: DB) {
  if (!cloud || !ws || !sync.loaded) return;
  for (const t of ORDER) for (const x of (db[t] ?? []) as Any[]) if (x.wsId === ws && onServer.get(`${t}:${x.id}`) !== x) queue.set(`${t}:${x.id}`, { t, id: x.id });
  if (queue.size) void flush();
}
const EXT: Record<string, string> = { "application/pdf": "pdf", "image/png": "png", "image/jpeg": "jpg", "image/webp": "webp", "video/mp4": "mp4", "video/webm": "webm", "video/quicktime": "mov", "application/msword": "doc", "application/vnd.openxmlformats-officedocument.wordprocessingml.document": "docx" };
async function toBlob(data: string): Promise<{ blob: Blob; type: string; name: string }> {
  const type = /^data:([^;,]+)/.exec(data)?.[1] ?? "application/octet-stream"; const nm = /^data:[^;,]+;name=([^;,]+);/.exec(data)?.[1]; const base = (nm ? decodeURIComponent(nm) : "file").replace(/\.[^.]*$/, "").replace(/[^\p{L}\p{N} _-]+/gu, " ").trim().slice(0, 60) || "file";
  if (type === "image/svg+xml") { // drawings become a normal picture, because an SVG can carry code
    const img = new Image(); await new Promise((ok, no) => { img.onload = ok; img.onerror = no; img.src = data; }); const cv = document.createElement("canvas"); cv.width = img.width || 800; cv.height = img.height || 600; cv.getContext("2d")!.drawImage(img, 0, 0, cv.width, cv.height);
    return { blob: await new Promise((ok) => cv.toBlob((b) => ok(b!), "image/png")), type: "image/png", name: `${base}.png` };
  }
  const raw = await (await fetch(data.replace(/;name=[^;,]+/, ""))).arrayBuffer(); return { blob: new Blob([raw], { type }), type, name: `${base}.${EXT[type] ?? "bin"}` };
}
const plainName = (n: string) => n.normalize("NFKD").replace(/[^\w .-]+/g, "").trim() || "file";
let running: Promise<void> | null = null; let timer: ReturnType<typeof setTimeout> | undefined;
class Refused extends Error {}
const check = (e: { message: string; code?: string } | null) => { if (!e) return; if (!e.code && /fetch|network|load failed/i.test(e.message)) throw new Error(e.message); throw new Refused(e.message); };
const friendly = (m: string) => (/records_code_unique/.test(m) ? "That product code is already used." : /records_gtin_unique/.test(m) ? "Another product already uses this GTIN." : /suppliers_email_unique/.test(m) ? "A supplier with that email already exists." : /row-level security|permission denied/i.test(m) ? "You are not allowed to make that change." : /exceeded|too large|maximum allowed size/i.test(m) ? "That file is too large." : m);

async function push(t: Key, id: string) {
  const k = `${t}:${id}`; let x = ((host.get()[t] ?? []) as Any[]).find((r) => r.id === id); if (!x) return; const before = onServer.get(k); const c = sb(); const gone: [string, string][] = [];
  for (const [field, bucket] of FILES[t] ?? []) {
    const v = x[field] as string | undefined; const old = before?.[field] as string | undefined;
    if (old && old !== v && !old.startsWith("data:")) gone.push([bucket, path(old)!]);
    if (!v?.startsWith("data:")) continue;
    const { blob, type, name } = await toBlob(v); const p = `${ws}/${t}/${crypto.randomUUID()}/${plainName(name)}`;
    const up = await c.storage.from(bucket).upload(p, blob, { contentType: type }); if (up.error) check({ message: up.error.message, code: /fetch/i.test(up.error.message) ? undefined : "storage" });
    const ref = bucket === "public-media" ? mediaUrl(p)! : `private:${p}`;
    host.set({ [t]: (host.get()[t] as Any[]).map((r) => (r.id === id && r[field] === v ? { ...r, [field]: ref } : r)) } as Partial<DB>);
    x = (host.get()[t] as Any[]).find((r) => r.id === id);
  }
  const row = MAP[t].to(x);
  if (before) { if (t === "audit" || t === "packs") return void onServer.set(k, x); const r = await c.from(TABLE[t]).update(row).eq("id", id).select("id"); check(r.error); if (!r.data?.length && t !== "approvals") throw new Refused("row-level security"); }
  else {
    const extra = await onInsert[t]?.(x, uid); const full = { ...row, ...(extra ?? {}), workspace_id: ws, ...(t === "audit" ? {} : { id }) };
    check((await (t === "audit" ? c.from(TABLE[t]).insert(full) : c.from(TABLE[t]).insert(full).select("id"))).error);
  }
  onServer.set(k, x);
  for (const [bucket, p] of gone) void c.storage.from(bucket).remove([p]);
}
export function flush(): Promise<void> {
  if (running) return running; clearTimeout(timer);
  running = (async () => {
    setSync({ state: "saving" }); let refused = "";
    try {
      while (queue.size) {
        const next = [...queue.entries()].sort((a, b) => ORDER.indexOf(a[1].t) - ORDER.indexOf(b[1].t))[0]; const [k, { t, id }] = next; queue.delete(k);
        try { await push(t, id); } catch (e) { if (e instanceof Refused) refused = refused || friendly(e.message); else { queue.set(k, { t, id }); throw e; } }
      }
      if (refused) { await loadAll(ws, uid); host.toast(refused); }
      setSync({ state: "idle" });
    } catch { setSync({ state: "offline" }); timer = setTimeout(() => { running = null; void flush(); }, 5000); } finally { running = null; }
  })();
  return running;
}
/** Waits until everything on screen is in the database. False when it could not be saved. */
export async function settled(): Promise<boolean> { for (let i = 0; i < 20 && (queue.size || running); i++) await flush(); return queue.size === 0 && sync.state !== "offline"; }
if (typeof window !== "undefined") { window.addEventListener("beforeunload", (e) => { if (queue.size || running) e.preventDefault(); }); window.addEventListener("focus", () => void refreshIfQuiet()); window.addEventListener("online", () => { if (queue.size) void flush(); }); }

/* ---------- Things only the server may do ---------- */
export async function call(fn: string, args: Record<string, unknown>): Promise<{ data?: Any; error?: string }> { const { data, error } = await sb().rpc(fn, args); return error ? { error: friendly(error.message) } : { data }; }
export const reload = () => loadAll(ws, uid);
export async function updateRow(table: string, match: Record<string, string>, row: Record<string, unknown> | null): Promise<string | null> { const q = row ? sb().from(table).update(row) : sb().from(table).delete(); const { data, error } = await q.match(match).select(); return error ? friendly(error.message) : !data?.length ? "You are not allowed to make that change." : null; }
export async function insertRow(table: string, row: Record<string, unknown>): Promise<string | null> { const { error } = await sb().from(table).insert({ ...row, workspace_id: ws }); return error ? friendly(error.message) : null; }

/** Opens a file. Private ones get a link that works for one minute. */
export async function openFile(v?: string, name?: string) {
  if (!v) return; let href = v;
  if (isPrivate(v)) { const { data, error } = await sb().storage.from("private-files").createSignedUrl(v.slice(8), 60, { download: name || nameFromPath(v) }); if (error || !data) return host.toast("Could not open that file. Try again."); href = data.signedUrl; }
  const a = document.createElement("a"); a.href = href; a.download = name || (v.startsWith("data:") ? "" : nameFromPath(v)); a.rel = "noopener"; a.click();
}
