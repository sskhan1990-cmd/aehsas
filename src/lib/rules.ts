import { factsFor, kindLabel } from "./materialKinds";
import { mediaRef } from "./media";
import type { Approval, Artisan, RequestStatus, SupplierRequest, Claim, DB, Evidence, Material, Passport, ProductRecord, Role, Snapshot, Version, Workspace } from "./types";

export const DECLARATION =
  "I confirm that the information in this passport is accurate to the best of my knowledge and that I am authorised to publish it on behalf of my company. I understand that AEhsas does not verify this information and that I remain responsible for it.";

export const today = () => new Date().toISOString().slice(0, 10);
export const nowIso = () => new Date().toISOString();
export const uid = (p: string) => `${p}_${Math.random().toString(36).slice(2, 10)}`;
const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
export const fmtDate = (d?: string) => { if (!d) return "None"; const x = new Date(d); return `${x.getDate()} ${MON[x.getMonth()]} ${x.getFullYear()}`; };
export const fmtDateTime = (d?: string) => (d ? `${fmtDate(d)}, ${new Date(d).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })}` : "None");
export const daysFromNow = (d: string) => Math.ceil((new Date(d).getTime() - Date.now()) / 86400000);
export const addDays = (n: number) => new Date(Date.now() + n * 86400000).toISOString();

export const ROLE_LABEL: Record<Role, string> = { owner: "Owner", editor: "Editor", contributor: "Contributor" };
export const ROLE_HELP: Record<Role, string> = { owner: "Full control. Manages the team, plan and settings, and can publish and revoke.", editor: "Edits and publishes passports. Reviews and approves Contributors' work.", contributor: "Edits data and sends passports for approval. Cannot publish." };
export const ASSURANCE_LABEL = { supplier: "Supplier declaration", reviewed: "Reviewed by us", independent: "Independently assured" } as const;
export const CATEGORIES = ["Dining chair", "Armchair", "Sofa", "Stool", "Bench", "Table", "Desk", "Bed", "Storage", "Lighting", "Outdoor", "Rug", "Textile", "Decor", "Accessories", "Other"];

export const canEdit = (_role: Role) => true;
export const canManage = (role: Role) => role === "owner";
export const canPublish = (role: Role) => role === "owner" || role === "editor";

/** Workspace state decides what is writable. */
export function writable(ws: Workspace | undefined, role: Role) {
  if (!ws || !canEdit(role)) return false;
  return ws.state === "trial" || ws.state === "active";
}


/** Whole number above zero. */
export const qtyValid = (q: string) => /^\d+$/.test(q.trim()) && parseInt(q.trim(), 10) > 0;
/** Required items block publishing. Optional ones are recommended and never block. */
export function readinessItems(r: ProductRecord, ws: { factoryCount: number }) {
  const items: { key: string; label: string; ok: boolean; field: string; optional?: boolean }[] = [
    { key: "name", label: "Name", ok: !!r.name.trim(), field: "name" },
    { key: "code", label: "Product code", ok: !!r.code.trim(), field: "code" },
    { key: "factory", label: "Factory", ok: !!r.factoryId, field: "factoryId" },
    { key: "mat", label: "At least one material or component", ok: r.materialIds.length > 0, field: "materialIds" },
    { key: "sub", label: "Substances of concern answer", ok: r.substances !== "" && (r.substances === "none" || !!r.substancesNote.trim()), field: "substances" },
  ];
  if (r.kind === "batch") {
    items.push({ key: "bc", label: "Batch code", ok: !!r.batchCode.trim(), field: "batchCode" });
    items.push({ key: "qty", label: "Quantity, a whole number above zero", ok: qtyValid(r.quantity), field: "quantity" });
  }
  items.push(
    { key: "category", label: "Category", ok: !!r.category, field: "category", optional: true },
    { key: "people", label: "The people behind it", ok: r.artisanIds.length > 0, field: "artisanIds", optional: true },
    { key: "date", label: "Production date", ok: !!r.productionDate, field: "productionDate", optional: true },
    { key: "dim", label: "Dimensions", ok: !!r.dimensions.trim(), field: "dimensions", optional: true },
    { key: "care", label: "Care instructions", ok: !!r.care.trim(), field: "care", optional: true },
    { key: "rec", label: "Recycling guidance", ok: !!r.recycling.trim(), field: "recycling", optional: true },
  );
  void ws;
  return items;
}
/** Error text when percentages in a composition add up to more than 100. */
export const compositionError = (m: { composition?: string; facts?: Record<string, string> }) => { for (const t of [m.composition ?? "", m.facts?.fibres ?? ""]) { const n = fibreTotal(t); if (n !== null && n > 100.5) return `Percentages add up to ${Math.round(n * 10) / 10}%. They must not exceed 100%.`; } return ""; };
export interface Issue { level: "blocking" | "warning"; text: string; field?: string }
/** Words that make an environmental or certified statement. Using one without proof is a claim, so it blocks publishing. Keep in step with needs_proof() in the database. */
const NEEDS_PROOF = /certif|carbon.?neutral|climate.?(neutral|positive)|zero.?carbon|eco.?friendly|sustainab|recycled|\bfsc\b|\bpefc\b|organic|non.?toxic|vegan|biodegradab|low.?emission/i;
export const needsProof = (t?: string) => NEEDS_PROOF.exec(t ?? "")?.[0];
export const materialHasProof = (db: DB, m: Material) => db.evidence.some((e) => (e.materialIds ?? []).includes(m.id) && isProof(e)) || db.claims.some((c) => !c.archived && (c.materialIds ?? []).includes(m.id) && claimStatus(c, db) === "backed");
export const fibreTotal = (t: string) => { const m = [...t.matchAll(/(\d+(?:[.,]\d+)?)\s*%/g)].map((x) => parseFloat(x[1].replace(",", "."))); return m.length ? m.reduce((a, b) => a + b, 0) : null; };
/** Checks that compare what the manufacturer has told us in different places. */
export function checkRecord(db: DB, r: ProductRecord): Issue[] {
  const out: Issue[] = []; const linked = r.materialIds.map((id) => db.materials.find((m) => m.id === id)).filter((m): m is Material => !!m);
  for (const m of linked) {
    const f = m.facts ?? {};
    if (m.type === "component" && f.svhc === "Yes") {
      const what = f.svhcName ? `${f.svhcName}` : "a substance of concern";
      if (r.substances !== "present") out.push({ level: "blocking", field: "substances", text: `${m.name} declares ${what}${f.scip ? ` (${f.scip})` : ""}, but this product says ${r.substances === "none" ? "no substances of concern are present" : "the substances answer is not given"}. Review and answer before publishing.` });
      else if (!r.substancesNote.trim()) out.push({ level: "blocking", field: "substancesNote", text: `Name the substance. ${m.name} declares ${what}.` });
    }
    if (m.type === "component" && f.svhc === "Not known") out.push({ level: "warning", field: "materialIds", text: `${m.name}: ask the supplier whether it contains an SVHC above 0.1%.` });
    if (m.type === "component" && f.platingBan === "Yes") out.push({ level: "warning", field: "materialIds", text: `${m.name}: cadmium or hexavalent chromium plating is declared. Check REACH Annex XVII.` });
    if (m.kind === "wood" || m.kind === "panel") { if (!f.species && m.kind === "wood") out.push({ level: "warning", field: "materialIds", text: `${m.name}: timber species is missing.` }); if (!f.eudrRef) out.push({ level: "warning", field: "materialIds", text: `${m.name}: no EUDR due diligence reference. Needed for timber sold into the EU.` }); }
    if (m.kind === "leather" && !f.cr6) out.push({ level: "warning", field: "materialIds", text: `${m.name}: no chromium VI test report recorded.` });
    if (m.kind === "fabric" && f.fibres) { const t = fibreTotal(f.fibres); if (t !== null && t > 100.5) out.push({ level: "blocking", field: "materialIds", text: `${m.name}: fibre percentages add up to ${t}%. Correct the composition.` }); else if (t !== null && t < 99.5) out.push({ level: "warning", field: "materialIds", text: `${m.name}: fibre percentages add up to ${t}%, not 100%.` }); }
    if (!m.kind) out.push({ level: "warning", field: "materialIds", text: `${m.name}: choose a class so the right details are asked.` });
  }
  for (const m of linked) if (!m.origin?.trim()) out.push(m.type === "component" ? { level: "warning", field: "materialIds", text: `${m.name} has no country of origin yet.` } : { level: "blocking", field: "materialIds", text: `${m.name} has no country of origin. Add where it comes from before you publish.` });
  const unproven = new Set<string>();
  for (const m of linked) { const coc = m.facts?.coc; const word = needsProof(`${m.name} ${m.composition ?? ""}`) ?? (coc && coc !== "None" ? coc : undefined); if (!word || materialHasProof(db, m)) continue; unproven.add(m.id); out.push({ level: "blocking", field: "materialIds", text: `${m.name} says "${word}" but no valid document proves it. Attach the document to this material, or change the wording.` }); }
  const nameWord = needsProof(r.name); if (nameWord && !liveClaims(db, r.id).length && !evidenceForRecord(db, r).some((x) => isProof(x.e))) out.push({ level: "blocking", field: "name", text: `The name says "${nameWord}" but no valid document proves it. Attach one, or change the name.` });
  for (const c of claimsFor(db, r.id).filter((c) => claimStatus(c, db) === "none")) out.push({ level: "warning", field: "proof", text: `Claim "${c.statement}" has no document with a file, so it stays off the passport.` });
  for (const c of claimsFor(db, r.id).filter((c) => claimStatus(c, db) === "expired")) out.push({ level: "warning", text: `Claim "${c.statement}" has only expired evidence and is hidden from the public passport.` });
  for (const { e, via } of evidenceForRecord(db, r)) { const st = evidenceStatus(e); if (st === "nofile") out.push({ level: "warning", field: "proof", text: `${e.name} has no file attached, so it does not count as proof.` }); else if (st === "expired") out.push({ level: "warning", text: `${e.name} has expired (${via.join(", ")}).` }); else if (st === "expiring") out.push({ level: "warning", text: `${e.name} expires ${fmtDate(e.validUntil)} (${via.join(", ")}).` }); }
  for (const m of linked) { if (!unproven.has(m.id) && !db.evidence.some((e) => !e.archived && (e.materialIds ?? []).includes(m.id))) out.push({ level: "warning", field: "materialIds", text: `${m.name} has no supporting evidence yet. The passport can still be published.` }); }
  const sorry = r.artisanIds.map((id) => db.artisans.find((a) => a.id === id)).filter((a) => a && !hasConsent(a));
  if (sorry.length) out.push({ level: "warning", field: "artisanIds", text: `${sorry.map((a) => a!.publicName).join(", ")} ${sorry.length === 1 ? "has" : "have"} no signed consent, so will not be shown publicly.` });
  return out;
}
export const blocking = (db: DB, r: ProductRecord) => checkRecord(db, r).filter((i) => i.level === "blocking");

export const isReady = (r: ProductRecord, ws = { factoryCount: 1 }) => readinessItems(r, ws).every((i) => i.ok || i.optional);

export const KIND_PREFIX = { product: "PR", batch: "BT" } as const;
export function suggestCode(name: string, existing: string[], kind: "product" | "batch" = "product") {
  const words = name.toUpperCase().replace(/[^A-Z0-9 ]/g, " ").split(/\s+/).filter(Boolean).slice(0, 2);
  const base = `${KIND_PREFIX[kind]}-${words.join("-") || "ITEM"}`;
  for (let i = 1; i < 1000; i++) {
    const c = `${base}-${String(i).padStart(3, "0")}`;
    if (!existing.some((e) => e.toLowerCase() === c.toLowerCase())) return c;
  }
  return base;
}
/** Same ending, new prefix. PR-ALBA-001 becomes BT-ALBA-001, or the next free number if that is taken. */
export function codeForKind(code: string, kind: "product" | "batch", existing: string[]) {
  const rest = code.replace(/^(PR|BT|FRN)-/i, ""); let c = `${KIND_PREFIX[kind]}-${rest}`;
  const taken = (x: string) => existing.some((e) => e.toLowerCase() === x.toLowerCase());
  const m = c.match(/^(.*?)(\d+)$/);
  for (let i = 1; taken(c) && i < 1000; i++) c = m ? `${m[1]}${String(Number(m[2]) + i).padStart(m[2].length, "0")}` : `${c}-${String(i + 1).padStart(3, "0")}`;
  return c;
}

export function nextPassportId(db: DB) {
  const n = db.passports.length + 123;
  const year = new Date().getFullYear(); let id = `AHS-FRN-${year}-${String(n).padStart(5, "0")}`;
  let k = n;
  while (db.passports.some((p) => p.id === id)) id = `AHS-FRN-${year}-${String(++k).padStart(5, "0")}`;
  return id;
}

/** Facts that name a supplier. They stay off the public passport until an Owner approves. */
export const SUPPLIER_LABELS = ["Mill or supplier", "Supplier or manufacturer"];
const textKey = (t: string) => { let h = 5381; for (let i = 0; i < t.length; i++) h = ((h << 5) + h + t.charCodeAt(i)) | 0; return String(h >>> 0); };
const mediaKey = (src?: string) => { const ref = mediaRef(src); return !ref ? undefined : ref.startsWith("data:") ? textKey(ref) : ref; };
/** Consent counts only with the signed form behind it. */
export const hasConsent = (a: Artisan) => a.consent === "given" && !!a.consentFile;
export const peopleOf = (db: DB, r: ProductRecord): NonNullable<Snapshot["people"]> => r.artisanIds.map((id) => db.artisans.find((a) => a.id === id)).filter((a): a is Artisan => !!a && hasConsent(a))
  .map((a) => ({ id: a.id, name: a.publicName, role: a.role, story: a.story, kind: a.kind ?? "artisan", years: a.years, expertise: a.expertise || undefined, visibility: a.visibility, photo: a.visibility !== "name" ? mediaKey(a.photo) : undefined, video: a.visibility === "all" ? mediaKey(a.video) : undefined }));
const SEEN = ["name", "photo", "all"] as const;
/** The people and claims to show for a version. Both are frozen when it is published, so nothing new goes public without publishing.
    Taking something away is instant: withdrawn consent, a stricter visibility and expired evidence all hide it straight away. */
export function frozenView(db: DB, s: Snapshot): { arts: Artisan[]; claims: Claim[] } {
  const arts = (s.people ?? []).flatMap((p) => { const a = db.artisans.find((x) => x.id === p.id); if (!a || !hasConsent(a)) return [];
    const visibility = SEEN[Math.min(SEEN.indexOf(p.visibility), SEEN.indexOf(a.visibility))];
    return [{ ...a, publicName: p.name, role: p.role, story: p.story, kind: p.kind ?? "artisan", years: p.years, expertise: p.expertise, visibility, photo: mediaKey(a.photo) === p.photo ? a.photo : undefined, video: mediaKey(a.video) === p.video ? a.video : undefined }]; });
  const claims = (s.claims ?? []).flatMap((c) => { const x = db.claims.find((y) => y.id === c.id); return x && !x.archived && claimStatus(x, db) === "backed" ? [{ ...x, statement: c.statement }] : []; });
  return { arts, claims };
}
export function buildSnapshot(db: DB, r: ProductRecord): Snapshot {
  const f = db.factories.find((x) => x.id === r.factoryId);
  const org = db.workspaces.find((w) => w.id === r.wsId)?.name ?? "";
  return {
    org, name: r.name, category: r.category, code: r.code, kind: r.kind, productionDate: r.productionDate, dimensions: r.dimensions, weight: r.weight,
    factory: f ? (f.shareName ? f.name : "Factory name not shared") : "", factoryCountry: f?.country ?? "",
    materials: r.materialIds.map((id) => db.materials.find((m) => m.id === id)).filter(Boolean).map((m) => ({ name: m!.name, type: m!.type, origin: m!.origin, composition: m!.composition || undefined, kind: kindLabel(m!), facts: (() => { const fs = factsFor(m!).filter((x) => m!.shareSupplier || !SUPPLIER_LABELS.includes(x.label)); return fs.length ? fs : undefined; })() })),
    substances: r.substances === "none" ? "No substances of concern" : r.substancesNote,
    care: r.care, recycling: r.recycling, repair: r.repair, disassembly: r.disassembly, quantity: r.quantity, batchCode: r.batchCode, image: mediaRef(r.image), gtin: r.gtin || undefined,
    documents: (() => { const d = evidenceForRecord(db, r).map((x) => x.e).filter((e) => e.visibility === "public" && isProof(e)).map((e) => ({ id: e.id, name: e.name, type: e.type, issuer: e.issuer, validUntil: e.validUntil, assurance: ASSURANCE_LABEL[e.assurance] })); return d.length ? d : undefined; })(),
    people: peopleOf(db, r), claims: liveClaims(db, r.id).map((c) => ({ id: c.id, statement: c.statement })),
  };
}

export const FIELD_LABELS: Record<string, string> = {
  name: "Name", category: "Category", code: "Product code", productionDate: "Production date", dimensions: "Dimensions", weight: "Weight",
  factory: "Factory", factoryCountry: "Factory country", materials: "Materials and components", substances: "Substances of concern", care: "Care instructions",
  documents: "Public documents", recycling: "Recycling guidance", repair: "Repair information", disassembly: "Disassembly information", quantity: "Quantity", batchCode: "Batch code", image: "Image", gtin: "GTIN", people: "People", claims: "Claims",
};
const show = (k: string, v: unknown) => (k === "people" ? ((v as Snapshot["people"]) ?? []).map((p) => p.name).join(", ") || "None" : k === "claims" ? ((v as Snapshot["claims"]) ?? []).map((c) => c.statement).join(", ") || "None" : k === "documents" ? ((v as { name: string }[] | undefined) ?? []).map((d) => d.name).join(", ") || "None" : k === "materials" ? (v as Snapshot["materials"]).map((m) => m.name).join(", ") || "None" : k === "image" ? (v ? "Image set" : "No image") : String(v || "None"));

/** Same content, any key order. The database returns saved versions with their keys sorted. */
const canon = (v: unknown): unknown => (Array.isArray(v) ? v.map(canon) : v && typeof v === "object" ? Object.fromEntries(Object.entries(v).filter(([, x]) => x !== undefined && x !== null).sort(([a], [b]) => (a < b ? -1 : 1)).map(([k, x]) => [k, canon(x)])) : v);
const same = (a: unknown, b: unknown) => { const t = (x: unknown) => JSON.stringify(canon(Array.isArray(x) && !x.length ? "" : x ?? "")); return t(a) === t(b); };
export function diffSnapshots(a: Snapshot, b: Snapshot) {
  const out: { key: string; label: string; from: string; to: string }[] = [];
  for (const k of Object.keys(FIELD_LABELS)) {
    const av = (a as any)[k], bv = (b as any)[k];
    if (!same(av, bv)) out.push({ key: k, label: FIELD_LABELS[k], from: show(k, av), to: show(k, bv) });
  }
  return out;
}
export const hashDiff = (d: { key: string; to: string }[]) => d.map((x) => `${x.key}:${x.to}`).join("|");

export const latest = (p: Passport): Version => p.versions[p.versions.length - 1];

export function passportDiff(db: DB, p: Passport) {
  const r = db.records.find((x) => x.id === p.recordId);
  if (!r) return [];
  return diffSnapshots(latest(p).snapshot, buildSnapshot(db, r));
}
export function needsReissue(db: DB, p: Passport) {
  if (p.status !== "published") return false;
  const d = passportDiff(db, p);
  if (!d.length) return false;
  return p.dismissedHash !== hashDiff(d);
}

export type RecordStatus = "draft" | "ready" | "published" | "revoked";
export function recordStatus(db: DB, r: ProductRecord): { status: RecordStatus; reissue: boolean; passport?: Passport } {
  const p = db.passports.find((x) => x.recordId === r.id);
  if (p) return { status: p.status === "revoked" ? "revoked" : "published", reissue: needsReissue(db, p), passport: p };
  return { status: isReady(r) && blocking(db, r).length === 0 ? "ready" : "draft", reissue: false };
}

export type EvStatus = "valid" | "expiring" | "expired" | "nofile";
export const EV_LABEL: Record<EvStatus, string> = { valid: "Valid", expiring: "Expiring soon", expired: "Expired", nofile: "No file" };
export const EV_TONE = { valid: "green", expiring: "amber", expired: "red", nofile: "red" } as const;
/** Proof is a document with its file attached that has not expired or been archived. Nothing else counts. */
export const isProof = (e: Evidence) => { const s = evidenceStatus(e); return !e.archived && (s === "valid" || s === "expiring"); };
export function evidenceStatus(e: Evidence): EvStatus {
  if (!e.file) return "nofile";
  if (!e.validUntil) return "valid";
  const d = daysFromNow(e.validUntil);
  return d < 0 ? "expired" : d <= 30 ? "expiring" : "valid";
}
export function claimStatus(c: Claim, db: DB): "backed" | "expired" | "none" {
  const ev = c.evidenceIds.map((id) => db.evidence.find((e) => e.id === id)).filter((e): e is Evidence => !!e && !e.archived);
  if (!ev.length) return "none";
  return ev.some(isProof) ? "backed" : ev.some((e) => evidenceStatus(e) === "expired") ? "expired" : "none";
}
/** Claims that apply to a product: set on the product itself, or carried in by a linked material or component. */
export function claimsFor(db: DB, recordId: string) {
  const r = db.records.find((x) => x.id === recordId);
  return db.claims.filter((c) => !c.archived && (c.productIds.includes(recordId) || (!!r && (c.materialIds ?? []).some((m) => r.materialIds.includes(m)))));
}
export type EvSource = { e: Evidence; via: string[] };
/** Every document that stands behind a product: linked directly, through its materials, its factory, or its claims. */
export function evidenceForRecord(db: DB, r: ProductRecord): EvSource[] {
  const map = new Map<string, EvSource>(); const add = (e: Evidence | undefined, via: string) => { if (!e || e.archived) return; const cur = map.get(e.id) ?? { e, via: [] }; if (!cur.via.includes(via)) cur.via.push(via); map.set(e.id, cur); };
  for (const e of db.evidence) {
    if ((e.recordIds ?? []).includes(r.id)) add(e, "This product");
    for (const mid of e.materialIds ?? []) if (r.materialIds.includes(mid)) add(e, db.materials.find((m) => m.id === mid)?.name ?? "Material");
    if (r.factoryId && (e.factoryIds ?? []).includes(r.factoryId)) add(e, `Factory: ${db.factories.find((f) => f.id === r.factoryId)?.name ?? ""}`);
  }
  for (const c of claimsFor(db, r.id)) for (const id of c.evidenceIds) add(db.evidence.find((e) => e.id === id), `Claim: ${c.statement}`);
  return [...map.values()];
}
export type LinkKind = "factory" | "record" | "material";
export const evidenceKey = (k: LinkKind) => (k === "factory" ? "factoryIds" : k === "record" ? "recordIds" : "materialIds") as "factoryIds" | "recordIds" | "materialIds";
export const evidenceFor = (db: DB, k: LinkKind, id: string) => db.evidence.filter((e) => !e.archived && (e[evidenceKey(k)] ?? []).includes(id));
export const liveClaimsOld = undefined;
export function liveClaims(db: DB, recordId: string) {
  return claimsFor(db, recordId).filter((c) => claimStatus(c, db) === "backed");
}
export function claimsTouchedByExpiry(db: DB, recordId: string) {
  return claimsFor(db, recordId).some((c) => claimStatus(c, db) === "expired");
}

export const stateLabel: Record<string, string> = { trial: "Trial", active: "Active", lapsed: "Lapsed", cancelled: "Cancelled", suspended: "Suspended" };

const USE_KEYS = ["care", "recycling", "repair", "disassembly"] as const;
const lineOf = (name: string, text: string) => `${name}: ${text.trim()}`;
/** Copies what a material says about care, recycling, repair and disassembly into the product. Adds lines for newly picked materials and takes out the lines of removed ones. Anything the user typed stays. */
export function applyMaterialsToProduct(db: DB, r: ProductRecord, nextIds: string[]): { patch: Partial<ProductRecord>; filled: string[] } {
  const get = (id: string) => db.materials.find((m) => m.id === id);
  const added = nextIds.filter((id) => !r.materialIds.includes(id)).map(get).filter(Boolean) as Material[];
  const removed = r.materialIds.filter((id) => !nextIds.includes(id)).map(get).filter(Boolean) as Material[];
  const out: Partial<ProductRecord> = { materialIds: nextIds }; const filled: string[] = [];
  for (const k of USE_KEYS) {
    let lines = (r[k] ?? "").split("\n").filter((l) => l.trim());
    for (const m of removed) { const t = m[k]?.trim(); if (t) lines = lines.filter((l) => l.trim() !== lineOf(m.name, t)); }
    let did = false;
    for (const m of added) { const t = m[k]?.trim(); if (t && !lines.some((l) => l.includes(t))) { lines.push(lineOf(m.name, t)); did = true; } }
    if (did) filled.push(k);
    const joined = lines.join("\n"); if (joined !== (r[k] ?? "")) out[k] = joined;
  }
  const flagged = added.filter((m) => m.facts?.svhc === "Yes");
  if (flagged.length) {
    const note = flagged.map((m) => lineOf(m.name, `${m.facts?.svhcName?.trim() || "Candidate List substance above 0.1%"}`)).join("\n");
    if (r.substances !== "present") { out.substances = "present"; out.substancesNote = [r.substancesNote, note].filter(Boolean).join("\n"); filled.push("substances"); }
    else if (!flagged.every((m) => (r.substancesNote ?? "").includes(m.name))) { out.substancesNote = [r.substancesNote, note].filter(Boolean).join("\n"); filled.push("substances"); }
  }
  return { patch: out, filled };
}

export const FACTORY_ROLES = ["Timber milling", "Panel cutting", "Assembly", "Upholstery", "Finishing", "Packaging"];
/** A factory can do several jobs. Older records stored one free text role, so read both shapes. */
export const factoryRoles = (f: { role?: string; roles?: string[] }): string[] => (f.roles && f.roles.length ? f.roles : (f.role ?? "").split(/,|\band\b/i).map((x) => x.trim()).filter(Boolean).map((x) => FACTORY_ROLES.find((r) => r.toLowerCase() === x.toLowerCase()) ?? x));

/** Fingerprint of what the public would see. An approval only counts for exactly this. */
export function snapHash(db: DB, r: ProductRecord): string {
  return textKey(JSON.stringify(canon(buildSnapshot(db, r))));
}
export type ApprovalState = "none" | "pending" | "rejected" | "stale";
/** Where a product stands on approval. An approved request is consumed when the approver publishes, so it never lingers. */
export function approvalOf(db: DB, r: ProductRecord): { state: ApprovalState; approval?: Approval } {
  const a = (db.approvals ?? []).filter((x) => x.recordId === r.id && (x.status === "pending" || x.status === "rejected")).sort((x, y) => y.requestedAt.localeCompare(x.requestedAt))[0];
  if (!a) return { state: "none" };
  if (a.status === "rejected") return { state: a.hash === snapHash(db, r) ? "rejected" : "none", approval: a };
  return { state: a.hash === snapHash(db, r) ? "pending" : "stale", approval: a };
}
/** Editors and Owners review a Contributor's request. Nobody reviews their own. */
export function canApprove(_db: DB, user: { id: string; role: Role; wsId: string | null } | null, a: Approval) {
  return !!user && canPublish(user.role) && user.id !== a.requestedBy;
}


/* Supplier requests */
/** What can be asked for. The evidence type is what the document becomes in the library once accepted. */
export const REQ_DOC_TYPES: { label: string; type: string; for: "material" | "factory" | "both" }[] = [
  { label: "FSC or PEFC certificate", type: "Certificate", for: "both" },
  { label: "Test report", type: "Test report", for: "material" },
  { label: "Supplier declaration", type: "Supplier letter", for: "material" },
  { label: "ISO or audit certificate", type: "Management system certificate", for: "factory" },
  { label: "Other document", type: "Other", for: "both" },
];
export const REQ_FIELDS = { origin: "Country of origin", composition: "Composition" } as const;
export type EffReqStatus = RequestStatus | "expired";
export const OPEN_REQ: RequestStatus[] = ["sent", "opened", "in_progress", "returned"];
/** Status as the reader should see it. A link past its date counts as expired even if nobody has changed the record. */
export const requestStatus = (r: SupplierRequest): EffReqStatus => (OPEN_REQ.includes(r.status) && new Date(r.expiresAt).getTime() < Date.now() ? "expired" : r.status);
export const REQ_STATUS_LABEL: Record<EffReqStatus, string> = { sent: "Sent", opened: "Opened", in_progress: "In progress", submitted: "Ready to review", returned: "Changes requested", accepted: "Accepted", cancelled: "Cancelled", expired: "Expired" };
/** An item counts as done when the supplier gave what was asked or said they cannot. */
export const itemDone = (i: { kind: string; file?: string; answer?: string; unavailable?: boolean }) => !!i.unavailable || (i.kind === "document" ? !!i.file : !!i.answer?.trim());

/** Empty when the GTIN is fine. Checks the digits and the GS1 check digit. */
export function gtinError(v: string | undefined): string {
  const d = (v ?? "").replace(/[\s-]/g, ""); if (!d) return "";
  if (!/^\d+$/.test(d)) return "Use digits only.";
  if (![8, 12, 13, 14].includes(d.length)) return "A GTIN has 8, 12, 13 or 14 digits.";
  const n = d.split("").map(Number); const check = n.pop()!; let sum = 0;
  n.reverse().forEach((x, i) => { sum += x * (i % 2 === 0 ? 3 : 1); });
  return (10 - (sum % 10)) % 10 === check ? "" : "The last digit does not match. Check for a typo.";
}
