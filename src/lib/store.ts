import { PLACEHOLDER_PHOTOS } from "./placeholders";
import { useSyncExternalStore } from "react";
import type { Artisan, AuditEntry, DB, Evidence, Material, Pack, ProductRecord, Role, Session, User, WsState } from "./types";
import { seed } from "./sample";
import { addDays, blocking, buildSnapshot, canManage, diffSnapshots, hashDiff, isReady, latest, nextPassportId, nowIso, passportDiff, recordStatus, suggestCode, uid, writable } from "./rules";
import { toast } from "sonner";
import { CUSTOM, kindsFor } from "./materialKinds";
import { buildPackPdf } from "./pdf";

const DB_KEY = "aehsas.v10.db";
const SES_KEY = "aehsas.v10.session";
/** Master password is stored only as a salted hash. Real protection arrives with the backend. */
const MASTER_HASH = "f6f8dad949321927fd80fa7d02156c527f674f7795e25c9f58e14e9416742599";
const DUMMY_PASSWORD = "Dummy-Check-2026";
async function sha256(t: string) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(t));
  return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, "0")).join("");
}
const fails: Record<string, { n: number; until: number }> = {};

function load<T>(key: string, fallback: () => T): T {
  try { const raw = localStorage.getItem(key); if (raw) return JSON.parse(raw) as T; } catch { /* corrupted store, reseed */ }
  return fallback();
}
let db: DB = load(DB_KEY, seed);
try { // one-off: give the demo products their stand-in photos, once, without touching anything else
  if (!localStorage.getItem("aehsas.mig.ph1")) { db = { ...db, records: db.records.map((r) => (PLACEHOLDER_PHOTOS[r.id] && !r.image ? { ...r, image: PLACEHOLDER_PHOTOS[r.id] } : r)) }; localStorage.setItem("aehsas.mig.ph1", "1"); }
} catch { /* ignore */ }
let session: Session = load(SES_KEY, () => ({ userId: null, wsId: null, viewAs: null }));
const subs = new Set<() => void>();
function persist() {
  try { localStorage.setItem(DB_KEY, JSON.stringify(db)); localStorage.setItem(SES_KEY, JSON.stringify(session)); }
  catch { toast.error("Your browser storage is full. Remove large images and try again."); }
}
function emit() { persist(); subs.forEach((s) => s()); }
const use = <T,>(get: () => T) => useSyncExternalStore((cb) => { subs.add(cb); return () => subs.delete(cb); }, get);
export const useDB = () => use(() => db);
export const useSession = () => use(() => session);
export const getDB = () => db;
export const getSession = () => session;

export function whoAmI() {
  const user = db.users.find((u) => u.id === session.userId) ?? null;
  const wsId = session.viewAs?.wsId ?? session.wsId ?? user?.wsId ?? null;
  const ws = db.workspaces.find((w) => w.id === wsId);
  let role: Role = user?.role ?? "viewer";
  if (session.viewAs) role = session.viewAs.mode === "edit" ? "admin" : "viewer";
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
    toast.error(me.role === "viewer" ? "Your role is read only." : "This workspace is read only on its current plan state.");
    return false;
  }
  return true;
}
function patch(p: Partial<DB>) { db = { ...db, ...p }; }

type Table = "factories" | "artisans" | "materials" | "evidence" | "claims" | "records";
export function save<K extends Table>(table: K, item: DB[K][number], label: string): boolean {
  if (!canWrite()) return false;
  const list = db[table] as any[];
  const exists = list.some((x) => x.id === (item as any).id);
  const stamped = "updatedAt" in (item as object) ? { ...item, updatedAt: nowIso() } : item;
  patch({ [table]: exists ? list.map((x) => (x.id === (item as any).id ? stamped : x)) : [stamped, ...list] } as Partial<DB>);
  audit(exists ? `Edited ${label}` : `Created ${label}`, (item as any).name ?? (item as any).publicName ?? (item as any).statement ?? "");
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
  toast.success(`${label[0].toUpperCase()}${label.slice(1)} archived`);
}
export function restore(table: Table, id: string, label: string) {
  if (!canWrite()) return;
  patch({ [table]: (db[table] as any[]).map((x) => (x.id === id ? { ...x, archived: false } : x)) } as Partial<DB>);
  audit(`Restored ${label}`, id); emit();
}
export const newId = uid;

export function createRecord(kind: "product" | "batch", name: string, category: string): string | null {
  if (!canWrite()) return null;
  const me = whoAmI();
  const r: ProductRecord = {
    id: uid("r"), wsId: me.wsId!, kind, name, category, code: suggestCode(name, db.records.map((x) => x.code)), productionDate: "", dimensions: "", weight: "",
    factoryId: "", materialIds: [], substances: "", substancesNote: "", care: "", recycling: "", repair: "", disassembly: "", quantity: "", batchCode: "",
    artisanIds: [], notes: "", updatedAt: nowIso(),
  };
  patch({ records: [r, ...db.records] });
  audit(`Created ${kind}`, name); emit();
  return r.id;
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

export function codeTaken(code: string, exceptId: string) {
  return db.records.some((r) => r.id !== exceptId && r.code.trim().toLowerCase() === code.trim().toLowerCase());
}

export function publish(recordId: string, ack: boolean): { ok: boolean; passportId?: string; error?: string } {
  if (!canWrite()) return { ok: false, error: "Not allowed" };
  const me = whoAmI();
  const r = db.records.find((x) => x.id === recordId);
  if (!r || !me.user) return { ok: false, error: "Record not found" };
  if (!ack) return { ok: false, error: "Tick the declaration to publish" };
  if (!isReady(r)) return { ok: false, error: "This record is not ready to publish" };
  const stop = blocking(db, r); if (stop.length) return { ok: false, error: stop[0].text };
  const existing = db.passports.find((p) => p.recordId === recordId);
  if (existing?.status === "revoked") return { ok: false, error: "This passport was revoked and cannot be republished" };
  if (existing && passportDiff(db, existing).length === 0) return { ok: true, passportId: existing.id };
  const snap = buildSnapshot(db, r);
  const v = { n: (existing ? latest(existing).n : 0) + 1, publishedAt: nowIso(), signerName: me.user.name, signerRole: me.role, declaration: db.settings.declaration, snapshot: snap };
  if (existing) patch({ passports: db.passports.map((p) => (p.id === existing.id ? { ...p, versions: [...p.versions, v], dismissedHash: undefined, dismissReason: undefined } : p)) });
  else patch({ passports: [...db.passports, { id: nextPassportId(db), wsId: r.wsId, recordId, status: "published", versions: [v], views: 0 }] });
  const pid = existing?.id ?? db.passports[db.passports.length - 1].id;
  audit(existing ? "Reissued passport" : "Published passport", `${r.name}, version ${v.n}`);
  emit();
  return { ok: true, passportId: pid };
}
export function dismissReissue(passportId: string, reason: string) {
  if (!canWrite()) return;
  const p = db.passports.find((x) => x.id === passportId); if (!p) return;
  patch({ passports: db.passports.map((x) => (x.id === passportId ? { ...x, dismissedHash: hashDiff(passportDiff(db, p)), dismissReason: reason } : x)) });
  audit("Dismissed reissue", `${passportId}: ${reason}`); emit();
}
export function revoke(passportId: string, reason: string) {
  const me = whoAmI();
  if (!canWrite()) return;
  if (!canManage(me.role)) return void toast.error("Only an Owner or Admin can revoke a passport.");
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
  patch({ artisans: db.artisans.map((a) => (a.id === id ? { ...a, consent: "withdrawn" as const, photo: undefined, video: undefined } : a)) });
  audit("Withdrew artisan consent", id); emit();
  toast.success("Consent withdrawn. Name, photo and video are removed from every passport.");
}
export function removeArtisanMedia(id: string, kind: "photo" | "video") {
  const me = whoAmI();
  if (!canWrite()) return;
  if (!canManage(me.role)) return void toast.error("Only an Owner or Admin can delete artisan photos or videos.");
  patch({ artisans: db.artisans.map((a) => (a.id === id ? { ...a, [kind]: undefined } : a)) });
  audit(`Deleted artisan ${kind}`, id); emit();
}
export function artisanPassports(a: Artisan) {
  return db.records.filter((r) => r.artisanIds.includes(a.id)).map((r) => recordStatus(db, r).passport).filter(Boolean);
}

export async function buildPack(passportIds: string[]): Promise<{ ok: boolean; error?: string }> {
  if (!canWrite()) return { ok: false, error: "Not allowed" };
  const me = whoAmI();
  const ps = db.passports.filter((p) => passportIds.includes(p.id) && p.status === "published");
  if (!ps.length) return { ok: false, error: "Choose at least one published passport." };
  try {
    const file = await buildPackPdf(db, ps, me.ws?.name ?? "", me.user?.name ?? "");
    const pack: Pack = {
      id: uid("pk"), wsId: me.wsId!, name: `Compliance pack ${new Date().toISOString().slice(0, 10)} (${ps.length})`,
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
  let ok = false;
  if (u?.platformAdmin) ok = (await sha256(`aehsas:${password}`)) === MASTER_HASH;
  else if (u) ok = u.email === "saran" ? password === "Admin123!!" : password === DUMMY_PASSWORD;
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
export function logout() { session = { userId: null, wsId: null, viewAs: null }; emit(); }
export function resetDemo() { db = seed(); session = { userId: null, wsId: null, viewAs: null }; emit(); }
export function demoSetRole(role: Role) {
  const me = whoAmI(); if (!me.user) return;
  patch({ users: db.users.map((u) => (u.id === me.user!.id ? { ...u, role } : u)) }); emit();
}
export function demoSetState(state: WsState) { setWsState(whoAmI().wsId!, state, "Prototype control", true); }

/* Team */
export function inviteUser(email: string, role: Role) {
  const me = whoAmI();
  if (!canWrite() || !canManage(me.role)) return void toast.error("Only an Owner or Admin can invite people.");
  if (db.users.some((u) => u.email.toLowerCase() === email.toLowerCase())) return void toast.error("That email already has an account.");
  const u: User = { id: uid("u"), name: email.split("@")[0], email, role, wsId: me.wsId, lastSignIn: "" };
  patch({ users: [...db.users, u] }); audit("Invited member", `${email} as ${role}`); emit(); toast.success(`Invite sent to ${email}`);
}
export function setMemberRole(userId: string, role: Role) {
  const me = whoAmI();
  if (!canWrite() || !canManage(me.role)) return;
  const owners = db.users.filter((u) => u.wsId === me.wsId && u.role === "owner");
  const target = db.users.find((u) => u.id === userId);
  if (target?.role === "owner" && owners.length === 1 && role !== "owner") return void toast.error("A workspace needs at least one Owner.");
  patch({ users: db.users.map((u) => (u.id === userId ? { ...u, role } : u)) }); audit("Changed role", `${target?.email} to ${role}`); emit();
}
export function removeMember(userId: string) {
  const me = whoAmI();
  if (!canWrite() || !canManage(me.role)) return;
  const t = db.users.find((u) => u.id === userId);
  if (t?.role === "owner") return void toast.error("Owners cannot be removed. Change their role first.");
  patch({ users: db.users.filter((u) => u.id !== userId) }); audit("Removed member", t?.email ?? ""); emit();
}
export function updateWorkspace(p: { name: string; country: string; address: string }) {
  const me = whoAmI();
  if (!canWrite() || !canManage(me.role)) return;
  patch({ workspaces: db.workspaces.map((w) => (w.id === me.wsId ? { ...w, ...p } : w)) }); audit("Edited company", p.name); emit(); toast.success("Company saved");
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
  patch({ users: db.users.map((u) => (u.id === me.user!.id ? { ...u, name: n } : u)) }); emit(); return true;
}
export function dismissChecklist() { const me = whoAmI(); session = { ...session, dismissedChecklist: { ...session.dismissedChecklist, [me.wsId!]: true } }; emit(); }

export { diffSnapshots };
export type { Evidence };

/** Everything this workspace owns, as one file. Other companies and user logins are never included. */
const TABLES = ["factories", "artisans", "materials", "evidence", "claims", "records", "passports", "packs"] as const;
export function exportBackup(): { name: string; json: string } | null {
  const me = whoAmI(); if (!me.wsId) return null;
  const ws = db.workspaces.find((w) => w.id === me.wsId); if (!ws) return null;
  const data: Record<string, unknown[]> = {};
  for (const t of TABLES) data[t] = (db[t] as { wsId: string }[]).filter((x) => x.wsId === me.wsId);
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
  const next: any = { ...db }; const counts: Record<string, number> = {};
  for (const t of TABLES) {
    const rows = Array.isArray(f.data[t]) ? f.data[t] : [];
    if (rows.some((r: any) => r?.wsId !== me.wsId || typeof r?.id !== "string")) return { ok: false, error: "The backup file is damaged. Nothing was changed." };
    next[t] = [...(db[t] as { wsId: string }[]).filter((x) => x.wsId !== me.wsId), ...rows]; counts[t] = rows.length;
  }
  if (f.extras && typeof f.extras === "object") next.workspaces = db.workspaces.map((w) => (w.id === me.wsId ? { ...w, customKinds: f.extras.customKinds ?? w.customKinds, hiddenKinds: f.extras.hiddenKinds ?? w.hiddenKinds } : w));
  patch(next); audit("Restored backup", `${f.workspaceName ?? ""}, from ${String(f.exportedAt ?? "").slice(0, 10)}`); emit();
  return { ok: true, counts };
}

/** Material and component classes a company adds or hides for itself. */
export function addCustomKind(type: "material" | "component", name: string): { ok: boolean; value?: string; error?: string } {
  if (!canWrite()) return { ok: false, error: "Not allowed" };
  const me = whoAmI(); const ws = db.workspaces.find((w) => w.id === me.wsId); if (!ws) return { ok: false, error: "No workspace" };
  const n = name.trim().replace(/\s+/g, " "); if (!n) return { ok: false, error: "Type a name." };
  if (n.length > 40) return { ok: false, error: "Keep it under 40 characters." };
  const lower = n.toLowerCase(); const mine = ws.customKinds?.[type] ?? [];
  const builtIn = kindsFor(type).find((k) => k.label.toLowerCase() === lower && k.value !== "other");
  if (builtIn) { const key = `${type}:${builtIn.value}`; if ((ws.hiddenKinds ?? []).includes(key)) { patch({ workspaces: db.workspaces.map((w) => (w.id === ws.id ? { ...w, hiddenKinds: (w.hiddenKinds ?? []).filter((x) => x !== key) } : w)) }); emit(); } return { ok: true, value: builtIn.value }; }
  const dup = mine.find((x) => x.toLowerCase() === lower); if (dup) return { ok: true, value: CUSTOM + dup };
  patch({ workspaces: db.workspaces.map((w) => (w.id === ws.id ? { ...w, customKinds: { material: w.customKinds?.material ?? [], component: w.customKinds?.component ?? [], [type]: [...mine, n] } } : w)) });
  audit("Added class", `${type}: ${n}`); emit(); return { ok: true, value: CUSTOM + n };
}
export function removeKind(type: "material" | "component", value: string) {
  if (!canWrite()) return;
  const me = whoAmI(); const ws = db.workspaces.find((w) => w.id === me.wsId); if (!ws) return;
  if (value.startsWith(CUSTOM)) { const n = value.slice(CUSTOM.length); patch({ workspaces: db.workspaces.map((w) => (w.id === ws.id ? { ...w, customKinds: { material: w.customKinds?.material ?? [], component: w.customKinds?.component ?? [], [type]: (w.customKinds?.[type] ?? []).filter((x) => x !== n) } } : w)) }); audit("Removed class", `${type}: ${n}`); }
  else { patch({ workspaces: db.workspaces.map((w) => (w.id === ws.id ? { ...w, hiddenKinds: [...new Set([...(w.hiddenKinds ?? []), `${type}:${value}`])] } : w)) }); audit("Hid class", `${type}: ${value}`); }
  emit();
}
export function restoreKinds(type: "material" | "component") {
  if (!canWrite()) return;
  const me = whoAmI(); patch({ workspaces: db.workspaces.map((w) => (w.id === me.wsId ? { ...w, hiddenKinds: (w.hiddenKinds ?? []).filter((x) => !x.startsWith(`${type}:`)) } : w)) }); audit("Restored classes", type); emit();
}
