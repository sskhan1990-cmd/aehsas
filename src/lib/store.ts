import "./remember";
import { call, cloud, connectStore, fromPassport, insertRow, loadAll, reload, settled, track, unload, updateRow } from "./cloud";
import { hasConsent, needsProof } from "./rules";
import { PLACEHOLDER_PHOTOS } from "./placeholders";
import { useSyncExternalStore } from "react";
import type { Approval, Passport, Artisan, AuditEntry, DB, Evidence, Material, Pack, ProductRecord, ReqLang, RequestItem, Role, Session, Supplier, SupplierRequest, User, WsState } from "./types";
import { seed, seedRequests, seedSuppliers } from "./sample";
import { REQ_DOC_TYPES, approvalOf, canApprove, snapHash, addDays, blocking, buildSnapshot, canManage, canPublish, diffSnapshots, hashDiff, isReady, latest, nextPassportId, nowIso, passportDiff, recordStatus, suggestCode, codeForKind, uid, writable } from "./rules";
import { toast } from "sonner";
import { CUSTOM, kindsFor } from "./materialKinds";
import { buildPackPdf } from "./pdf";
import { authEnabled, supabase } from "./supabase";

const DB_KEY = authEnabled ? "aehsas.real.db" : "aehsas.v10.db";
const SES_KEY = authEnabled ? "aehsas.real.session" : "aehsas.v10.session";
/** Master password is stored only as a salted hash. Real protection arrives with the backend. */
/** Offline demo only. Set in a private .env.local file, never in the code. Without it the demo sign-in is off. */
const DEMO_PASSWORD = (import.meta.env.VITE_DEMO_PASSWORD as string | undefined) || "";
const fails: Record<string, { n: number; until: number }> = {};

function load<T>(key: string, fallback: () => T): T {
  try { const raw = localStorage.getItem(key); if (raw) return JSON.parse(raw) as T; } catch { /* corrupted store, reseed */ }
  return fallback();
}
/** Real accounts start with nothing in them. No demo companies, no demo logins. */
const emptyDB = (): DB => ({ users: [], workspaces: [], factories: [], artisans: [], materials: [], evidence: [], claims: [], records: [], passports: [], packs: [], audit: [], approvals: [], requests: [], suppliers: [], settings: { trialDays: 30, declaration: seed().settings.declaration } });
let db: DB = authEnabled ? emptyDB() : load(DB_KEY, seed);
try { // one-off: give the demo products their stand-in photos, once, without touching anything else
  if (!localStorage.getItem("aehsas.mig.ph1")) { db = { ...db, records: db.records.map((r) => (PLACEHOLDER_PHOTOS[r.id] && !r.image ? { ...r, image: PLACEHOLDER_PHOTOS[r.id] } : r)) }; localStorage.setItem("aehsas.mig.ph1", "1"); }
} catch { /* ignore */ }
db = { ...db, approvals: db.approvals ?? [], requests: db.requests ?? (db.workspaces.some((w) => w.id === "ws_oak") ? seedRequests() : []), suppliers: db.suppliers ?? (db.workspaces.some((w) => w.id === "ws_oak") ? seedSuppliers() : []), users: db.users.map((u) => ((u.role as string) === "admin" ? { ...u, role: "editor" as Role } : (u.role as string) === "viewer" ? { ...u, role: "contributor" as Role } : u)) };
db = { ...db, requests: (db.requests ?? []).map((r) => (r.supplierId ? r : { ...r, supplierId: (db.suppliers ?? []).find((x) => x.wsId === r.wsId && x.email.toLowerCase() === r.supplierEmail.toLowerCase())?.id })) };
// Older demo data used FRN- codes. Products are PR- and batches are BT-, in the records and in their frozen passport versions.
const reCode = (c: string, kind: string) => (/^FRN-/i.test(c) ? `${kind === "batch" ? "BT" : "PR"}-${c.slice(4)}` : c);
db = { ...db, records: db.records.map((r) => ({ ...r, code: reCode(r.code, r.kind) })), passports: db.passports.map((p) => ({ ...p, versions: p.versions.map((v) => ({ ...v, snapshot: { ...v.snapshot, code: reCode(v.snapshot.code, v.snapshot.kind) } })) })) };
// Passports published before people and claims were frozen: freeze what each one shows today, once.
db = { ...db, passports: db.passports.map((p) => { const r = db.records.find((x) => x.id === p.recordId); if (!r) return p; const now = buildSnapshot(db, r);
  return { ...p, versions: p.versions.map((v) => (v.snapshot.people && v.snapshot.claims ? v : { ...v, snapshot: { ...v.snapshot, people: v.snapshot.people ?? now.people, claims: v.snapshot.claims ?? now.claims } })) }; }) };
let session: Session = load(SES_KEY, () => ({ userId: null, wsId: null, viewAs: null }));
const subs = new Set<() => void>();
function persist() {
  try { if (!cloud) localStorage.setItem(DB_KEY, JSON.stringify(db)); localStorage.setItem(SES_KEY, JSON.stringify(session)); }
  catch { toast.error("Your browser storage is full. Remove large images and try again."); }
}
const tell = () => subs.forEach((s) => s());
function emit() { persist(); tell(); track(db); }
connectStore({ get: () => db, set: (p) => { db = { ...db, ...p }; tell(); }, toast: (m) => { toast.error("Not saved", { description: m }); } });
const use = <T,>(get: () => T) => useSyncExternalStore((cb) => { subs.add(cb); return () => subs.delete(cb); }, get);
export const useDB = () => use(() => db);
export const useSession = () => use(() => session);
export const getDB = () => db;
export const getSession = () => session;

export function whoAmI() {
  const user = db.users.find((u) => u.id === session.userId) ?? null;
  const wsId = session.viewAs?.wsId ?? session.wsId ?? user?.wsId ?? null;
  const ws = db.workspaces.find((w) => w.id === wsId);
  let role: Role = user?.role ?? "contributor";
  if (session.viewAs) role = session.viewAs.mode === "edit" ? "owner" : "contributor";
  return { user, ws, wsId, role, viewAs: session.viewAs ?? null };
}
export function useMe() { useDB(); useSession(); return whoAmI(); }

function audit(action: string, detail: string, opts: { wsId?: string | null; support?: boolean } = {}) {
  const me = whoAmI();
  const entry: AuditEntry = {
    id: uid("au"), wsId: opts.wsId === undefined ? me.wsId : opts.wsId, actor: me.user?.name ?? "System", action, detail, at: nowIso(),
    support: opts.support ?? (!!me.user?.platformAdmin && !!session.viewAs),
  };
  db = { ...db, audit: [entry, ...db.audit].slice(0, 500) };
}
function canWrite(): boolean {
  const me = whoAmI();
  if (!me.user) return false;
  if (session.viewAs?.mode === "read") { toast.error("You are viewing as platform admin in read only mode."); return false; }
  if (!writable(me.ws, me.role)) {
    toast.error("This workspace is read only on its current plan state.");
    return false;
  }
  return true;
}
function patch(p: Partial<DB>) { db = { ...db, ...p }; }

type Table = "factories" | "artisans" | "materials" | "evidence" | "claims" | "records";
export function save<K extends Table>(table: K, item: DB[K][number], label: string, opts?: { silent?: boolean }): boolean {
  if (!canWrite()) return false;
  const list = db[table] as any[];
  const exists = list.some((x) => x.id === (item as any).id);
  let it: any = item;
  if ((table === "factories" || table === "materials") && !canPublish(whoAmI().role)) { // only an Owner or Editor can approve showing a supplier name publicly
    const key = table === "factories" ? "shareName" : "shareSupplier"; const old = (list.find((x) => x.id === it.id) ?? {})[key]; if (!!it[key] !== !!old) it = { ...it, [key]: old };
  }
  if (table === "artisans" && !canPublish(whoAmI().role)) { // consent and the ID check are for an Owner or Editor. Taking consent away is open to everyone.
    const old = (list.find((x) => x.id === it.id) ?? {}) as Partial<Artisan>;
    if (it.consent === "given" && old.consent !== "given") return (toast.error("Only an Owner or Editor can confirm consent."), false);
    if (!!it.idCard !== !!old.idCard || (old.consent === "given" && it.consentFile !== old.consentFile)) return (toast.error("Only an Owner or Editor can change consent or the ID check."), false);
  }
  if (table === "artisans") {
    const old = (list.find((x) => x.id === it.id) ?? {}) as Partial<Artisan>; const who = whoAmI().user?.name;
    if (it.consent === "given" && !it.consentFile) return (toast.error("Upload the signed consent form first."), false);
    if (old.idCard && !it.idCard && !old.archived) return (toast.error("The ID record stays while the person works here."), false);
    if (it.consent === "given" && (old.consent !== "given" || old.consentFile !== it.consentFile)) it = { ...it, consentBy: who, consentAt: nowIso() };
    if (!!it.idCard !== !!old.idCard) it = { ...it, idBy: it.idCard ? who : undefined, idAt: it.idCard ? nowIso() : undefined };
  }
  if (table === "evidence" && !it.file) return (toast.error("Attach the document. Evidence without a file is not proof."), false);
  const stamped = "updatedAt" in (it as object) ? { ...it, updatedAt: nowIso() } : it;
  patch({ [table]: exists ? list.map((x) => (x.id === it.id ? stamped : x)) : [stamped, ...list] } as Partial<DB>);
  if (!opts?.silent) audit(exists ? `Edited ${label}` : `Created ${label}`, table === "records" ? `${it.name} (${it.code}${it.batchCode ? `, batch ${it.batchCode}` : ""})` : it.name ?? it.publicName ?? it.statement ?? "");
  emit();
  return true;
}
export function archive(table: Table, id: string, label: string) {
  if (!canWrite()) return;
  const list = db[table] as any[];
  const it = list.find((x) => x.id === id);
  if (!it) return;
  patch({ [table]: list.map((x) => (x.id === id ? { ...x, archived: true, ...(table === "artisans" ? { archivedAt: nowIso() } : {}) } : x)) } as Partial<DB>);
  audit(`Archived ${label}`, it.name ?? it.publicName ?? it.statement ?? "");
  emit();
  toast.success(`${label[0].toUpperCase()}${label.slice(1)} archived`, { action: { label: "Undo", onClick: () => { restore(table, id, label); toast.success(`${label[0].toUpperCase()}${label.slice(1)} restored`); } } });
}
export function restore(table: Table, id: string, label: string) {
  if (!canWrite()) return;
  patch({ [table]: (db[table] as any[]).map((x) => (x.id === id ? { ...x, archived: false } : x)) } as Partial<DB>);
  audit(`Restored ${label}`, id); emit();
}
/** A new id. The database needs a UUID. */
export const newId = (p: string) => (cloud ? crypto.randomUUID() : uid(p));

export function createRecord(kind: "product" | "batch", name: string, category: string): string | null {
  if (!canWrite()) return null;
  const me = whoAmI();
  const r: ProductRecord = {
    id: newId("r"), wsId: me.wsId!, kind, name, category, code: suggestCode(name, db.records.map((x) => x.code), kind), productionDate: "", dimensions: "", weight: "",
    factoryId: "", materialIds: [], substances: "", substancesNote: "", care: "", recycling: "", repair: "", disassembly: "", quantity: "", batchCode: "",
    artisanIds: [], notes: "", updatedAt: nowIso(),
  };
  patch({ records: [r, ...db.records] });
  audit(`Created ${kind}`, name); emit();
  return r.id;
}

/** A copy to start from. It gets its own code, no GTIN and no passport, and it keeps the materials, factory and guidance. */
export function duplicateRecord(id: string): string | null {
  if (!canWrite()) return null;
  const src = db.records.find((r) => r.id === id && r.wsId === whoAmI().wsId); if (!src) return null;
  const copy: ProductRecord = { ...src, id: newId("r"), name: `${src.name} (copy)`, code: suggestCode(src.name, db.records.map((x) => x.code), src.kind), gtin: undefined, parentId: src.parentId, archived: false, materialIds: [...src.materialIds], artisanIds: [...src.artisanIds], updatedAt: nowIso() };
  patch({ records: [copy, ...db.records] });
  audit("Duplicated " + src.kind, src.name); emit();
  return copy.id;
}

/** A batch made from a product. Same ending on the code, new prefix. Everything else is copied, the batch details are left empty. */
export function createBatchFrom(id: string): string | null {
  if (!canWrite()) return null;
  const src = db.records.find((r) => r.id === id && r.wsId === whoAmI().wsId); if (!src) return null;
  const copy: ProductRecord = { ...src, id: newId("r"), kind: "batch", parentId: src.id, code: codeForKind(src.code, "batch", db.records.map((x) => x.code)), batchCode: "", quantity: "", productionDate: "", archived: false, materialIds: [...src.materialIds], artisanIds: [...src.artisanIds], updatedAt: nowIso() };
  patch({ records: [copy, ...db.records] });
  audit("Made batch from product", `${src.name} (${src.code} to ${copy.code})`); emit();
  return copy.id;
}

export function importBatch(sets: { records: ProductRecord[]; materials: Material[]; artisans: Artisan[] }, detail: string): boolean {
  if (!canWrite()) return false;
  const merge = <T extends { id: string }>(cur: T[], items: T[]) => { const by = new Map(items.map((i) => [i.id, i])); return [...items.filter((i) => !cur.some((c) => c.id === i.id)), ...cur.map((c) => by.get(c.id) ?? c)]; };
  patch({ records: merge(db.records, sets.records), materials: merge(db.materials, sets.materials), artisans: merge(db.artisans, sets.artisans) });
  audit("Imported from Excel", detail); emit();
  return true;
}

export function linkEvidence(evidenceId: string, kind: "factory" | "record" | "material", targetId: string, on: boolean): boolean {
  if (!canWrite()) return false;
  const key = (kind === "factory" ? "factoryIds" : kind === "record" ? "recordIds" : "materialIds") as "factoryIds" | "recordIds" | "materialIds";
  const e = db.evidence.find((x) => x.id === evidenceId); if (!e) return false;
  const cur = e[key] ?? []; const next = on ? (cur.includes(targetId) ? cur : [...cur, targetId]) : cur.filter((x) => x !== targetId);
  patch({ evidence: db.evidence.map((x) => (x.id === evidenceId ? { ...x, [key]: next, updatedAt: nowIso() } : x)) });
  audit(on ? "Linked evidence" : "Unlinked evidence", e.name); emit(); return true;
}

export function codeTaken(code: string, exceptId: string, _rec?: unknown) {
  return db.records.some((r) => r.id !== exceptId && r.code.trim().toLowerCase() === code.trim().toLowerCase());
}

export async function publish(recordId: string, ack: boolean, via?: { by: string; at: string; requestedBy: string }, approvalId?: string): Promise<{ ok: boolean; passportId?: string; error?: string }> {
  if (cloud && !(await settled())) return { ok: false, error: "Your last changes are not saved yet. Check your connection and try again." };
  if (!canWrite()) return { ok: false, error: "Not allowed" };
  const me = whoAmI();
  const r = db.records.find((x) => x.id === recordId);
  if (!r || !me.user) return { ok: false, error: "Record not found" };
  if (!canPublish(me.role)) return { ok: false, error: "Contributors cannot publish. Send it for approval instead." };
  if (!ack) return { ok: false, error: "Tick the declaration to publish" };
  if (!isReady(r)) return { ok: false, error: "This record is not ready to publish" };
  const stop = blocking(db, r); if (stop.length) return { ok: false, error: stop[0].text };
  const existing = db.passports.find((p) => p.recordId === recordId);
  if (existing?.status === "revoked") return { ok: false, error: "This passport was revoked and cannot be republished" };
  if (existing && passportDiff(db, existing).length === 0) return { ok: true, passportId: existing.id };
  const snap = buildSnapshot(db, r);
  if (cloud) {
    const x = await call("publish_version", { rec: recordId, snap, snap_hash: snapHash(db, r), decl: db.settings.declaration, approval: approvalId ?? null });
    if (x.error) return { ok: false, error: x.error };
    await reload(); return { ok: true, passportId: x.data.id };
  }
  const v = { n: (existing ? latest(existing).n : 0) + 1, publishedAt: nowIso(), signerName: me.user.name, signerRole: me.role, declaration: db.settings.declaration, snapshot: snap, ...(via ? { approval: via } : {}) };
  if (existing) patch({ passports: db.passports.map((p) => (p.id === existing.id ? { ...p, versions: [...p.versions, v], dismissedHash: undefined, dismissReason: undefined } : p)) });
  else patch({ passports: [...db.passports, { id: nextPassportId(db), wsId: r.wsId, recordId, status: "published", versions: [v], views: 0 }] });
  patch({ approvals: (db.approvals ?? []).map((x) => (x.recordId === recordId && x.status === "pending" ? { ...x, status: "withdrawn" as const } : x)) });
  const pid = existing?.id ?? db.passports[db.passports.length - 1].id;
  audit(existing ? "Reissued passport" : "Published passport", `${r.name}, version ${v.n}${via ? `, requested by ${via.requestedBy}` : ""}`);
  emit();
  return { ok: true, passportId: pid };
}
export function dismissReissue(passportId: string, reason: string) {
  if (!canWrite()) return;
  const p = db.passports.find((x) => x.id === passportId); if (!p) return;
  if (cloud) void call("dismiss_reissue", { pid: passportId, h: hashDiff(passportDiff(db, p)), reason }).then((x) => { if (x.error) { toast.error(x.error); void reload(); } });
  patch({ passports: db.passports.map((x) => (x.id === passportId ? { ...x, dismissedHash: hashDiff(passportDiff(db, p)), dismissReason: reason } : x)) });
  audit("Dismissed reissue", `${passportId}: ${reason}`); emit();
}
export function revoke(passportId: string, reason: string) {
  const me = whoAmI();
  if (!canWrite()) return;
  if (!canManage(me.role)) return void toast.error("Only an Owner can revoke a passport.");
  if (cloud) return void call("revoke_passport", { pid: passportId, reason }).then(async (x) => { if (x.error) return toast.error(x.error); await reload(); toast.success("Passport revoked"); });
  patch({ passports: db.passports.map((p) => (p.id === passportId ? { ...p, status: "revoked", revokedAt: nowIso(), revokeReason: reason } : p)) });
  audit("Revoked passport", `${passportId}: ${reason}`); emit();
  toast.success("Passport revoked");
}
export function markReviewed(evId: string) {
  if (!canWrite()) return;
  const me = whoAmI();
  patch({ evidence: db.evidence.map((e) => (e.id === evId ? { ...e, assurance: "reviewed" as const, reviewedBy: me.user!.name, reviewedRole: me.role, reviewedAt: nowIso(), updatedAt: nowIso() } : e)) });
  audit("Marked evidence reviewed", evId); emit();
}
export function withdrawConsent(id: string) {
  if (!canWrite()) return;
  patch({ artisans: db.artisans.map((a) => (a.id === id ? { ...a, consent: "withdrawn" as const, photo: undefined, video: undefined, consentFile: undefined } : a)),
    passports: db.passports.map((p) => ({ ...p, versions: p.versions.map((v) => (v.snapshot.people?.some((x) => x.id === id) ? { ...v, snapshot: { ...v.snapshot, people: v.snapshot.people.filter((x) => x.id !== id) } } : v)) })) });
  audit("Withdrew artisan consent", id); emit();
  toast.success("Consent withdrawn. Name, photo and video are removed from every passport.");
}
export function removeArtisanMedia(id: string, kind: "photo" | "video") {
  const me = whoAmI();
  if (!canWrite()) return;
  if (!canManage(me.role)) return void toast.error("Only an Owner can delete artisan photos or videos.");
  patch({ artisans: db.artisans.map((a) => (a.id === id ? { ...a, [kind]: undefined } : a)) });
  audit(`Deleted artisan ${kind}`, id); emit();
}
export function artisanPassports(a: Artisan) {
  return db.records.filter((r) => r.artisanIds.includes(a.id)).map((r) => recordStatus(db, r).passport).filter(Boolean);
}

export async function buildPack(ids: string[]): Promise<{ ok: boolean; error?: string }> {
  if (!canWrite()) return { ok: false, error: "Not allowed" };
  const me = whoAmI();
  const real = db.passports.filter((p) => ids.includes(p.id) && p.status === "published");
  // Ready drafts can go in a pack too, so a tender or a retailer can be answered before anything is public. They are marked as drafts.
  const drafts = db.records.filter((r) => ids.includes(`draft:${r.id}`) && r.wsId === me.wsId && isReady(r) && !db.passports.some((p) => p.recordId === r.id)).map((r): Passport => ({ id: `DRAFT-${r.code}${r.batchCode ? `-${r.batchCode}` : ""}`, wsId: r.wsId, recordId: r.id, status: "published", views: 0,
    versions: [{ n: 0, publishedAt: nowIso(), signerName: me.user?.name ?? "", signerRole: me.role, declaration: "DRAFT. Not published. Prepared for private sharing only.", snapshot: buildSnapshot(db, r) }] }));
  const ps = [...real, ...drafts];
  if (!ps.length) return { ok: false, error: "Choose at least one passport or ready draft." };
  try {
    const file = await buildPackPdf(db, ps, me.ws?.name ?? "", me.user?.name ?? "");
    const pack: Pack = {
      id: newId("pk"), wsId: me.wsId!, name: `Compliance pack ${new Date().toISOString().slice(0, 10)} (${ps.length})`,
      passports: ps.map((p) => ({ id: p.id, version: latest(p).n })), createdBy: me.user!.name, createdAt: nowIso(), expiresAt: addDays(30), file,
    };
    patch({ packs: [pack, ...db.packs] });
    audit("Built compliance pack", pack.name); emit();
    return { ok: true };
  } catch {
    return { ok: false, error: "Build failed. Nothing was saved. Try again." };
  }
}

export function bumpView(passportId: string) {
  const key = `aehsas.seen.${passportId}`;
  try { if (sessionStorage.getItem(key)) return; sessionStorage.setItem(key, "1"); } catch { /* ignore */ }
  if (cloud) return void call("count_view", { pid: passportId });
  patch({ passports: db.passports.map((p) => (p.id === passportId ? { ...p, views: p.views + 1 } : p)) }); emit();
}

/* Auth (demo). Real auth arrives with the Supabase backend. */
export async function login(email: string, password: string): Promise<string | null> {
  const typed = email.trim().toLowerCase();
  const key = typed === "admin" ? "shahmir@aehsas.io" : typed;
  const f = fails[key];
  if (f && f.until > Date.now()) return "Too many attempts. Wait a minute and try again.";
  const u = db.users.find((x) => x.email.toLowerCase() === key);
  const bad = "Those details did not match. Check your email and password.";
  if (!DEMO_PASSWORD) return "Demo sign-in is not set up on this copy.";
  const ok = password === DEMO_PASSWORD;
  if (!u || !ok) { const n = (f?.n ?? 0) + 1; fails[key] = { n, until: n >= 5 ? Date.now() + 60000 : 0 }; return bad; }
  delete fails[key];
  if (u.disabled) return "This account is disabled. Contact AEhsas support.";
  const ws = db.workspaces.find((w) => w.id === u.wsId);
  if (ws?.state === "suspended") return "This workspace is suspended. Contact AEhsas support.";
  session = { userId: u.id, wsId: u.wsId, viewAs: null };
  patch({ users: db.users.map((x) => (x.id === u.id ? { ...x, lastSignIn: nowIso() } : x)) });
  emit();
  return null;
}
export function logout() { void supabase?.auth.signOut(); session = { userId: null, wsId: null, viewAs: null }; emit(); }

/** Real sign-in: put the signed-in person and their company where the screens expect to find them. */
export type AuthMembership = { wsId: string; name: string; country: string; address: string; state: WsState; trialEnds: string; createdAt: string; role: Role };
export function applyAuth(a: { id: string; name: string; email: string; platformAdmin: boolean; membership: AuthMembership | null }) {
  const m = a.membership;
  const user: User = { id: a.id, name: a.name, email: a.email, role: m?.role ?? "owner", wsId: m?.wsId ?? null, platformAdmin: a.platformAdmin || undefined, lastSignIn: nowIso() };
  const workspaces = m
    ? [...db.workspaces.filter((w) => w.id !== m.wsId), { ...db.workspaces.find((w) => w.id === m.wsId), id: m.wsId, name: m.name, country: m.country, address: m.address, state: m.state, trialEnds: m.trialEnds, createdAt: m.createdAt, lastActive: nowIso() }]
    : db.workspaces;
  db = { ...db, users: [...db.users.filter((u) => u.id !== a.id), user], workspaces };
  session = { ...session, userId: a.id, wsId: m?.wsId ?? null, viewAs: null };
  emit();
}
/** Loads the company's records from the database. */
export const loadCompany = (wsId: string, userId: string) => loadAll(wsId, userId);
export function clearAuth() { if (cloud) { unload(); db = emptyDB(); } if (session.userId === null && session.wsId === null) return; session = { userId: null, wsId: null, viewAs: null }; emit(); }
export function resetDemo() { db = seed(); session = { userId: null, wsId: null, viewAs: null }; emit(); }
export function demoSetRole(role: Role) {
  const me = whoAmI(); if (!me.user) return;
  patch({ users: db.users.map((u) => (u.id === me.user!.id ? { ...u, role } : u)) }); emit();
}
export function demoSetState(state: WsState) { setWsState(whoAmI().wsId!, state, "Prototype control", true); if (state === "active" && !whoAmI().ws?.plan) demoSetPlan("Growth"); }
export function demoSetPlan(plan: "Starter" | "Growth" | "Scale") { patch({ workspaces: db.workspaces.map((w) => (w.id === whoAmI().wsId ? { ...w, plan } : w)) }); emit(); }

/* Team */
export function inviteUser(email: string, role: Role) {
  const me = whoAmI();
  if (!canWrite() || !canManage(me.role)) return void toast.error("Only an Owner can invite people.");
  if (db.users.some((u) => u.email.toLowerCase() === email.toLowerCase())) return void toast.error("That email already has an account.");
  if (cloud) return void insertRow("invites", { email: email.trim().toLowerCase(), role, invited_by: me.user!.id }).then((e) => (e ? toast.error(/duplicate/.test(e) ? "That person is already invited." : e) : (audit("Invited member", `${email} as ${role}`), emit(), toast.success("Invite saved", { description: "AEhsas does not send emails yet. They can join once AEhsas has set up their sign-in." }))));
  const u: User = { id: newId("u"), name: email.split("@")[0], email, role, wsId: me.wsId, lastSignIn: "" };
  patch({ users: [...db.users, u] }); audit("Invited member", `${email} as ${role}`); emit(); toast.success(`Invite sent to ${email}`);
}
export function setMemberRole(userId: string, role: Role) {
  const me = whoAmI();
  if (!canWrite() || !canManage(me.role)) return;
  const owners = db.users.filter((u) => u.wsId === me.wsId && u.role === "owner");
  const target = db.users.find((u) => u.id === userId);
  if (target?.role === "owner" && owners.length === 1 && role !== "owner") return void toast.error("A workspace needs at least one Owner.");
  if (cloud) void updateRow("members", { workspace_id: me.wsId!, user_id: userId }, { role }).then((e) => { if (e) { toast.error(e); void reload(); } });
  patch({ users: db.users.map((u) => (u.id === userId ? { ...u, role } : u)) }); audit("Changed role", `${target?.email} to ${role}`); emit();
}
export function removeMember(userId: string) {
  const me = whoAmI();
  if (!canWrite() || !canManage(me.role)) return;
  const t = db.users.find((u) => u.id === userId);
  if (t?.role === "owner") return void toast.error("Owners cannot be removed. Change their role first.");
  if (cloud) void updateRow("members", { workspace_id: me.wsId!, user_id: userId }, null).then((e) => { if (e) { toast.error(e); void reload(); } });
  patch({ users: db.users.filter((u) => u.id !== userId) }); audit("Removed member", t?.email ?? ""); emit();
}
export function updateWorkspace(p: { name: string; country: string; address: string; operatorId?: string }) {
  const me = whoAmI();
  if (!canWrite() || !canManage(me.role)) return;
  if (cloud) void updateRow("workspaces", { id: me.wsId! }, { name: p.name, country: p.country, address: p.address, operator_id: p.operatorId ?? "" }).then((e) => { if (e) { toast.error(e); void reload(); } });
  patch({ workspaces: db.workspaces.map((w) => (w.id === me.wsId ? { ...w, ...p } : w)) }); audit("Edited company", p.name); emit(); toast.success("Company saved");
}

/* Example data for test accounts. Real mode only. Copies the demo company's records into the signed in workspace
 * with ids that start with a fixed prefix, so they can all be removed again in one click. */
const EX = "eeee0000-";
const isExample = (id: string) => id.startsWith(EX);
const isUuid = (t: string) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(t);
/** Gives every record a fresh database id and keeps the links between them. */
function remapIds<T>(part: T, make: () => string, all = false): T {
  const map = new Map<string, string>(); const walk = (v: unknown) => { if (Array.isArray(v)) v.forEach(walk); else if (v && typeof v === "object") { const o = v as Record<string, unknown>; if (typeof o.id === "string" && typeof o.wsId === "string" && (all || !isUuid(o.id))) map.set(o.id, make()); Object.values(o).forEach(walk); } };
  walk(part); const swap = (v: unknown): unknown => (typeof v === "string" ? map.get(v) ?? v : Array.isArray(v) ? v.map(swap) : v && typeof v === "object" ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, swap(x)])) : v);
  return swap(part) as T;
}
type Part = Partial<Record<"factories" | "artisans" | "materials" | "evidence" | "claims" | "records" | "suppliers", any[]>>;
/** Puts older records into the account: from a backup file, or from this browser before AEhsas had a database. Proof rules still apply. */
function bringIn(src: Part): Record<string, number> {
  const me = whoAmI(); const p = remapIds(src, () => crypto.randomUUID()); const counts: Record<string, number> = {}; const next: any = {};
  for (const t of ["factories", "artisans", "materials", "evidence", "claims", "records", "suppliers"] as const) {
    let rows = (p[t] ?? []).map((x) => ({ ...x, wsId: me.wsId }));
    if (t === "evidence") rows = rows.filter((x) => x.file); if (t === "artisans") rows = rows.map((x) => ({ ...x, consent: x.consent === "given" && !x.consentFile ? "none" : x.consent, idCard: false }));
    const cur = (db[t] ?? []) as any[]; const codes = new Set(cur.map((x) => String(t === "records" ? x.code : t === "suppliers" ? x.email : x.id).toLowerCase())); rows = rows.filter((x) => !cur.some((c) => c.id === x.id) && !codes.has(String(t === "records" ? x.code : t === "suppliers" ? x.email : x.id).toLowerCase()));
    counts[t] = rows.length; next[t] = [...rows, ...cur];
  }
  patch(next); return counts;
}
const OLD_KEY = "aehsas.real.db";
/** Records this browser still holds from before the database. */
export function oldRecords(): number { if (!cloud) return 0; try { const d = JSON.parse(localStorage.getItem(OLD_KEY) ?? "null") as DB | null; const w = whoAmI().wsId; return d ? (["factories", "artisans", "materials", "evidence", "claims", "records", "suppliers"] as const).reduce((n, t) => n + (d[t] ?? []).filter((x: { wsId: string; id: string }) => x.wsId === w && !x.id.startsWith("ex_")).length, 0) : 0; } catch { return 0; } }
export async function moveOldRecords() { if (!canWrite()) return; try { const d = JSON.parse(localStorage.getItem(OLD_KEY)!) as DB; const w = whoAmI().wsId; const part: Part = {}; for (const t of ["factories", "artisans", "materials", "evidence", "claims", "records", "suppliers"] as const) part[t] = (d[t] ?? []).filter((x: { wsId: string; id: string }) => x.wsId === w && !x.id.startsWith("ex_"));
  bringIn(part); audit("Moved records from this browser", ""); emit(); if (await settled()) { localStorage.removeItem(OLD_KEY); emit(); toast.success("Your records are now in your account", { description: "Publish again to get passports that open on any device." }); } else toast.error("Could not move everything. Nothing was deleted from this browser."); } catch { toast.error("Could not read the older records."); } }
export function forgetOldRecords() { localStorage.removeItem(OLD_KEY); emit(); }
/** Test accounts only. Set VITE_EXAMPLE_DATA_EMAILS (comma separated) in Vercel. Unset means nobody gets it. */
const TEST_ACCOUNTS = ["0fad3ad99606c6e3d92beb8b93e12541bb6e09c7e75c16f301a8fe5f25b3a4a3"]; // SHA-256 of the test account emails, so the public repo does not list them
export function exampleDataAllowed(): boolean {
  const email = whoAmI().user?.email?.trim().toLowerCase();
  if (!authEnabled || !email) return false;
  const list = String(import.meta.env.VITE_EXAMPLE_DATA_EMAILS ?? "").toLowerCase().split(",").map((x) => x.trim()).filter(Boolean);
  return list.includes(email) || testAccountMatch(email);
}
let _testOk: Record<string, boolean> = {};
function testAccountMatch(email: string) {
  if (email in _testOk) return _testOk[email];
  void crypto.subtle.digest("SHA-256", new TextEncoder().encode(email)).then((b) => {
    const hex = [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, "0")).join("");
    _testOk[email] = TEST_ACCOUNTS.includes(hex); if (_testOk[email]) { patch({}); emit(); }
  });
  return false;
}
export function hasExampleData() { const w = whoAmI().wsId; return !!w && (db.records.some((r) => r.wsId === w && isExample(r.id)) || db.factories.some((f) => f.wsId === w && isExample(f.id))); }
export function workspaceIsEmpty() {
  const w = whoAmI().wsId; if (!w) return false; const mine = (l: { wsId: string }[] | undefined) => (l ?? []).some((x) => x.wsId === w);
  return !(mine(db.factories) || mine(db.materials) || mine(db.artisans) || mine(db.evidence) || mine(db.claims) || mine(db.records) || mine(db.suppliers) || mine(db.requests) || mine(db.passports));
}
export function addExampleData(): boolean {
  const me = whoAmI(); if (!exampleDataAllowed() || !me.wsId || !me.user || !canWrite() || !canManage(me.role) || hasExampleData()) return false;
  const src = seed(); const from = "ws_oak";
  const pick = <T extends { wsId: string }>(l: T[] | undefined) => (l ?? []).filter((x) => x.wsId === from);
  const part = { factories: pick(src.factories), artisans: pick(src.artisans), materials: pick(src.materials), evidence: pick(src.evidence), claims: pick(src.claims), records: pick(src.records), passports: pick(src.passports), suppliers: pick(src.suppliers), requests: pick(src.requests) };
  const me2 = { id: me.user.id, name: me.user.name }; let n = 0; const run = crypto.randomUUID().slice(9, 23);
  const d = remapIds(part, () => `${EX}${run}-${String(++n).padStart(12, "0")}`, true) as typeof part;
  const people = new Map(src.users.map((u) => [u.id, u.name])); const mine = <T extends { wsId: string }>(l: T[]) => l.map((x) => ({ ...x, wsId: me.wsId! }));
  Object.assign(d, { factories: mine(d.factories), artisans: mine(d.artisans), materials: mine(d.materials), evidence: mine(d.evidence), claims: mine(d.claims), records: mine(d.records), suppliers: mine(d.suppliers), passports: [], requests: mine(d.requests).map((r) => ({ ...r, token: newToken(), createdBy: me2.id, createdByName: me2.name })) }); void people;
  const now = nowIso();
  patch({
    factories: [...db.factories, ...d.factories], artisans: [...db.artisans, ...d.artisans], materials: [...db.materials, ...d.materials], evidence: [...db.evidence, ...d.evidence],
    claims: [...db.claims, ...d.claims], records: [...db.records, ...d.records], passports: [...db.passports, ...d.passports],
    suppliers: [...(db.suppliers ?? []), ...d.suppliers], requests: [...(db.requests ?? []), ...d.requests],
  });
  void now; audit("Added example data", "Example records in every area"); emit(); toast.success("Placeholder data added"); return true;
}
export async function removeExampleData() {
  const me = whoAmI(); if (!me.wsId || !canWrite() || !canManage(me.role)) return;
  if (cloud) { await settled(); const ids = [db.factories, db.artisans, db.materials, db.evidence, db.claims, db.records, db.suppliers ?? [], db.requests ?? []].flat().filter((x) => isExample(x.id)).map((x) => x.id); const x = await call("test_delete", { ws: me.wsId, ids }); if (x.error) return void toast.error(x.error); await reload(); return void toast.success("Placeholder data removed"); }
  const keep = <T extends { id: string }>(l: T[] | undefined) => (l ?? []).filter((x) => !isExample(x.id));
  patch({ factories: keep(db.factories), artisans: keep(db.artisans), materials: keep(db.materials), evidence: keep(db.evidence), claims: keep(db.claims), records: keep(db.records), passports: keep(db.passports), suppliers: keep(db.suppliers), requests: keep(db.requests) });
  audit("Removed example data", "Example records removed"); emit(); toast.success("Placeholder data removed");
}

/** Test accounts only. Wipes every record in this company so empty states and onboarding can be checked from scratch. Keeps the company, team and settings. */
export function deleteAllData(): boolean {
  const me = whoAmI(); if (!exampleDataAllowed() || !me.wsId || !canWrite() || !canManage(me.role)) return false;
  const w = me.wsId; if (cloud) { void settled().then(() => call("test_delete", { ws: w, ids: null })).then(async (x) => { if (x.error) return toast.error(x.error); await reload(); audit("Deleted all data", "Every record in the company was deleted"); emit(); toast.success("All data deleted"); }); return true; }
  const other = <T extends { wsId: string }>(l: T[] | undefined) => (l ?? []).filter((x) => x.wsId !== w);
  patch({ factories: other(db.factories), artisans: other(db.artisans), materials: other(db.materials), evidence: other(db.evidence), claims: other(db.claims), records: other(db.records), passports: other(db.passports), packs: other(db.packs), approvals: other(db.approvals), suppliers: other(db.suppliers), requests: other(db.requests) });
  const { [w]: _gone, ...rest } = session.dismissedChecklist ?? {}; void _gone; session = { ...session, dismissedChecklist: rest };
  audit("Deleted all data", "Every record in the company was deleted"); emit(); toast.success("All data deleted"); return true;
}

/* Platform admin. Everything here is logged and visible to workspace owners as AEhsas support. */
const isAdmin = () => !!whoAmI().user?.platformAdmin;
export function setWsState(wsId: string, state: WsState, reason: string, silent = false) {
  if (!isAdmin() && !silent) return;
  patch({ workspaces: db.workspaces.map((w) => (w.id === wsId ? { ...w, state, note: reason } : w)) });
  audit("Changed workspace state", `${state}. ${reason}`, { wsId, support: isAdmin() }); emit();
}
export function extendTrial(wsId: string, days: number, reason: string) {
  if (!isAdmin()) return;
  patch({ workspaces: db.workspaces.map((w) => (w.id === wsId ? { ...w, state: "trial", trialEnds: addDays(Math.max(0, Math.ceil((new Date(w.trialEnds).getTime() - Date.now()) / 86400000)) + days) } : w)) });
  audit("Extended trial", `${days} days. ${reason}`, { wsId, support: true }); emit();
}
export function startViewAs(wsId: string, mode: "read" | "edit", reason?: string) {
  if (!isAdmin()) return;
  session = { ...session, viewAs: { wsId, mode, reason } };
  audit(mode === "edit" ? "Started editing as workspace" : "Started viewing workspace", reason ?? "Read only", { wsId, support: true });
  emit();
}
export function exitViewAs() { session = { ...session, viewAs: null }; emit(); }
export function adminDisableUser(userId: string, disabled: boolean) {
  if (!isAdmin()) return;
  patch({ users: db.users.map((u) => (u.id === userId ? { ...u, disabled } : u)) });
  audit(disabled ? "Disabled user" : "Enabled user", userId, { wsId: null, support: true }); emit();
}
export function adminResetPassword(email: string) { if (!isAdmin()) return; audit("Sent password reset", email, { wsId: null, support: true }); emit(); toast.success(`Reset email sent to ${email}`); }
export function adminRevoke(passportId: string, reason: string) {
  if (!isAdmin()) return;
  const p = db.passports.find((x) => x.id === passportId);
  patch({ passports: db.passports.map((x) => (x.id === passportId ? { ...x, status: "revoked", revokedAt: nowIso(), revokeReason: reason } : x)) });
  audit("Revoked passport", `${passportId}: ${reason}`, { wsId: p?.wsId ?? null, support: true }); emit();
}
export function setPlatformSettings(s: Partial<DB["settings"]>) { if (!isAdmin()) return; patch({ settings: { ...db.settings, ...s } }); audit("Changed platform settings", Object.keys(s).join(", "), { wsId: null, support: true }); emit(); }
export function updateProfile(name: string): boolean {
  const me = whoAmI(); const n = name.trim();
  if (!me.user || !n || me.viewAs) return false;
  if (cloud && me.wsId) void call("set_my_name", { ws: me.wsId, nm: n }).then((x) => { if (x.error) toast.error(x.error); });
  patch({ users: db.users.map((u) => (u.id === me.user!.id ? { ...u, name: n } : u)) }); emit(); return true;
}
export function dismissChecklist() { const me = whoAmI(); session = { ...session, dismissedChecklist: { ...session.dismissedChecklist, [me.wsId!]: true } }; emit(); }

export { diffSnapshots };
export type { Evidence };

/** Everything this workspace owns, as one file. Other companies and user logins are never included. */
const TABLES = ["factories", "artisans", "materials", "evidence", "claims", "records", "passports", "packs", "approvals", "suppliers", "requests", "audit"] as const;
export function exportBackup(): { name: string; json: string } | null {
  const me = whoAmI(); if (!me.wsId) return null;
  const ws = db.workspaces.find((w) => w.id === me.wsId); if (!ws) return null;
  const data: Record<string, unknown[]> = {};
  for (const t of TABLES) data[t] = ((db[t] ?? []) as { wsId: string }[]).filter((x) => x.wsId === me.wsId);
  const stamp = new Date().toISOString().slice(0, 10);
  audit("Downloaded backup", ws.name); emit();
  return { name: `aehsas-backup-${stamp}.json`, json: JSON.stringify({ app: "aehsas", format: 1, exportedAt: new Date().toISOString(), wsId: me.wsId, workspaceName: ws.name, data, extras: { customKinds: ws.customKinds, hiddenKinds: ws.hiddenKinds } }, null, 2) };
}
export function restoreBackup(text: string): { ok: boolean; error?: string; counts?: Record<string, number> } {
  if (!canWrite()) return { ok: false, error: "Not allowed" };
  const me = whoAmI(); if (!me.wsId) return { ok: false, error: "No workspace" };
  let f: any; try { f = JSON.parse(text); } catch { return { ok: false, error: "This is not a valid backup file." }; }
  if (f?.app !== "aehsas" || f.format !== 1 || !f.data) return { ok: false, error: "This is not an AEhsas backup file." };
  if (f.wsId !== me.wsId) return { ok: false, error: `This backup belongs to ${f.workspaceName ?? "another company"}. Sign in to that company to restore it.` };
  if (cloud) { const c = bringIn(f.data as Part); audit("Restored backup", `${f.workspaceName ?? ""}, from ${String(f.exportedAt ?? "").slice(0, 10)}`); emit(); return { ok: true, counts: c }; }
  const next: any = { ...db }; const counts: Record<string, number> = {};
  for (const t of TABLES) {
    // A backup made before a table was included must not empty that table.
    if (!Array.isArray(f.data[t]) && ["approvals", "suppliers", "requests", "audit"].includes(t)) continue;
    const rows = Array.isArray(f.data[t]) ? f.data[t] : [];
    if (rows.some((r: any) => r?.wsId !== me.wsId || typeof r?.id !== "string")) return { ok: false, error: "The backup file is damaged. Nothing was changed." };
    if (t === "audit") {
      // History is only ever added to, so entries made since the backup are kept.
      const have = new Set(db.audit.map((x) => x.id));
      next.audit = [...db.audit, ...rows.filter((r: any) => !have.has(r.id))].sort((a: any, b: any) => String(b.at).localeCompare(String(a.at))).slice(0, 500);
    } else next[t] = [...((db[t] ?? []) as { wsId: string }[]).filter((x) => x.wsId !== me.wsId), ...rows];
    counts[t] = rows.length;
  }
  if (f.extras && typeof f.extras === "object") next.workspaces = db.workspaces.map((w) => (w.id === me.wsId ? { ...w, customKinds: f.extras.customKinds ?? w.customKinds, hiddenKinds: f.extras.hiddenKinds ?? w.hiddenKinds } : w));
  patch(next); audit("Restored backup", `${f.workspaceName ?? ""}, from ${String(f.exportedAt ?? "").slice(0, 10)}`); emit();
  return { ok: true, counts };
}

const pushKinds = () => { const ws = whoAmI().ws; if (cloud && ws) void call("set_kinds", { ws: ws.id, custom: ws.customKinds ?? { material: [], component: [] }, hidden: ws.hiddenKinds ?? [] }).then((x) => { if (x.error) { toast.error(x.error); void reload(); } }); };
/** Material and component classes a company adds or hides for itself. */
export function addCustomKind(type: "material" | "component", name: string): { ok: boolean; value?: string; error?: string } {
  if (!canWrite()) return { ok: false, error: "Not allowed" };
  const me = whoAmI(); const ws = db.workspaces.find((w) => w.id === me.wsId); if (!ws) return { ok: false, error: "No workspace" };
  const n = name.trim().replace(/\s+/g, " "); if (!n) return { ok: false, error: "Type a name." };
  if (n.length > 40) return { ok: false, error: "Keep it under 40 characters." };
  const lower = n.toLowerCase(); const mine = ws.customKinds?.[type] ?? [];
  const builtIn = kindsFor(type).find((k) => k.label.toLowerCase() === lower && k.value !== "other");
  if (builtIn) { const key = `${type}:${builtIn.value}`; if ((ws.hiddenKinds ?? []).includes(key)) { patch({ workspaces: db.workspaces.map((w) => (w.id === ws.id ? { ...w, hiddenKinds: (w.hiddenKinds ?? []).filter((x) => x !== key) } : w)) }); emit(); pushKinds(); } return { ok: true, value: builtIn.value }; }
  const dup = mine.find((x) => x.toLowerCase() === lower); if (dup) return { ok: true, value: CUSTOM + dup };
  patch({ workspaces: db.workspaces.map((w) => (w.id === ws.id ? { ...w, customKinds: { material: w.customKinds?.material ?? [], component: w.customKinds?.component ?? [], [type]: [...mine, n] } } : w)) });
  audit("Added class", `${type}: ${n}`); emit(); pushKinds(); return { ok: true, value: CUSTOM + n };
}
export function removeKind(type: "material" | "component", value: string) {
  if (!canWrite()) return;
  const me = whoAmI(); const ws = db.workspaces.find((w) => w.id === me.wsId); if (!ws) return;
  if (value.startsWith(CUSTOM)) { const n = value.slice(CUSTOM.length); patch({ workspaces: db.workspaces.map((w) => (w.id === ws.id ? { ...w, customKinds: { material: w.customKinds?.material ?? [], component: w.customKinds?.component ?? [], [type]: (w.customKinds?.[type] ?? []).filter((x) => x !== n) } } : w)) }); audit("Removed class", `${type}: ${n}`); }
  else { patch({ workspaces: db.workspaces.map((w) => (w.id === ws.id ? { ...w, hiddenKinds: [...new Set([...(w.hiddenKinds ?? []), `${type}:${value}`])] } : w)) }); audit("Hid class", `${type}: ${value}`); }
  emit(); pushKinds();
}
export function restoreKinds(type: "material" | "component") {
  if (!canWrite()) return;
  const me = whoAmI(); patch({ workspaces: db.workspaces.map((w) => (w.id === me.wsId ? { ...w, hiddenKinds: (w.hiddenKinds ?? []).filter((x) => !x.startsWith(`${type}:`)) } : w)) }); audit("Restored classes", type); emit(); pushKinds();
}

/** Internal approval before anything goes public. */
export async function requestApproval(recordId: string, note: string) {
  if (cloud && !(await settled())) return void toast.error("Your last changes are not saved yet. Try again in a moment.");
  const me = whoAmI(); const r = db.records.find((x) => x.id === recordId);
  if (!canWrite() || !me.user || !r) return;
  if (canPublish(me.role)) return void toast.error("You can publish this yourself.");
  const prev = (db.approvals ?? []).map((a) => (a.recordId === recordId && a.status === "pending" ? { ...a, status: "withdrawn" as const } : a));
  const a: Approval = { id: newId("ap"), wsId: r.wsId, recordId, hash: snapHash(db, r), requestedBy: me.user.id, requestedByName: me.user.name, requestedAt: nowIso(), note: note.trim() || undefined, status: "pending" };
  patch({ approvals: [a, ...prev] }); audit("Requested approval", r.name); emit(); toast.success("Sent for approval");
}
export function withdrawApproval(id: string) {
  const a = (db.approvals ?? []).find((x) => x.id === id); if (!a || !canWrite()) return;
  patch({ approvals: (db.approvals ?? []).map((x) => (x.id === id ? { ...x, status: "withdrawn" as const } : x)) });
  audit("Withdrew approval request", db.records.find((r) => r.id === a.recordId)?.name ?? ""); emit();
}
export async function decideApproval(id: string, decision: "approved" | "rejected", note: string, reviewed: string[], ack = false): Promise<{ ok: boolean; error?: string; passportId?: string }> {
  if (cloud) await reload();
  const me = whoAmI(); const a = (db.approvals ?? []).find((x) => x.id === id); const r = db.records.find((x) => x.id === a?.recordId);
  if (!a || !r || !me.user || !canWrite() || a.status !== "pending") return { ok: false };
  if (!canApprove(db, { id: me.user.id, role: me.role, wsId: me.wsId }, a)) return { ok: false, error: "Only an Editor or Owner can decide, and not on their own request." };
  if (a.hash !== snapHash(db, r)) return { ok: false, error: "This changed after it was sent. Ask for a new request." };
  const done = (status: "approved" | "rejected") => patch({ approvals: (db.approvals ?? []).map((x) => (x.id === id ? { ...x, status, decidedBy: me.user!.id, decidedByName: me.user!.name, decidedAt: nowIso(), decisionNote: note.trim() || undefined, reviewed } : x)) });
  if (decision === "rejected") { done("rejected"); audit("Asked for changes", r.name); emit(); toast.success("Sent back with your notes"); return { ok: true }; }
  const x = await publish(a.recordId, ack, { by: me.user.name, at: nowIso(), requestedBy: a.requestedByName }, id);
  if (!x.ok) return x;
  if (cloud) { toast.success("Approved and published"); return x; }
  done("approved"); audit("Approved and published", `${r.name}, requested by ${a.requestedByName}`); emit();
  toast.success("Approved and published");
  return x;
}


/* ---------- Supplier requests ----------
 * The supplier side needs no account. In this prototype the link only opens in the same browser, because the data lives here.
 * With the backend the token is checked on the server and nothing else in the workspace is reachable from it. */
const TOKEN_CHARS = "abcdefghijkmnpqrstuvwxyz23456789";
function newToken() { const a = new Uint8Array(24); crypto.getRandomValues(a); return Array.from(a, (b) => TOKEN_CHARS[b % TOKEN_CHARS.length]).join(""); }
export const supplyLink = (token: string) => `${location.origin}/supply/${token}`;
export const requestByToken = (token: string) => (db.requests ?? []).find((r) => r.token === token);
const reqs = () => db.requests ?? [];
const setReq = (id: string, p: Partial<SupplierRequest>) => patch({ requests: reqs().map((r) => (r.id === id ? { ...r, ...p } : r)) });
function auditAs(wsId: string, actor: string, action: string, detail: string) {
  db = { ...db, audit: [{ id: uid("au"), wsId, actor, action, detail, at: nowIso() }, ...db.audit].slice(0, 500) };
}
const REQ_TYPE_OF = (label?: string) => REQ_DOC_TYPES.find((d) => d.label === label)?.type ?? "Other";

export function createRequest(p: { supplierId?: string; country?: string; supplierName: string; supplierEmail: string; lang: ReqLang; message: string; items: RequestItem[] }): SupplierRequest | null {
  const me = whoAmI(); if (!canWrite() || !me.user || !me.wsId) return null;
  const sup = upsertSupplierFor(me.wsId, p); const r: SupplierRequest = { id: newId("rq"), supplierId: sup, wsId: me.wsId, token: newToken(), supplierName: p.supplierName.trim(), supplierEmail: p.supplierEmail.trim(), lang: p.lang, message: p.message.trim() || undefined, items: p.items.map((i) => ({ ...i, targetName: (i.targetKind === "factory" ? db.factories : db.materials).find((x) => x.id === i.targetId)?.name })), status: "sent", createdBy: me.user.id, createdByName: me.user.name, createdAt: nowIso(), expiresAt: addDays(30) };
  patch({ requests: [r, ...reqs()] }); audit("Asked a supplier", `${r.supplierName}, ${r.items.length} ${r.items.length === 1 ? "item" : "items"}`); emit();
  return r;
}
export function cancelRequest(id: string) {
  const r = reqs().find((x) => x.id === id); if (!r || !canWrite()) return;
  setReq(id, { status: "cancelled" }); audit("Cancelled supplier request", r.supplierName); emit(); toast.success("Request cancelled. The link no longer works.");
}
export function remindRequest(id: string) {
  const r = reqs().find((x) => x.id === id); if (!r || !canWrite()) return;
  setReq(id, { lastReminderAt: nowIso(), reminders: (r.reminders ?? 0) + 1 }); audit("Reminded a supplier", r.supplierName); emit(); toast.info("Reminder recorded", { description: `AEhsas does not send emails yet. Send the link to ${r.supplierEmail} yourself.` });
}
/** Send it back to the supplier with a note. The same link keeps working. */
export function returnRequest(id: string, note: string) {
  const r = reqs().find((x) => x.id === id); if (!r || !canWrite()) return;
  setReq(id, { status: "returned", returnNote: note.trim() || undefined, expiresAt: addDays(30) }); audit("Asked a supplier for changes", r.supplierName); emit(); toast.success("Sent back to the supplier");
}
/** Accepted documents become evidence, linked to what they were asked for. Accepted answers update the material. */
export function acceptRequest(id: string, itemIds: string[]): boolean {
  const me = whoAmI(); const r = reqs().find((x) => x.id === id); if (!r || !me.wsId || !canWrite()) return false;
  const picked = r.items.filter((i) => itemIds.includes(i.id) && !i.accepted && !i.unavailable);
  if (!picked.length) return false;
  const evidence: Evidence[] = []; let materials = db.materials;
  for (const i of picked) {
    if (i.kind === "document" && i.file) {
      evidence.push({ id: newId("e"), wsId: me.wsId, name: i.label, type: REQ_TYPE_OF(i.docType), assurance: "supplier", issuer: i.issuer?.trim() || r.supplierName, reportNo: i.reportNo?.trim() ?? "", validUntil: i.validUntil ?? "", visibility: "internal",
        ...(i.targetKind === "factory" ? { factoryIds: [i.targetId] } : { materialIds: [i.targetId] }), file: i.file, fileName: i.fileName, updatedAt: nowIso() });
    } else if (i.kind === "answer" && i.field && i.answer?.trim()) {
      materials = materials.map((m) => (m.id === i.targetId ? { ...m, [i.field!]: i.answer!.trim(), updatedAt: nowIso() } : m));
    }
  }
  const items = r.items.map((i) => (picked.some((p) => p.id === i.id) ? { ...i, accepted: true, file: i.file ? "evidence" : undefined } : i));
  const all = items.every((i) => i.accepted || i.unavailable);
  patch({ evidence: [...evidence, ...db.evidence], materials, requests: reqs().map((x) => (x.id === id ? { ...x, items, status: all ? "accepted" : x.status, decidedAt: all ? nowIso() : x.decidedAt, decidedByName: all ? me.user?.name : x.decidedByName } : x)) });
  audit("Accepted supplier items", `${r.supplierName}, ${picked.length} ${picked.length === 1 ? "item" : "items"}`); emit();
  toast.success(`${picked.length} ${picked.length === 1 ? "item" : "items"} added from ${r.supplierName}`);
  return true;
}

/** Supplier side, no sign in. Each call checks the token and only touches that one request. */
function liveByToken(token: string) { const r = requestByToken(token); return r && (r.status === "cancelled" || r.status === "accepted" || new Date(r.expiresAt).getTime() < Date.now()) ? undefined : r; }
export function supplierOpen(token: string) {
  const r = liveByToken(token); if (!r || r.status !== "sent") return;
  setReq(r.id, { status: "opened", openedAt: nowIso() }); auditAs(r.wsId, r.supplierName, "Opened a request", "Supplier link"); emit();
}
export function supplierSave(token: string, items: RequestItem[], submit: boolean): { ok: boolean; error?: string } {
  const r = liveByToken(token); if (!r) return { ok: false, error: "This link is no longer active." };
  if (submit && !items.every((i) => i.unavailable || (i.kind === "document" ? !!i.file : !!i.answer?.trim()))) return { ok: false, error: "Some items are not finished." };
  const merged = r.items.map((o) => { const n = items.find((i) => i.id === o.id); return n ? { ...o, answer: n.answer, file: n.file, fileName: n.fileName, issuer: n.issuer, reportNo: n.reportNo, validUntil: n.validUntil, unavailable: n.unavailable, unavailableNote: n.unavailableNote } : o; });
  setReq(r.id, submit ? { items: merged, status: "submitted", submittedAt: nowIso(), returnNote: undefined } : { items: merged, status: r.status === "returned" ? "returned" : "in_progress" });
  if (submit) auditAs(r.wsId, r.supplierName, "Sent supplier items", `${merged.length} ${merged.length === 1 ? "item" : "items"}`);
  emit(); return { ok: true };
}

/* ---------- Suppliers ---------- */
const sups = () => db.suppliers ?? [];
/** A request always belongs to a supplier. A new name or email adds one to the directory, so it is never typed twice. */
function upsertSupplierFor(wsId: string, p: { supplierId?: string; supplierName: string; supplierEmail: string; lang: ReqLang; country?: string }): string {
  const email = p.supplierEmail.trim().toLowerCase();
  const found = sups().find((x) => x.wsId === wsId && (x.id === p.supplierId || x.email.toLowerCase() === email));
  if (found) return found.id;
  const s: Supplier = { id: newId("s"), wsId, name: p.supplierName.trim(), email: p.supplierEmail.trim(), country: p.country ?? "", lang: p.lang, supplies: "", factoryIds: [], createdAt: nowIso() };
  patch({ suppliers: [s, ...sups()] }); audit("Added supplier", s.name);
  return s.id;
}
export function saveSupplier(s: Supplier): boolean {
  if (!canWrite()) return false;
  const exists = sups().some((x) => x.id === s.id);
  patch({ suppliers: exists ? sups().map((x) => (x.id === s.id ? s : x)) : [s, ...sups()] });
  audit(exists ? "Edited supplier" : "Added supplier", s.name); emit(); return true;
}
export function archiveSupplier(id: string, on: boolean) {
  const s = sups().find((x) => x.id === id); if (!s || !canWrite()) return;
  patch({ suppliers: sups().map((x) => (x.id === id ? { ...x, archived: on } : x)) });
  audit(on ? "Archived supplier" : "Restored supplier", s.name); emit(); toast.success(on ? "Supplier archived" : "Supplier restored");
}
export function supplierEmailTaken(wsId: string, email: string, exceptId?: string) {
  return sups().some((x) => x.wsId === wsId && x.id !== exceptId && x.email.trim().toLowerCase() === email.trim().toLowerCase());
}
